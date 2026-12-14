import json
import threading
import unittest
from http.client import HTTPConnection
from server import Handler, Recorder, ThreadingHTTPServer


class TestServer(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.server.key = "test"
        self.server.recorder = Recorder(":memory:", "dorm")
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.server.recorder.db.close()

    def send(self, path, status=200, key="test", **fields):
        conn = HTTPConnection(*self.server.server_address, timeout=3)
        conn.request("POST", "/api/" + path, json.dumps(fields),
                     {"Authorization": "Bearer " + key})
        response = conn.getresponse()
        text = response.read().decode()
        conn.close()
        self.assertEqual(response.status, status, text)
        if status == 200:
            return text if path == "scan" else json.loads(text)

    def scan(self, seq, session="0", found=1):
        points = [["00:11:22:33:44:55", -60, 6]] if found > 0 else []
        return self.send("scan", session=session, boot=4, seq=seq, ms=seq*5000,
                         points=points, found=found)

    def test_walk(self):
        self.assertEqual(self.scan(1), "0")
        self.send("start", room="Комната 1", target=2)
        sid = self.scan(2)
        self.assertNotEqual(sid, "0")
        self.send("start", 409, room="Другая", target=1)
        self.scan(3, sid, 0)
        self.scan(4, sid, -2)
        self.scan(5, sid)
        self.scan(5, sid)
        self.assertEqual(self.send("state")["history"][0]["total"], 1)
        self.assertEqual(self.scan(6, sid), "0")
        self.send("start", room="Комната 2", target=3)
        sid2 = self.scan(7, sid)
        self.assertNotEqual(sid2, sid)
        self.send("stop", 409, id=sid)
        self.scan(8, sid2)
        self.send("stop", id=sid2)
        self.assertEqual(self.scan(9, sid2), "0")
        rows = self.send("state")["history"]
        self.assertEqual([x["total"] for x in rows], [1, 2])
        self.assertTrue(all(x["ended"] for x in rows))

    def test_validation(self):
        self.send("state", 401, key="wrong")
        self.send("scan", 400, points=[])
        self.send("start", 400, room=" ", target=2)
        self.send("start", 400, room="Ок", target=0)
        self.assertEqual(self.send("state")["history"], [])
