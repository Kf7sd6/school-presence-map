import json
import statistics
import struct
import threading
import time
from collections import defaultdict
from queue import Queue, Empty

import serial


def train(db):
    samples = defaultdict(list)
    for room, payload in db.execute("""
        SELECT room, points FROM sessions JOIN scans ON sessions.id=scans.session
        WHERE ended IS NOT NULL ORDER BY received
    """):
        samples[room].append({mac.upper(): rssi for mac, rssi, _ in json.loads(payload)})
    if not 2 <= len(samples) <= 24:
        raise RuntimeError("Нужно от 2 до 24 комнат с замерами")
    rows = []
    for room, scans in samples.items():
        values = defaultdict(list)
        for scan in scans:
            for mac, rssi in scan.items():
                values[mac].append(rssi)
        stable = [(mac, round(statistics.median(v))) for mac, v in values.items()
                  if 2 * len(v) >= len(scans)]
        stable.sort(key=lambda pair: -pair[1])
        if len(scans) < 3 or len(stable) < 3:
            raise RuntimeError(f"{room} — нужно минимум 3 скана и 3 устойчивые точки")
        points = b"".join(struct.pack("6sb", bytes.fromhex(mac.replace(":", "")), dbm)
                          for mac, dbm in stable[:16])
        rows.append(struct.pack("81sB112s", room.encode(), min(len(stable), 16), points))
    return rows


class Link(threading.Thread):
    def __init__(self, recorder, port):
        super().__init__(daemon=True)
        self.recorder = recorder
        self.port = port
        self.queue = Queue(maxsize=1)
        self.status = ""

    def upload(self):
        with self.recorder.lock:
            if self.recorder.active():
                raise RuntimeError("Сначала завершите запись")
            if self.status == "Передача…":
                raise RuntimeError("Идёт передача")
            rows = train(self.recorder.db)
            self.status = "Передача…"
            self.queue.put_nowait(rows)

    def serve(self, usb):
        replies = []
        pending = []
        count = 0
        deadline = 0
        while True:
            if not replies:
                try:
                    rows = self.queue.get_nowait()
                    count = len(rows)
                    pending = [f"BEGIN {count}", *["R"+r.hex() for r in rows], "END"]
                    replies = ["READY", *[f"ROW {i+1}" for i in range(count)], "SAVED"]
                    deadline = time.monotonic() + 8
                    usb.write((pending.pop(0)+"\n").encode())
                except Empty:
                    pass
            line = usb.readline().decode(errors="replace").strip()
            if line.startswith("{"):
                try:
                    sid = self.recorder.command("/api/scan", json.loads(line))
                except (KeyError, TypeError, ValueError):
                    continue
                usb.write(f"S {sid}\n".encode())
            if replies and (line == "ERROR" or time.monotonic() > deadline):
                self.status = "Плата не подтвердила запись модели"
                replies = []
            if replies and line == replies[0]:
                replies.pop(0)
                if pending:
                    usb.write((pending.pop(0)+"\n").encode())
                else:
                    self.status = f"Модель сохранена на ESP32. Комнат: {count}"

    def run(self):
        while True:
            try:
                with serial.Serial(self.port, 115200, timeout=0.5,
                                   write_timeout=2, exclusive=True) as usb:
                    self.serve(usb)
            except (OSError, serial.SerialException) as exc:
                if self.status == "Передача…":
                    self.status = "Потеряна связь USB. Повторите отправку."
                    try:
                        self.queue.get_nowait()
                    except Empty:
                        pass
                print(f"USB: {exc}", flush=True)
                time.sleep(3)
