import { EventEmitter } from "node:events";
import { createRandom } from "./random.js";
import { buildBreakScenario } from "./scenario.js";

const DEFAULT_START_TIME = "2026-01-01T08:00:00.000Z";

export class SimulationEngine extends EventEmitter {
  constructor({ graph, seed = 42, startTime = DEFAULT_START_TIME } = {}) {
    super();
    if (!graph) throw new Error("graph is required");
    this.graph = graph;
    this.seed = Number(seed);
    this.startTime = new Date(startTime);
    this.reset();
  }

  reset() {
    this.minute = 0;
    this.sequence = 0;
    this.tags = buildBreakScenario(this.graph, createRandom(this.seed));
    const snapshot = this.snapshot();
    this.emit("snapshot", snapshot);
    return snapshot;
  }

  tick() {
    this.minute += 1;
    const admitted = new Map();

    for (const tag of this.tags) {
      if (tag.status === "arrived") continue;
      if (this.minute < tag.readyAtMinute) {
        tag.status = "scheduled";
        continue;
      }

      const from = tag.route[tag.routeIndex];
      const to = tag.route[tag.routeIndex + 1];
      if (!to) {
        tag.status = "arrived";
        continue;
      }

      const edge = this.graph.edgeBetween(from, to);
      const key = this.graph.edgeKey(from, to);

      if (tag.progress === 0) {
        const used = admitted.get(key) ?? 0;
        if (used >= edge.capacity_per_tick) {
          tag.status = "waiting";
          continue;
        }
        admitted.set(key, used + 1);
      }

      tag.status = "moving";
      tag.progress += 1 / edge.travel_time_minutes;

      if (tag.progress >= 1) {
        tag.routeIndex += 1;
        tag.progress = 0;
        tag.status = tag.routeIndex === tag.route.length - 1 ? "arrived" : "waiting";
      }
    }

    this.sequence += 1;
    const snapshot = this.snapshot();
    this.emit("snapshot", snapshot);
    return snapshot;
  }

  snapshot() {
    const capturedAt = new Date(this.startTime.getTime() + this.minute * 60_000).toISOString();
    return {
      type: "location.snapshot",
      sequence: this.sequence,
      simulation_minute: this.minute,
      captured_at: capturedAt,
      source: "simulation",
      tags: this.tags.map((tag) => this.#locationEvent(tag, capturedAt))
    };
  }

  state() {
    const counts = { scheduled: 0, waiting: 0, moving: 0, arrived: 0 };
    for (const tag of this.tags) counts[tag.status] += 1;
    return {
      running: false,
      seed: this.seed,
      simulation_minute: this.minute,
      sequence: this.sequence,
      tag_count: this.tags.length,
      status_counts: counts
    };
  }

  #locationEvent(tag, capturedAt) {
    const fromId = tag.route[tag.routeIndex];
    const toId = tag.route[tag.routeIndex + 1] ?? fromId;
    const from = this.graph.zones[fromId];
    const to = this.graph.zones[toId];
    const progress = tag.progress;
    const zoneId = progress >= 0.5 ? toId : fromId;
    const floorId = this.#floorFor(from, to, progress);

    return {
      // Stable within a run, so reconnecting clients can safely deduplicate a snapshot.
      event_id: `simulation:${this.seed}:${this.sequence}:${tag.id}`,
      tag_id: tag.id,
      captured_at: capturedAt,
      received_at: new Date().toISOString(),
      building_id: this.graph.config.building_id,
      floor_id: floorId,
      x_m: Number((from.x_m + (to.x_m - from.x_m) * progress).toFixed(2)),
      y_m: Number((from.y_m + (to.y_m - from.y_m) * progress).toFixed(2)),
      accuracy_m: tag.accuracyM,
      confidence: tag.confidence,
      source: "simulation",
      sequence: this.sequence,
      map_version: this.graph.config.map_version,
      zone_id: zoneId,
      status: tag.status
    };
  }

  #floorFor(from, to, progress) {
    if (from.floor_id !== null && to.floor_id !== null) {
      return progress < 0.5 ? from.floor_id : to.floor_id;
    }
    if (from.floor_id !== null) return from.floor_id;
    if (to.floor_id !== null) return to.floor_id;
    return 1;
  }
}
