import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SchoolGraph } from "../src/graph.js";
import { SimulationEngine } from "../src/engine.js";

const config = JSON.parse(
  await readFile(new URL("../config/school-map.json", import.meta.url), "utf8")
);

function engine(seed = 42) {
  return new SimulationEngine({ graph: new SchoolGraph(config), seed });
}
test("one tick advances model time by exactly one minute", () => {
  const simulation = engine();
  const before = simulation.snapshot();
  const after = simulation.tick();
  assert.equal(after.simulation_minute, 1);
  assert.equal(Date.parse(after.captured_at) - Date.parse(before.captured_at), 60_000);
});

test("reset restores deterministic positions and schedules", () => {
  const simulation = engine(7);
  const initial = simulation.snapshot().tags.map(compact);
  simulation.tick();
  simulation.tick();
  const reset = simulation.reset().tags.map(compact);
  assert.deepEqual(reset, initial);
});

test("location events use the replaceable source contract", () => {
  const event = engine().snapshot().tags[0];
  assert.equal(event.source, "simulation");
  assert.equal(event.building_id, "school-1");
  assert.equal(event.map_version, "1.0.0");
  assert.equal(typeof event.x_m, "number");
  assert.equal(typeof event.y_m, "number");
  assert.equal(typeof event.floor_id, "number");
});

function compact(tag) {
  return {
    tag_id: tag.tag_id,
    floor_id: tag.floor_id,
    x_m: tag.x_m,
    y_m: tag.y_m,
    accuracy_m: tag.accuracy_m,
    confidence: tag.confidence,
    zone_id: tag.zone_id,
    status: tag.status
  };
}
