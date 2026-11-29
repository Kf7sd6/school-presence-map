import test from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { createSimulatorServer } from "../src/server.js";

test("serves REST snapshots and WebSocket updates", async (t) => {
  const simulator = await createSimulatorServer();
  simulator.server.listen(0, "127.0.0.1");
  await new Promise((resolve) => simulator.server.once("listening", resolve));
  t.after(() => simulator.close());

  const { port } = simulator.server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/tags`);
  const snapshot = await response.json();
  assert.equal(response.status, 200);
  assert.equal(snapshot.tags.length, 48);

  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/v1/tags`);
  const firstMessage = await new Promise((resolve, reject) => {
    socket.once("message", (data) => resolve(JSON.parse(data.toString())));
    socket.once("error", reject);
  });
  assert.equal(firstMessage.type, "location.snapshot");
  assert.equal(firstMessage.tags.length, 48);
  socket.close();
});
