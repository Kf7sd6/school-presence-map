import argparse
from usb_link import Link
import json
import re
import secrets
import sqlite3
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

ROOT = Path(__file__).resolve().parents[1]


def number(value, lo=0, hi=2**32-1):
    return type(value) is int and lo <= value <= hi


def validate(data):
    points = data["points"]
    if not (isinstance(data["session"], str) and
            re.fullmatch(r"0|[a-f0-9]{32}", data["session"]) and
            all(number(data[k]) for k in ("boot", "seq", "ms")) and
            number(data["found"], -2, 65535) and isinstance(points, list) and
            len(points) == min(96, max(0, data["found"]))):
        raise ValueError
    for mac, rssi, channel in points:
        if not (re.fullmatch(r"(?:[a-fA-F0-9]{2}:){5}[a-fA-F0-9]{2}", mac)
                and number(rssi, -128, 0) and number(channel, 1, 14)):
            raise ValueError


class Recorder:
    def __init__(self, path, site):
        self.site = site
        self.lock = Lock()
        self.last = None
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS sessions(
                id TEXT PRIMARY KEY, room TEXT, target INTEGER,
                started REAL, ended REAL);
            CREATE TABLE IF NOT EXISTS scans(
                session TEXT REFERENCES sessions(id), boot INTEGER, seq INTEGER,
                ms INTEGER, received REAL, found INTEGER, points TEXT,
                PRIMARY KEY(boot, seq));
            UPDATE sessions SET ended = unixepoch() WHERE ended IS NULL;
        """)

    def active(self):
        return self.db.execute("SELECT * FROM sessions WHERE ended IS NULL").fetchone()

    def state(self):
        rows = self.db.execute("""
            SELECT id, room, target, started, ended, count(seq) AS total
            FROM sessions LEFT JOIN scans ON id=session
            GROUP BY id ORDER BY started DESC LIMIT 20
        """).fetchall()
        age = None if self.last is None else int(time.monotonic() - self.last[0])
        return dict(site=self.site, age=age, found=self.last and self.last[1],
                    history=[dict(row) for row in rows])

    def command(self, route, data):
        with self.lock, self.db:
            active = self.active()
            if route == "/api/scan":
                validate(data)
                self.last = time.monotonic(), data["found"]
                if active and active["id"] == data["session"] and data["points"]:
                    self.db.execute("""
                        INSERT OR IGNORE INTO scans VALUES(?,?,?,?,?,?,?)
                    """, (active["id"], data["boot"], data["seq"], data["ms"],
                          time.time(), data["found"], json.dumps(data["points"])))
                    total = self.db.execute("SELECT count(*) FROM scans WHERE session=?",
                                            (active["id"],)).fetchone()[0]
                    if total >= active["target"]:
                        self.db.execute("UPDATE sessions SET ended=? WHERE id=?",
                                        (time.time(), active["id"]))
                        active = None
                return active["id"] if active else "0"
            if route == "/api/start":
                room = data["room"]
                if not (isinstance(room, str) and 1 <= len(room.strip().encode()) <= 80 and room.isprintable()
                        and number(data["target"], 1, 500)):
                    raise ValueError
                if active:
                    raise RuntimeError("Уже идёт запись")
                self.db.execute("INSERT INTO sessions VALUES(?,?,?,?,NULL)",
                                (secrets.token_hex(16), room.strip(), data["target"], time.time()))
            elif route == "/api/stop":
                if not active or active["id"] != data["id"]:
                    raise RuntimeError("Сессия уже завершена")
                self.db.execute("UPDATE sessions SET ended=? WHERE id=?",
                                (time.time(), active["id"]))
            elif route != "/api/state":
                raise ValueError
            return self.state()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, body, mime="application/json", status=200):
        payload = body.encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.path != "/":
            return self.send_error(404)
        if self.headers.get("Host") not in ("127.0.0.1:8765", "localhost:8765"):
            return self.send_error(403)
        self.reply((ROOT / "frontend/index.html").read_text(encoding="utf-8").replace("KEY_PLACEHOLDER", self.server.key), "text/html")

    def do_POST(self):
        if not secrets.compare_digest(self.headers.get("Authorization", "").encode(),
                                      ("Bearer " + self.server.key).encode()):
            return self.reply("Нет доступа", "text/plain", 401)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 12000:
                raise ValueError
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError
            link = getattr(self.server, "link", None)
            if link and self.path == "/api/scan":
                return self.send_error(404)
            if link and self.path == "/api/model":
                link.upload()
                self.path = "/api/state"
            result = self.server.recorder.command(self.path, data)
            if link:
                result["model"] = link.status
        except (ValueError, KeyError, TypeError, RecursionError):
            return self.reply("Проверьте данные", "text/plain", 400)
        except RuntimeError as err:
            return self.reply(str(err), "text/plain", 409)
        if isinstance(result, str):
            return self.reply(result, "text/plain")
        self.reply(json.dumps(result))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--open", action="store_true", help="Открыть страницу в браузере")
    parser.add_argument("--port", default="/dev/ttyUSB0")
    parser.add_argument("--site", choices=["dorm", "university"], default="dorm")
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", 8765), Handler)
    server.key = secrets.token_hex(16)
    folder = ROOT / "datasets"
    folder.mkdir(exist_ok=True)
    server.recorder = Recorder(folder / (args.site + ".sqlite3"), args.site)
    server.link = Link(server.recorder, args.port)
    server.link.start()
    url = "http://127.0.0.1:8765"
    print(url, flush=True)
    if args.open:
        import webbrowser
        from threading import Thread
        Thread(target=webbrowser.open, args=(url,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Сбор остановлен")
    finally:
        server.server_close()
