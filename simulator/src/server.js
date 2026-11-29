import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { SchoolGraph } from "./graph.js";
import { SimulationEngine } from "./engine.js";
import { SimulationClock } from "./clock.js";

const configUrl = new URL("../config/school-map.json", import.meta.url);

export async function createSimulatorServer(options = {}) {
  const config = JSON.parse(await readFile(configUrl, "utf8"));
  const graph = new SchoolGraph(config);
  const engine = new SimulationEngine({
    graph,
    seed: options.seed ?? process.env.SIMULATION_SEED ?? 42
  });
  const clock = new SimulationClock(engine, {
    speed: options.speed ?? Number(process.env.SIMULATION_SPEED ?? 1),
    realMillisecondsPerVirtualMinute:
      options.realMillisecondsPerVirtualMinute ??
      Number(process.env.REAL_MS_PER_VIRTUAL_MINUTE ?? 1000)
  });

  const server = createServer(async (request, response) => {
    setCorsHeaders(response);
    if (request.method === "OPTIONS") return sendEmpty(response, 204);

    const url = new URL(request.url, "http://localhost");
    try {
      if (request.method === "GET" && url.pathname === "/health") {
        return sendJson(response, 200, { status: "ok" });
      }
      if (request.method === "GET" && url.pathname === "/api/v1/tags") {
        return sendJson(response, 200, engine.snapshot());
      }
      if (request.method === "GET" && url.pathname === "/api/v1/simulation") {
        return sendJson(response, 200, clock.state());
      }
      if (request.method === "POST" && url.pathname === "/api/v1/simulation/start") {
        clock.start();
        return sendJson(response, 200, clock.state());
      }
      if (request.method === "POST" && url.pathname === "/api/v1/simulation/pause") {
        clock.pause();
        return sendJson(response, 200, clock.state());
      }
      if (request.method === "POST" && url.pathname === "/api/v1/simulation/step") {
        return sendJson(response, 200, engine.tick());
      }
      if (request.method === "POST" && url.pathname === "/api/v1/simulation/reset") {
        clock.pause();
        return sendJson(response, 200, engine.reset());
      }
      if (request.method === "POST" && url.pathname === "/api/v1/simulation/speed") {
        const body = await readJson(request);
        clock.setSpeed(body.speed);
        return sendJson(response, 200, clock.state());
      }
      return sendJson(response, 404, { error: "Not found" });
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }
  });

  const webSockets = new WebSocketServer({ server, path: "/ws/v1/tags" });
  webSockets.on("connection", (socket) => {
    socket.send(JSON.stringify(engine.snapshot()));
  });

  const broadcast = (snapshot) => {
    const payload = JSON.stringify(snapshot);
    for (const client of webSockets.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(payload);
    }
  };
  engine.on("snapshot", broadcast);

  return {
    server,
    engine,
    clock,
    webSockets,
    async close() {
      clock.pause();
      for (const client of webSockets.clients) client.terminate();
      await new Promise((resolve) => webSockets.close(resolve));
      if (server.listening) await new Promise((resolve) => server.close(resolve));
    }
  };
}
function sendJson(response, status, value) {
  const payload = JSON.stringify(value);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload)
  });
  response.end(payload);
}

function sendEmpty(response, status) {
  response.writeHead(status);
  response.end();
}

function setCorsHeaders(response) {
  response.setHeader("access-control-allow-origin", "*");
  response.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  response.setHeader("access-control-allow-headers", "content-type");
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const port = Number(process.env.PORT ?? 8080);
  const simulator = await createSimulatorServer();
  simulator.server.listen(port, () => {
    simulator.clock.start();
    console.log(`Tag simulator: http://localhost:${port}`);
    console.log(`WebSocket: ws://localhost:${port}/ws/v1/tags`);
  });
}
