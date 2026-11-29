export class SchoolGraph {
  constructor(config) {
    this.config = config;
    this.zones = config.zones;
    this.edges = config.edges;
    this.adjacency = new Map(Object.keys(this.zones).map((id) => [id, []]));

    for (const edge of this.edges) {
      this.#assertZone(edge.a);
      this.#assertZone(edge.b);
      this.adjacency.get(edge.a).push({ zoneId: edge.b, edge });
      this.adjacency.get(edge.b).push({ zoneId: edge.a, edge });
    }
  }

  shortestPath(from, to) {
    this.#assertZone(from);
    this.#assertZone(to);
    if (from === to) return [from];

    const queue = [from];
    const previous = new Map([[from, null]]);

    while (queue.length > 0) {
      const current = queue.shift();
      for (const { zoneId } of this.adjacency.get(current)) {
        if (previous.has(zoneId)) continue;
        previous.set(zoneId, current);
        if (zoneId === to) return this.#restorePath(previous, to);
        queue.push(zoneId);
      }
    }

    throw new Error(`No route from ${from} to ${to}`);
  }

  edgeBetween(a, b) {
    const item = this.adjacency.get(a)?.find(({ zoneId }) => zoneId === b);
    if (!item) throw new Error(`Zones ${a} and ${b} are not connected`);
    return item.edge;
  }

  edgeKey(a, b) {
    return [a, b].sort().join("::");
  }

  #restorePath(previous, to) {
    const path = [];
    for (let cursor = to; cursor !== null; cursor = previous.get(cursor)) {
      path.push(cursor);
    }
    return path.reverse();
  }

  #assertZone(zoneId) {
    if (!this.zones[zoneId]) throw new Error(`Unknown zone: ${zoneId}`);
  }
}
