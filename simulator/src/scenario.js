const GROUPS = [
  { from: "C101", to: "C201", count: 8, readyAt: 1 },
  { from: "C101", to: "V0", count: 4, readyAt: 2 },
  { from: "C102", to: "R1", count: 6, readyAt: 1 },
  { from: "C102", to: "C202", count: 6, readyAt: 2 },
  { from: "C201", to: "C101", count: 8, readyAt: 1 },
  { from: "C202", to: "R2", count: 6, readyAt: 1 },
  { from: "C202", to: "C102", count: 6, readyAt: 2 },
  { from: "C201", to: "C201", count: 4, readyAt: 0 }
];

export function buildBreakScenario(graph, random) {
  const tags = [];
  let number = 1;

  for (const group of GROUPS) {
    for (let i = 0; i < group.count; i += 1) {
      const id = `A-${String(number).padStart(3, "0")}`;
      const route = graph.shortestPath(group.from, group.to);
      tags.push({
        id,
        route,
        routeIndex: 0,
        progress: 0,
        readyAtMinute: group.readyAt + Math.floor(random() * 2),
        accuracyM: Number((0.8 + random() * 1.2).toFixed(2)),
        confidence: Number((0.82 + random() * 0.16).toFixed(2)),
        status: route.length === 1 ? "arrived" : "scheduled"
      });
      number += 1;
    }
  }

  return tags;
}
