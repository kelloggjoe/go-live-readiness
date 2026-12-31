// The players. Everyone faces +x and is built from simple shapes hung on a small skeleton, then merged into one mesh.
import { T, LOOK, add, glow, pivot, rig, fur, shiny, shirt, rbox, pill } from './kit.js';
const NIGHT = 0x23262f, CREAM = 0xffffff, RED = 0xf52232, BLUE = 0x175cff, NAVY = 0x101d45, STEEL = 0xaeb8c8, JET = 0x14171f, CYAN = 0x00d8ff, SY = .62, PI = Math.PI;
// Kits: main colour, darker panels, shorts
const KIT = LOOK.map(k => [k.ui, k.deep, k.shorts]), PINK = 0xf2a3b0;
const print = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); };
const number = (n, dark, flip) => new T.Mesh(new T.PlaneGeometry(.44, .44), print(128, 128, x => { x.font = '400 88px Ruckus, Impact, "Arial Black", sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = flip ? '#ffffff' : dark; x.fillStyle = flip ? dark : '#ffffff'; x.strokeText(n, 64, 96, 116); x.fillText(n, 64, 96, 116); }));
// Joint tree: hips carry the legs and spine, the spine carries head, arms and tail.
function frame(hipY, legZ, armX, armY, armZ) {
  const g = new T.Group(), hips = pivot(g, 0, hipY, 0, true), spine = pivot(hips, 0, SY - hipY, 0, true), legs = [], arms = [];
  for (const s of [-1, 1]) { const up = pivot(hips, 0, 0, s * legZ, true), lo = pivot(up, 0, -.24, 0, true); legs.push({ up, lo }); const a = pivot(spine, armX, armY - SY, s * armZ, true), e = pivot(a, 0, -.24, 0, true); arms.push({ up: a, lo: e }); }
  return { g, hips, spine, legs, arms };
}
// Sidekick builds: [width, height, head size]
const BUILD = { cap: [1, 1, 1], quick: [.86, .97, 1], maker: [.94, 1.06, .97], heavy: [1.22, .98, 1.03], small: [.84, .84, 1.12], tall: [.9, 1.17, .92] };
const eyes = (H, r, h, lid, { x = .37, y = .07, z = .19, s = .12 } = {}) => { for (const q of [-1, 1]) { H('s', 0xffffff, x, y, q * z, s); H('s', 0x111318, x + s * .79, y, q * (z - .01), s * .485); H('s', 0xffffff, x + s * 1.21, y + s * .21, q * (z - .025), s * .14); } r.lids = pivot(h, x, y + .2 + s * 1.08, 0, true); for (const q of [-1, 1]) add(r.lids, 's', lid, .012, -s * 1.08, q * z, s * 1.12, s * 1.12, s * 1.08); };
function raccoonHead(r, k, { b, H, h, spine, F, D, W }) {
  b('s', F, .02, 1.36, 0, .2, .14, .2);  H('s', F, 0, 0, 0, .43, .38, .46); H('s', D, .13, .03, 0, .34, .15, .42); H('s', W, .27, -.12, 0, .26, .15, .2); H('s', shiny(0x15171d), .52, -.08, 0, .07);
  for (const s of [-1, 1]) {
    H('s', 0xffffff, .37, .07, s * .19, .12); H('s', 0x111318, .465, .07, s * .18, .058); H('s', 0xffffff, .515, .095, s * .165, .017);
    H('s', W, .1, .2, s * .24, .2, .06, .12); H('s', F, .06, -.14, s * .34, .16, .12, .12); H('s', D, -.04, .37, s * .3, .13, .17, .13); H('s', W, .02, .37, s * .3, .07, .1, .08);
  }
  r.lids = pivot(h, .37, .4, 0, true); for (const s of [-1, 1]) add(r.lids, 's', D, .012, -.13, s * .19, .135, .135, .13);
  // a full, tapering, ringed tail
  const t1 = pivot(spine, -.32, .72 - SY, 0, true), t2 = pivot(t1, -.42, .3, 0, true); r.tail = [t1, t2]; const Z = [.15, .185, .21, .215, .2, .165, .11];
  Z.forEach((q, i) => { const c = i === 6 || i % 2 ? D : F, x = -.08 - i * .145, y = .02 + i * .1; i < 3 ? add(t1, 's', c, x, y, 0, .115, q, q, [0, 0, -.6]) : add(t2, 's', c, x + .42, y - .3, 0, i === 6 ? .14 : .115, q, q, [0, 0, -.6]); });
}
function ratHead(r, k, { b, H, h, spine, F, D, W }) {
  b('s', F, .02, 1.36, 0, .19, .14, .19); H('s', F, -.03, .01, 0, .39, .35, .39); H('s', F, .27, -.09, 0, .32, .19, .22); H('s', W, .25, -.17, 0, .27, .12, .18); H('s', shiny(PINK), .59, -.06, 0, .075);
  for (const s of [-1, 1]) { H('s', F, -.08, .36, s * .37, .09, .25, .24, [0, s * -.35, 0]); H('s', D, -.025, .355, s * .375, .07, .19, .18, [0, s * -.35, 0]); H('b', 0xffffff, .47, -.265, s * .036, .035, .12, .06); for (const q of [-1, 0, 1]) H('c', 0xd7dce6, .44, -.08 + q * .03, s * .29, .008, .26, .008, [s * PI / 2 + q * .14, 0, s * -.3]); H('s', F, -.1, -.14, s * .3, .14, .12, .11); }
  eyes(H, r, h, F, { x: .29, y: .1, z: .175 });
  // a long bare tail
  const t1 = pivot(spine, -.34, .62 - SY, 0, true), t2 = pivot(t1, -.46, .1, 0, true); r.tail = [t1, t2]; for (let i = 0; i < 5; i++) add(t1, 's', shiny(PINK), -.02 - i * .1, .012 * i * i * .6, 0, .085, .068 - i * .004, .068 - i * .004); for (let i = 0; i < 10; i++) add(t2, 's', shiny(PINK), -i * .062, .02 + i * i * .0052, 0, .07, .052 - i * .0034, .052 - i * .0034, [0, 0, -.085 * i]);
}
function catHead(r, k, { b, H, h, spine, F, D, W, coat }) {
  const pale = k === 'cap' ? W : k === 'maker' ? D : F; b('s', F, .02, 1.36, 0, .19, .14, .19); H('s', F, 0, 0, 0, .4, .36, .45); for (const s of [-1, 1]) H('s', W, .33, -.12, s * .08, .12, .095, .11); H('s', W, .22, -.19, 0, .2, .1, .18); H('s', shiny(PINK), .44, -.06, 0, .045, .035, .05);
  for (const s of [-1, 1]) { H('k', F, -.04, .43, s * .27, .1, .34, .17, [s * .24, 0, .06]); H('k', PINK, .015, .42, s * .27, .06, .24, .105, [s * .24, 0, .06]); for (const q of [-1, 0, 1]) H('c', 0xf2f5fa, .33, -.1 + q * .035, s * .36, .008, .32, .008, [s * PI / 2 + q * .13, 0, 0]); }
  if (k === 'quick' || k === 'heavy') for (const s of [-1, 0, 1]) H('b', new T.Color(coat).multiplyScalar(.55).getHex(), .18, .335, s * .1, .22, .035, .035, [0, 0, -.42]); // stripes
  eyes(H, r, h, F, { x: .335, y: .07, z: .19, s: .125 });
  const t1 = pivot(spine, -.32, .66 - SY, 0, true), t2 = pivot(t1, -.34, .32, 0, true); r.tail = [t1, t2]; for (let i = 0; i < 5; i++) add(t1, 's', F, -.02 - i * .08, i * i * .02, 0, .1, .095, .095, [0, 0, -.2 * i]); for (let i = 0; i < 7; i++) add(t2, 's', i > 4 ? pale : F, -.03 - Math.sin(i * .32) * .16, .04 + i * .1, 0, .085, .1, .085);
}
function frogHead(r, k, { b, H, h, spine, F, D, W }) {
  b('s', F, .02, 1.34, 0, .22, .14, .22); H('s', F, .02, -.03, 0, .43, .29, .5); H('s', W, .1, -.13, 0, .37, .2, .43); H('t', 0x14432a, .035, -.055, 0, .335, .392, .05, [PI / 2, 0, 0]); for (const s of [-1, 1]) { H('s', F, .1, .24, s * .24, .19, .19, .18); H('s', 0x14432a, .44, .07, s * .06, .02, .015, .015); H('s', shiny(PINK), .3, -.09, s * .33, .06, .045, .05); for (const q of [0, 1]) H('s', D, -.22 - q * .08, .16 - q * .14, s * (.16 + q * .16), .07, .05, .07); }
  eyes(H, r, h, F, { x: .2, y: .27, z: .24, s: .135 }); r.tail = null;
}
// What each player wears. Captains get the big piece, everyone else one thing you can spot from the stands.
const EXTRA = {
  2(r, k, { b, H, h, w }) { // things found in a boiler room
    if (k === 'cap') { const q = pivot(h, -.04, .54, 0); q.rotation.set(.12, 0, .12); const Q = (...a) => add(q, ...a); Q('c', shiny(RED), 0, .05, 0, .34, .12, .34); Q('c', shiny(STEEL), 0, .118, 0, .27, .02, .27); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; Q('s', shiny(RED), Math.cos(a) * .345, .0, Math.sin(a) * .345, .06, .075, .06); } // a bottle cap
      b('t', RED, .03, 1.31, 0, .28, .3, .3, [PI / 2, 0, 0]); b('k', RED, -.3, 1.2, .16, .1, .34, .05, [0, .4, 2.5]); }
    if (k === 'quick') { H('t', JET, -.04, .17, 0, .37, .37, .22, [PI / 2, 0, 0]); for (const s of [-1, 1]) { H('c', shiny(STEEL), .27, .29, s * .15, .12, .1, .12, [0, 0, -PI / 2 + .4]); H('c', shiny(0x101d45), .315, .31, s * .15, .09, .04, .09, [0, 0, -PI / 2 + .4]); } }
    if (k === 'maker') { b('b', 0x6a4b3a, .02, 1.02, 0, .86 * w, .07, .1, [.0, PI / 2, .75]); b(rbox(.1, .34, .09, .03), shiny(STEEL), .4, .86, -.2, 1, 1, 1, [.5, 0, 0]); H('c', 0x292d35, -.03, .29, 0, .33, .13, .33); H('b', 0x292d35, .27, .25, 0, .2, .035, .34); }
    if (k === 'heavy') { H('s', shiny(STEEL), -.05, .17, 0, .4, .27, .4); H('c', shiny(0x8c98a4), -.03, .13, 0, .43, .04, .42); for (const s of [-1, 0, 1]) H('s', shiny(0xffffff), .32, .2, s * .16, .03); H('c', shiny(STEEL), -.05, .47, 0, .07, .12, .07); }
  },
  3(r, k, { b, H, h, w }) { // straight off the line
    if (k === 'cap') { H('s', CREAM, -.1, .33, 0, .37, .2, .38, [0, 0, .1]); H('t', CREAM, -.03, .27, 0, .3, .32, .42, [PI / 2, .1, 0]); H('s', 0xdfe5ee, -.12, .52, .03, .25, .15, .22, [.2, 0, .5]); H('s', CREAM, -.28, .5, .05, .16, .1, .13, [0, 0, .9]); H('b', RED, .27, .32, 0, .05, .06, .4); // towel turban
      b('t', CREAM, .06, 1.27, 0, .29, .33, .42, [PI / 2, 0, 0]); b(rbox(.07, .42, .15, .03), CREAM, .36, 1.05, .1, 1, 1, 1, [.12, 0, .08]); b(rbox(.07, .42, .15, .03), CREAM, .36, 1.05, -.1, 1, 1, 1, [-.12, 0, .08]); b('s', shiny(RED), .42, 1.2, 0, .06); }
    if (k === 'quick') { b('t', RED, .02, 1.33, 0, .26, .27, .28, [PI / 2, 0, 0]); b('s', shiny(STEEL), .29, 1.25, 0, .075); b('s', JET, .355, 1.235, 0, .02); }
    if (k === 'maker') { for (const s of [-1, 1]) H('t', shiny(RED), .4, .07, s * .19, .145, .145, .1, [0, PI / 2 + s * .1, 0]); H('b', shiny(RED), .45, .08, 0, .03, .03, .1); for (const i of [0, 1, 2]) b(rbox(.05, .2, .05, .015), 0xc9a37e, .37, 1.0, -.12 + i * .12, 1, 1, 1, [0, 0, .1]); }
    if (k === 'heavy') { H('t', BLUE, -.02, .19, 0, .4, .42, .3, [PI / 2, 0, 0]); H('s', BLUE, -.06, .27, 0, .36, .16, .37); H('k', BLUE, -.42, .2, .1, .08, .26, .05, [.4, 0, 1.9]); H('k', BLUE, -.42, .2, -.1, .08, .26, .05, [-.4, 0, 1.9]); }
  },
  4(r, k, { b, H, h, w }) { // pond life
    if (k === 'cap') { const q = pivot(h, -.07, .55, 0); q.rotation.set(0, 0, .14); const Q = (...a) => add(q, ...a); Q('c', shiny(STEEL), 0, .02, 0, .22, .1, .22); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; Q('k', shiny(STEEL), Math.cos(a) * .2, .15, Math.sin(a) * .2, .07, .2, .07); Q('s', shiny(i % 2 ? RED : 0xffffff), Math.cos(a) * .2, .27, Math.sin(a) * .2, .04); } // a crown, and a cape
      b('t', RED, .02, 1.27, 0, .32, .35, .34, [PI / 2, 0, 0]); b(rbox(.07, .84, .82, .05), RED, -.43, .87, 0, 1, 1, 1, [0, 0, -.16]); b(rbox(.075, .1, .86, .04), CREAM, -.5, .47, 0, 1, 1, 1, [0, 0, -.16]); b('s', shiny(STEEL), .39, 1.2, 0, .06); }
    if (k === 'quick') { H('t', JET, .0, .1, 0, .325, .385, .2, [PI / 2, .1, 0]); H('c', shiny(RED), -.12, .33, 0, .1, .1, .1); H('t', RED, .005, .1, 0, .335, .395, .07, [PI / 2, .1, 0]); }
    if (k === 'maker') { H('c', shiny(0x39d353), -.18, .31, 0, .34, .035, .34, [0, 0, .2]); H('s', CREAM, -.18, .4, .05, .1, .08, .1); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; H('s', i % 2 ? 0xffffff : PINK, -.18 + Math.cos(a) * .11, .38, .05 + Math.sin(a) * .11, .07, .06, .07); } } // lily pad and flower
    if (k === 'heavy') { b('t', RED, 0, .92, 0, .47, .5, .5, [PI / 2, 0, 0]); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .6; b('t', CREAM, Math.cos(a) * .47, .92, Math.sin(a) * .5, .15, .15, .22, [0, -a, 0]); } } // a rubber ring
  },
  5(r, k, { b, H, h, w }) { // shipshape
    if (k === 'cap') { H('s', NAVY, -.05, .27, 0, .2, .2, .46); H('s', NAVY, -.05, .37, 0, .13, .2, .3); H('t', CREAM, -.05, .27, 0, .17, .44, .1, [0, PI / 2, 0]); H('s', shiny(STEEL), .15, .33, 0, .05, .08, .08); for (const s of [-1, 1]) { H('s', CREAM, -.05, .27, s * .45, .08); b(rbox(.24, .07, .2, .03), shiny(STEEL), -.02, 1.27, s * .4); for (const q of [-1, 0, 1]) b('c', CREAM, -.02 + q * .07, 1.19, s * .48, .022, .12, .022); } }
    if (k === 'quick') { H('c', CREAM, -.03, .3, 0, .27, .1, .27); H('t', CREAM, -.03, .27, 0, .27, .27, .28, [PI / 2, 0, 0]); H('c', NAVY, -.03, .255, 0, .285, .035, .285); }
    if (k === 'maker') { b('t', RED, .1, 1.29, 0, .27, .3, .3, [PI / 2, 0, 0]); b('k', RED, .47, 1.12, 0, .12, .24, .05, [PI, 0, 0]); H('c', NAVY, -.03, .27, 0, .29, .09, .29); H('s', RED, -.03, .37, 0, .07); }
    if (k === 'heavy') { H('s', NAVY, -.04, .2, 0, .33, .25, .33); H('t', 0x3a558f, -.02, .16, 0, .29, .29, .32, [PI / 2, 0, 0]); H('s', NAVY, .16, -.2, 0, .17, .16, .2); }
  },
  6(r, k, { b, H, h, w }) { // after hours
    if (k === 'cap') { b(rbox(.06, 1.0, .98, .05), JET, -.7, .84, 0, 1, 1, 1, [0, 0, -.2]); b(rbox(.05, 1.06, 1.06, .04), CYAN, -.665, .83, 0, 1, 1, 1, [0, 0, -.2]); for (const s of [-1, 1]) b(rbox(.3, .42, .06, .025), JET, -.1, 1.5, s * .4, 1, 1, 1, [s * .35, s * .5, .2]); // cape with a high collar, and a clock round the neck
      b('c', shiny(STEEL), .53, 1.08, 0, .16, .05, .16, [0, 0, -PI / 2 + .1]); b('c', glow(0xffffff), .555, 1.08, 0, .125, .03, .125, [0, 0, -PI / 2 + .1]); b('b', JET, .58, 1.12, 0, .02, .1, .022); b('b', JET, .58, 1.08, .035, .02, .022, .085); H('c', JET, -.08, .4, 0, .3, .03, .3, [0, 0, .12]); H('c', JET, -.11, .56, 0, .2, .32, .2, [0, 0, .12]); H('c', CYAN, -.09, .45, 0, .208, .07, .208, [0, 0, .12]); }
    if (k === 'quick') { H('t', CYAN, 0, .19, 0, .3, .32, .16, [PI / 2, 0, 0]); for (const s of [-1, 1]) H('k', CYAN, -.38, .14, s * .06, .05, .3, .03, [s * .3, 0, 1.9]); }
    if (k === 'maker') { b('t', CYAN, .1, 1.28, 0, .28, .3, .32, [PI / 2, 0, 0]); b(rbox(.05, .36, .15, .025), CYAN, .5, 1.03, .13, 1, 1, 1, [0, 0, .1]); H('s', JET, -.05, .29, 0, .27, .12, .28); H('c', JET, -.05, .37, 0, .05, .06, .05); }
    if (k === 'heavy') { H('t', JET, -.02, .1, 0, .34, .36, .2, [PI / 2, PI / 2, 0]); for (const s of [-1, 1]) { H('c', shiny(JET), 0, .04, s * .36, .15, .1, .15, [PI / 2, 0, 0]); H('c', CYAN, 0, .04, s * .415, .09, .03, .09, [PI / 2, 0, 0]); } }
  },
};
// Four-legged neighbours: raccoons, rats, cats and frogs share a body and differ from the neck up, and at the tail.
// The two who only come on for sixes. The small one passes for a living and wears the odd shirt out, as a libero does. The tall one has a visor on.
const gear = (r, k, tm, { b, H, w, z }) => {
  const c = LOOK[tm].glow || LOOK[tm].ui, on = LOOK[tm].dark ? RED : c;
  if (k === 'small') { H('t', on, z, .2, 0, .33, .36, .3, [PI / 2, .1, 0]); for (const s of [-1, 1]) H('k', on, z - .4, .17, s * .07, .055, .24, .035, [s * .35, 0, 2]); for (const { lo } of r.arms) add(lo, 'c', on, 0, -.13, 0, .1, .07, .1); }
  if (k === 'tall') { H('t', on, z, .22, 0, .34, .37, .34, [PI / 2, .06, 0]); H(rbox(.3, .035, .5, .015), on, z + .42, .235, 0, 1, 1, 1, [0, 0, -.14]); H('b', 0xffffff, z + .33, .26, 0, .06, .05, .16, [0, 0, -.14]); for (const { lo } of r.legs) add(lo, 'c', JET, 0, -.02, 0, .125, .1, .125); }
};
// The libero's shirt: white with the club's colours at the edges, or the darker club colour for a side that already wears white
const kitOf = (tm, k) => { const [kit, deep, shorts] = KIT[tm]; return k !== 'small' ? KIT[tm] : LOOK[tm].dark ? [0x5b6a86, kit, shorts] : tm === 6 ? [0x00b8dd, 0x171a24, shorts] : [0xf2f5fa, kit, shorts]; };
const COAT = [{ cap: 0x949aa6, quick: 0xa89a8c, maker: 0x7f8796, heavy: 0x7a7480, small: 0xb3a79a, tall: 0x6a7282 }, 0, { cap: 0x8a7f86, quick: 0x6b6470, maker: 0xa39a98, heavy: 0x58545f, small: 0x8f7c74, tall: 0x74707c }, { cap: 0x2b2e39, quick: 0x8b93a5, maker: 0xb79c8a, heavy: 0x5c6172, small: 0xe8ddd0, tall: 0x3d424f }, { cap: 0x2f9e4c, quick: 0x55b45f, maker: 0x2b8660, heavy: 0x237a45, small: 0x7cc653, tall: 0x3a9a58 }];
function beast(tm, k, n) {
  const r = frame(.55, .19, 0, 1.2, .4), { g, spine, hips } = r, [w, , hs] = BUILD[k], coat = COAT[tm][k], frog = tm === 4, F = frog ? shiny(coat) : fur(coat), D = tm === 0 ? fur(NIGHT) : tm === 2 ? fur(PINK) : tm === 3 && k === 'maker' ? fur(0x4a3a34) : frog ? shiny(new T.Color(coat).multiplyScalar(.72).getHex()) : fur(coat), W = frog ? shiny(0xd8f2c8) : fur(CREAM), [kit, deep, shorts] = kitOf(tm, k), TRIM = tm === 3 ? JET : CREAM, b = (kd, c, x, y, z, ...a) => add(spine, kd, c, x, y - SY, z, ...a);
  // jersey: chest over a round belly, a hoop, a V collar, side panels and a hem
  b('s', shirt(kit), .02, .94, 0, .42 * w, .38, .44 * w); b('s', shirt(kit), -.01, 1.12, 0, .35 * w, .34, .43 * w); b('t', deep, .01, .76, 0, .335 * w, .355 * w, .2, [PI / 2, 0, 0]);
  for (const s of [-1, 1]) { b('s', deep, .0, .98, s * .3 * w, .24, .3, .165 * w); b('b', TRIM, .27 * w, 1.29, s * .085, .13, .055, .16, [s * .75, 0, -.7]); }
  b('s', shiny(tm === 3 ? JET : 0xffffff), .335 * w, 1.13, .15, .03, .042, .036); // club badge
  add(hips, 's', shorts, 0, .05, 0, .375 * w, .24, .4 * w); b('t', TRIM, .01, .745, 0, .325 * w, .345 * w, .06, [PI / 2, 0, 0]);
  const no = number(n, LOOK[tm].ink || '#090b10', LOOK[tm].dark); no.position.set(-.385 * w, 1.19 - SY, 0); no.rotation.y = -PI / 2; spine.add(no);
  // head
  const h = r.head = pivot(spine, .04, 1.42 - SY, 0, true), H = (kd, c, x, y, z, ...a) => add(h, kd, c, x, y + .2, z, ...a); h.scale.setScalar(hs);
  (tm === 2 ? ratHead : tm === 3 ? catHead : frog ? frogHead : raccoonHead)(r, k, { b, H, h, spine, F, D, W, coat });
  gear(r, k, tm, { b, H, w, z: frog ? .02 : -.01 }); limbs(r, F, tm === 3 || frog ? F : D, w, tm);
  if (tm) { EXTRA[tm](r, k, { b, H, h, w, spine }); rig(g); r.k = k === 'cap' ? 1.18 : BUILD[k][1]; return r; }
  if (k === 'cap') { // top hat, monocle on a chain, cravat
    const q = pivot(h, -.04, .58, 0), Q = (...a) => add(q, ...a); q.rotation.set(.1, 0, .1); Q('c', JET, 0, .03, 0, .4, .045, .42); Q('t', 0x090b10, 0, .035, 0, .385, .405, .1, [PI / 2, 0, 0]); Q('c', JET, 0, .24, 0, .25, .4, .26); Q('c', 0x292d35, 0, .435, 0, .265, .035, .275); Q('c', RED, 0, .1, 0, .262, .08, .272); Q('k', CREAM, .06, .33, .27, .05, .36, .025, [.35, 0, .3]);
    H('t', shiny(STEEL), .45, .07, .19, .15, .15, .1, [0, PI / 2, 0]); H('c', shiny(STEEL), .4, -.12, .33, .01, .28, .01, [.25, 0, .1]); b('s', CREAM, .3, 1.25, 0, .1, .09, .13); b('s', CREAM, .37, 1.14, 0, .07, .13, .1);
  }
  if (k === 'quick') { // headband and goggles
    H('t', JET, -.02, .22, 0, .37, .4, .28, [PI / 2, 0, 0]); for (const s of [-1, 1]) { H('c', shiny(JET), .3, .31, s * .17, .13, .1, .13, [0, 0, -PI / 2 + .25]); H('c', shiny(STEEL), .345, .322, s * .17, .112, .03, .112, [0, 0, -PI / 2 + .25]); H('c', glow(CYAN), .358, .325, s * .17, .092, .03, .092, [0, 0, -PI / 2 + .25]); H('k', JET, -.5, .1 - s * .05, s * .07, .06, .34, .03, [s * .3, 0, 1.9]); }
  }
  if (k === 'maker') { b('t', CREAM, .02, 1.37, 0, .26, .28, .32, [PI / 2, 0, 0]); b('s', CREAM, .27, 1.33, .15, .09); b(rbox(.07, .4, .15, .03), CREAM, .33, 1.12, .17, 1, 1, 1, [0, 0, .12]); b(rbox(.07, .3, .14, .03), 0xd7dce6, .3, 1.16, .27, 1, 1, 1, [.35, 0, .1]); for (const y of [.97, 1.03]) b('b', JET, .355, y, .17, .076, .025, .155, [0, 0, .12]); }
  if (k === 'heavy') { H('s', 0x292d35, -.05, .22, 0, .44, .27, .47); H('t', JET, -.03, .2, 0, .365, .385, .34, [PI / 2, 0, 0]); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; H('b', 0x3d434f, -.03 + Math.cos(a) * .465, .2, Math.sin(a) * .49, .03, .13, .03, [0, -a, 0]); } H('s', RED, -.05, .51, 0, .12); H('b', CREAM, .53, -.17, .06, .03, .09, .06); }
  rig(g); r.k = k === 'cap' ? 1.18 : BUILD[k][1]; return r;
}
const FEATHER = { 1: [{ cap: 0xa3aec2, quick: 0xc2b2a0, maker: 0xb0c0cc, heavy: 0x858ea6, small: 0xd2c6b4, tall: 0x98a6bd }, { cap: 0x4d586e, quick: 0x7a6452, maker: 0x5c728a, heavy: 0x3d4458, small: 0x8f7a66, tall: 0x475268 }], 5: [{ cap: 0xffffff, quick: 0xf2f5fa, maker: 0xffffff, heavy: 0xe4eaf3, small: 0xffffff, tall: 0xeaf0f8 }, { cap: 0x8794aa, quick: 0x9aa7bc, maker: 0x7c8aa2, heavy: 0x66738c, small: 0xa9b5c8, tall: 0x707d95 }], 6: [{ cap: 0x4a4658, quick: 0x7a6c68, maker: 0x5d6273, heavy: 0x3a3b48, small: 0x9a8674, tall: 0x4f5162 }, { cap: 0x2c2a38, quick: 0x51464a, maker: 0x3b4050, heavy: 0x23242e, small: 0x665448, tall: 0x2f303d }] };
function bird(tm, k, n) {
  const r = frame(.55, .19, -.06, 1.2, .44), { g, spine, hips } = r, [w, , hs] = BUILD[k], body = FEATHER[tm][0][k], dark = FEATHER[tm][1][k], F = fur(body), D = fur(dark), [kit, deep, shorts] = kitOf(tm, k), b = (kd, c, x, y, z, ...a) => add(spine, kd, c, x, y - SY, z, ...a);
  // a big proud chest in a shirt, with feathers showing at the back and a glossy neck
  b('s', F, -.1, .92, 0, .5 * w, .47, .45 * w); b('s', shirt(kit), .05, 1, 0, .47 * w, .43, .49 * w); b('s', shirt(kit), .1, 1.12, 0, .4 * w, .31, .43 * w); add(hips, 's', shorts, -.01, .08, 0, .4 * w, .21, .42 * w);
  for (const s of [-1, 1]) b('s', deep, .02, .98, s * .34 * w, .26, .33, .165 * w); b('s', shiny(0xffffff), .49 * w, 1.12, .17, .02, .042, .036, [0, 0, .3]);
  if (tm === 1) { b('s', shiny(0x2f9c86), .12, 1.37, 0, .265, .15, .275); b('s', shiny(0x7a5aa8), .12, 1.3, 0, .285, .1, .3); } else b('s', F, .12, 1.34, 0, .27, .17, .28); b('t', CREAM, .1, 1.255, 0, .25, .27, .16, [PI / 2, .12, 0]);
  const no = number(n, '#101d45'); no.position.set(-.14 - .43 * w, 1.12 - SY, 0); no.rotation.set(0, -PI / 2, 0); no.rotateX(-.2); spine.add(no); b('s', shirt(kit), -.13, 1.07, 0, .43 * w, .35, .435 * w);
  // head
  const h = r.head = pivot(spine, .13, 1.44 - SY, 0, true), H = (kd, c, x, y, z, ...a) => add(h, kd, c, x + .03, y + .24, z, ...a); h.scale.setScalar(hs);
  if (tm === 1) {
  H('s', D, 0, 0, 0, .31, .32, .3); H('k', shiny(0xc3cad6), .38, -.03, 0, .1, .3, .1, [0, 0, -PI / 2]); H('k', 0x98a2b3, .33, -.09, 0, .07, .2, .08, [0, 0, -PI / 2 - .15]); H('s', 0xffffff, .28, .02, 0, .1, .07, .12);
  for (const s of [-1, 1]) { H('s', 0xffffff, .14, .08, s * .23, .125); H('s', 0x111318, .2, .08, s * .325, .058); H('s', 0xffffff, .235, .105, s * .365, .017); H('s', D, .1, .2, s * .24, .14, .05, .1); }
  r.lids = pivot(h, .17, .45, 0, true); for (const s of [-1, 1]) add(r.lids, 's', D, .012, -.13, s * .235, .14, .14, .135);
  } else if (tm === 5) { // a white head and a long hooked beak
    const B = shiny(0xf0563f); H('s', F, 0, 0, 0, .31, .31, .3); H('q', B, .4, -.03, 0, .09, .3, .1, [0, 0, -PI / 2]); H('s', B, .55, -.06, 0, .085, .11, .075); H('s', shiny(RED), .47, -.115, 0, .06, .035, .06); H('k', B, .36, -.12, 0, .06, .26, .08, [0, 0, -PI / 2 - .12]);
    for (const s of [-1, 1]) { H('s', 0xffffff, .14, .08, s * .23, .125); H('s', 0x111318, .2, .08, s * .325, .058); H('s', 0xffffff, .235, .105, s * .365, .017); H('s', D, .11, .205, s * .24, .15, .04, .1, [0, 0, -.25]); } r.lids = pivot(h, .17, .45, 0, true); for (const s of [-1, 1]) add(r.lids, 's', F, .012, -.13, s * .235, .14, .14, .135);
  } else { // a wide face, ear tufts and big eyes
    const P = fur(0xcfd3e2); H('s', F, -.02, .02, 0, .35, .34, .41); for (const s of [-1, 1]) { H('s', P, .17, .04, s * .17, .16, .23, .21); H('s', 0xffffff, .27, .07, s * .17, .135); H('t', shiny(CYAN), .325, .07, s * .17, .112, .112, .09, [0, PI / 2, 0]); H('s', 0x111318, .375, .07, s * .165, .07); H('s', 0xffffff, .435, .1, s * .145, .019); H('k', F, -.03, .37, s * .27, .1, .3, .1, [s * .5, 0, .2]); H('s', D, .24, .24, s * .15, .13, .045, .15, [s * -.35, 0, -.2]); } H('k', shiny(0x2c2f38), .38, -.07, 0, .07, .18, .08, [0, 0, -PI + .5]);
    r.lids = pivot(h, .3, .47, 0, true); for (const s of [-1, 1]) add(r.lids, 's', D, .012, -.16, s * .17, .155, .155, .15);
    for (let i = 0; i < 3; i++) for (const s of [-1, 0, 1]) b('s', P, .47 * w - i * .015, .9 - i * .11, (s + (i % 2) / 2 - .25) * .15, .03, .035, .045); // speckles
  }
  // tail fan
  const t1 = pivot(spine, -.5, .85 - SY, 0, true), t2 = pivot(t1, -.3, 0, 0, true); r.tail = [t1, t2]; add(t1, 's', D, -.08, .02, 0, .28, .09, .2, [0, 0, .25]);
  for (const q of [-2, -1, 0, 1, 2]) { const p = pivot(t2, .1, .03, q * .075); p.rotation.set(0, q * .2, .25); add(p, 's', q % 2 ? fur(0x66738c) : D, -.12, -.012 * Math.abs(q), 0, .27, .03, .075); add(p, 's', CREAM, -.34, -.012 * Math.abs(q), 0, .06, .032, .055); }
  gear(r, k, tm, { b, H, w, z: tm === 6 ? .02 : -.04 }); limbs(r, tm === 6 ? 0xaeb8c8 : tm === 5 ? 0xf0563f : 0xe8404a, D, w, tm);
  if (tm > 1) { EXTRA[tm](r, k, { b, H, h, w, spine }); rig(g); r.k = k === 'cap' ? 1.18 : BUILD[k][1]; return r; }
  if (k === 'cap') { // flat cap and a heavy chain
    const c = 0x292d35; H('s', c, -.05, .28, 0, .37, .15, .37, [0, 0, .08]); H('s', 0x3a404c, -.09, .32, 0, .28, .13, .29, [0, 0, .08]); H('s', JET, .27, .23, 0, .2, .035, .24, [0, 0, -.12]); H('t', JET, -.02, .23, 0, .285, .285, .22, [PI / 2, 0, 0]); H('s', c, -.09, .45, 0, .045, .03, .045);
    b('t', shiny(0xdfe5ee), .3, 1.27, 0, .2, .25, .12, [0, PI / 2, .5]); b('s', shiny(0xdfe5ee), .53, 1.13, 0, .05, .095, .095); b('s', STEEL, .565, 1.13, 0, .03, .055, .055);
  }
  if (k === 'quick') { for (const q of [-1, 0, 1]) H('s', shiny(q ? 0xb3101f : RED), -.13 - Math.abs(q) * .05, .37, q * .09, .06, .21, .055, [q * .35, 0, .6]); H('t', CREAM, 0, .15, 0, .275, .28, .24, [PI / 2, 0, 0]); H('t', RED, 0, .155, 0, .285, .29, .08, [PI / 2, 0, 0]); }
  if (k === 'maker') { // specs and a bow tie
    for (const s of [-1, 1]) H('t', shiny(JET), .16, .08, s * .3, .14, .14, .1, [0, s * .35, 0]); H('b', shiny(JET), .3, .1, 0, .04, .04, .3);
    b('s', RED, .47, 1.2, 0, .055, .07, .07); for (const s of [-1, 1]) { b('k', RED, .455, 1.2, s * .13, .055, .2, .115, [s * -PI / 2, 0, 0]); b('s', 0xb3101f, .46, 1.2, s * .2, .04, .09, .03); }
  }
  if (k === 'heavy') { // hard hat with a lamp
    H('s', shiny(0xffffff), -.02, .22, 0, .35, .28, .35); H('c', 0xd7dce6, .02, .21, 0, .38, .04, .37); H('t', BLUE, -.02, .22, 0, .27, .235, .07); H(rbox(.1, .16, .18, .03), JET, .3, .35, 0); H('c', glow(CYAN), .36, .35, 0, .065, .03, .065, [0, 0, -PI / 2]);
  }
  rig(g); r.k = k === 'cap' ? 1.18 : BUILD[k][1]; return r;
}
function limbs(r, leg, arm, w, tm) {
  const [kit, deep, shorts] = KIT[tm], bird = LOOK[tm].bird, CR = tm === 3 ? JET : CREAM;
  r.legs.forEach(({ up, lo }, i) => { const s = i ? 1 : -1; up.position.z *= w;
    add(up, 'q', shorts, 0, -.06, s * .01, bird ? .15 : .175, .2, bird ? .15 : .175); add(up, 'c', CR, 0, -.15, s * .01, bird ? .152 : .177, .03, bird ? .152 : .177);
    if (bird) { // bird legs with striped socks and three toes
      add(up, pill(.06, .14), leg, 0, -.16, 0); add(lo, 's', leg, 0, 0, 0, .07); add(lo, pill(.05, .14), leg, 0, -.1, 0); add(lo, 'c', kit, 0, -.08, 0, .072, .12, .072); add(lo, 'c', CREAM, 0, -.05, 0, .076, .025, .076);
      for (const q of [-1, 0, 1]) { add(lo, 's', leg, .12, -.232, q * .1, .17, .05, .055, [0, -q * .42, 0]); add(lo, 's', 0x3a2a20, .27 - Math.abs(q) * .02, -.24, q * .165, .045, .03, .03, [0, -q * .42, 0]); } add(lo, 's', leg, -.09, -.235, 0, .1, .045, .045);
    } else { // ankle wraps and bare paws, for the sand
      add(up, pill(.115, .12), leg, 0, -.14, 0); add(lo, pill(.1, .12), leg, 0, -.08, 0); add(lo, 'c', 0xffffff, 0, -.1, 0, .112, .05, .112); add(lo, 'c', tm === 3 ? JET : kit, 0, -.055, 0, .114, .022, .114);
      add(lo, 's', leg, .03, -.2, 0, .135, .085, .12); add(lo, 's', leg, .14, -.225, 0, .15, .06, .13); for (const q of [-1, 0, 1]) add(lo, 's', leg, .27 - Math.abs(q) * .03, -.232, q * .08, .055, .045, .042);
    }
  });
  r.arms.forEach(({ up, lo }, i) => { const s = i ? 1 : -1; up.position.z *= w;
    if (bird) { // wings: sleeve, then two rows of layered feathers
      add(up, 's', kit, -.01, -.04, s * .02, .17, .15, .1); add(up, 's', arm, -.05, -.14, s * .05, .2, .2, .08); add(lo, 's', arm, -.07, -.08, s * .05, .19, .2, .07);
      for (const q of [0, 1, 2, 3]) add(lo, 's', q % 2 ? arm : fur(0x66738c), -.03 - q * .065, -.27 + q * .055, s * (.05 + q * .006), .075, .17, .04, [0, 0, -.25 - q * .2]); for (const q of [0, 1]) add(lo, 's', 0x232836, -.06, -.06 - q * .1, s * .115, .15, .022, .02, [0, 0, .12]); // the two wing bars
    } else { // short sleeve with a cuff, forearm, and a paw with a thumb and three fingers
      add(up, 's', kit, 0, -.02, s * .01, .15, .14, .135); add(up, 'q', kit, 0, -.09, s * .03, .135, .15, .13, [s * .12, 0, 0]); add(up, 'c', CR, 0, -.16, s * .038, .137, .028, .133, [s * .12, 0, 0]); add(up, pill(.08, .1), arm, 0, -.19, s * .035); add(lo, pill(.08, .12), arm, 0, -.07, s * .03);
      add(lo, 's', arm, .01, -.2, s * .03, .105, .1, .085); for (const q of [-1, 0, 1]) add(lo, pill(.034, .06, 5), arm, .035 + q * .055, -.29, s * .02, 1, 1, 1, [0, 0, .12 + q * .2]); add(lo, pill(.034, .05, 5), arm, .1, -.2, s * -.03, 1, 1, 1, [0, 0, .8]);
    } });
}
function vending(tm) {
  const r = frame(.5, .19, 0, 1.6, .74), { g, spine } = r, c = LOOK[tm].ui, deep = KIT[tm][1], NAVY = 0x1a1d26, M = shiny(0xaab4bd), b = (kd, col, x, y, z, ...a) => add(spine, kd, col, x, y - SY, z, ...a);
  // cabinet, trim, and a door with a lit window
  b(rbox(.86, 2.2, 1.36, .1), shiny(c), 0, 1.25, 0); b(rbox(.92, .2, 1.42, .06), deep, 0, .25, 0); b(rbox(.92, .13, 1.42, .05), CREAM, 0, 2.31, 0); b(rbox(.06, 1.26, .98, .03), M, .42, 1.42, -.13); b(rbox(.05, 1.16, .88, .03), NAVY, .44, 1.42, -.13);
  b('b', glow(0x35506a), .468, 1.42, -.13, .012, 1.08, .8); b(rbox(.07, .28, .84, .04), M, .42, .56, -.12); b(rbox(.05, .2, .74, .03), 0x14171e, .45, .56, -.12); b('b', 0x3a4350, .47, .63, -.12, .03, .04, .7);
  const cans = [RED, 0x39d353, 0xffffff, tm === 1 ? CYAN : BLUE];
  for (let i = 0; i < 3; i++) { b('b', 0x8c98a4, .475, .905 + i * .36, -.13, .05, .02, .8); for (let k = 0; k < 4; k++) { const z = -.43 + k * .2; b('c', glow(cans[(i + k) % 4]), .475, 1.02 + i * .36, z, .066, .2, .066); b('c', shiny(0xd5dbe0), .475, 1.13 + i * .36, z, .058, .025, .058); b('b', glow(0xffffff), .54, 1.0 + i * .36, z, .012, .06, .07); } }
  for (const [z, y, l] of [[-.3, 1.5, .8], [-.17, 1.38, .55]]) b('b', glow(0x7f97ad), .546, y, z, .006, l, .035, [.42, 0, 0]); // glare on the glass
  // pay panel, side vents, feet bolts, and a round 1 on the back
  b(rbox(.05, .72, .2, .03), 0xffffff, .43, 1.42, .52); b('s', shiny(RED), .46, 1.62, .52, .05); b('s', glow(0x39d353), .46, 1.5, .52, .025); b('b', NAVY, .457, 1.38, .52, .02, .12, .03); for (let i = 0; i < 6; i++) b('b', NAVY, .457, 1.26 - (i / 2 | 0) * .06, .49 + i % 2 * .06, .02, .035, .035);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b(rbox(.42, .035, .03, .012), deep, -.05, 1.96 - i * .09, s * .685);
  const no = number(1, LOOK[tm].ink || (tm === 1 ? '#101d45' : '#090b10'), LOOK[tm].dark); no.scale.setScalar(1.9); no.position.set(-.437, 1.5 - SY, 0); no.rotation.y = -PI / 2; spine.add(no); b(rbox(.03, .5, .9, .012), deep, -.43, .75, 0); for (let i = 0; i < 4; i++) b('b', NAVY, -.445, .6 + i * .1, 0, .02, .03, .7);
  // face up on the header
  const h = r.head = pivot(spine, .46, 2.12 - SY, 0, true); for (const s of [-1, 1]) { add(h, 's', 0xffffff, 0, 0, s * .25, .15); add(h, 's', 0x111318, .125, 0, s * .24, .07); add(h, 's', 0xffffff, .185, .03, s * .225, .018); } add(h, 'b', NAVY, .045, -.17, 0, .02, .025, .16);
  r.lids = pivot(h, 0, .16, 0, true); for (const s of [-1, 1]) add(r.lids, 's', shiny(c), .012, -.16, s * .25, .165);
  for (const { up, lo } of r.legs) { up.position.z *= 1.6; add(up, pill(.11, .16), NAVY, 0, -.1, 0); add(lo, pill(.1, .12), 0xffffff, 0, -.06, 0); add(lo, 'c', c, 0, -.03, 0, .105, .035, .105); add(lo, 's', shiny(tm ? NAVY : JET), .04, -.17, 0, .17, .12, .17); add(lo, 's', shiny(tm ? NAVY : JET), .18, -.195, 0, .19, .095, .165); add(lo, 's', 0xffffff, .13, -.255, 0, .26, .04, .175); }
  r.arms.forEach(({ up, lo }, i) => { const s = i ? 1 : -1; lo.position.y = -.42; add(up, 'c', M, 0, 0, s * -.04, .17, .1, .17, [PI / 2, 0, 0]); add(up, 's', NAVY, 0, 0, s * .02, .14); for (let j = 0; j < 5; j++) add(up, 't', j % 2 ? 0x2d333f : 0x3d4553, 0, -.1 - j * .075, 0, .085, .085, .14, [PI / 2, 0, 0]); add(up, pill(.08, .3), NAVY, 0, -.22, 0); add(lo, pill(.085, .2), NAVY, 0, -.12, 0);
    add(lo, 'c', c, 0, -.25, 0, .135, .08, .135); add(lo, 's', 0xffffff, 0, -.4, 0, .19, .18, .13); for (const q of [-1, 0, 1]) add(lo, pill(.068, .1), 0xffffff, q * .115, -.58, 0, 1, 1, 1, [0, 0, q * .16]); add(lo, pill(.066, .1), 0xffffff, .2, -.4, s * -.03, 1, 1, 1, [0, 0, .8]); add(lo, 's', c, 0, -.4, s * .11, .1, .1, .04); });
  rig(g); r.k = 1; r.tail = null; return r;
}
const KINDS = ['cap', 'quick', 'maker', 'heavy', 'small', 'tall'], NUM = [10, 7, 9, 4, 1, 12];
// tm is the team's place in the engine's list, k is 0 for the captain, 1 to 5 for the rest, 'ref' for the referee.
export const makePlayer = (tm, k) => { const r = k === 'ref' ? vending(tm) : (LOOK[tm].bird ? bird : beast)(tm, KINDS[k], NUM[k]); r.bird = !!LOOK[tm].bird; return r; };
