import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SchoolGraph } from "../src/graph.js";

const config = JSON.parse(
  await readFile(new URL("../config/school-map.json", import.meta.url), "utf8")
);

test("finds a route between floors through the staircase", () => {
  const graph = new SchoolGraph(config);
  assert.deepEqual(graph.shortestPath("C101", "C201"), ["C101", "R1", "S12", "R2", "C201"]);
});

test("rejects an unknown zone", () => {
  const graph = new SchoolGraph(config);
  assert.throws(() => graph.shortestPath("C101", "UNKNOWN"), /Unknown zone/);
});
