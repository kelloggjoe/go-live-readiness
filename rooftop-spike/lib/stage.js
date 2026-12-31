// The rooftop: sand court, net, skyline, crowd and weather. Everything that never moves is merged into a few meshes.
import { HX as COURT, HZ as CZ, NET, NET_LOW, RAIL_X, RAIL_Z } from './sim.js';
import { T, LOOK, geo, add, glow, mat, toon, paint, gather, pivot, softDot, halo } from './kit.js';
import { THEMES, L, W, roofing, sand, venue } from './venues.js';
export { THEMES };
// The sand lies .35 above the roof, and the stand and skyline are pulled in close behind it.
const HX = L / 2, HZ = W / 2, SHIFT = 8.7, DROP = -.35;
export class Stage {
  constructor(scene) {
    const world = this.world = scene; this.s = this.back = new T.Group(); this.back.position.set(0, DROP, SHIFT); world.add(this.back); const S = this.fixed = new T.Group(); this.time = { value: 0 }; this.cheerU = { value: 0 };
    this.hemi = new T.HemisphereLight(); this.sun = new T.DirectionalLight(); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -13, near: 5, far: 80 }); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .04; world.add(this.hemi, this.sun, this.sun.target);
    const H = new T.Group(); this.home = []; this.venues = {}; this.tint = [0, 1].map(i => toon({ color: LOOK[i].ui })); this.sky(); this.roof(S); this.city(S, H); this.rainfall(); this.pit(); this.net();
    for (const G of [S, H]) for (const cast of [true, false]) { const m = new T.Mesh(gather(G, null, o => o.castShadow === cast), paint); if (G === H) this.home.push(m); m.castShadow = cast; m.receiveShadow = !cast; this.s.add(m); }
    this.theme('dusk');
  }
  // name is the stadium, teams the two sides, as places in the engine's list
  theme(name, teams = [0, 1], hx = COURT, hz = CZ) {
    const h = THEMES[name] || THEMES.dusk; if (!THEMES[name]) name = 'dusk'; this.name = name; this.wet = !!h.rain; this.day = !!h.day || name === 'dawn'; this.dimmed = 0;
    const style = h.sign ? name : 'roof'; if (style !== this.floorKey) { this.floorKey = style; this.floor.material.map?.dispose(); this.floor.material.map = roofing(style); this.floor.material.needsUpdate = true; }
    if (String(teams) !== this.crowdKey) { this.crowdKey = String(teams); teams.forEach((t, i) => this.tint[i].color.set(LOOK[t].ui)); this.fans(teams); }
    this.netG.scale.z = hz / CZ; const court = teams + '/' + hx + '/' + hz; if (court !== this.courtKey) { this.courtKey = court; this.sand.material.map?.dispose(); this.sand.material.map = sand(teams, hx, hz); this.sand.material.needsUpdate = true; } // shorter for twos and threes, bigger for sixes
    if (style !== 'roof' && !this.venues[name]) this.s.add(this.venues[name] = venue(name, this.time)); for (const k in this.venues) this.venues[k].visible = k === name; for (const o of this.home) o.visible = !h.bare; this.sign(h.sign || ['SPIKE', '#f52232', '#ff8a94']); const x = this.skyC.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [0, .4, .62, .76, .84, 1].forEach((u, i) => g.addColorStop(u, h.sky[i])); x.fillStyle = g; x.fillRect(0, 0, 4, 256); this.skyT.needsUpdate = true;
    this.world.fog.color.set(h.fog); this.hemi.color.set(h.hemi[0]); this.hemi.groundColor.set(h.hemi[1]); this.hemi.intensity = h.hemi[2]; this.sun.color.set(h.sun[0]); this.sun.intensity = h.sun[1]; this.sun.position.set(h.sun[2] * .8, h.sun[3], h.sun[4] * .8);
    this.floor.material.color.set(h.court); this.sandC = new T.Color(h.sand || 0xffffff); this.sand.material.color.copy(this.sandC); this.boardM.color.set(this.wet ? 0x9fb0cc : 0xffffff); this.beams.visible = !this.day; this.lamps.forEach(l => { l.material.opacity = this.day ? .25 : .95; }); this.boxes.material.color.set(h.city); this.moon.visible = this.moonGlow.visible = !!h.moon; this.stars.visible = h.stars > 0; this.rain.visible = !!h.rain; this.bulbGlow.material.opacity = this.day ? .2 : .55;
  }
  static(g, kind, m, ...a) { const o = add(g, kind, m, ...a); o.castShadow = false; return o; }
  roof(S) {
    const s = this.s, f = this.floor = new T.Mesh(new T.PlaneGeometry(L, W), new T.MeshLambertMaterial()); f.rotation.x = -Math.PI / 2; f.position.z = 3 - SHIFT; f.receiveShadow = true; s.add(f);
    this.static(S, 'b', 0x1c2540, 0, -15.06, 0, 106, 30, 54); // the building
    for (const z of [-26.6, 26.6]) this.static(S, 'b', 0x39435f, 0, .2, z, 106, .7, .8); for (const x of [-52.6, 52.6]) this.static(S, 'b', 0x39435f, x, .2, 0, .8, .7, 54);
    // rooftop clutter: vents, ducts, a hatch, planters
    for (const [x, z, h] of [[-47, 7, 2.2], [-47, 10.5, 1.5], [47, 9, 2], [47.5, -9, 2.6], [-47.5, -9, 1.8]]) { add(S, 'b', 0x4a5470, x, h / 2, z, 2.4, h, 2.4); add(S, 'c', 0x292d35, x, h + .15, z, .85, .3, .85); this.static(S, 'c', 0x14171f, x, h + .31, z, .65, .05, .65); }
    add(S, 'c', 0x8d97ab, 47.4, .9, 0, .5, 13, .5, [Math.PI / 2, 0, 0]); add(S, 'c', 0x8d97ab, -47.4, .9, 0, .5, 10, .5, [Math.PI / 2, 0, 0]);
    for (const x of [-37, -24, -10, 10, 24, 37]) { this.static(S, 'b', 0x292d35, x, .5, 21, 4, .8, 1); for (let i = 0; i < 6; i++) this.static(S, 's', i % 2 ? 0x2f9e47 : 0x237a37, x - 1.6 + i * .65, 1.1 + (i % 3) * .12, 21 + (i % 2 - .5) * .3, .5, .45, .45); }
  }
  // A shallow box of sand with timber sides and painted boards round the back
  pit() {
    const w = this.world, G = new T.Group(), X = RAIL_X - .2, Z = RAIL_Z - .2, wood = 0x7b5a45, dark = 0x5d4336; this.sand = new T.Mesh(new T.PlaneGeometry(RAIL_X * 2, RAIL_Z * 2), new T.MeshLambertMaterial()); this.sand.rotation.x = -Math.PI / 2; this.sand.receiveShadow = true; w.add(this.sand);
    for (const e of [-1, 1]) { for (let i = 0; i < 10; i++) { const l = RAIL_X * 2 / 10; add(G, 'b', i % 2 ? wood : dark, -RAIL_X + (i + .5) * l, -.13, e * (Z + .32), l - .05, .5, .36); } for (let i = 0; i < 6; i++) { const l = RAIL_Z * 2 / 6; add(G, 'b', i % 2 ? dark : wood, e * (X + .32), -.13, -RAIL_Z + (i + .5) * l, .36, .5, l - .05); } }
    // corner posts for the string lights, a cooler, towels and a rake
    for (const e of [-1, 1]) { add(G, 'b', 0x292d35, e * 12.4, .15, -RAIL_Z - 1.15, 3.4, .5, .9); add(G, 'b', e < 0 ? 0xf52232 : 0x175cff, e * 11.2, .62, -RAIL_Z - 1.15, .9, .5, .7); add(G, 'b', 0xffffff, e * 11.2, .9, -RAIL_Z - 1.15, .94, .1, .74); add(G, 'b', 0xffffff, e * 12.9, .45, -RAIL_Z - 1.1, .9, .14, .7); add(G, 'b', e < 0 ? 0xf52232 : 0x175cff, e * 12.9, .54, -RAIL_Z - 1.1, .92, .05, .3); }
    const m = new T.Mesh(gather(G), paint); m.castShadow = m.receiveShadow = true; w.add(m); this.boards(); const n = 200, geoD = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); // footprints that build up as people play
    this.prints = new T.InstancedMesh(geoD, new T.MeshBasicMaterial({ map: dent(), transparent: true, depthWrite: false, opacity: .8 }), n); this.prints.frustumCulled = false; this.prints.count = 0; this.pn = 0; w.add(this.prints);
    this.craters = new T.InstancedMesh(geoD, new T.MeshBasicMaterial({ map: pock(), transparent: true, depthWrite: false }), 8); this.craters.frustumCulled = false; this.craters.count = 0; this.craters.renderOrder = 1; this.cn = 0; w.add(this.craters);
  }
  step(x, z, a, l, wd) { if (Math.abs(x) > RAIL_X - .5 || Math.abs(z) > RAIL_Z - .5) return; const P = this.prints, i = this.pn++ % 200; mA.makeRotationY(-a).scale(vA.set(l, 1, wd)).setPosition(x, .012 + (i % 5) * .0012, z); P.setMatrixAt(i, mA); P.count = Math.min(200, this.pn); P.instanceMatrix.needsUpdate = true; }
  // The hole a hard hit leaves, longer the way the ball was going
  crater(x, z, a, r) { const P = this.craters, i = this.cn++ % 8; mA.makeRotationY(-a).scale(vA.set(r * 1.2, 1, r)).setPosition(x + Math.cos(a) * r * .08, .02 + i * .0015, z + Math.sin(a) * r * .08); P.setMatrixAt(i, mA); P.count = Math.min(8, this.cn); P.instanceMatrix.needsUpdate = true; }
  sweep() { this.pn = this.cn = 0; this.prints.count = this.craters.count = 0; }
  // Posts, cable, antennae, and the net itself, which ripples when something hits it
  net() {
    const w = this.netG = new T.Group(); this.world.add(w); const G = new T.Group(), Zp = CZ + 1.05; for (const e of [-1, 1]) { add(G, 'c', 0xd7dce6, 0, 1.45, e * Zp, .07, 2.8, .07); add(G, 'c', 0x101d45, 0, .85, e * Zp, .165, 1.6, .165); for (const y of [.3, .85, 1.4]) add(G, 'c', 0xffffff, 0, y, e * Zp, .17, .06, .17); add(G, 's', 0xffffff, 0, 2.87, e * Zp, .1);
      
      for (let i = 0; i < 8; i++) add(G, 'c', i % 2 ? 0xffffff : 0xf52232, 0, NET_LOW + .125 + i * .25, e * CZ, .032, .25, .032); add(G, 'c', 0xe9eef7, 0, NET - .04, e * (CZ + .7), .018, .75, .018, [Math.PI / 2, 0, 0]); add(G, 'c', 0xe9eef7, 0, NET_LOW + .04, e * (CZ + .7), .014, .75, .014, [Math.PI / 2, 0, 0]); }
    const m = new T.Mesh(gather(G), paint); m.castShadow = true; w.add(m); const S = new T.Mesh(new T.BoxGeometry(.05, .1, CZ * 2 + .6), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); S.position.y = NET - .05; S.castShadow = true; w.add(S);
    // the tapes are solid, so the net still reads when you look along it
    const B = new T.Group(); this.static(B, 'b', 0xffffff, 0, NET - .075, 0, .09, .15, CZ * 2 + .5); this.static(B, 'b', 0x175cff, 0, NET - .075, 0, .094, .045, CZ * 2 + .5); this.static(B, 'b', 0xffffff, 0, NET_LOW + .04, 0, .06, .08, CZ * 2 + .5); w.add(new T.Mesh(gather(B), paint));
    const c = document.createElement('canvas'), K = 2048, H = 256; c.width = K; c.height = H; const x = c.getContext('2d'); x.strokeStyle = 'rgba(16,20,34,.95)'; x.lineWidth = 6.5; const q = K / 56; x.beginPath(); for (let i = 0; i <= 56; i++) { x.moveTo(i * q, 0); x.lineTo(i * q, H); } for (let i = 1; i < 7; i++) { x.moveTo(0, i * H / 7); x.lineTo(K, i * H / 7); } x.stroke(); x.fillStyle = '#fff'; x.fillRect(0, 0, 14, H); x.fillRect(K - 14, 0, 14, H);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; const hgt = NET - NET_LOW, mt = this.netM = new T.MeshLambertMaterial({ map: t, transparent: true, side: T.DoubleSide, alphaTest: .02 }); this.hit = { value: new T.Vector4(0, 0, 9, 0) };
    mt.onBeforeCompile = sh => { sh.uniforms.uH = this.hit; sh.uniforms.uT = this.time; sh.vertexShader = 'uniform vec4 uH; uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float d = distance(position.xy, uH.xy), pin = smoothstep(5.3, 4.2, abs(position.x)) * smoothstep(1., .6, uv.y); transformed.z += pin * (uH.w * exp(-uH.z * 4.5) * (exp(-d * d * .8) * cos(uH.z * 15.) + .25 * cos(d * 2.2 - uH.z * 17.) * exp(-d * .35)) + sin(uT * 1.3 + position.x * .7) * .018 * (1. - uv.y));'); };
    const n = this.mesh = new T.Mesh(new T.PlaneGeometry(CZ * 2 + .6, hgt, 60, 6), mt); n.rotation.y = -Math.PI / 2; n.position.y = NET_LOW + hgt / 2; n.renderOrder = 1; w.add(n);
  }
  // something hits the net at height y and depth z, moving at v along x
  ripple(y, z, v) { this.hit.value.set(z / this.netG.scale.z, y - (NET + NET_LOW) / 2, 0, Math.max(-.75, Math.min(.75, -v * .055))); }
  // Painted boards behind the sand: paws and feathers between stripes
  boards() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'), P = [['#f52232', '#ffffff'], ['#090b10', '#ffffff'], ['#175cff', '#ffffff'], ['#101d45', '#00d8ff']];
    P.forEach(([bg, fg], i) => { const u = i * 256; x.fillStyle = bg; x.fillRect(u, 0, 256, 64); x.fillStyle = fg; x.globalAlpha = .9; const e = (a, b, p, q, t = 0) => { x.beginPath(); x.ellipse(u + a, b, p, q, t, 0, 7); x.fill(); };
      if (i === 0) for (const k of [44, 128, 212]) { e(k, 42, 13, 10); e(k - 15, 26, 5, 7, -.4); e(k - 5, 18, 5, 8); e(k + 6, 18, 5, 8); e(k + 16, 26, 5, 7, .4); }
      if (i === 1) for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(u + 10 + k * 36, 10); x.lineTo(u + 26 + k * 36, 10); x.lineTo(u + 40 + k * 36, 32); x.lineTo(u + 26 + k * 36, 54); x.lineTo(u + 10 + k * 36, 54); x.lineTo(u + 24 + k * 36, 32); x.fill(); }
      if (i === 2) for (const k of [44, 128, 212]) { e(k, 32, 30, 9, -.35); x.strokeStyle = bg; x.lineWidth = 3; x.beginPath(); x.moveTo(u + k - 28, 43); x.lineTo(u + k + 24, 23); x.stroke(); }
      if (i === 3) for (let k = 0; k < 6; k++) { e(28 + k * 40, 32, 11, 11); x.fillStyle = bg; e(28 + k * 40, 32, 5, 5); x.fillStyle = fg; } x.globalAlpha = 1; x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(u, 0, 3, 64); });
    x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, 0, 1024, 4); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8;
    this.board = new T.Group(); const mt = new T.MeshBasicMaterial({ map: t }), put = (x, z, l, r, u) => { const g = new T.PlaneGeometry(l, .8), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, u + uv.getX(i) * l / 14); const m = new T.Mesh(g, mt); m.position.set(x, .42, z); m.rotation.y = r; this.board.add(m); const bk = new T.Mesh(new T.BoxGeometry(l, .82, .12), new T.MeshLambertMaterial({ color: 0x14171f })); bk.position.set(x - Math.sin(r) * .07, .42, z - Math.cos(r) * .07); bk.rotation.y = r; this.board.add(bk); };
    put(-7.6, -RAIL_Z - .42, 13, 0, 0); put(7.6, -RAIL_Z - .42, 13, 0, .5); put(-RAIL_X - .42, -1.6, 14, Math.PI / 2, .2); put(RAIL_X + .42, -1.6, 14, -Math.PI / 2, .7); this.boardM = mt; this.world.add(this.board);
  }
  sky() {
    const s = this.world, c = this.skyC = document.createElement('canvas'); c.width = 4; c.height = 256; const t = this.skyT = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const dome = new T.Mesh(new T.SphereGeometry(190, 24, 16), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, depthWrite: false })); dome.position.y = -20; s.add(dome);
    this.moon = new T.Mesh(new T.CircleGeometry(6, 40), new T.MeshBasicMaterial({ color: 0xffffff, fog: false })); this.moon.position.set(52, 52, -120); this.moonGlow = halo(52, 52, -121, 46, 0xcfe0ff, .5); s.add(this.moon, this.moonGlow);
    const P = []; for (let i = 0; i < 160; i++) { const a = Math.random() * 6.3, e = .35 + Math.random() * 1.1; P.push(Math.cos(a) * Math.cos(e) * 180, Math.sin(e) * 180 - 20, Math.sin(a) * Math.cos(e) * 180); }
    this.stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(P, 3)), new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .6, fog: false })); s.add(this.stars);
    this.neonC = document.createElement('canvas'); this.neonC.width = 1024; this.neonC.height = 256; this.neonT = new T.CanvasTexture(this.neonC); this.neonT.colorSpace = T.SRGBColorSpace; this.neon = new T.Mesh(new T.PlaneGeometry(12, 3), new T.MeshBasicMaterial({ map: this.neonT, transparent: true, depthWrite: false, fog: false })); this.neon.position.set(-9, 6.1, -HZ - 8.2); this.neonGlow = halo(-9, 6.1, -HZ - 8.6, 15, 0xf52232, .3); this.back.add(this.neon, this.neonGlow);
  }
  // The neon over the stand
  sign([word, hue, pale]) {
    if (word === this.word) return; this.word = word; const q = this.neonC.getContext('2d'); q.clearRect(0, 0, 1024, 256); let px = 176; do { q.font = `400 ${px}px Ruckus, Impact, "Arial Black", sans-serif`; px -= 6; } while (q.measureText(word).width > 930); q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round';
    for (const [w, k, b] of [[16, hue, 46], [9, pale, 18], [4, '#ffffff', 0]]) { q.lineWidth = w; q.strokeStyle = k; q.shadowColor = hue; q.shadowBlur = b; q.strokeText(word, 512, 134); } this.neonT.needsUpdate = true; this.neonGlow.material.color.set(hue);
  }
  city(S, H) {
    const s = this.s, rnd = i => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); };
    const box = this.boxes = new T.InstancedMesh(geo.b, new T.MeshLambertMaterial(), 90), win = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(), 1100), m = new T.Matrix4(), c = new T.Color(); let w = 0; this.beacons = [];
    box.material.onBeforeCompile = sh => { sh.vertexShader = 'varying float vH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = (instanceMatrix * vec4(position, 1.)).y;'); sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(.55, 1.12, smoothstep(-12., 26., vH));'); };
    for (let i = 0; i < 90; i++) {
      const row = i % 3, x = -110 + (i / 3 | 0) * 7.6 + rnd(i) * 3, z = -38 - row * 16 - rnd(i + 9) * 6, h = 16 + rnd(i + 3) * (18 + row * 14), wd = 6 + rnd(i + 5) * 4, y = -22;
      m.makeScale(wd, h, 7).setPosition(x, y + h / 2, z); box.setMatrixAt(i, m); if (row < 2) { this.static(H, 'b', row ? 0x22305c : 0x18234a, x, y + h + .25, z, wd + .5, .6, 7.4); const q = rnd(i + 21); if (q < .35) { this.static(H, 'c', 0x3a4260, x + wd * .2, y + h + 1.7, z, .9, 1.8, .9); this.static(H, 'k', 0x1a2138, x + wd * .2, y + h + 2.9, z, 1.05, .7, 1.05); } else if (q < .7) { const t = 3 + q * 4; this.static(H, 'c', 0x101524, x - wd * .2, y + h + t / 2, z, .07, t, .07); this.beacons.push(x - wd * .2, y + h + t, z); } else this.static(H, 'b', 0x2c3a68, x, y + h + .9, z, wd * .45, 1.2, 3); } box.setColorAt(i, c.setHSL(.62 + rnd(i) * .02, .55, .13 + row * .06));
      for (let k = 0; k < 12; k++) { m.makeScale(.7, .95, 1).setPosition(x - wd / 2 + 1 + Math.floor(rnd(i * 31 + k) * (wd - 1.5) / 1.4) * 1.4, y + h - 1.6 - Math.floor(rnd(i * 17 + k) * 7) * 2, z + 3.56); win.setMatrixAt(w, m); win.setColorAt(w++, c.set(rnd(k + i) > .35 ? 0xffffff : 0x00d8ff)); }
    }
    win.count = w; s.add(box, win); this.home.push(box, win);
    this.beacon = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(this.beacons, 3)), new T.PointsMaterial({ map: softDot, color: 0xf52232, size: 3.2, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); s.add(this.beacon); this.home.push(this.beacon);
    // floodlights behind the stand, with faint beams
    this.lamps = []; this.beams = new T.Group(); s.add(this.beams); const bm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ float a = pow(u.y, 2.2) * smoothstep(0., .35, u.x) * smoothstep(1., .65, u.x); gl_FragColor = vec4(.8, .9, 1., a * .15); }' });
    for (const q of [-31, 31]) { const z = -HZ - 10.5; add(S, 'c', 0x14171f, q, 6.5, z, .22, 13, .22); this.static(S, 'b', 0x14171f, q, 13.4, z, 5.6, 2.5, .35); for (let i = 0; i < 8; i++) { const a = q - 2 + (i % 4) * 1.33, y = 12.85 + (i / 4 | 0) * 1.15; this.static(S, 'c', glow(0xffffff), a, y, z + .22, .46, .1, .46, [Math.PI / 2, 0, 0]); }
      const l = halo(q, 13.4, z + .6, 11, 0xcfe0ff, .95); s.add(l); this.lamps.push(l);
      const g = new T.PlaneGeometry(1, 1), p = g.attributes.position, to = q * .45; for (const [i, v] of [[0, [q - 2.6, 13.4, z + .3]], [1, [q + 2.6, 13.4, z + .3]], [2, [to - 11, .1, -2]], [3, [to + 11, .1, -2]]]) p.setXYZ(i, ...v); const o = new T.Mesh(g, bm); o.frustumCulled = false; this.beams.add(o); }
    for (const [x, z] of [[-40, -21.5], [33, -22.5]]) { const g = pivot(H, x, 0, z); for (const a of [-1, 1]) for (const b of [-1, 1]) add(g, 'c', 0x1a1f2e, a * 1.4, 1.5, b * 1.4, .12, 3, .12); add(g, 'c', 0x8d97ab, 0, 4.6, 0, 2.3, 3.4, 2.3); add(g, 'k', 0x292d35, 0, 7, 0, 2.6, 1.5, 2.6); for (const y of [3.6, 5.6]) add(g, 'c', 0x1a1f2e, 0, y, 0, 2.34, .12, 2.34); }
    for (const d of [-4.4, 4.4]) this.static(S, 'c', 0x101524, d - 9, 3.1, -HZ - 8.6, .12, 6.6, .12); this.static(S, 'b', 0x101524, -9, 7, -HZ - 8.6, 11, .13, .13);
    for (let k = 0; k < 4; k++) this.static(S, 'b', 0x2a3350, -3, .4 + k * .4, -HZ - 2.2 - k * 1.4, 62, .8 + k * .8, 1.4);
    const L1 = [], bulbs = []; for (let i = 0; i < 90; i++) { const u = i / 89, x = -HX + u * L, y = 5.2 - Math.abs(Math.sin(u * Math.PI * 8)) * 1.1; L1.push(new T.Vector3(x, y, -HZ - .5)); if (i % 2) bulbs.push(x, y - .15, -HZ - .5); }
    s.add(new T.Line(new T.BufferGeometry().setFromPoints(L1), new T.LineBasicMaterial({ color: 0x101524 }))); const BG = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(bulbs, 3));
    s.add(new T.Points(BG, new T.PointsMaterial({ map: softDot, color: 0xffffff, size: .8, transparent: true, depthWrite: false, alphaTest: .3 }))); this.bulbGlow = new T.Points(BG, new T.PointsMaterial({ map: softDot, color: 0x7fb4ff, size: 3, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })); s.add(this.bulbGlow);
    for (let i = 0; i < 9; i++) this.static(S, 'c', 0x1a1f2e, -HX + i * L / 8, 2.6, -HZ - .5, .07, 5.2, .07);
  }
  // neighbours on the bleachers. Their bouncing happens on the graphics card.
  fans(teams) {
    if (this.crowd) for (const o of this.crowd) { this.s.remove(o); o.geometry.dispose(); o.dispose(); } this.crowd = []; const seats = this.seats ||= []; if (!seats.length) for (let i = 0; i < 272; i++) { const k = i % 4; seats.push([-32.6 + (i / 4 | 0) * .87 + Math.random() * .3, .8 + k * .8, -HZ - 2.2 - k * 1.4]); }
    const kinds = teams.flatMap(t => [[t, LOOK[t].ui], [t, [0xffffff, 0x3b4459, 0x3b4459, 0xf52232, 0xffffff, 0xffffff, 0x00b8dd][t]]]), m = new T.Matrix4(), c = new T.Color(), mt = this.fanMat || (this.fanMat = toon({ vertexColors: true }));
    mt.onBeforeCompile = sh => { sh.uniforms.uT = this.time; sh.uniforms.uC = this.cheerU; sh.vertexShader = 'uniform float uT, uC; attribute float ph;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += abs(sin(uT * (3. + mod(ph, 1.)) + ph)) * .07 + pow(abs(sin(uT * 7. + ph)), .8) * uC * .75; transformed.x += sin(uT * 1.7 + ph) * .04 * position.y;'); };
    kinds.forEach(([tm, shirt], n) => {
      const pig = !!LOOK[tm].bird;
      const g = new T.Group(), mine = seats.filter((_, i) => (i * 7 + (i >> 2)) % 4 === n), fur = [0x8b8f98, 0x5b6780, 0x7d747c, n % 2 ? 0x4a4e5c : 0xb0a49c, 0x3fa45a, 0xffffff, 0x4a4658][tm]; const lo = (...a) => { const o = add(g, ...a); if (a[0] === 's') o.geometry = geoLo; else if (a[0] === 'c') o.geometry = cylLo; else if (a[0] === 't') o.geometry = torLo; return o; };
      lo('s', shirt, 0, .4, 0, .4, .5, .34); lo('t', shirt === 0xffffff ? 0xf52232 : 0xffffff, 0, .84, 0, .25, .24, .3, [Math.PI / 2, 0, 0]); for (const q of [-1, 1]) lo('c', n % 2 ? shirt : fur, q * .43, n === 1 || n === 2 ? .92 : .5, .1, .085, .5, .085, [0, 0, q * (n === 1 || n === 2 ? -.35 : .5)]); if (tm === 0 && n % 2 === 0) lo('s', 0x101d45, 0, 1.3, 0, .31, .17, .31); if (tm === 1 && n % 2) { lo('c', 0xf52232, 0, 1.36, 0, .24, .2, .24); lo('c', 0xf52232, 0, 1.28, .04, .36, .035, .36); } lo('s', fur, 0, 1.08, 0, .32, .3, .32); if (tm === 6) for (const q of [-1, 1]) { lo('k', fur, q * .2, 1.4, 0, .09, .24, .08); lo('s', 0xcfd3e2, q * .13, 1.12, .2, .15, .16, .13); } if (pig) lo('k', [0, 0xc3cad6, 0, 0, 0, 0xf0563f, 0x2c2f38][tm], 0, 1.06, tm === 6 ? .36 : .42, .09, tm === 6 ? .14 : .26, .09, [Math.PI / 2, 0, 0]); else if (tm === 4) for (const q of [-1, 1]) lo('s', fur, q * .16, 1.34, .1, .13); else if (tm === 2) { for (const q of [-1, 1]) lo('s', 0xf2a3b0, q * .27, 1.34, 0, .15, .16, .06); lo('s', 0xf2a3b0, 0, 1.03, .34, .05); } else if (tm === 3) for (const q of [-1, 1]) lo('k', fur, q * .2, 1.42, 0, .12, .26, .1); else { for (const q of [-1, 1]) lo('k', 0x2c2f38, q * .2, 1.38, 0, .12, .24, .1); lo('b', 0x2c2f38, 0, 1.11, .27, .46, .11, .1); } for (const q of [-1, 1]) { const y = tm === 4 ? 1.36 : 1.13, z = tm === 4 ? .2 : .29; lo('s', 0xffffff, q * (tm === 4 ? .16 : .13), y, z, tm === 0 || tm === 1 ? .055 : .07); if (tm > 1) lo('s', 0x111318, q * (tm === 4 ? .16 : .13), y, z + .055, .035); }
      const G = gather(g), I = new T.InstancedMesh(G, mt, mine.length); G.setAttribute('ph', new T.InstancedBufferAttribute(new Float32Array(mine.map(() => Math.random() * 60)), 1)); mine.forEach((p, i) => { I.setMatrixAt(i, m.makeTranslation(...p)); I.setColorAt(i, c.setRGB(.36, .38, .54).multiplyScalar(.86 + Math.random() * .24)); }); I.frustumCulled = false; this.s.add(I); this.crowd.push(I);
    });
  }
  rainfall() {
    const N = 700, P = [], E = []; for (let i = 0; i < N; i++) { const x = (Math.random() - .5) * 116, y = Math.random() * 34, z = -30 + Math.random() * 62; P.push(x, y, z, x, y, z); E.push(0, 1); }
    const G = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(P, 3)).setAttribute('e', new T.Float32BufferAttribute(E, 1));
    this.rain = new T.LineSegments(G, new T.ShaderMaterial({ uniforms: { uT: this.time }, transparent: true, depthWrite: false, vertexShader: 'uniform float uT; attribute float e; varying float a; void main(){ vec3 p = position; p.y = mod(p.y - uT * 38., 34.) + e * 1.1; p.x += e * .18; a = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.75, .86, 1., .1 + .25 * a); }' })); this.rain.frustumCulled = false; this.s.add(this.rain);
  }
  // the lights drop while a Skyline Spike is building
  dim(u) { this.craters.material.color.copy(this.sand.material.color); const h = THEMES[this.name]; if (Math.abs(u - (this.dimmed || 0)) < .004) return; this.dimmed = u; this.hemi.intensity = h.hemi[2] * (1 - .42 * u); this.sun.intensity = h.sun[1] * (1 - .3 * u); this.floor.material.color.set(h.court).multiplyScalar(1 - .34 * u); this.sand.material.color.copy(this.sandC).multiplyScalar(1 - .34 * u); }
  tick(t, dt, cheer, flash) {
    const V = this.venues[this.name]; if (V) for (const f of V.live) f(t);
    this.time.value = t % 1000; this.cheerU.value = cheer; this.beacon.material.opacity = Math.sin(t * 2.2) > .2 ? .95 : .12; this.neon.material.opacity = Math.sin(t * 1.7) > .985 ? .45 : .94 + Math.sin(t * 31) * .03;
    this.hit.value.z += dt; void flash;
  }
}
const mA = new T.Matrix4(), vA = new T.Vector3();
// a crater from above: thrown sand in streaks, a pale rim and a dark bowl lit from the far side
const pock = () => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = i => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); }; x.translate(128, 128);
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + R(i) * .12, l = 78 + 44 * R(i + 50), w = .03 + .04 * R(i + 90); x.fillStyle = i % 3 ? 'rgba(255,240,206,.6)' : 'rgba(150,104,58,.34)'; x.beginPath(); x.moveTo(Math.cos(a - w) * 50, Math.sin(a - w) * 50); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a + w) * 50, Math.sin(a + w) * 50); x.fill(); }
  const blob = (r, dy, col, k) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = r * (1 + k * (R(i % 40) - .5)); x.lineTo(Math.cos(a) * q, Math.sin(a) * q + dy); } x.fill(); };
  x.filter = 'blur(1.5px)'; blob(74, 0, 'rgba(255,243,214,.95)', .22); blob(58, 3, 'rgba(186,136,82,.95)', .14); blob(46, 0, 'rgba(136,92,52,.95)', .12); blob(34, 6, 'rgba(164,116,68,.9)', .12); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
};
const dent = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); for (const [y, a, b, col] of [[28, 27, 23, 'rgba(255,246,220,.5)'], [34, 24, 18, 'rgba(150,102,54,.62)'], [36, 17, 11, 'rgba(112,72,38,.34)']]) { x.fillStyle = col; x.filter = 'blur(2px)'; x.beginPath(); x.ellipse(32, y, a, b, 0, 0, 7); x.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const geoLo = new T.SphereGeometry(1, 8, 5), cylLo = new T.CylinderGeometry(1, 1, 1, 5), torLo = new T.TorusGeometry(1, .28, 3, 7);
