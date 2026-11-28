const SVGNS = "http://www.w3.org/2000/svg";

const ZONES = {
  V0: { name: "Вестибюль", short: "Вестибюль", floor: 1, area: 30, k: 100, basis: "0,3 м²/чел · СП 251, п. 7.2.15.1" },
  R1: { name: "Рекреация, 1 этаж", short: "Рекреация", floor: 1, area: 24, k: 40, basis: "0,6 м²/чел · коридор, СП 251, п. 7.2.14.3" },
  C101: { name: "Кабинет 101", short: "Кабинет", floor: 1, area: 45, k: 18, basis: "2,5 м²/чел · СП 2.4.2.4283-26, п. 27" },
  C102: { name: "Кабинет 102", short: "Кабинет", floor: 1, area: 45, k: 18, basis: "2,5 м²/чел · СП 2.4.2.4283-26, п. 27" },
  S12: { name: "Лестница", short: "Лестница", floor: 0, area: 18, k: 15, basis: "0,84 чел/м² · подъём М0-1, приказ МЧС № 1140", danger: true },
  R2: { name: "Рекреация, 2 этаж", short: "Рекреация", floor: 2, area: 60, k: 30, basis: "2 м²/чел · зальная, СП 251, п. 7.2.14.2" },
  C201: { name: "Кабинет 201", short: "Кабинет", floor: 2, area: 45, k: 18, basis: "2,5 м²/чел · СП 2.4.2.4283-26, п. 27" },
  C202: { name: "Кабинет 202", short: "Кабинет", floor: 2, area: 45, k: 18, basis: "2,5 м²/чел · СП 2.4.2.4283-26, п. 27" },
};

const ORDER = ["V0", "R1", "C101", "C102", "S12", "R2", "C201", "C202"];

const FLOORS = {
  1: {
    title: "1 этаж",
    caption: "V0 · R1 · C101 · C102",
    view: "0 0 600 332",
    rooms: {
      V0: { x: 24, y: 28, w: 150, h: 118 },
      R1: { x: 174, y: 28, w: 298, h: 118 },
      C101: { x: 24, y: 146, w: 224, h: 154 },
      C102: { x: 248, y: 146, w: 224, h: 154 },
      S12: { x: 472, y: 28, w: 104, h: 272 },
    },
    doors: [
      { x: 168, y: 58, w: 12, h: 36 },
      { x: 200, y: 140, w: 40, h: 12 },
      { x: 340, y: 140, w: 40, h: 12 },
      { x: 466, y: 56, w: 12, h: 40 },
    ],
    stair: "вверх",
  },
  2: {
    title: "2 этаж",
    caption: "R2 · C201 · C202",
    view: "0 0 600 332",
    rooms: {
      R2: { x: 24, y: 28, w: 448, h: 118 },
      C201: { x: 24, y: 146, w: 224, h: 154 },
      C202: { x: 248, y: 146, w: 224, h: 154 },
      S12: { x: 472, y: 28, w: 104, h: 272 },
    },
    doors: [
      { x: 80, y: 140, w: 42, h: 12 },
      { x: 330, y: 140, w: 42, h: 12 },
      { x: 466, y: 58, w: 12, h: 40 },
    ],
    stair: "вниз",
  },
};

const EDGES = [
  { a: "V0", b: "R1", cap: 4 },
  { a: "R1", b: "C101", cap: 4 },
  { a: "R1", b: "C102", cap: 4 },
  { a: "R1", b: "S12", cap: 2 },
  { a: "S12", b: "R2", cap: 2 },
  { a: "R2", b: "C201", cap: 4 },
  { a: "R2", b: "C202", cap: 4 },
];

const ADJ = {};
for (const id of ORDER) ADJ[id] = [];
for (const e of EDGES) {
  ADJ[e.a].push(e.b);
  ADJ[e.b].push(e.a);
}

const ENTRANCE = {
  "V0>R1": { nx: 0.05, ny: 0.42 },
  "R1>V0": { nx: 0.93, ny: 0.18 },
  "C101>R1": { nx: 0.22, ny: 0.9 },
  "R1>C101": { nx: 0.28, ny: 0.1 },
  "C102>R1": { nx: 0.55, ny: 0.9 },
  "R1>C102": { nx: 0.55, ny: 0.1 },
  "R1>S12": { nx: 0.1, ny: 0.22 },
  "S12>R1": { nx: 0.9, ny: 0.22 },
  "S12>R2": { nx: 0.08, ny: 0.28 },
  "R2>S12": { nx: 0.96, ny: 0.32 },
  "C201>R2": { nx: 0.2, ny: 0.9 },
  "R2>C201": { nx: 0.18, ny: 0.1 },
  "C202>R2": { nx: 0.62, ny: 0.9 },
  "R2>C202": { nx: 0.55, ny: 0.1 },
};

const GPOS = {
  C101: [78, 28],
  C201: [230, 28],
  V0: [28, 78],
  R1: [112, 78],
  S12: [176, 78],
  R2: [230, 78],
  C102: [78, 128],
  C202: [230, 128],
};

const SCENARIOS = {
  lesson: {
    title: "Урок",
    build() {
      return seats([
        ["C101", 15],
        ["C102", 15],
        ["C201", 15],
        ["C202", 3],
      ]);
    },
  },
  break: {
    title: "Перемена",
    build() {
      const people = [];
      let n = 1;
      const go = (from, rest, ready) => {
        people.push(makePerson(nextId(n++), [from, ...rest], ready));
      };
      for (let i = 0; i < 10; i++) go("C101", ["R1", "S12", "R2", "C201"], 6 + (i % 5));
      for (let i = 0; i < 2; i++) go("C101", ["R1", "V0"], 7);
      for (let i = 0; i < 8; i++) go("C102", ["R1"], 6 + (i % 4));
      for (let i = 0; i < 4; i++) go("C102", ["R1", "V0"], 8);
      for (let i = 0; i < 10; i++) go("C201", ["R2", "S12", "R1", "C101"], 6 + (i % 5));
      for (let i = 0; i < 2; i++) people.push(makePerson(nextId(n++), ["C201"], Infinity));
      for (let i = 0; i < 8; i++) go("C202", ["R2", "C201"], 6 + (i % 4));
      for (let i = 0; i < 4; i++) go("C202", ["R2"], 9);
      return people;
    },
  },
  crush: {
    title: "Встречные потоки",
    build() {
      const people = [];
      let n = 1;
      const go = (from, rest, ready) => {
        people.push(makePerson(nextId(n++), [from, ...rest], ready));
      };
      for (let i = 0; i < 12; i++) go("C101", ["R1", "S12", "R2", "C201"], 4 + (i % 3));
      for (let i = 0; i < 12; i++) go("C201", ["R2", "S12", "R1", "C101"], 4 + (i % 3));
      for (let i = 0; i < 12; i++) go("C102", ["R1"], 5);
      for (let i = 0; i < 12; i++) go("C202", ["R2"], 5);
      return people;
    },
  },
};

const T_MAX = 80;
const SPEEDS = [1, 4, 10];

let scenarioId = "break";
let people = [];
let t = 0;
let running = false;
let speed = 4;
let selectedId = null;
let selectedZone = null;
let query = "";
let uiDirty = true;
let acc = 0;
let lastFrame = 0;

const sim = {
  turn: {},
  flows: {},
  peak: {},
  waitingIn: {},
};

const plansEl = document.getElementById("plans");
const rosterEl = document.getElementById("roster");
const detailEl = document.getElementById("detail");
const alertsEl = document.getElementById("alerts");
const statsEl = document.getElementById("stats");
const asideEl = document.getElementById("aside");

function nextId(n) {
  return `A-${String(n).padStart(3, "0")}`;
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function anchorNorm(id) {
  const h = hash(id);
  return {
    nx: 0.16 + ((h % 1000) / 1000) * 0.68,
    ny: 0.2 + (((h >>> 10) % 1000) / 1000) * 0.62,
  };
}

function makePerson(id, route, readyAt) {
  const a = anchorNorm(id);
  return {
    id,
    route,
    routeIndex: 0,
    zone: route[0],
    readyAt: route.length > 1 ? readyAt : Infinity,
    history: [{ zone: route[0], t: 0 }],
    waiting: false,
    nx: a.nx,
    ny: a.ny,
    tnx: a.nx,
    tny: a.ny,
  };
}

function seats(pairs) {
  const list = [];
  let n = 1;
  for (const [zone, count] of pairs) {
    for (let i = 0; i < count; i++) list.push(makePerson(nextId(n++), [zone], Infinity));
  }
  return list;
}

function dwell(zone) {
  if (zone === "S12") return 9;
  if (zone === "R1" || zone === "R2" || zone === "V0") return 3;
  return 2;
}

function counts() {
  const c = {};
  for (const id of ORDER) c[id] = 0;
  for (const p of people) c[p.zone] += 1;
  return c;
}

function zoneState(n, k) {
  if (n <= 0) return "empty";
  const u = n / k;
  if (u < 0.8) return "ok";
  if (u <= 1) return "warn";
  return "over";
}

function stateLabel(state) {
  if (state === "empty") return "Пустая зона";
  if (state === "ok") return "Обычная загрузка";
  if (state === "warn") return "Близко к порогу";
  return "Превышение порога";
}

function clock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function loadScenario(id, autoplay) {
  scenarioId = id;
  people = SCENARIOS[id].build();
  t = 0;
  acc = 0;
  sim.turn = {};
  sim.flows = {};
  sim.peak = {};
  sim.waitingIn = {};
  for (const z of ORDER) sim.peak[z] = 0;
  notePeaks();
  selectedId = null;
  selectedZone = null;
  running = Boolean(autoplay);
  uiDirty = true;
  buildDots();
}

function notePeaks() {
  const c = counts();
  for (const z of ORDER) sim.peak[z] = Math.max(sim.peak[z] || 0, c[z]);
}

function step() {
  if (t >= T_MAX) {
    running = false;
    return;
  }
  t += 1;
  for (const p of people) p.waiting = false;

  const requests = [];
  for (const p of people) {
    if (p.routeIndex >= p.route.length - 1) continue;
    if (t < p.readyAt) continue;
    requests.push(p);
  }

  const admitted = new Set();
  const flows = {};

  const take = (list, cap, from, to) => {
    const n = Math.min(cap, list.length);
    for (let i = 0; i < n; i++) {
      const p = list[i];
      admitted.add(p);
      p.zone = to;
      p.routeIndex += 1;
      const done = p.routeIndex >= p.route.length - 1;
      p.readyAt = done ? Infinity : t + dwell(to);
      p.history.push({ zone: to, t });
      const door = ENTRANCE[`${from}>${to}`];
      if (door) {
        p.nx = door.nx;
        p.ny = door.ny;
      }
      const a = anchorNorm(p.id);
      p.tnx = a.nx;
      p.tny = a.ny;
      const key = `${from}→${to}`;
      flows[key] = (flows[key] || 0) + 1;
    }
  };

  for (const edge of EDGES) {
    const forward = requests
      .filter((p) => !admitted.has(p) && p.zone === edge.a && p.route[p.routeIndex + 1] === edge.b)
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    const back = requests
      .filter((p) => !admitted.has(p) && p.zone === edge.b && p.route[p.routeIndex + 1] === edge.a)
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    let fCap = 0;
    let bCap = 0;
    const key = `${edge.a}|${edge.b}`;
    if (forward.length && back.length) {
      if ((sim.turn[key] || 0) % 2 === 0) fCap = edge.cap;
      else bCap = edge.cap;
      sim.turn[key] = (sim.turn[key] || 0) + 1;
    } else if (forward.length) fCap = edge.cap;
    else bCap = edge.cap;
    take(forward, fCap, edge.a, edge.b);
    take(back, bCap, edge.b, edge.a);
  }

  const waitingIn = {};
  for (const z of ORDER) waitingIn[z] = 0;
  for (const p of requests) {
    if (!admitted.has(p)) {
      p.waiting = true;
      waitingIn[p.zone] += 1;
    }
  }
  sim.waitingIn = waitingIn;
  sim.flows = flows;
  notePeaks();
  if (t >= T_MAX) running = false;
  uiDirty = true;
  buildDots();
}

function svgEl(name, attrs, parent) {
  const node = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

function buildPlans() {
  plansEl.innerHTML = "";
  for (const floor of [1, 2]) {
    const spec = FLOORS[floor];
    const card = document.createElement("article");
    card.className = "floor-card";
    card.innerHTML = `<div class="floor-head"><h2>${spec.title}</h2><p>${spec.caption}</p></div>`;
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    const svg = svgEl("svg", { viewBox: spec.view, id: `floor-${floor}`, role: "img" }, sheet);
    svg.setAttribute("aria-label", `План, ${spec.title}`);
    const defs = svgEl("defs", {}, svg);
    const pat = svgEl("pattern", {
      id: `hatch-${floor}`,
      patternUnits: "userSpaceOnUse",
      width: "8",
      height: "8",
    }, defs);
    svgEl("path", { d: "M0 8 L8 0", stroke: "#b7ab9c", "stroke-width": "1.2" }, pat);

    for (const [id, rect] of Object.entries(spec.rooms)) {
      svgEl("rect", {
        "data-zone": id,
        class: "zone",
        x: rect.x,
        y: rect.y,
        width: rect.w,
        height: rect.h,
        rx: "2",
      }, svg);
    }
    for (const d of spec.doors) {
      svgEl("rect", {
        x: d.x, y: d.y, width: d.w, height: d.h, fill: "#fffdf9", "pointer-events": "none",
      }, svg);
    }
    const stair = spec.rooms.S12;
    const hatch = svgEl("rect", {
      x: stair.x + 8,
      y: stair.y + 46,
      width: stair.w - 16,
      height: stair.h - 78,
      fill: `url(#hatch-${floor})`,
      class: "hatch",
    }, svg);
    hatch.style.opacity = "0.55";
    for (let i = 0; i < 8; i++) {
      const y = stair.y + 58 + i * 18;
      svgEl("line", {
        x1: stair.x + 18,
        x2: stair.x + stair.w - 18,
        y1: y,
        y2: y,
        stroke: "#8d8376",
        "stroke-width": "1.2",
        class: "hatch",
      }, svg);
    }

    for (const [id, rect] of Object.entries(spec.rooms)) {
      const zone = ZONES[id];
      const narrow = rect.w < 160;
      svgEl("text", { class: "zid", x: rect.x + 10, y: rect.y + 22 }, svg).textContent = id;
      const count = svgEl("text", {
        class: "zcount",
        x: narrow ? rect.x + 10 : rect.x + rect.w - 10,
        y: narrow ? rect.y + 40 : rect.y + 22,
        "text-anchor": narrow ? "start" : "end",
        "data-count": id,
      }, svg);
      count.textContent = "0";
      const sub = id === "S12" ? spec.stair : `${zone.short}, ${zone.area} м²`;
      svgEl("text", { class: "zname", x: rect.x + 10, y: rect.y + (narrow ? 58 : 42) }, svg).textContent = sub;
      if (id === "S12") {
        svgEl("text", { class: "zsub", x: rect.x + 10, y: rect.y + rect.h - 12 }, svg).textContent = "опасное место";
      }
    }

    const peopleLayer = svgEl("g", { id: `people-${floor}` }, svg);
    sheet.appendChild(svg);
    card.appendChild(sheet);
    plansEl.appendChild(card);
    svg.addEventListener("click", onPlanClick);
    peopleLayer.dataset.floor = String(floor);
  }
}

function onPlanClick(event) {
  const person = event.target.closest("[data-person]");
  if (person) {
    selectPerson(person.dataset.person);
    return;
  }
  const zone = event.target.closest("[data-zone]");
  if (zone) selectZone(zone.dataset.zone);
}

function floorsOf(zone) {
  return zone === "S12" ? [1, 2] : [ZONES[zone].floor];
}

function buildDots() {
  for (const floor of [1, 2]) {
    const layer = document.getElementById(`people-${floor}`);
    layer.innerHTML = "";
  }
  for (const p of people) {
    for (const floor of floorsOf(p.zone)) {
      const layer = document.getElementById(`people-${floor}`);
      const g = svgEl("g", { "data-person": p.id, "data-floor": String(floor) }, layer);
      svgEl("circle", { class: "tag", r: "7", cx: "0", cy: "0" }, g);
      const title = svgEl("title", {}, g);
      title.textContent = p.id;
    }
  }
}

function renderDots() {
  const c = counts();
  for (const floor of [1, 2]) {
    const svg = document.getElementById(`floor-${floor}`);
    const focus = selectedId
      ? people.find((p) => p.id === selectedId)?.zone
      : selectedZone;
    for (const id of Object.keys(FLOORS[floor].rooms)) {
      const rect = svg.querySelector(`rect[data-zone="${id}"]`);
      const state = zoneState(c[id], ZONES[id].k);
      rect.setAttribute("class", `zone ${state}${focus === id ? " focus" : ""}`);
      const label = svg.querySelector(`[data-count="${id}"]`);
      label.textContent = `${c[id]}/${ZONES[id].k}`;
    }
  }

  for (const p of people) {
    for (const floor of [1, 2]) {
      const layer = document.getElementById(`people-${floor}`);
      const g = layer.querySelector(`[data-person="${p.id}"]`);
      if (!g) continue;
      const show = floorsOf(p.zone).includes(floor);
      g.style.display = show ? "" : "none";
      if (!show) continue;
      const rect = FLOORS[floor].rooms[p.zone];
      const padX = 14;
      const padTop = rect.w < 160 ? 72 : 52;
      const padBot = p.zone === "S12" ? 28 : 12;
      const x = rect.x + padX + p.nx * (rect.w - padX * 2);
      const y = rect.y + padTop + p.ny * (rect.h - padTop - padBot);
      const circle = g.querySelector("circle");
      circle.setAttribute("cx", x.toFixed(1));
      circle.setAttribute("cy", y.toFixed(1));
      const selected = p.id === selectedId;
      circle.setAttribute("r", selected ? "9" : "6.5");
      circle.setAttribute("fill", selected ? "#0f6e73" : "#1c1915");
      circle.setAttribute("class", `tag${selected ? " sel" : ""}${p.waiting ? " wait" : ""}`);
    }
  }
}

function renderGraph(c) {
  const wrap = document.getElementById("graphWrap");
  const focus = selectedId ? people.find((p) => p.id === selectedId)?.zone : selectedZone;
  const lines = EDGES.map((e) => {
    const [x1, y1] = GPOS[e.a];
    const [x2, y2] = GPOS[e.b];
    return `<line class="gedge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"></line>`;
  }).join("");
  const nodes = ORDER.map((id) => {
    const [x, y] = GPOS[id];
    const state = zoneState(c[id], ZONES[id].k);
    const fill = state === "empty" ? "#f3efe8" : state === "ok" ? "#d5ebe3" : state === "warn" ? "#f3dd9a" : "#f0b2a8";
    const stroke = focus === id ? "#0f6e73" : "#2a241e";
    const width = focus === id ? 3 : 1.4;
    return `<rect class="gnode" x="${x - 26}" y="${y - 14}" width="52" height="28" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${width}" data-zone="${id}"></rect>
      <text class="gtext" x="${x}" y="${y + 4}">${id}</text>`;
  }).join("");
  wrap.innerHTML = `<h3>Граф зон</h3><svg viewBox="0 0 290 156">${lines}${nodes}</svg>`;
}

function renderRoster(c) {
  const q = query.trim().toLowerCase();
  let html = "";
  for (const id of ORDER) {
    const list = people.filter((p) => {
      if (p.zone !== id) return false;
      if (!q) return true;
      return p.id.toLowerCase().includes(q) || ZONES[id].name.toLowerCase().includes(q);
    });
    if (!list.length) continue;
    const state = zoneState(c[id], ZONES[id].k);
    html += `<button type="button" class="group-h" data-zone="${id}"><span>${esc(ZONES[id].name)}</span><span>${c[id]}/${ZONES[id].k}</span></button>`;
    for (const p of list) {
      const mark = p.waiting ? "<small>ждёт</small>" : `<span>${esc(stateLabel(state))}</span>`;
      html += `<button type="button" class="person${p.id === selectedId ? " on" : ""}${p.waiting ? " wait" : ""}" data-id="${p.id}"><b>${esc(p.id)}</b>${mark}</button>`;
    }
  }
  if (!html) html = `<p class="meta">Никого не найдено.</p>`;
  rosterEl.innerHTML = html;
}

function rssiRows(person) {
  const rows = ORDER.map((id) => {
    const noise = ((hash(person.id + id) + t * 13) % 7) - 3;
    let value = -99 + (noise % 3);
    if (id === person.zone) value = -62 + noise;
    else if (ADJ[person.zone].includes(id)) value = -84 + noise;
    return { id, value };
  });
  rows.sort((a, b) => b.value - a.value);
  return rows.slice(0, 4).map((r) => {
    const here = r.id === person.zone;
    return `<tr class="${here ? "here" : ""}"><td>${esc(r.id)} · ${esc(ZONES[r.id].short)}</td><td class="num">${r.value} дБм</td></tr>`;
  }).join("");
}

function renderDetail(c) {
  if (selectedId) {
    const p = people.find((x) => x.id === selectedId);
    if (!p) {
      detailEl.innerHTML = "";
      return;
    }
    const zone = ZONES[p.zone];
    const n = c[p.zone];
    const state = zoneState(n, zone.k);
    const u = n / zone.k;
    const path = p.history.map((h) => `<li><time>${clock(h.t)}</time>${esc(ZONES[h.zone].name)}</li>`).join("");
    const next = p.route[p.routeIndex + 1];
    const motion = next
      ? (p.waiting ? `Ждёт проход в ${ZONES[next].name}. Пока ждёт, числится здесь.` : `Дальше по маршруту: ${ZONES[next].name}.`)
      : "Маршрут завершён, человек остаётся в этой зоне.";
    detailEl.innerHTML = `
      <p class="card-title">Человек</p>
      <p class="who">${esc(p.id)}</p>
      <p class="where">${esc(zone.name)}</p>
      <span class="pill ${state}">${esc(stateLabel(state))}</span>
      <p class="meta">${esc(motion)} Загрузка зоны ${n}/${zone.k} · ${Math.round(u * 100)}%.</p>
      <p class="card-title">Какой приёмник слышит метку</p>
      <table class="rssi"><thead><tr><th>Помещение</th><th></th></tr></thead><tbody>${rssiRows(p)}</tbody></table>
      <p class="meta">Сильный сигнал назначает помещение. Соседние приёмники слышат метку слабее. Координату с точностью 2 м прототип не выдаёт.</p>
      <p class="card-title">Где был</p>
      <ul class="timeline">${path}</ul>`;
    return;
  }

  if (selectedZone) {
    const zone = ZONES[selectedZone];
    const n = c[selectedZone];
    const state = zoneState(n, zone.k);
    const over = Math.max(0, n - zone.k);
    const density = (n / zone.area).toFixed(2).replace(".", ",");
    const inside = people.filter((p) => p.zone === selectedZone);
    const buttons = inside.map((p) => `<button type="button" class="person" data-id="${p.id}"><b>${esc(p.id)}</b><span>${p.waiting ? "ждёт" : "на месте"}</span></button>`).join("");
    detailEl.innerHTML = `
      <p class="card-title">Помещение</p>
      <p class="who">${esc(selectedZone)}</p>
      <p class="where">${esc(zone.name)}</p>
      <span class="pill ${state}">${esc(stateLabel(state))}</span>
      <div class="kv">
        <span>Сейчас</span><b>${n} чел.</b>
        <span>Порог K</span><b>${zone.k}</b>
        <span>Заполнение</span><b>${n === 0 ? "0" : (n / zone.k).toFixed(2).replace(".", ",")}</b>
        <span>Плотность</span><b>${density} чел/м²</b>
        <span>Превышение</span><b>${over}</b>
        <span>Ждут проход</span><b>${sim.waitingIn[selectedZone] || 0}</b>
        <span>Максимум за прогон</span><b>${sim.peak[selectedZone] || 0}</b>
        <span>Площадь</span><b>${zone.area} м²</b>
      </div>
      <p class="meta">${esc(zone.basis)}.${zone.danger ? " Опасное место: лестничный марш. Отдельных шахт коммуникаций на плане нет." : ""}</p>
      <div class="roster-inline">${buttons || `<p class="meta">В зоне никого.</p>`}</div>`;
    return;
  }

  detailEl.innerHTML = `
    <p class="card-title">Слежение</p>
    <p class="where">Выберите метку</p>
    <p class="meta">Нужен конкретный человек, а не только сумма по комнате. Нажмите точку на плане или строку в списке — откроется его помещение, маршрут и какой приёмник его слышит.</p>`;
}

function renderAlerts(c) {
  const blocks = [];
  const stair = c.S12;
  const sk = ZONES.S12.k;
  if (stair > sk) {
    blocks.push(`<div class="alert danger"><b>Опасное место.</b> Лестница S12: ${stair} чел. при пороге ${sk}. Превышение ${stair - sk}. Марш и места с коммуникациями в модели считаются опасными; на этом плане из них задана лестница.</div>`);
  } else if (stair >= sk * 0.8 && stair > 0) {
    blocks.push(`<div class="alert warn"><b>Лестница заполняется.</b> S12: ${stair} из ${sk}. Это опасное место модели.</div>`);
  } else if ((sim.peak.S12 || 0) > sk) {
    blocks.push(`<div class="alert warn"><b>Лестница уже переполнялась.</b> Сейчас ${stair} чел., максимум за прогон — ${sim.peak.S12} при пороге ${sk}.</div>`);
  } else {
    blocks.push(`<div class="alert quiet"><b>Лестница S12 — опасное место.</b> Сейчас ${stair} из ${sk}. Коммуникации на исходном плане отдельно не выделены, поэтому отмечен марш.</div>`);
  }

  const overs = ORDER.filter((id) => c[id] > ZONES[id].k);
  if (overs.length) {
    const text = overs.map((id) => `${ZONES[id].name}: ${c[id]} при пороге ${ZONES[id].k}`).join("; ");
    blocks.push(`<div class="alert danger"><b>Разделение потоков.</b> Порог превышен — ${esc(text)}. Людей сверх порога не ведут одним потоком.</div>`);
  }

  const waiting = Object.values(sim.waitingIn).reduce((s, n) => s + n, 0);
  if (waiting > 0) {
    blocks.push(`<div class="alert warn"><b>Очередь у прохода:</b> ${waiting} чел. Они ещё числятся в зоне, из которой выходят. Встречные направления пропускают по очереди.</div>`);
  }

  if (scenarioId === "break" && t < 6) {
    blocks.push(`<div class="alert quiet">До 6-й секунды люди в кабинетах. Затем начинается перемена: часть идёт на другой этаж, часть остаётся в рекреации.</div>`);
  }
  if (scenarioId === "lesson") {
    blocks.push(`<div class="alert quiet">Сценарий «Урок»: маршрутов нет, метки остаются в кабинетах. Три кабинета близко к порогу 18, кабинет 202 заполнен слабо.</div>`);
  }
  if (scenarioId === "crush" && t < 4) {
    blocks.push(`<div class="alert quiet">С 4-й секунды два класса идут друг другу навстречу через лестницу. Пропуск марша — 2 чел/с, направления чередуются.</div>`);
  }

  alertsEl.innerHTML = blocks.join("");
}

function renderStats(c) {
  const sum = ORDER.reduce((s, id) => s + c[id], 0);
  const ok = sum === people.length;
  const hot = (sim.peak.S12 || 0) > ZONES.S12.k;
  statsEl.innerHTML = `
    <div class="chip"><span>Время модели</span><strong>${clock(t)}</strong></div>
    <div class="chip"><span>Шаг</span><strong>1 с · ${speed}×</strong></div>
    <div class="chip"><span>Люди</span><strong>${sum}${ok ? "" : " !"}</strong></div>
    <div class="chip${hot ? " hot" : ""}"><span>Макс. на лестнице</span><strong>${sim.peak.S12 || 0} / ${ZONES.S12.k}</strong></div>
    <div class="chip"><span>Сценарий</span><strong>${esc(SCENARIOS[scenarioId].title)}</strong></div>`;

  document.getElementById("btnPlay").textContent = t >= T_MAX ? "Ещё раз" : running ? "Пауза" : "Пуск";
  document.querySelectorAll("#scenarios button").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.scenario === scenarioId ? "true" : "false");
  });
  document.querySelectorAll("#speeds button").forEach((btn) => {
    btn.setAttribute("aria-pressed", Number(btn.dataset.speed) === speed ? "true" : "false");
  });
}

function renderPanels() {
  const c = counts();
  renderRoster(c);
  renderDetail(c);
  renderAlerts(c);
  renderStats(c);
  renderGraph(c);
  renderDots();
}

function selectPerson(id) {
  selectedId = id;
  selectedZone = null;
  uiDirty = true;
}

function selectZone(id) {
  selectedZone = id;
  selectedId = null;
  uiDirty = true;
}

function frame(now) {
  if (!lastFrame) lastFrame = now;
  const dt = Math.min(100, now - lastFrame);
  lastFrame = now;
  if (running) {
    acc += dt * speed;
    let guard = 0;
    while (acc >= 1000 && running && guard < 40) {
      acc -= 1000;
      step();
      guard += 1;
    }
  }
  for (const p of people) {
    p.nx += (p.tnx - p.nx) * 0.2;
    p.ny += (p.tny - p.ny) * 0.2;
  }
  if (uiDirty) {
    renderPanels();
    uiDirty = false;
  } else {
    renderDots();
  }
  requestAnimationFrame(frame);
}

function wire() {
  const scenarios = document.getElementById("scenarios");
  for (const [id, spec] of Object.entries(SCENARIOS)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.scenario = id;
    btn.textContent = spec.title;
    btn.addEventListener("click", () => loadScenario(id, id !== "lesson"));
    scenarios.appendChild(btn);
  }
  const speeds = document.getElementById("speeds");
  for (const value of SPEEDS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.speed = String(value);
    btn.textContent = `${value}×`;
    btn.addEventListener("click", () => {
      speed = value;
      uiDirty = true;
    });
    speeds.appendChild(btn);
  }

  document.getElementById("btnPlay").addEventListener("click", () => {
    if (t >= T_MAX) {
      loadScenario(scenarioId, true);
      return;
    }
    running = !running;
    uiDirty = true;
  });
  document.getElementById("btnStep").addEventListener("click", () => {
    running = false;
    step();
  });
  document.getElementById("btnReset").addEventListener("click", () => loadScenario(scenarioId, false));
  document.getElementById("search").addEventListener("input", (event) => {
    query = event.target.value;
    uiDirty = true;
  });
  asideEl.addEventListener("click", (event) => {
    const person = event.target.closest("[data-id]");
    if (person) {
      selectPerson(person.dataset.id);
      return;
    }
    const zone = event.target.closest("[data-zone]");
    if (zone) selectZone(zone.dataset.zone);
  });
  document.getElementById("graphWrap").addEventListener("click", (event) => {
    const zone = event.target.closest("[data-zone]");
    if (zone) selectZone(zone.dataset.zone);
  });
  window.addEventListener("keydown", (event) => {
    if (event.target.matches("input, textarea")) return;
    if (event.code === "Space") {
      event.preventDefault();
      document.getElementById("btnPlay").click();
    }
  });

  const legend = document.getElementById("legend");
  legend.innerHTML = `
    <h3>Цвет зоны</h3>
    <div class="swatch"><i class="empty"></i><span>Пусто</span></div>
    <div class="swatch"><i class="ok"></i><span>Меньше 80% порога</span></div>
    <div class="swatch"><i class="warn"></i><span>От 80% до порога</span></div>
    <div class="swatch"><i class="over"></i><span>Выше порога</span></div>
    <div class="swatch"><i class="stair"></i><span>Лестница, опасное место</span></div>`;
}

buildPlans();
wire();
loadScenario("break", true);
renderPanels();
uiDirty = false;
requestAnimationFrame(frame);
