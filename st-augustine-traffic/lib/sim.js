// Microscopic traffic simulation for the Bridge of Lions area.
// Cars follow the Intelligent Driver Model (Treiber et al.) on lanes. Intersections are
// fixed-time signals, all-way stops, or yield-controlled minor legs. The bascule bridge
// runs a gate/raise/open/lower cycle driven by vessel requests and the opening rule.

import {
  MPH, NODES, ROADS, VIRTUAL, SIGNALS, PRIORITY, CROSSWALKS, OD, PROFILE, DAY_FACTOR,
  PED_PROFILE, BOAT_PROFILE, SEASONS, DOWNTOWN, ISLAND, MAINLAND_SCALE, WEST_BANK, EAST_BANK,
} from "./network.js";

export const DT = 0.5;
const YELLOW = 3.5, ALL_RED = 1.5;
const DAY = 86400;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash01(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function norm(arr) { const s = arr.reduce((a, b) => a + b, 0); return arr.map((x) => x / s); }
const PROF = { weekday: norm(PROFILE.weekday), weekend: norm(PROFILE.weekend) };

// Hourly value interpolated between hour midpoints.
export function hourly(arr, tod) {
  const h = ((tod / 3600) - 0.5 + 24) % 24;
  const i = Math.floor(h), f = h - i;
  return arr[i] * (1 - f) + arr[(i + 1) % 24] * f;
}

function interpX(poly, y) {
  for (let i = 0; i < poly.length - 1; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[i + 1];
    if ((y <= y1 && y >= y2) || (y >= y1 && y <= y2)) {
      const f = y1 === y2 ? 0 : (y - y1) / (y2 - y1);
      return x1 + (x2 - x1) * f;
    }
  }
  return poly[y > poly[0][1] ? 0 : poly.length - 1][0];
}
export function channelX(y) { return (interpX(WEST_BANK, y) + interpX(EAST_BANK, y)) / 2 + 20; }

class Heap {
  constructor() { this.a = []; }
  push(k, v) {
    const a = this.a; a.push([k, v]);
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

export function buildNetwork() {
  const nodes = {};
  for (const [id, [x, y, type, label]] of Object.entries(NODES)) {
    nodes[id] = { id, x, y, type, label, in: [], out: [], queue: [], stopQueue: [], lastRelease: -99, colors: null };
  }
  const links = [];
  const addLink = (from, to, opt, pts) => {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const link = {
      id: links.length, from, to, name: opt.name, lanes: opt.lanes || 1, vmax: (opt.mph || 25) * MPH,
      bridge: !!opt.bridge, pts, cum, len: cum[cum.length - 1], lane: [], cws: [], virtual: false,
      ewma: 0, stopped: 0, count: 0, cost: 0, speedSum: 0,
    };
    for (let l = 0; l < link.lanes; l++) link.lane.push([]);
    link.free = link.len / link.vmax;
    link.ewma = link.free;
    links.push(link);
    nodes[from].out.push(link);
    nodes[to].in.push(link);
    return link;
  };
  const roadLinks = {};
  for (const [a, b, opt] of ROADS) {
    const pts = [[nodes[a].x, nodes[a].y], ...(opt.shape || []), [nodes[b].x, nodes[b].y]];
    const f = addLink(a, b, opt, pts);
    const r = addLink(b, a, opt, pts.slice().reverse());
    f.reverse = r; r.reverse = f;
    roadLinks[a + ">" + b] = f; roadLinks[b + ">" + a] = r;
  }
  for (const v of VIRTUAL) {
    const link = { id: links.length, from: v.from, to: v.to, name: v.name, virtual: true, time: v.time, len: 0, lanes: 0, lane: [], cws: [], free: v.time, ewma: v.time, cost: v.time, stopped: 0, count: 0, speedSum: 0 };
    links.push(link); nodes[v.from].out.push(link); nodes[v.to].in.push(link);
  }
  // Headings for turn slowdowns.
  for (const l of links) {
    if (l.virtual) continue;
    const p = l.pts, n = p.length;
    l.hIn = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]);
    l.hOut = Math.atan2(p[n - 1][1] - p[n - 2][1], p[n - 1][0] - p[n - 2][0]);
  }
  // Signals.
  for (const [id, phases] of Object.entries(SIGNALS)) {
    const node = nodes[id];
    node.phases = phases.map((ph) => ({ g: ph.g, links: new Set(ph.from.map((f) => roadLinks[f + ">" + id].id)) }));
    node.offset = Math.floor(hash01(id.charCodeAt(0), id.charCodeAt(1) || 7) * 60);
  }
  for (const [id, majors] of Object.entries(PRIORITY)) {
    nodes[id].major = new Set(majors.map((f) => roadLinks[f + ">" + id].id));
  }
  const cws = CROSSWALKS.map((c, i) => {
    const f = roadLinks[c.a + ">" + c.b], r = f.reverse;
    const cw = { id: i, name: c.name, rate: c.rate, links: [f, r], posF: f.len * c.f, posR: r.len * (1 - c.f), state: "idle", waiting: 0, crossing: 0, t: 0, dur: 0, waitT: 0, crossed: 0 };
    f.cws.push({ cw, pos: cw.posF }); r.cws.push({ cw, pos: cw.posR });
    const [x, y] = pointAt(f, cw.posF);
    cw.x = x; cw.y = y; cw.ang = angleAt(f, cw.posF);
    return cw;
  });
  return { nodes, links, roadLinks, cws };
}

export function pointAt(link, s) {
  const { pts, cum } = link;
  if (s <= 0) return pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (s <= cum[i] || i === pts.length - 1) {
      const seg = cum[i] - cum[i - 1] || 1, f = Math.min(1, (s - cum[i - 1]) / seg);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
    }
  }
  return pts[pts.length - 1];
}
export function angleAt(link, s) {
  const { pts, cum } = link;
  for (let i = 1; i < pts.length; i++) {
    if (s <= cum[i] || i === pts.length - 1) return Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
  }
  return 0;
}

const VTYPES = {
  car: { len: 4.6, a: 1.8, b: 2.4, T: 1.15, s0: 2.0 },
  suv: { len: 5.2, a: 1.6, b: 2.3, T: 1.2, s0: 2.0 },
  truck: { len: 9.5, a: 0.8, b: 1.8, T: 1.6, s0: 2.5 },
  trolley: { len: 9.0, a: 0.8, b: 1.6, T: 1.6, s0: 2.5 },
};

for (const p of Object.values(VTYPES)) p.ab2 = 2 * Math.sqrt(p.a * p.b);

export const DEFAULTS = {
  seed: 7, day: "weekday", season: "lights", rule: "federal",
  demand: 1.0, boats: 1.0, peds: 1.0, liftScale: 1.0, startTod: 15.75 * 3600,
};

export class Sim {
  constructor(cfg = {}) {
    this.cfg = { ...DEFAULTS, ...cfg };
    const net = buildNetwork();
    Object.assign(this, net);
    this.bridgeLinks = this.links.filter((l) => l.bridge);
    this.zoneList = Object.values(this.nodes).filter((n) => n.type === "zone");
    this.signalList = Object.values(this.nodes).filter((n) => n.phases);
    this.t = this.cfg.startTod;
    this.step_ = 0;
    this.rngD = mulberry32(this.cfg.seed * 7919 + 1);
    this.rngB = mulberry32(this.cfg.seed * 104729 + 3);
    this.rngP = mulberry32(this.cfg.seed * 1299709 + 5);
    this.vehicles = new Set();
    this.virtualList = [];
    this.nextId = 1;
    this.boats = [];
    this.nextBoat = 1;
    this.odList = [];
    for (const [a, b, n0] of OD) {
      const n = ISLAND.has(a) || ISLAND.has(b) ? n0 : n0 * MAINLAND_SCALE;
      this.odList.push({ o: a, d: b, n }); this.odList.push({ o: b, d: a, n });
    }
    this.bridge = {
      state: "down", t: 0, roadOpen: true, leaf: 0, lastSlot: -1, forced: false, index: 0,
      current: null, log: [], boatsPassed: 0,
    };
    this.stats = this.freshStats();
    this.minute = null;
    this.nextCost = 0;
    this.updateCosts();
    this.updateSignals();
  }

  freshStats() {
    return {
      day: Math.floor(this.t / DAY), series: new Array(1440).fill(null), trips: 0, tripTime: 0, tripDelay: 0,
      bridgeTrips: 0, bridgeTripTime: 0, bridgeTripDelay: 0, eb: 0, wb: 0, entered: 0, teleports: 0,
      vehHours: new Array(24).fill(0), od: {}, deterred: 0, boatsTurnedAway: 0, pedCrossings: 0,
    };
  }

  get tod() { return ((this.t % DAY) + DAY) % DAY; }
  get dayKind() { return this.cfg.day === "weekday" ? "weekday" : "weekend"; }
  get season() { return SEASONS[this.cfg.season] || SEASONS.summer; }

  // ---------- demand ----------
  carFactor(tod, o, d) {
    const s = this.season, h = tod / 3600;
    let f = s.car;
    if (s.surge && h >= s.surge.from && h < s.surge.to && DOWNTOWN.has(d)) f *= s.surge.car;
    if (s.egress && h >= s.egress.from && h < s.egress.to && DOWNTOWN.has(o)) f *= s.egress.car;
    return f;
  }
  pedFactor(tod) {
    const s = this.season, h = tod / 3600;
    let f = s.ped * hourly(PED_PROFILE, tod) * this.cfg.peds;
    if (s.surge && h >= s.surge.from && h < s.surge.to) f *= s.surge.ped;
    return f;
  }

  generateDemand(dt) {
    const tod = this.tod;
    const share = hourly(PROF[this.dayKind], tod) * DAY_FACTOR[this.cfg.day] * this.cfg.demand;
    for (const od of this.odList) {
      const rate = (od.n * share * this.carFactor(tod, od.o, od.d)) / 3600;
      if (this.rngD() < rate * dt) {
        // Demand response: when the queue to get onto the street grid is long, some people
        // skip or postpone the trip.
        const q = this.nodes[od.o].queue.length;
        if (q > 25 && hash01(this.nextId, q) < Math.min(0.9, (q - 25) / 60)) { this.stats.deterred++; this.nextId++; continue; }
        this.spawn(od.o, od.d);
      }
    }
  }

  spawn(o, d) {
    const r = this.rngD(), r2 = this.rngD(), seed = Math.floor(this.rngD() * 1e9);
    const h = this.tod / 3600;
    let type = r < 0.6 ? "car" : r < 0.94 ? "suv" : "truck";
    const touristRoute = (DOWNTOWN.has(o) || DOWNTOWN.has(d) || o === "SMN" || d === "SMN") && !(o === "US1N" || o === "US1S" || d === "US1N" || d === "US1S");
    if (touristRoute && h >= 8.5 && h < 17 && r2 < 0.05) type = "trolley";
    const p = VTYPES[type];
    const veh = {
      id: this.nextId++, type, len: p.len, p, v0f: Math.min(1.25, Math.max(0.8, 1 + (r2 - 0.5) * 0.24)) * (type === "trolley" ? 0.8 : 1),
      o, d, seed, t0: this.t, v: 0, pos: 0, lane: 0, link: null, idx: 0, route: null, free: 0,
      mustStop: false, commit: -1, stopped: -1, stuckT: 0, enterLinkT: this.t, nextLane: -1, rerouted: -1, stepId: -1, acc: 0,
      color: hash01(seed, 3),
    };
    const route = this.findRoute(this.nodes[o].out, d, seed, null);
    if (!route) return;
    this.setRoute(veh, route, 0);
    veh.free = route.reduce((s, id) => s + this.links[id].free, 0);
    this.nodes[o].queue.push(veh);
  }

  setRoute(veh, route, idx) {
    veh.route = route; veh.idx = idx;
    veh.bridgeIdx = -1;
    for (let i = idx; i < route.length; i++) if (this.links[route[i]].bridge) { veh.bridgeIdx = i; break; }
  }

  // ---------- routing ----------
  linkCost(link) { return link.cost; }

  updateCosts() {
    const b = this.bridge;
    for (const l of this.links) {
      if (l.virtual) { l.cost = l.time; continue; }
      let c = l.free + (l.stopped * 2.1) / l.lanes;
      const n = this.nodes[l.to];
      if (n.type === "signal") c += 9;
      else if (n.type === "stop") c += 14;
      else if (n.type === "priority" && !n.major.has(l.id)) c += 8;
      if (l.bridge && b.state !== "down") c += this.bridgeRemaining();
      l.cost = c;
    }
  }

  bridgeRemaining() {
    const b = this.bridge, s = this.cfg.liftScale;
    const R = 80 * s, O = 120 * s, L = 80 * s, G = 12;
    switch (b.state) {
      case "clearing": return Math.max(0, 35 * s - b.t) + R + O + L + G;
      case "raising": return Math.max(0, R - b.t) + O + L + G;
      case "open": return Math.max(30, O - b.t) + L + G;
      case "lowering": return Math.max(0, L - b.t) + G;
      case "reopening": return Math.max(0, G - b.t);
      default: return 0;
    }
  }

  // Link-based Dijkstra. starts: candidate first links. Returns array of link ids.
  findRoute(starts, dest, seed, fromLink) {
    const links = this.links, nodes = this.nodes;
    const dist = new Float64Array(links.length).fill(Infinity);
    const prev = new Int32Array(links.length).fill(-1);
    const heap = new Heap();
    const noise = (l) => (seed == null ? 1 : 0.85 + 0.3 * hash01(seed, l.id));
    for (const l of starts) {
      if (fromLink && l.reverse === fromLink) continue;
      const c = l.cost * noise(l);
      if (c < dist[l.id]) { dist[l.id] = c; heap.push(c, l.id); }
    }
    let best = -1;
    while (heap.size) {
      const [d, id] = heap.pop();
      if (d > dist[id]) continue;
      const l = links[id];
      if (l.to === dest) { best = id; break; }
      const node = nodes[l.to];
      for (const nx of node.out) {
        if (nx.reverse === l) continue;
        if (node.type === "zone" && !nx.virtual) continue;
        const nd = d + nx.cost * noise(nx);
        if (nd < dist[nx.id]) { dist[nx.id] = nd; prev[nx.id] = id; heap.push(nd, nx.id); }
      }
    }
    if (best < 0) return null;
    const route = [];
    for (let id = best; id >= 0; id = prev[id]) route.push(id);
    route.reverse();
    return route;
  }

  // Estimated drive time between zones right now, in seconds.
  eta(o, d) {
    const route = this.findRoute(this.nodes[o].out, d, null, null);
    if (!route) return null;
    let t = 0, free = 0;
    for (const id of route) { t += this.links[id].cost; free += this.links[id].free; }
    return { t, free, viaBridge: route.some((id) => this.links[id].bridge), viaDetour: route.some((id) => this.links[id].virtual) };
  }

  // ---------- controls ----------
  updateSignals() {
    const tod = this.tod, h = tod / 3600;
    const scale = h >= 22 || h < 6 ? 0.65 : 1;
    for (const n of this.signalList) {
      let cycle = 0;
      for (const ph of n.phases) cycle += ph.g * scale + YELLOW + ALL_RED;
      let tm = (this.t + n.offset) % cycle;
      const colors = n.colors || new Map();
      for (const ph of n.phases) {
        const g = ph.g * scale;
        let c;
        if (tm >= 0 && tm < g) c = "G"; else if (tm >= g && tm < g + YELLOW) c = "Y"; else c = "R";
        for (const id of ph.links) colors.set(id, c);
        tm -= g + YELLOW + ALL_RED;
      }
      n.colors = colors;
    }
  }

  signalColor(link) {
    const n = this.nodes[link.to];
    if (n.colors) return n.colors.get(link.id) || "G";
    if (n.type === "gate") {
      const nx = this.links.find((l) => l.bridge && l.from === n.id);
      if (link === nx?.reverse) return null;
      return this.bridge.roadOpen ? "G" : "R";
    }
    return null;
  }

  chooseLane(link) {
    let best = 0, bestSpace = -Infinity;
    for (let l = 0; l < link.lanes; l++) {
      const lane = link.lane[l];
      const last = lane[lane.length - 1];
      const space = last ? last.pos - last.len : link.len;
      if (space > bestSpace) { bestSpace = space; best = l; }
    }
    return best;
  }

  laneSpace(link, l) {
    const lane = link.lane[l];
    const last = lane[lane.length - 1];
    return last ? last.pos - last.len : link.len + 50;
  }

  mustStop(veh, link, dEnd) {
    const node = this.nodes[link.to];
    const next = veh.idx < veh.route.length - 1 ? this.links[veh.route[veh.idx + 1]] : null;
    // Bridge gates.
    if (node.type === "gate" && next && next.bridge && !this.bridge.roadOpen) return true;
    // Signals.
    if (node.colors) {
      const c = node.colors.get(link.id) || "G";
      if (c !== "G" && veh.commit !== link.id) {
        const canStop = dEnd > (veh.v * veh.v) / (2 * 3.2) + 0.5;
        if (canStop) return true;
        veh.commit = link.id;
      }
    }
    // Yield for minor legs.
    if (node.major && !node.major.has(link.id) && dEnd < 40) {
      for (const ml of node.in) {
        if (!node.major.has(ml.id) || ml === link) continue;
        for (const lane of ml.lane) {
          const f = lane[0];
          if (!f) continue;
          const d = ml.len - f.pos;
          if (f.v > 1.5 && d < 4.5 * f.v + 6) return true;
        }
      }
    }
    // Don't block the intersection.
    if (next && !next.virtual) {
      const l = veh.nextLane >= 0 && veh.nextLane < next.lanes ? veh.nextLane : this.chooseLane(next);
      veh.nextLane = l;
      const ln = next.lane[l], last = ln[ln.length - 1];
      if (last && last.v < 2.5 && last.pos - last.len < veh.len + 1.5) { veh.blockedDown = true; return true; }
    }
    // All-way stop: first come, first served, skipping cars that are waiting on a full street.
    if (node.type === "stop") {
      if (veh.stopped !== link.id) {
        if (veh.v < 0.4 && dEnd < 4.5) { veh.stopped = link.id; node.stopQueue.push(veh); }
        else return true;
      }
      const head = node.stopQueue.find((q) => !q.blockedDown && q.link && this.nodes[q.link.to] === node);
      if (head !== veh || this.t - node.lastRelease < 2.3) return true;
    }
    return false;
  }

  updateCrosswalks(dt) {
    const pf = this.pedFactor(this.tod);
    for (const cw of this.cws) {
      const lam = (cw.rate * pf) / 3600;
      if (this.rngP() < lam * dt) cw.waiting++;
      if (cw.state === "crossing") {
        cw.t += dt;
        if (cw.t < 3 && cw.waiting) { cw.crossing += cw.waiting; cw.waiting = 0; cw.dur = Math.min(17, 11.5 + 0.4 * cw.crossing); }
        if (cw.t >= cw.dur) { this.stats.pedCrossings += cw.crossing; cw.state = "idle"; cw.crossing = 0; }
        continue;
      }
      if (cw.waiting) {
        cw.waitT += dt;
        // Pedestrians step off when no car is too close to stop, or after waiting a while
        // (cars that can stop comfortably then yield).
        let clear = true;
        for (let k = 0; k < 2; k++) {
          const link = cw.links[k], pos = k ? cw.posR : cw.posF;
          for (const lane of link.lane) for (const v of lane) {
            const d = pos - v.pos;
            if (d < -1 - v.len || d > 60) continue;
            if (d <= 1.5) { clear = false; break; }
            const brake = (v.v * v.v) / (2 * 2.5) + 2;
            if (d < brake || (cw.waitT < 9 && d / Math.max(v.v, 0.5) < 3.0)) { clear = false; break; }
          }
        }
        if (clear) {
          cw.state = "crossing"; cw.t = 0; cw.crossing = cw.waiting; cw.waiting = 0; cw.waitT = 0;
          cw.dur = Math.min(17, 11.5 + 0.4 * cw.crossing);
        }
      }
    }
  }

  // ---------- bridge & boats ----------
  updateBoats(dt) {
    const tod = this.tod;
    const rate = (hourly(BOAT_PROFILE, tod) * this.season.boat * this.cfg.boats) / 3600;
    if (this.rngB() < rate * dt) {
      const dir = this.rngB() < 0.5 ? 1 : -1;
      const r = this.rngB();
      this.boats.push({ id: this.nextBoat++, dir, y: dir > 0 ? -1750 : 1750, v: 0, vmax: 2.6 + this.rngB() * 1.4, state: "approach", requested: false, kind: r < 0.62 ? "sail" : r < 0.92 ? "trawler" : "yacht", wait: 0 });
    }
    const by = this.bridgeY();
    const open = this.bridge.state === "open";
    for (const b of this.boats) {
      const dist = (by - b.y) * b.dir;
      if (b.state === "approach") {
        if (dist < 700 && !b.requested) b.requested = true;
        if (this.cfg.rule === "none" && dist < 140) { b.state = "gone"; this.stats.boatsTurnedAway++; continue; }
        if (open && dist < 260) b.state = "passing";
        else if (dist <= 110) { b.state = "waiting"; b.v = 0; }
        else {
          const target = dist < 260 ? Math.max(0.6, b.vmax * (dist - 110) / 150) : b.vmax;
          b.v += Math.max(-0.3, Math.min(0.2, target - b.v));
        }
      } else if (b.state === "waiting") {
        b.wait += dt; b.v = 0;
        if (open) b.state = "passing";
      }
      if (b.state === "passing") b.v = Math.min(b.vmax, b.v + 0.15);
      b.y += b.v * dt * b.dir;
      if (b.state === "passing" && dist < -40) { b.state = "past"; this.bridge.boatsPassed++; if (this.bridge.current) this.bridge.current.boats++; }
      if (Math.abs(b.y) > 1800) b.state = "gone";
    }
    this.boats = this.boats.filter((b) => b.state !== "gone");
  }

  bridgeY() {
    const a = this.nodes.BWg, b = this.nodes.BEg;
    const x = channelX((a.y + b.y) / 2);
    return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }

  wantsOpening() {
    const b = this.bridge, rule = this.cfg.rule, tod = this.tod;
    if (b.forced) return true;
    if (rule === "none") return false;
    const by = this.bridgeY();
    let requested = false, near = false;
    for (const bt of this.boats) {
      if (bt.state !== "approach" && bt.state !== "waiting") continue;
      const dist = (by - bt.y) * bt.dir;
      if (dist < 0) continue;
      if (bt.requested) requested = true;
      if (bt.state === "waiting" || dist < 300) near = true;
    }
    if (rule === "demand") return near;
    const inWindow = tod >= 7 * 3600 && tod <= 18 * 3600 + 60;
    if (!inWindow) return near;
    const step = rule === "hourly" ? 3600 : 1800;
    const slot = Math.floor(tod / step) * step;
    if (tod - slot > 90 || slot === b.lastSlot) return false;
    const hr = slot / 3600;
    if (rule === "federal" && this.cfg.day === "weekday" && (hr === 8 || hr === 12 || hr === 17)) return false;
    if (!requested) return false;
    b.lastSlot = slot;
    return true;
  }

  updateBridge(dt) {
    const b = this.bridge, s = this.cfg.liftScale;
    b.t += dt;
    const deckEmpty = () => this.bridgeLinks.every((l) => l.lane.every((ln) => ln.length === 0));
    switch (b.state) {
      case "down":
        if (this.wantsOpening()) {
          b.forced = false; b.state = "clearing"; b.t = 0; b.roadOpen = false; b.index++;
          b.current = { n: b.index, start: this.t, liftAt: null, reopen: null, boats: 0, peakW: 0, peakE: 0, peakStopped: 0, clearedAt: null, baseQ: this.queues().w + this.queues().e };
          b.log.push(b.current);
        }
        break;
      case "clearing":
        if ((b.t >= 35 * s && deckEmpty()) || b.t >= 150) { b.state = "raising"; b.t = 0; b.current.liftAt = this.t; }
        break;
      case "raising":
        b.leaf = Math.min(1, b.t / (80 * s));
        if (b.t >= 80 * s) { b.state = "open"; b.t = 0; b.leaf = 1; }
        break;
      case "open": {
        const by = this.bridgeY();
        const busy = this.boats.some((bt) => bt.state === "passing" || bt.state === "waiting" ||
          (bt.state === "approach" && (by - bt.y) * bt.dir < 260 && (by - bt.y) * bt.dir > 0));
        if ((b.t >= 50 * s && !busy) || b.t >= 420) { b.state = "lowering"; b.t = 0; }
        break;
      }
      case "lowering":
        b.leaf = Math.max(0, 1 - b.t / (80 * s));
        if (b.t >= 80 * s) { b.state = "reopening"; b.t = 0; b.leaf = 0; }
        break;
      case "reopening":
        if (b.t >= 12) { b.state = "down"; b.t = 0; b.roadOpen = true; b.current.reopen = this.t; }
        break;
    }
    // Track queue recovery after each opening.
    const cur = b.current;
    if (cur && cur.clearedAt == null) {
      const q = this.queues();
      cur.peakW = Math.max(cur.peakW, q.w); cur.peakE = Math.max(cur.peakE, q.e);
      cur.peakStopped = Math.max(cur.peakStopped, q.stopped);
      if (cur.reopen != null && (q.w + q.e <= Math.max(3, cur.baseQ + 1) || this.t - cur.reopen > 1800)) cur.clearedAt = this.t;
    }
  }

  forceOpening() { if (this.bridge.state === "down") this.bridge.forced = true; }

  queues() {
    if (this._qStep === this.step_) return this._q;
    let w = 0, e = 0, stopped = 0;
    for (const v of this.vehicles) {
      if (!v.link || v.v >= 1.5) continue;
      stopped++;
      if (v.bridgeIdx > v.idx) {
        const bl = this.links[v.route[v.bridgeIdx]];
        if (bl.from === "BWg") w++; else e++;
      }
    }
    this._q = { w, e, stopped }; this._qStep = this.step_;
    return this._q;
  }

  // ---------- vehicles ----------
  insertFromQueues() {
    for (const n of this.zoneList) {
      if (!n.queue.length) continue;
      for (let tries = 0; tries < 2 && n.queue.length; tries++) {
        const veh = n.queue[0];
        const link = this.links[veh.route[veh.idx]];
        if (link.virtual) { n.queue.shift(); this.enterVirtual(veh, link); continue; }
        const l = this.chooseLane(link);
        const space = this.laneSpace(link, l);
        if (space < veh.len + 6) break;
        n.queue.shift();
        veh.v = Math.min(link.vmax * 0.7, Math.sqrt(Math.max(0, 2 * 1.5 * (space - 8))));
        veh.pos = 0; veh.lane = l; veh.link = link; veh.enterLinkT = this.t;
        if (veh.entered == null) { veh.entered = this.t; this.stats.entered++; }
        this.prepLink(veh);
        link.lane[l].push(veh);
        this.vehicles.add(veh);
      }
    }
  }

  enterVirtual(veh, link) {
    veh.link = null; veh.exitT = this.t + link.time;
    this.virtualList.push(veh);
    this.vehicles.add(veh);
  }

  processVirtual() {
    if (!this.virtualList.length) return;
    const keep = [];
    for (const veh of this.virtualList) {
      if (this.t < veh.exitT) { keep.push(veh); continue; }
      const link = this.links[veh.route[veh.idx]];
      this.vehicles.delete(veh);
      if (veh.idx >= veh.route.length - 1) { this.complete(veh); continue; }
      veh.idx++;
      this.nodes[link.to].queue.unshift(veh);
    }
    this.virtualList = keep;
  }

  prepLink(veh) {
    const link = veh.link;
    veh.turnSlow = false; veh.nextLane = -1; veh.commit = -1; veh.stopped = -1; veh.blockedDown = false;
    if (veh.idx < veh.route.length - 1) {
      const nx = this.links[veh.route[veh.idx + 1]];
      if (!nx.virtual) {
        let d = Math.abs(nx.hIn - link.hOut);
        if (d > Math.PI) d = 2 * Math.PI - d;
        veh.turnSlow = d > 0.6;
      }
    }
  }

  idm(veh, v0, s, dv) {
    const p = veh.p, v = veh.v;
    const r = v / v0, r2 = r * r, free = 1 - r2 * r2;
    if (s === Infinity) return p.a * free;
    const sStar = p.s0 + Math.max(0, v * p.T + (v * dv) / p.ab2);
    const q = sStar / (s > 0.2 ? s : 0.2);
    return p.a * (free - q * q);
  }

  moveVehicles(dt) {
    const stepId = this.step_;
    // Pass 1: accelerations.
    for (const link of this.links) {
      if (link.virtual) continue;
      let stopped = 0, speedSum = 0, count = 0;
      for (let li = 0; li < link.lanes; li++) {
        const lane = link.lane[li];
        for (let i = 0; i < lane.length; i++) {
          const veh = lane[i];
          const dEnd = link.len - veh.pos;
          let s = Infinity, dv = 0, front = i === 0;
          veh.mustStop = false; veh.blockedDown = false; veh.bypass = false;
          if (i > 0) {
            const L = lane[i - 1];
            // Turn-pocket bypass: a car stuck waiting for a full street does not hold up
            // the car behind it if that one is headed somewhere else.
            if (i === 1 && L.blockedDown && L.v < 0.5 && dEnd < 45 && veh.idx < veh.route.length - 1 &&
                L.idx < L.route.length - 1 && veh.route[veh.idx + 1] !== L.route[L.idx + 1]) { front = true; veh.bypass = true; }
            else { s = L.pos - L.len - veh.pos; dv = veh.v - L.v; }
          }
          for (const c of link.cws) {
            if (c.cw.state !== "crossing") continue;
            const sc = c.pos - 2 - veh.pos;
            if (sc > -0.5 && sc < s) { s = Math.max(0.2, sc); dv = veh.v; }
          }
          if (front) {
            const look = Math.max(80, (veh.v * veh.v) / 2 + 40);
            if (dEnd < look) {
              if (this.mustStop(veh, link, dEnd)) {
                veh.mustStop = true;
                const sl = dEnd + 1.2;
                if (sl < s) { s = sl; dv = veh.v; }
              } else if (veh.idx < veh.route.length - 1) {
                const nx = this.links[veh.route[veh.idx + 1]];
                if (!nx.virtual) {
                  const ln = nx.lane[veh.nextLane >= 0 && veh.nextLane < nx.lanes ? veh.nextLane : 0];
                  const last = ln[ln.length - 1];
                  if (last) { const s2 = dEnd + last.pos - last.len; if (s2 < s) { s = s2; dv = veh.v - last.v; } }
                }
              }
            }
          }
          let v0 = link.vmax * veh.v0f;
          if (veh.turnSlow && dEnd < 50) v0 = Math.min(v0, 6 + dEnd * 0.14);
          veh.acc = Math.max(-9, this.idm(veh, v0, s, dv));
          if (veh.v < 1.0) stopped++;
          speedSum += veh.v; count++;
        }
      }
      link.stopped = stopped; link.speedSum = speedSum; link.count = count;
    }
    // Pass 2: integrate and hand over between links.
    const dirty = new Set();
    for (const link of this.links) {
      if (link.virtual) continue;
      for (let li = 0; li < link.lanes; li++) {
        const old = link.lane[li];
        const keep = [];
        link.lane[li] = keep;
        for (let i = 0; i < old.length; i++) {
          const veh = old[i];
          if (veh.stepId === stepId) { keep.push(veh); continue; }
          veh.stepId = stepId;
          const a = veh.acc;
          let nv = veh.v + a * dt, ds;
          if (nv < 0) { ds = a < 0 ? (-0.5 * veh.v * veh.v) / a : 0; nv = 0; } else ds = veh.v * dt + 0.5 * a * dt * dt;
          veh.pos += Math.max(0, ds); veh.v = nv;
          if (keep.length && !veh.bypass) {
            const L = keep[keep.length - 1];
            if (L.link === link && veh.pos > L.pos - L.len - 0.3) { veh.pos = Math.max(0, L.pos - L.len - 0.3); veh.v = Math.min(veh.v, L.v); }
          }
          if (veh.mustStop && veh.pos > link.len - 0.2) { veh.pos = link.len - 0.2; veh.v = 0; }
          // Stuck detection (gridlock relief): only while the bridge road is open.
          if (veh.v < 0.1 && veh.blockedDown && this.bridge.roadOpen) veh.stuckT += dt; else if (veh.v > 1) veh.stuckT = 0;
          if (veh.stuckT > 120) {
            // Gridlock relief (as in SUMO): move a car that has been boxed in for two minutes
            // forward along its route to the next street with room.
            const sq = this.nodes[link.to].stopQueue, qi = sq.indexOf(veh); if (qi >= 0) sq.splice(qi, 1);
            this.stats.teleports++;
            if (this.jumpAhead(veh, dirty)) continue;
            this.vehicles.delete(veh); this.complete(veh); continue;
          }
          if (veh.pos >= link.len && !veh.mustStop && (keep.length === 0 || veh.bypass)) {
            if (this.handover(veh, link, veh.pos - link.len, dirty)) continue;
          }
          if (veh.pos > link.len) veh.pos = link.len;
          keep.push(veh);
        }
      }
    }
    for (const lane of dirty) lane.sort((a, b) => b.pos - a.pos);
  }

  jumpAhead(veh, dirty) {
    for (let k = veh.idx + 1; k < veh.route.length; k++) {
      const nx = this.links[veh.route[k]];
      if (nx.virtual) continue;
      const l = this.chooseLane(nx);
      if (this.laneSpace(nx, l) < veh.len + 3) continue;
      veh.idx = k; veh.pos = 0; veh.v = 0; veh.lane = l; veh.link = nx; veh.enterLinkT = this.t; veh.stuckT = 0;
      this.prepLink(veh);
      nx.lane[l].push(veh); dirty.add(nx.lane[l]);
      return true;
    }
    return false;
  }

  // Returns true if the vehicle left this link.
  handover(veh, link, over, dirty) {
    const node = this.nodes[link.to];
    if (node.type === "stop") {
      const i = node.stopQueue.indexOf(veh);
      if (i >= 0) node.stopQueue.splice(i, 1);
      node.lastRelease = this.t;
    }
    if (link.bridge) { if (link.from === "BWg") this.stats.eb++; else this.stats.wb++; this.minuteAcc.flow++; }
    link.ewma = 0.85 * link.ewma + 0.15 * (this.t - veh.enterLinkT);
    link.passed = (link.passed || 0) + 1;
    if (veh.idx >= veh.route.length - 1) { this.vehicles.delete(veh); this.complete(veh); return true; }
    // En-route rerouting while the bridge is closed.
    if (this.bridge.state !== "down" && veh.bridgeIdx > veh.idx + 1 && veh.rerouted !== this.bridge.index) {
      veh.rerouted = this.bridge.index;
      if (hash01(veh.seed, this.bridge.index) < 0.35) {
        const tail = this.findRoute(this.nodes[link.to].out, veh.d, veh.seed, link);
        if (tail) { const route = veh.route.slice(0, veh.idx + 1).concat(tail); this.setRoute(veh, route, veh.idx); veh.nextLane = -1; }
      }
    }
    const next = this.links[veh.route[veh.idx + 1]];
    veh.idx++;
    if (next.virtual) { this.enterVirtual(veh, next); return true; }
    const l = veh.nextLane >= 0 && veh.nextLane < next.lanes ? veh.nextLane : this.chooseLane(next);
    const lane = next.lane[l];
    const last = lane[lane.length - 1];
    veh.pos = Math.min(over, last ? Math.max(0, last.pos - last.len - 0.5) : over);
    veh.lane = l; veh.link = next; veh.enterLinkT = this.t;
    this.prepLink(veh);
    lane.push(veh);
    dirty.add(lane);
    return true;
  }

  complete(veh) {
    const st = this.stats, tt = this.t - veh.t0, delay = Math.max(0, tt - veh.free);
    veh.link = null;
    st.trips++; st.tripTime += tt; st.tripDelay += delay;
    if (veh.bridgeIdx >= 0 || veh.route.some((id) => this.links[id].bridge)) { st.bridgeTrips++; st.bridgeTripTime += tt; st.bridgeTripDelay += delay; }
    const key = veh.o + ">" + veh.d;
    const od = st.od[key] || (st.od[key] = { n: 0, t: 0, delay: 0 });
    od.n++; od.t += tt; od.delay += delay;
  }

  // ---------- main loop ----------
  step(dt = DT) {
    this.step_++;
    const prevDay = Math.floor(this.t / DAY);
    this.t += dt;
    if (Math.floor(this.t / DAY) !== prevDay) { this.stats = this.freshStats(); this.bridge.log = []; }
    if (!this.minuteAcc) this.minuteAcc = this.newMinute();
    this.updateSignals();
    this.updateBridge(dt);
    this.updateBoats(dt);
    this.updateCrosswalks(dt);
    this.generateDemand(dt);
    this.processVirtual();
    this.insertFromQueues();
    this.moveVehicles(dt);
    if (this.t >= this.nextCost) { this.updateCosts(); this.nextCost = this.t + 5; }
    this.sample(dt);
  }

  newMinute() { return { n: 0, inNet: 0, waitingEntry: 0, qW: 0, qE: 0, stopped: 0, speed: 0, speedN: 0, flow: 0, closed: 0, boats: 0, peds: 0 }; }

  sample(dt) {
    const m = this.minuteAcc, q = this.queues();
    let entryQ = 0;
    for (const n of this.zoneList) entryQ += n.queue.length;
    let onMap = 0, sp = 0;
    for (const l of this.links) { onMap += l.count; sp += l.speedSum; }
    m.n++; m.inNet += onMap; m.waitingEntry += entryQ; m.qW = Math.max(m.qW, q.w); m.qE = Math.max(m.qE, q.e);
    m.stopped += q.stopped; m.speed += sp; m.speedN += onMap; m.closed += this.bridge.roadOpen ? 0 : 1;
    m.boats = Math.max(m.boats, this.boats.filter((b) => b.state === "waiting").length);
    this.stats.vehHours[Math.floor(this.tod / 3600) % 24] += ((onMap + entryQ + this.virtualList.length) * dt) / 3600;
    const minute = Math.floor(this.tod / 60);
    if (this.lastMinute == null) this.lastMinute = minute;
    if (minute !== this.lastMinute) {
      this.stats.series[this.lastMinute] = {
        inNet: m.inNet / m.n, entryQ: m.waitingEntry / m.n, qW: m.qW, qE: m.qE, stopped: m.stopped / m.n,
        mph: m.speedN ? m.speed / m.speedN / MPH : 0, flow: m.flow, closed: m.closed / m.n, boats: m.boats,
      };
      this.lastMinute = minute;
      this.minuteAcc = this.newMinute();
    }
  }

  advance(seconds) {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) this.step(DT);
  }

  summary() {
    const st = this.stats;
    const totalVehHours = st.vehHours.reduce((a, b) => a + b, 0);
    return {
      trips: st.trips, avgTrip: st.trips ? st.tripTime / st.trips : 0, avgDelay: st.trips ? st.tripDelay / st.trips : 0,
      bridgeTrips: st.bridgeTrips, avgBridgeDelay: st.bridgeTrips ? st.bridgeTripDelay / st.bridgeTrips : 0,
      bridgeVolume: st.eb + st.wb, eb: st.eb, wb: st.wb, openings: this.bridge.log.length,
      vehHours: totalVehHours, vehHoursByHour: st.vehHours.slice(), teleports: st.teleports, deterred: st.deterred,
    };
  }
}

// Run a scenario from startTod to endTod in chunks so the UI can stay responsive.
export function* runScenario(cfg, startTod, endTod, chunk = 2400) {
  const sim = new Sim({ ...cfg, startTod });
  const total = Math.round((endTod - startTod) / DT);
  let done = 0;
  while (done < total) {
    const n = Math.min(chunk, total - done);
    for (let i = 0; i < n; i++) sim.step(DT);
    done += n;
    yield { progress: done / total, sim };
  }
  return sim;
}
