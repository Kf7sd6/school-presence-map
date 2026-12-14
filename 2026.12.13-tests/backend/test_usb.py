import json
import struct
import unittest
from server import Recorder
from usb_link import Link, train


class FakePort:
    def __init__(self, packets):
        self.packets = iter(packets)
        self.sent = []

    def readline(self):
        return next(self.packets)

    def write(self, data):
        self.sent.append(data.strip())


class TestUSB(unittest.TestCase):
    def setUp(self):
        self.rec = Recorder(":memory:", "dorm")
        self.addCleanup(self.rec.db.close)
        self.link = Link(self.rec, "fake")

    def record(self, name, start, signal):
        sid = self.rec.command("/api/start", dict(room=name, target=3))["history"][0]["id"]
        packets = []
        for i, diff in enumerate([0, -1, 0, 3]):
            points = [[f"02:00:00:00:00:0{j}", signal+diff, 1] for j in range(3)]
            packets.append(json.dumps(dict(session=sid if i else "0", points=points,
                                           found=3, seq=start+i, boot=1, ms=i*5000)).encode())
        usb = FakePort(packets)
        with self.assertRaises(StopIteration):
            self.link.serve(usb)
        self.assertEqual(usb.sent[0], b"S "+sid.encode())
        self.assertEqual(usb.sent[-1], b"S 0")

    def test_roundtrip(self):
        self.record("А", 0, -45)
        with self.assertRaises(RuntimeError):
            self.link.upload()
        self.record("Б", 4, -78)
        rooms = train(self.rec.db)
        self.assertEqual(len(rooms[0]), 194)
        self.assertEqual(struct.unpack_from("b", rooms[0], 88), (-45,))
        self.link.upload()
        usb = FakePort([b"READY", b"ROW 1", b"ROW 2", b"SAVED"])
        with self.assertRaises(StopIteration):
            self.link.serve(usb)
        self.assertEqual(usb.sent, [b"BEGIN 2", *[b"R"+r.hex().encode() for r in rooms], b"END"])
        self.assertIn("сохранена", self.link.status)
