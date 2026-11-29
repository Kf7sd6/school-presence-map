import unittest
from school_sim.events import TagEventAdapter
from school_sim.model import DEFAULT_POPULATION, FLOOR_RECTS, SchoolModel, SchoolSimulation, TRANSITIONS, ZONES

class SchoolModelTests(unittest.TestCase):
    def test_source_zones_and_areas(self):
        model = SchoolModel()
        self.assertEqual(set(model.zones), {"V0", "R1", "C101", "C102", "R2", "C201", "C202"})
        self.assertEqual({z.id: (z.area_m2, z.capacity) for z in ZONES}, {
            "V0": (30, 100), "R1": (24, 40), "C101": (45, 18),
            "C102": (45, 18), "R2": (60, 30), "C201": (45, 18), "C202": (45, 18)})
        self.assertEqual(FLOOR_RECTS[1]["S12"], (472, 28, 104, 272))
        self.assertEqual(FLOOR_RECTS[2]["S12"], (472, 28, 104, 272))

    def test_stair_is_edge_not_zone(self):
        model = SchoolModel()
        self.assertNotIn("S12", model.zones)
        self.assertEqual(model.path("C101", "C201"), ["C101", "R1", "R2", "C201"])
        self.assertEqual(len(TRANSITIONS), 6)
        self.assertEqual([e.people_per_minute for e in TRANSITIONS], [83, 83, 83, 59, 83, 83])

    def test_lesson_break_schedule_and_conservation(self):
        sim = SchoolSimulation(seed=7)
        self.assertEqual(sim.counts(), {"V0": 0, "R1": 0, "C101": 15, "C102": 15,
                                        "R2": 0, "C201": 15, "C202": 3})
        sim.run(2399)
        self.assertEqual(sim.phase, "lesson")
        self.assertFalse(sim.total_flows)
        sim.step()
        self.assertEqual(sim.phase, "break")
        self.assertIn(sim.current_break_minutes, range(5, 11))
        duration = sim.current_break_minutes
        sim.run(duration * 60)
        self.assertEqual(sim.phase, "lesson")
        self.assertEqual(sum(sim.counts().values()), sum(DEFAULT_POPULATION.values()))
        self.assertNotIn("S12", sim.counts())

    def test_probability_and_determinism(self):
        a = SchoolSimulation(seed=123, exit_probability=1.0, break_minutes=(5,))
        b = SchoolSimulation(seed=123, exit_probability=1.0, break_minutes=(5,))
        a.run(2430)
        b.run(2430)
        self.assertEqual([(p.id, p.zone, p.destination) for p in a.people],
                         [(p.id, p.zone, p.destination) for p in b.people])
        self.assertTrue(a.total_flows)
        none = SchoolSimulation(seed=123, exit_probability=0.0)
        none.run(2600)
        self.assertFalse(none.total_flows)

    def test_break_destinations_are_chosen_once(self):
        sim = SchoolSimulation(seed=123, break_minutes=(5,))
        sim.run(2400)
        destinations = {person.id: person.destination for person in sim.people}
        sim.run(120)
        self.assertEqual({person.id: person.destination for person in sim.people}, destinations)

    def test_flow_budget_is_per_minute_and_shared(self):
        sim = SchoolSimulation(seed=2, exit_probability=1.0, break_minutes=(5,),
                               population={"C101": 180, "C201": 180})
        sim.run(2400)
        before = dict(sim.total_flows)
        sim.run(60)
        for e in TRANSITIONS:
            moved = (sim.total_flows[(e.a, e.b)] - before.get((e.a, e.b), 0)
                     + sim.total_flows[(e.b, e.a)] - before.get((e.b, e.a), 0))
            self.assertLessEqual(moved, e.people_per_minute)
        self.assertEqual(sum(sim.counts().values()), 360)

    def test_shared_stair_capacity_alternates_directions(self):
        sim = SchoolSimulation(population={"C101": 100, "C201": 100},
                               exit_probability=0)
        for person in sim.people:
            person.zone = "R1" if person.home == "C101" else "R2"
            person.destination = "R2" if person.home == "C101" else "R1"
        sim.phase = "break"
        sim.phase_remaining = 9999
        sim.run(60)
        up = sim.total_flows[("R1", "R2")]
        down = sim.total_flows[("R2", "R1")]
        self.assertGreater(up, 0)
        self.assertGreater(down, 0)
        self.assertEqual(up + down, 59)

    def test_capacity_states_are_alerts_not_truncation(self):
        sim = SchoolSimulation(population={"C101": 30})
        self.assertEqual(sim.states()["C101"], "over")
        self.assertEqual(sim.counts()["C101"], 30)
        self.assertEqual(sim.states()["R1"], "empty")

    def test_tag_snapshot_has_one_unique_event_per_student(self):
        sim = SchoolSimulation(seed=7)
        snapshot = TagEventAdapter().snapshot(sim)
        self.assertEqual(len(snapshot["tags"]), 48)
        self.assertEqual(len({event["tag_id"] for event in snapshot["tags"]}), 48)
        self.assertEqual({event["source"] for event in snapshot["tags"]}, {"simulation"})
        self.assertNotIn("S12", {event["zone_id"] for event in snapshot["tags"]})

    def test_stair_event_is_a_transition_not_a_zone(self):
        sim = SchoolSimulation(population={"C101": 1}, exit_probability=0)
        person = sim.people[0]
        person.zone = "R1"
        person.destination = "R2"
        sim.phase = "break"
        sim.phase_remaining = 9999
        sim.run(2)
        event = TagEventAdapter().snapshot(sim)["tags"][0]
        self.assertEqual(event["status"], "moving")
        self.assertIsNone(event["zone_id"])
        self.assertIsNone(event["floor_id"])
        self.assertEqual(event["transition"], {"from": "R1", "to": "R2", "kind": "stair"})

if __name__ == "__main__":
    unittest.main()
