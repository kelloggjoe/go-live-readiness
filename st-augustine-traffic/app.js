import { Sim, DT, DEFAULTS, pointAt, angleAt, channelX } from "./lib/sim.js";
import { WEST_BANK, EAST_BANK, SALT_RUN, SAN_SEBASTIAN, SEASONS, RULES, MPH } from "./lib/network.js";

const $ = (id) => document.getElementById(id);
const canvas = $("map"), ctx = canvas.getContext("2d");
const WARMUP = 5400;

const state = {
  cfg: { ...DEFAULTS },
  sim: null,
  playing: true,
  speed: 60,
  heat: true,
  ring: true,
  busy: false,
  view: { cx: 190, cy: 60, k: 1 },
  selected: null,
  acc: 0,
};

// ---------- formatting ----------
function fmtClock(tod) {
  tod = ((tod % 86400) + 86400) % 86400;
  let h = Math.floor(tod / 3600), m = Math.floor((tod % 3600) / 60);
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ap}`;
}
function fmtDur(s) {
  s = Math.max(0, Math.round(s));
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}
function fmtQueueLen(n, lanes = 1) {
  const m = (n * 7.3) / lanes;
  if (m < 160) return `about ${Math.round(m * 3.281 / 10) * 10} ft`;
  return `about ${(m / 1609).toFixed(m > 1609 ? 1 : 2)} mi`;
}
const nf = new Intl.NumberFormat("en-US");

// ---------- theme ----------
let C = {};
function readTheme() {
  const cs = getComputedStyle(document.documentElement);
  for (const k of ["bg", "panel", "panel-2", "line", "text", "muted", "faint", "water", "water-2", "land", "island", "park", "block", "fort", "road", "road-edge", "label", "label-halo", "series-1", "series-2", "closed", "accent", "gold", "good", "warn", "bad"]) {
    C[k] = cs.getPropertyValue("--" + k).trim();
  }
  C.dark = matchMedia("(prefers-color-scheme: dark)").matches && document.documentElement.dataset.theme !== "light";
}
readTheme();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readTheme(); drawCharts(); });

// ---------- canvas sizing & view ----------
let W = 0, H = 0, DPR = 1;
function resize() {
  const r = canvas.getBoundingClientRect();
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  for (const id of ["chartQ", "chartS"]) sizeChart($(id));
  if (impactBars) sizeChart(impactBars);
  drawCharts();
}
function homeView() {
  const span = W < 600 ? 900 : 1500;
  state.view = { cx: W < 600 ? 160 : 120, cy: 60, k: W / span };
}
const sx = (x) => (x - state.view.cx) * state.view.k + W / 2;
const sy = (y) => (state.view.cy - y) * state.view.k + H / 2;
const wx = (px) => (px - W / 2) / state.view.k + state.view.cx;
const wy = (py) => state.view.cy - (py - H / 2) / state.view.k;
function zoomAt(px, py, f) {
  const v = state.view;
  const k2 = Math.max(0.12, Math.min(14, v.k * f));
  const x = wx(px), y = wy(py);
  v.k = k2;
  v.cx = x - (px - W / 2) / k2;
  v.cy = y + (py - H / 2) / k2;
}

// ---------- map drawing ----------
const EXT = 6000;
const mainland = [[WEST_BANK[0][0], EXT], ...WEST_BANK, [WEST_BANK[WEST_BANK.length - 1][0], -EXT], [-EXT, -EXT], [-EXT, EXT]];
const island = [[EAST_BANK[0][0], EXT], ...EAST_BANK, [EAST_BANK[EAST_BANK.length - 1][0], -EXT], [EXT, -EXT], [EXT, EXT]];
const plaza = [[-160, 4], [-14, 4], [-14, 66], [-160, 72]];
const blocks = [
  { pts: [[-470, 14], [-292, 8], [-292, 150], [-470, 150]], name: "Flagler College" },
  { pts: [[-470, -40], [-300, -34], [-300, -150], [-470, -150]], name: "Lightner Museum" },
  { pts: [[-255, 100], [-170, 100], [-170, 300], [-255, 300]] },
  { pts: [[-150, 90], [-30, 90], [-30, 300], [-150, 300]] },
  { pts: [[-255, -30], [-170, -30], [-170, -180], [-255, -180]] },
  { pts: [[-150, -26], [-10, -26], [-10, -180], [-150, -180]] },
  { pts: [[-255, 320], [-170, 320], [-170, 560], [-255, 560]] },
  { pts: [[-150, 320], [-40, 320], [-60, 470], [-150, 560]] },
  { pts: [[-740, 10], [-580, 10], [-580, 300], [-740, 300]] },
  { pts: [[-930, 10], [-760, 10], [-760, 300], [-930, 300]] },
  { pts: [[-740, -50], [-580, -50], [-580, -320], [-740, -320]] },
  { pts: [[-930, -55], [-760, -55], [-760, -320], [-930, -320]] },
  { pts: [[-255, -200], [-20, -200], [10, -420], [-255, -420]] },
  { pts: [[-930, 360], [-320, 360], [-320, 680], [-930, 690]] },
  { pts: [[-930, 800], [-330, 790], [-330, 1200], [-930, 1200]] },
  { pts: [[-150, 760], [-60, 760], [-20, 1100], [-150, 1100]] },
  { pts: [[585, 30], [645, 30], [660, 640], [595, 640]] },
  { pts: [[720, 20], [860, -80], [900, 600], [730, 650]] },
];
const fort = (() => {
  const cx = -62, cy = 598, r = 52, pts = [];
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 4; const rr = i % 2 === 0 ? r : r * 0.58; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
  return pts;
})();

function poly(pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
  ctx.closePath();
}
function line(pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
}
function label(text, x, y, opt = {}) {
  const size = opt.size || 12;
  ctx.font = `${opt.italic ? "italic " : ""}${opt.weight || 500} ${size}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = opt.align || "center"; ctx.textBaseline = "middle";
  const px = opt.screen ? x : sx(x), py = opt.screen ? y : sy(y);
  ctx.save();
  ctx.translate(px, py);
  if (opt.angle) ctx.rotate(opt.angle);
  if (opt.spacing) ctx.letterSpacing = opt.spacing;
  ctx.lineWidth = 3.5; ctx.strokeStyle = C["label-halo"]; ctx.lineJoin = "round";
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = opt.color || C.label;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function laneW() { return Math.max(4.4, Math.min(13, 3.4 * state.view.k)); }

// Screen-space point on a link at distance s, pushed right of travel by off pixels.
function linkPoint(link, s, off) {
  const [x, y] = pointAt(link, s);
  const phi = -angleAt(link, s);
  return [sx(x) - Math.sin(phi) * off, sy(y) + Math.cos(phi) * off, phi];
}

function speedColor(r) {
  if (r < 0.15) return "#d63a2f";
  if (r < 0.55) return "#e3a21a";
  return "#2f9e4f";
}

function drawMap() {
  const sim = state.sim, k = state.view.k, lw = laneW();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = C.water; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.land; poly(mainland); ctx.fill();
  ctx.fillStyle = C.island; poly(island); ctx.fill();
  ctx.fillStyle = C.water; poly(SALT_RUN); ctx.fill();
  ctx.strokeStyle = C.water; ctx.lineWidth = Math.max(4, 55 * k); ctx.lineCap = "round"; ctx.lineJoin = "round";
  line(SAN_SEBASTIAN); ctx.stroke();
  // Blocks, plaza, fort.
  ctx.fillStyle = C.block;
  for (const b of blocks) { poly(b.pts); ctx.fill(); }
  ctx.fillStyle = C.park; poly(plaza); ctx.fill();
  ctx.fillStyle = C.park; ctx.beginPath(); ctx.arc(sx(-62), sy(598), 95 * k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.fort; poly(fort); ctx.fill();

  if (state.ring) {
    ctx.setLineDash([6, 6]); ctx.strokeStyle = C.faint; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(sx(0), sy(0), 1609 * k, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    label("1 mile from Casa Reina", sx(0), sy(0) - 1609 * k + 12, { screen: true, size: 11, color: C.muted });
  }

  // Roads: casing then fill, drawn once per two-way street.
  const roads = sim.links.filter((l) => !l.virtual && l.id < l.reverse.id);
  for (const pass of [0, 1]) {
    for (const l of roads) {
      const w = 2 * l.lanes * lw + 2;
      ctx.strokeStyle = pass ? (l.bridge ? (C.dark ? "#56657a" : "#d9d2c3") : C.road) : C["road-edge"];
      ctx.lineWidth = pass ? w : w + (l.bridge ? 5 : 2.5);
      line(l.pts); ctx.stroke();
    }
  }
  // Congestion coloring, one stripe per direction.
  if (state.heat) {
    for (const l of sim.links) {
      if (l.virtual || !l.count) continue;
      const r = l.speedSum / l.count / l.vmax;
      ctx.strokeStyle = speedColor(r); ctx.globalAlpha = 0.2;
      ctx.lineWidth = l.lanes * lw;
      ctx.beginPath();
      const n = 10;
      for (let i = 0; i <= n; i++) {
        const [px, py] = linkPoint(l, (l.len * i) / n, (l.lanes * lw) / 2);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  drawBridge(sim, lw);
  drawCrosswalks(sim, lw);

  // Signals and gates.
  if (k > 0.35) {
    for (const l of sim.links) {
      if (l.virtual) continue;
      const c = sim.signalColor(l);
      if (!c) continue;
      const [px, py] = linkPoint(l, l.len - 3, l.lanes * lw + 3);
      ctx.fillStyle = c === "G" ? "#29b24a" : c === "Y" ? "#f0b400" : "#e0352b";
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.4, Math.min(4.5, 1.2 * k)), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C["road-edge"]; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // Vehicles.
  for (const l of sim.links) {
    if (l.virtual) continue;
    for (let li = 0; li < l.lanes; li++) {
      for (const v of l.lane[li]) {
        const [px, py, phi] = linkPoint(l, Math.max(0, v.pos - v.len / 2), (li + 0.5) * lw);
        const L = Math.max(v.len * k, 6.5), Wd = Math.max(1.9 * k, lw * 0.74);
        ctx.save(); ctx.translate(px, py); ctx.rotate(phi);
        ctx.fillStyle = v.type === "trolley" ? "#2c8a6e" : speedColor(v.v / l.vmax);
        if (L > 7) { ctx.beginPath(); ctx.roundRect(-L / 2, -Wd / 2, L, Wd, Math.min(2, Wd / 3)); ctx.fill(); }
        else ctx.fillRect(-L / 2, -Wd / 2, L, Wd);
        if (v.type === "trolley" && L > 9) { ctx.fillStyle = "#b8432f"; ctx.fillRect(-L / 2, -Wd / 2, L * 0.2, Wd); }
        ctx.restore();
      }
    }
  }

  drawBoats(sim);
  drawLabels(sim);
  drawCasa();
}

function bridgeGeom(sim) {
  const l = sim.links.find((x) => x.bridge && x.from === "BWg");
  const a = sim.nodes.BWg, b = sim.nodes.BEg;
  const cx = channelX((a.y + b.y) / 2);
  const s = l.len * ((cx - a.x) / (b.x - a.x));
  return { l, s };
}

function drawBridge(sim, lw) {
  const { l, s } = bridgeGeom(sim), k = state.view.k, br = sim.bridge;
  const half = 2 * l.lanes * lw / 2 + 1;
  // Lions at the west end.
  for (const side of [-1, 1]) {
    const [px, py] = linkPoint(l, 6, side * (half + 4));
    ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(px, py, Math.max(2.5, 2.2 * k), 0, Math.PI * 2); ctx.fill();
  }
  // Bascule leaves: in plan view a raised leaf gets shorter.
  const leafLen = 26, ang = br.leaf * 1.35;
  if (br.leaf > 0) {
    const foot = leafLen * Math.cos(ang);
    const [ax, ay] = linkPoint(l, s - leafLen + foot, 0), [bx, by] = linkPoint(l, s + leafLen - foot, 0);
    ctx.strokeStyle = C.water; ctx.lineWidth = half * 2 + 6; ctx.lineCap = "butt";
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = C.dark ? "#8b98ab" : "#8a7f6c"; ctx.lineWidth = half * 2 + 2;
    for (const dir of [-1, 1]) {
      const hinge = s + dir * leafLen, tip = hinge - dir * foot;
      const [hx, hy] = linkPoint(l, hinge, 0), [tx, ty] = linkPoint(l, tip, 0);
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    }
    ctx.lineCap = "round";
  } else {
    for (const dir of [-1, 1]) {
      const [px, py] = linkPoint(l, s + dir * leafLen, 0);
      const [p2x, p2y] = linkPoint(l, s + dir * leafLen, half + 2);
      ctx.strokeStyle = C["road-edge"]; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(2 * px - p2x, 2 * py - p2y); ctx.lineTo(p2x, p2y); ctx.stroke();
    }
  }
  // Gate arms.
  const closed = !br.roadOpen;
  for (const [link, pos] of [[l, 3], [l.reverse, 3]]) {
    const [ax, ay] = linkPoint(link, pos, 0), [bx, by] = linkPoint(link, pos, link.lanes * lw + 3);
    ctx.strokeStyle = closed ? "#e0352b" : C.faint; ctx.lineWidth = closed ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(closed ? bx : ax + (bx - ax) * 0.25, closed ? by : ay + (by - ay) * 0.25); ctx.stroke();
  }
}

function drawCrosswalks(sim, lw) {
  const k = state.view.k;
  for (const cw of sim.cws) {
    const l = cw.links[0];
    const [cx, cy, phi] = linkPoint(l, cw.posF, 0);
    const half = l.lanes * lw + 1;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(phi);
    if (k > 0.5) {
      ctx.fillStyle = C.dark ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.95)";
      const sw = Math.max(1, 0.5 * k);
      for (let y = -half; y < half; y += sw * 2.2) ctx.fillRect(-2.5 * k, y, 5 * k, sw);
    }
    ctx.fillStyle = C.dark ? "#f2d27a" : "#3b4552";
    const dot = Math.max(1.6, Math.min(3.2, 0.45 * k));
    const nW = Math.min(cw.waiting, 8);
    for (let i = 0; i < nW; i++) {
      ctx.beginPath(); ctx.arc(-4 * k + (i % 4) * 2.3 * dot, -half - 3 - Math.floor(i / 4) * 2.3 * dot, dot, 0, Math.PI * 2); ctx.fill();
    }
    if (cw.state === "crossing") {
      const p = Math.min(1, cw.t / cw.dur), n = Math.min(cw.crossing, 10);
      for (let i = 0; i < n; i++) {
        const off = (i % 3 - 1) * 2.2 * dot, lag = (i / Math.max(1, n)) * 0.12;
        const y = -half + (2 * half) * Math.max(0, Math.min(1, p - lag));
        ctx.beginPath(); ctx.arc(off, y, dot, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawBoats(sim) {
  const k = state.view.k;
  for (const b of sim.boats) {
    const x = channelX(b.y) + b.dir * 14, y = b.y;
    const px = sx(x), py = sy(y);
    if (px < -40 || px > W + 40 || py < -40 || py > H + 40) continue;
    const L = Math.max(16, (b.kind === "yacht" ? 22 : 13) * k), Wd = Math.max(6, (b.kind === "yacht" ? 6 : 4.2) * k);
    ctx.save(); ctx.translate(px, py); ctx.rotate(b.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (b.state === "waiting") {
      ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 300);
      ctx.beginPath(); ctx.arc(0, 0, L * 0.8, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#33414f"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L / 2, 0); ctx.quadraticCurveTo(L / 4, -Wd / 2, -L / 2, -Wd / 2);
    ctx.lineTo(-L / 2, Wd / 2); ctx.quadraticCurveTo(L / 4, Wd / 2, L / 2, 0);
    ctx.fill(); ctx.stroke();
    if (b.kind === "sail") {
      ctx.fillStyle = "#33414f"; ctx.beginPath(); ctx.arc(L * 0.08, 0, Math.max(1.4, Wd * 0.22), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.strokeStyle = "#5c6b7a";
      ctx.beginPath(); ctx.moveTo(L * 0.08, 0); ctx.lineTo(-L * 0.35, Wd * 1.2); ctx.lineTo(-L * 0.35, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = "#9fb0c0"; ctx.fillRect(-L * 0.2, -Wd * 0.25, L * 0.35, Wd * 0.5);
    }
    ctx.restore();
  }
}

const AREA_LABELS = [
  ["Matanzas River", 300, 520, { italic: true, size: 13, angle: -1.42, color: "#2f6f93" }],
  ["Matanzas River", 255, -780, { italic: true, size: 13, angle: -1.48, color: "#2f6f93" }],
  ["Anastasia Island", 1000, 150, { size: 13, weight: 650, spacing: "2px" }],
  ["Davis Shores", 800, 900, { size: 12, weight: 600 }],
  ["Historic District", -420, 420, { size: 13, weight: 650, spacing: "2px" }],
  ["Lincolnville", -520, -600, { size: 12, weight: 600 }],
  ["Castillo de San Marcos", -62, 680, { size: 11, weight: 600 }],
  ["Plaza de la Constitución", -88, 38, { size: 10.5, weight: 600, minK: 0.8 }],
  ["Flagler College", -381, 80, { size: 10.5, weight: 600, minK: 0.7 }],
  ["Lightner Museum", -385, -95, { size: 10.5, weight: 600, minK: 0.9 }],
  ["Salt Run", 1515, 600, { italic: true, size: 11.5, angle: -1.5, color: "#2f6f93" }],
  ["San Sebastian River", -1205, 600, { italic: true, size: 11, angle: -1.52, color: "#2f6f93", minK: 0.3 }],
  ["Parking garage", -330, 800, { size: 10.5, weight: 600, minK: 0.6 }],
  ["Lighthouse", 1360, -300, { size: 10.5, weight: 600, minK: 0.4 }],
];
const STREET_LABELS = [
  ["P0>KC", 0.55, "King St"], ["KC>KS", 0.5, "King St"], ["KS>U1", 0.5, "King St"], ["U1>KINGW", 0.5, "King St"],
  ["US1S>U1", 0.5, "US-1"], ["U1>U2", 0.5, "US-1"], ["U2>US1N", 0.5, "US-1"],
  ["C0>M1", 0.5, "Avenida Menendez"], ["MS1>MAR", 0.35, "Marine St"], ["P0>MS1", 0.55, "Avenida Menendez"],
  ["S1>SMN", 0.5, "San Marco Ave"], ["G1>U2", 0.5, "Castillo Dr"], ["CD>G1", 0.5, "Cordova St"], ["C0>CD", 0.5, "Cathedral Pl"],
  ["BWg>BEg", 0.72, "Bridge of Lions"], ["I1>I2", 0.5, "Anastasia Blvd"], ["I2>ISL", 0.5, "A1A"], ["I1>DAVIS", 0.55, "Arredondo Ave"],
];
const EDGE_LABELS = [
  ["SMN", "To Vilano Beach"], ["US1N", "US-1 north"], ["US1S", "US-1 south"], ["KINGW", "King St west"], ["MAR", "To Lewis Point"], ["ISL", "To St. Augustine Beach"],
];

function drawLabels(sim) {
  const k = state.view.k;
  for (const [t, x, y, o] of AREA_LABELS) {
    if (o.minK && k < o.minK) continue;
    label(t, x, y, { ...o, color: o.color && C.dark ? "#7fb4d6" : o.color });
  }
  if (k > 0.45) {
    for (const [key, f, name] of STREET_LABELS) {
      const l = sim.links.find((x) => x.from + ">" + x.to === key);
      if (!l) continue;
      const s = l.len * f;
      let a = -angleAt(l, s);
      if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
      const [px, py] = linkPoint(l, s, 0);
      label(name, px + Math.sin(a) * -(2 * l.lanes * laneW() + 9), py + Math.cos(a) * (2 * l.lanes * laneW() + 9) * -1 + 0, { screen: true, angle: a, size: 11, weight: 600, color: C.muted });
    }
  }
  for (const [id, t] of EDGE_LABELS) {
    const n = sim.nodes[id];
    let px = sx(n.x), py = sy(n.y);
    if (px < 0 || px > W || py < 0 || py > H) continue;
    label(t + " ›", px, py + (n.y < 0 ? -14 : 14), { screen: true, size: 11, weight: 600, color: C.muted });
  }
}

function drawCasa() {
  const k = state.view.k;
  const px = sx(-26), py = sy(28);
  ctx.fillStyle = C.accent; ctx.strokeStyle = C.panel; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.bezierCurveTo(px - 9, py - 11, px - 9, py - 22, px, py - 22);
  ctx.bezierCurveTo(px + 9, py - 22, px + 9, py - 11, px, py);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.panel; ctx.beginPath(); ctx.arc(px, py - 15, 3, 0, Math.PI * 2); ctx.fill();
  label("Casa Reina", px, py - 31, { screen: true, size: k > 0.6 ? 13 : 12, weight: 700, color: C.accent });
}

// ---------- charts ----------
const charts = {};
function sizeChart(c) {
  const r = c.getBoundingClientRect();
  c.width = Math.round(r.width * DPR); c.height = Math.round(r.height * DPR);
}
function chartFrame(c) {
  const g = c.getContext("2d");
  const w = c.width / DPR, h = c.height / DPR;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h, l: 34, r: 8, t: 8, b: 20 };
}
function drawLineChart(c, series, defs, opt) {
  const f = chartFrame(c), { g, w, h, l, r, t, b } = f;
  const pw = w - l - r, ph = h - t - b;
  let max = opt.min || 1;
  for (const s of series) if (s) for (const d of defs) max = Math.max(max, s[d.key]);
  const step = niceStep(max);
  max = Math.ceil(max / step) * step;
  const X = (m) => l + (m / 1440) * pw, Y = (v) => t + ph - (v / max) * ph;
  // Closed bands.
  g.fillStyle = C.closed;
  for (let m = 0; m < 1440; m++) { const s = series[m]; if (s && s.closed > 0) g.fillRect(X(m), t, Math.max(1, pw / 1440 + 0.4), ph); }
  // Grid and axes.
  g.strokeStyle = C.line; g.lineWidth = 1; g.fillStyle = C.muted; g.font = "11px system-ui, sans-serif";
  g.textAlign = "right"; g.textBaseline = "middle";
  for (let v = 0; v <= max + 1e-9; v += step) { g.beginPath(); g.moveTo(l, Y(v) + 0.5); g.lineTo(w - r, Y(v) + 0.5); g.stroke(); g.fillText(String(v), l - 6, Y(v)); }
  g.textAlign = "center"; g.textBaseline = "top";
  for (const hr of [0, 6, 12, 18, 24]) g.fillText(hr === 0 || hr === 24 ? "12a" : hr === 12 ? "12p" : hr < 12 ? hr + "a" : hr - 12 + "p", Math.min(w - r - 8, Math.max(l + 8, X(hr * 60))), t + ph + 5);
  // Lines.
  for (const d of defs) {
    g.strokeStyle = C[d.color]; g.lineWidth = 2; g.lineJoin = "round"; g.beginPath();
    let pen = false;
    for (let m = 0; m < 1440; m++) {
      const s = series[m];
      if (!s) { pen = false; continue; }
      const x = X(m + 0.5), y = Y(s[d.key]);
      pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true;
    }
    g.stroke();
  }
  // Now cursor.
  const now = state.sim.tod / 60;
  g.strokeStyle = C.text; g.globalAlpha = 0.35; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(now), t); g.lineTo(X(now), t + ph); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  // Hover.
  const hv = charts[c.id]?.hover;
  if (hv != null) {
    const m = Math.max(0, Math.min(1439, Math.floor(((hv - l) / pw) * 1440)));
    const s = series[m];
    g.strokeStyle = C.muted; g.beginPath(); g.moveTo(X(m + 0.5), t); g.lineTo(X(m + 0.5), t + ph); g.stroke();
    if (s) for (const d of defs) { g.fillStyle = C[d.color]; g.strokeStyle = C.panel; g.lineWidth = 2; g.beginPath(); g.arc(X(m + 0.5), Y(s[d.key]), 4, 0, Math.PI * 2); g.fill(); g.stroke(); }
    showChartTip(c, X(m + 0.5), m, s, defs, opt);
  }
  charts[c.id] = { ...(charts[c.id] || {}), l, pw };
}
function niceStep(max) {
  const raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
function showChartTip(c, x, m, s, defs, opt) {
  let tip = c.parentElement.querySelector(".tip");
  if (!tip) { tip = document.createElement("div"); tip.className = "tip"; c.parentElement.appendChild(tip); }
  tip.style.display = "block";
  const rows = s ? defs.map((d) => `<div><span class="sw" style="display:inline-block;width:10px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle;background:${C[d.color]}"></span>${d.label}: <b style="display:inline">${opt.fmt(s[d.key])}</b></div>`).join("") + (s.closed > 0 ? `<div style="color:${C.bad}">Bridge closed</div>` : "") : "<div>No data yet</div>";
  tip.innerHTML = `<b>${fmtClock(m * 60)}</b>${rows}`;
  const cw = c.getBoundingClientRect().width;
  tip.style.left = Math.min(cw - 170, Math.max(0, x + 10)) + "px"; tip.style.top = "4px";
}
for (const id of ["chartQ", "chartS"]) {
  const c = $(id);
  charts[id] = {};
  c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); charts[id].hover = e.clientX - r.left; drawCharts(); });
  c.addEventListener("pointerleave", () => { charts[id].hover = null; const tip = c.parentElement.querySelector(".tip"); if (tip) tip.style.display = "none"; drawCharts(); });
}
function drawCharts() {
  if (!state.sim) return;
  const series = state.sim.stats.series;
  drawLineChart($("chartQ"), series, [{ key: "qW", color: "series-1", label: "Mainland side" }, { key: "qE", color: "series-2", label: "Island side" }], { min: 10, fmt: (v) => Math.round(v) + " cars" });
  drawLineChart($("chartS"), series, [{ key: "mph", color: "series-1", label: "Average speed" }], { min: 25, fmt: (v) => v.toFixed(1) + " mph" });
}

// ---------- panel ----------
const STATE_TEXT = {
  clearing: "Gates down, clearing the deck", raising: "Leaves going up", open: "Boats passing through",
  lowering: "Leaves coming down", reopening: "Gates lifting",
};
function nextWindow(sim) {
  const rule = sim.cfg.rule, tod = sim.tod;
  if (rule === "none") return "Never opens in this scenario";
  if (rule === "demand") return "Opens whenever a boat asks";
  if (tod < 7 * 3600 || tod > 18 * 3600 + 60) return "On request until 7 AM";
  const step = rule === "hourly" ? 3600 : 1800;
  let slot = Math.ceil((tod + 1) / step) * step;
  while (slot <= 18 * 3600) {
    const hr = slot / 3600;
    if (!(rule === "federal" && sim.cfg.day === "weekday" && (hr === 8 || hr === 12 || hr === 17))) return "Next window " + fmtClock(slot);
    slot += step;
  }
  return "On request after 6 PM";
}

const ETAS = [["ISL", "From St. Augustine Beach"], ["DAVIS", "From Davis Shores"], ["US1N", "From US-1 north"], ["KINGW", "From King St west"], ["SMN", "From San Marco Ave"]];
function updatePanel() {
  const sim = state.sim, br = sim.bridge;
  $("clock").innerHTML = `${fmtClock(sim.tod)}<small>${{ weekday: "Weekday", saturday: "Saturday", sunday: "Sunday" }[sim.cfg.day]}</small>`;
  const pill = $("pill"), closed = !br.roadOpen;
  pill.className = "pill" + (closed ? " closed" : "");
  const by = sim.bridgeY();
  const waiting = sim.boats.filter((b) => b.state === "waiting").length;
  const coming = sim.boats.filter((b) => b.state === "approach" && (by - b.y) * b.dir > 0).length;
  if (closed) {
    pill.textContent = br.state === "open" ? "Open for boats" : "Closed to cars";
    $("statusDetail").textContent = `${STATE_TEXT[br.state]} · road closed ${fmtDur(sim.t - br.current.start)}`;
  } else {
    pill.textContent = "Open to cars";
    if (waiting && sim.cfg.rule !== "none") { pill.className = "pill warn"; $("statusDetail").textContent = `Boat waiting. ${nextWindow(sim)}`; }
    else $("statusDetail").textContent = "Down and carrying traffic";
  }
  $("banner").classList.toggle("on", closed);
  $("banner").textContent = br.state === "open" ? "Bridge up: boats passing, road closed" : closed ? "Bridge closed: " + STATE_TEXT[br.state].toLowerCase() : "";
  const q = sim.queues();
  $("qW").textContent = q.w; $("qWs").textContent = q.w ? fmtQueueLen(q.w) : "cars";
  $("qE").textContent = q.e; $("qEs").textContent = q.e ? fmtQueueLen(q.e) : "cars";
  $("boats").textContent = waiting; $("boatsS").textContent = `${coming} on the way`;
  $("opens").textContent = br.log.length; $("nextOpen").textContent = nextWindow(sim);
  let onMap = 0, sp = 0;
  for (const l of sim.links) { onMap += l.count; sp += l.speedSum; }
  let entry = 0; for (const n of sim.zoneList) entry += n.queue.length;
  $("inNet").textContent = nf.format(onMap);
  $("entryQ").textContent = entry > 5 ? `${nf.format(entry)} waiting to get on the map` : `${sim.virtualList.length} detouring via SR-312`;
  $("speed").textContent = onMap ? (sp / onMap / MPH).toFixed(1) : "0";
  $("bridgeVol").textContent = nf.format(sim.stats.eb + sim.stats.wb);
  $("bridgeDir").textContent = `${nf.format(sim.stats.eb)} east, ${nf.format(sim.stats.wb)} west`;
  $("peds").textContent = nf.format(sim.stats.pedCrossings);
  $("eta").innerHTML = ETAS.map(([o, name]) => {
    const e = sim.eta(o, "CASA");
    if (!e) return "";
    const d = e.t - e.free;
    return `<span>${name}${e.viaDetour ? " <small>(via SR-312)</small>" : ""}</span><span class="t">${fmtDur(e.t)}</span><span class="d${d > 60 ? " up" : ""}">${d > 15 ? "+" + fmtDur(d) : "normal"}</span>`;
  }).join("");
  updateLog();
  if (!document.activeElement || document.activeElement.id !== "time") {
    $("time").value = Math.floor(sim.tod / 300) * 5;
    $("timeOut").textContent = fmtClock(Math.floor(sim.tod / 300) * 300);
  }
}

let lastLogKey = "";
function updateLog() {
  const log = state.sim.bridge.log;
  const key = log.map((o) => `${o.n}${o.reopen}${o.clearedAt}${o.peakW}${o.peakE}${o.boats}`).join("|");
  if (key === lastLogKey) return;
  lastLogKey = key;
  if (!log.length) { $("log").innerHTML = '<p class="empty">No openings yet today.</p>'; return; }
  const rows = log.slice().reverse().map((o) => {
    const dur = (o.reopen ?? state.sim.t) - o.start;
    const clear = o.clearedAt != null ? fmtDur(o.clearedAt - o.reopen) : o.reopen != null ? "clearing" : "closed";
    return `<tr><td>${fmtClock(o.start)}</td><td>${fmtDur(dur)}</td><td>${o.boats}</td><td>${o.peakW} / ${o.peakE}</td><td>${clear}</td></tr>`;
  }).join("");
  $("log").innerHTML = `<table><thead><tr><th>Gates down</th><th>Closed</th><th>Boats</th><th>Peak wait<br>mainland / island</th><th>Back to normal</th></tr></thead><tbody>${rows}</tbody></table>`;
}

// ---------- scenario controls ----------
for (const [k, s] of Object.entries(SEASONS)) $("season").add(new Option(s.label, k));
for (const [k, s] of Object.entries(RULES)) $("rule").add(new Option(s, k));
function syncControls() {
  const c = state.cfg;
  $("day").value = c.day; $("season").value = c.season; $("rule").value = c.rule;
  $("demand").value = Math.round(c.demand * 100); $("demandOut").textContent = Math.round(c.demand * 100) + "%";
  $("boatsR").value = Math.round(c.boats * 100); $("boatsOut").textContent = Math.round(c.boats * 100) + "%";
  $("pedsR").value = Math.round(c.peds * 100); $("pedsOut").textContent = Math.round(c.peds * 100) + "%";
  $("lift").value = Math.round(c.liftScale * 100);
  $("liftOut").textContent = c.liftScale === 1 ? "normal" : (c.liftScale > 1 ? "+" : "") + Math.round((c.liftScale - 1) * 100) + "%";
}
function setCfg(key, val) {
  state.cfg[key] = val;
  if (state.sim) state.sim.cfg[key] = val;
  syncControls();
  saveCfg();
}
$("day").onchange = (e) => setCfg("day", e.target.value);
$("season").onchange = (e) => setCfg("season", e.target.value);
$("rule").onchange = (e) => setCfg("rule", e.target.value);
$("demand").oninput = (e) => setCfg("demand", e.target.value / 100);
$("boatsR").oninput = (e) => setCfg("boats", e.target.value / 100);
$("pedsR").oninput = (e) => setCfg("peds", e.target.value / 100);
$("lift").oninput = (e) => setCfg("liftScale", e.target.value / 100);
$("heat").onchange = (e) => { state.heat = e.target.checked; };
$("ring").onchange = (e) => { state.ring = e.target.checked; };
function saveCfg() { try { localStorage.setItem("boltraffic.cfg", JSON.stringify(state.cfg)); } catch {} }
function loadCfg() {
  try {
    const c = JSON.parse(localStorage.getItem("boltraffic.cfg") || "null");
    if (c) for (const k of ["day", "season", "rule", "demand", "boats", "peds", "liftScale"]) if (k in c) state.cfg[k] = c[k];
    if (!SEASONS[state.cfg.season]) state.cfg.season = DEFAULTS.season;
    if (!RULES[state.cfg.rule]) state.cfg.rule = DEFAULTS.rule;
  } catch {}
}

$("time").oninput = (e) => { $("timeOut").textContent = fmtClock(e.target.value * 60); };
$("time").onchange = (e) => jumpTo(e.target.value * 60);
for (const b of $("presets").querySelectorAll("button")) b.onclick = () => jumpTo(+b.dataset.t * 60);

// Run the sim headless for a while without freezing the page.
function fastForward(sim, seconds, text) {
  return new Promise((resolve) => {
    const steps = Math.round(seconds / DT);
    let done = 0;
    state.busy = true; $("busy").classList.add("on");
    const tick = () => {
      const t0 = performance.now();
      while (done < steps && performance.now() - t0 < 30) { for (let i = 0; i < 200 && done < steps; i++, done++) sim.step(DT); }
      $("busyText").textContent = `${text} ${Math.round((done / steps) * 100)}%`;
      if (done < steps) requestAnimationFrame(tick);
      else { state.busy = false; $("busy").classList.remove("on"); resolve(); }
    };
    tick();
  });
}

async function jumpTo(tod) {
  if (state.busy) return;
  const sim = state.sim;
  const cur = sim.tod;
  if (tod > cur && tod - cur <= 6 * 3600) {
    await fastForward(sim, tod - cur, "Simulating to " + fmtClock(tod) + "…");
  } else {
    const start = Math.max(0, tod - WARMUP);
    const s = new Sim({ ...state.cfg, startTod: start });
    await fastForward(s, tod - start, "Building traffic for " + fmtClock(tod) + "…");
    state.sim = s;
  }
  lastLogKey = "";
  updatePanel(); drawCharts();
}

// ---------- transport ----------
$("play").onclick = () => {
  state.playing = !state.playing;
  $("play").textContent = state.playing ? "Pause" : "Play";
  $("play").setAttribute("aria-label", state.playing ? "Pause" : "Play");
};
for (const b of document.querySelectorAll(".speeds button")) {
  b.onclick = () => {
    state.speed = +b.dataset.speed;
    for (const o of document.querySelectorAll(".speeds button")) o.setAttribute("aria-pressed", String(o === b));
  };
}
$("raise").onclick = () => { state.sim.forceOpening(); };

// ---------- map interaction ----------
const pointers = new Map();
let pinch = null, dragMoved = false;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  dragMoved = false;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: state.view.k };
  }
  canvas.classList.add("dragging");
});
canvas.addEventListener("pointermove", (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (pointers.size === 2 && pinch) {
    p.x = e.offsetX; p.y = e.offsetY;
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.k * (d / pinch.d)) / state.view.k);
    dragMoved = true;
    return;
  }
  const dx = e.offsetX - p.x, dy = e.offsetY - p.y;
  if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
  state.view.cx -= dx / state.view.k; state.view.cy += dy / state.view.k;
  p.x = e.offsetX; p.y = e.offsetY;
});
const endPointer = (e) => {
  const wasDrag = dragMoved;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (!pointers.size) canvas.classList.remove("dragging");
  if (!wasDrag && e.type === "pointerup") pick(e.offsetX, e.offsetY);
};
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
canvas.addEventListener("keydown", (e) => {
  const step = 60 / state.view.k;
  if (e.key === "ArrowLeft") state.view.cx -= step; else if (e.key === "ArrowRight") state.view.cx += step;
  else if (e.key === "ArrowUp") state.view.cy += step; else if (e.key === "ArrowDown") state.view.cy -= step;
  else if (e.key === "+" || e.key === "=") zoomAt(W / 2, H / 2, 1.25); else if (e.key === "-") zoomAt(W / 2, H / 2, 0.8);
  else return;
  e.preventDefault();
});
$("zin").onclick = () => zoomAt(W / 2, H / 2, 1.35);
$("zout").onclick = () => zoomAt(W / 2, H / 2, 1 / 1.35);
$("zhome").onclick = () => homeView();

function pick(px, py) {
  const sim = state.sim, tip = $("tip");
  // Casa Reina marker.
  if (Math.hypot(px - sx(-26), py - (sy(28) - 14)) < 14) {
    const e = sim.eta("ISL", "CASA");
    state.selected = { html: `<b>Casa Reina</b>1 Anderson Circle, on the bayfront at the foot of the Bridge of Lions.${e ? `<br>From the beach right now: ${fmtDur(e.t)}` : ""}`, x: px, y: py };
    showTip(); return;
  }
  let best = null, bd = 14;
  for (const l of sim.links) {
    if (l.virtual) continue;
    for (let i = 0; i <= 20; i++) {
      const [x, y] = linkPoint(l, (l.len * i) / 20, (l.lanes * laneW()) / 2);
      const d = Math.hypot(x - px, y - py);
      if (d < bd) { bd = d; best = l; }
    }
  }
  if (!best) { state.selected = null; tip.style.display = "none"; return; }
  state.selected = { link: best, x: px, y: py };
  showTip();
}
function showTip() {
  const sel = state.selected, tip = $("tip");
  if (!sel) { tip.style.display = "none"; return; }
  if (sel.link) {
    const l = sel.link, sim = state.sim;
    const to = sim.nodes[l.to].label;
    const mph = l.count ? (l.speedSum / l.count / MPH).toFixed(0) : (l.vmax / MPH).toFixed(0);
    tip.innerHTML = `<b>${l.name}</b>Toward ${to}<br>${l.count} cars, ${l.stopped} stopped<br>Average ${mph} mph (limit ${Math.round(l.vmax / MPH)})<br>Time to drive it now: ${fmtDur(l.cost)}`;
  } else tip.innerHTML = sel.html;
  tip.style.display = "block";
  const r = canvas.getBoundingClientRect();
  tip.style.left = Math.min(r.width - 270, sel.x + 12) + "px";
  tip.style.top = Math.min(r.height - 120, sel.y + 12) + "px";
}

// ---------- full-day comparison ----------
let impactBars = null;
$("impact").onclick = async () => {
  if (state.busy) return;
  const btn = $("impact"), prog = $("impactProg"), out = $("impactOut");
  btn.disabled = true; prog.style.display = "block"; out.style.display = "none";
  const wasPlaying = state.playing; state.playing = false;
  const cfg = { ...state.cfg, startTod: 0 };
  const a = new Sim({ ...cfg }), b = new Sim({ ...cfg, rule: "none" });
  const steps = Math.round(86399 / DT);
  let done = 0;
  await new Promise((resolve) => {
    const tick = () => {
      const t0 = performance.now();
      while (done < steps && performance.now() - t0 < 28) { for (let i = 0; i < 100 && done < steps; i++, done++) { a.step(DT); b.step(DT); } }
      prog.firstElementChild.style.width = (done / steps) * 100 + "%";
      btn.textContent = `Running… ${Math.round((done / steps) * 100)}%`;
      if (done < steps) requestAnimationFrame(tick); else resolve();
    };
    tick();
  });
  const A = a.summary(), B = b.summary();
  const extra = A.vehHours - B.vehHours;
  const perOpen = A.openings ? extra / A.openings : 0;
  const addBridge = A.avgBridgeDelay - B.avgBridgeDelay;
  const worst = a.bridge.log.reduce((m, o) => Math.max(m, o.peakW + o.peakE), 0);
  out.innerHTML = `
    <div class="tiles">
      <div class="tile"><div class="k">Extra time in traffic</div><div class="v">${nf.format(Math.round(extra))}</div><div class="s">vehicle-hours over the day</div></div>
      <div class="tile"><div class="k">Per opening</div><div class="v">${perOpen.toFixed(0)}</div><div class="s">vehicle-hours, ${A.openings} openings</div></div>
      <div class="tile"><div class="k">Extra delay per bridge trip</div><div class="v">${fmtDur(addBridge)}</div><div class="s">min:sec on average</div></div>
      <div class="tile"><div class="k">Worst wait for the bridge</div><div class="v">${worst}</div><div class="s">cars, both sides</div></div>
    </div>
    <p class="chart-title">Extra vehicle-hours by hour</p>
    <div class="chart"><canvas id="impactBars" aria-label="Bar chart of extra vehicle-hours of delay by hour of day"></canvas></div>
    <p class="note">${nf.format(A.bridgeVolume)} bridge crossings with openings, ${nf.format(B.bridgeVolume)} without. ${A.deterred ? nf.format(A.deterred) + " trips put off because of backups. " : ""}Same cars, same departure times; only the bridge differs.</p>`;
  out.style.display = "block";
  impactBars = $("impactBars");
  impactBars._data = A.vehHoursByHour.map((v, i) => v - B.vehHoursByHour[i]);
  sizeChart(impactBars); drawBars();
  impactBars.addEventListener("pointermove", (e) => { const r = impactBars.getBoundingClientRect(); impactBars._hover = e.clientX - r.left; drawBars(); });
  impactBars.addEventListener("pointerleave", () => { impactBars._hover = null; const t = impactBars.parentElement.querySelector(".tip"); if (t) t.style.display = "none"; drawBars(); });
  btn.disabled = false; btn.textContent = "Run full-day comparison"; prog.style.display = "none";
  state.playing = wasPlaying;
};
function drawBars() {
  const c = impactBars;
  if (!c || !c._data) return;
  const f = chartFrame(c), { g, w, h, l, r, t, b } = f, data = c._data;
  const pw = w - l - r, ph = h - t - b;
  let max = Math.max(1, ...data), min = Math.min(0, ...data);
  const step = niceStep(max - min);
  max = Math.ceil(max / step) * step; min = Math.floor(min / step) * step;
  const Y = (v) => t + ph - ((v - min) / (max - min)) * ph;
  g.strokeStyle = C.line; g.fillStyle = C.muted; g.font = "11px system-ui, sans-serif"; g.textAlign = "right"; g.textBaseline = "middle";
  for (let v = min; v <= max + 1e-9; v += step) { g.beginPath(); g.moveTo(l, Y(v) + 0.5); g.lineTo(w - r, Y(v) + 0.5); g.stroke(); g.fillText(String(Math.round(v)), l - 6, Y(v)); }
  const bw = pw / 24;
  const hv = c._hover != null ? Math.floor((c._hover - l) / bw) : -1;
  data.forEach((v, i) => {
    const x = l + i * bw + 1, y0 = Y(0), y1 = Y(v);
    g.fillStyle = C["series-1"]; g.globalAlpha = hv === -1 || hv === i ? 1 : 0.55;
    const top = Math.min(y0, y1), hgt = Math.max(1, Math.abs(y1 - y0));
    g.beginPath(); g.roundRect(x, top, bw - 2, hgt, v >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3]); g.fill();
  });
  g.globalAlpha = 1; g.fillStyle = C.muted; g.textAlign = "center"; g.textBaseline = "top";
  for (const hr of [0, 6, 12, 18]) g.fillText(hr === 0 ? "12a" : hr === 12 ? "12p" : hr < 12 ? hr + "a" : hr - 12 + "p", l + hr * bw + bw / 2, t + ph + 5);
  let tip = c.parentElement.querySelector(".tip");
  if (hv >= 0 && hv < 24) {
    if (!tip) { tip = document.createElement("div"); tip.className = "tip"; c.parentElement.appendChild(tip); }
    tip.style.display = "block";
    tip.innerHTML = `<b>${fmtClock(hv * 3600)} to ${fmtClock((hv + 1) * 3600)}</b>${data[hv] >= 0 ? "+" : ""}${data[hv].toFixed(1)} vehicle-hours`;
    tip.style.left = Math.min(w - 170, l + hv * bw + bw) + "px"; tip.style.top = "4px";
  }
}

// ---------- main loop ----------
let lastFrame = performance.now(), lastPanel = 0, lastChart = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.sim && state.playing && !state.busy) {
    state.acc += dt * state.speed;
    const t0 = performance.now();
    while (state.acc >= DT) {
      state.sim.step(DT); state.acc -= DT;
      if (performance.now() - t0 > 24) { state.acc = 0; break; }
    }
  }
  if (state.sim) {
    drawMap();
    if (state.selected) showTip();
    if (now - lastPanel > 250) { updatePanel(); lastPanel = now; }
    if (now - lastChart > 1000) { drawCharts(); lastChart = now; }
  }
  requestAnimationFrame(frame);
}

async function init() {
  loadCfg();
  syncControls();
  resize();
  homeView();
  window.addEventListener("resize", () => { const c = { x: state.view.cx, y: state.view.cy }; resize(); state.view.cx = c.x; state.view.cy = c.y; });
  const target = DEFAULTS.startTod;
  const s = new Sim({ ...state.cfg, startTod: target - WARMUP });
  state.sim = s;
  await fastForward(s, WARMUP, "Building traffic…");
  updatePanel(); drawCharts();
  requestAnimationFrame(frame);
}
init();
