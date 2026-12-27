// Every surface in the game has a slot here. The ones that ship filled were made by
// tools/textures.py. The rest use a flat colour or a pattern drawn in code.
//
// To swap a surface, drop image files in textures/ and name them:
//
//   grass: { tile: 4, map: 'textures/grass_color.jpg', normalMap: 'textures/grass_normal.jpg',
//            roughnessMap: 'textures/grass_rough.jpg', aoMap: 'textures/grass_ao.jpg' },
//
// Standard PBR sets (Poly Haven, ambientCG, Substance, Megascans) work as they
// are. Use OpenGL-style normal maps. A missing file logs a warning and the
// placeholder stays.
//
// tile = how many metres one repeat of the image covers. Leave it out on parts
// whose image wraps the whole part once (the ball and the footballers).
// Extra optional keys: metalnessMap, metalness, roughness, normalScale, and packed: true
// for our own normal maps, which keep height in the blue channel, and sharp: how crisp to keep
// it at a shallow angle, from 1 to 16. Higher is slower. later: true does not hold up kick-off, and first: true
// means tools/pack.py has made a half-size picture in textures/first/ to show until the full one is here.

export const ASSETS = {
  grass: { first: true, tile: 0.95, sharp: 4, map: 'textures/grass_color.webp', normalMap: 'textures/grass_normal.webp', packed: true },
  concrete: { first: true, tile: 3, map: 'textures/concrete_color.webp', normalMap: 'textures/concrete_normal.webp', packed: true }, // stands
  paving: { first: true, tile: 2.4, map: 'textures/paving_color.webp', normalMap: 'textures/paving_normal.webp', packed: true },
  soil: { later: true, tile: 1.5, map: 'textures/soil_color.webp', normalMap: 'textures/soil_normal.webp', packed: true }, // inside the holes
  boards: {},              // advertising boards, one image per 12 m board
  goalFrame: {},
  football: {},            // x goes round the ball, y runs from tip to tip
  ball: {},                // equirectangular (2:1), like a globe
  mower: {},               // players have their own textures, in models/
};

const small = matchMedia('(pointer: coarse)').matches; // phones and tablets
export const DETAIL = {
  tufts: small ? 8000 : 20000, // clumps of 3D grass around the ball. 0 turns them off
  shadowMap: small ? 1024 : 2048,
  maxPixelRatio: small ? 1.75 : 2,
  maxPixels: small ? 1.3e6 : 2.6e6, // most pixels in the finished picture. Bigger screens are scaled up from this
  maxScene: small ? 0.7e6 : 1.05e6, // most pixels the stadium is drawn at. The lens enlarges it to the finished picture and keeps edges crisp
  sky: small ? 512 : 1024, // size of each side of the sky
  effects: true,           // glow, colour grading and smooth edges on bright light. Slow machines drop it
  crowd: small ? 0.7 : 0.94, // share of seats taken
  finer: !small,           // fetch the full-size pictures once the game is up. A phone's screen is too small to show them
  lod: 1,                  // above 1 keeps detailed players further away
};

// Every model and texture address goes through here. A site that caches files hard
// can set <meta name="asset-version"> and each new version gets a new address.
const version = document.querySelector('meta[name="asset-version"]')?.content;
// Fetches a file, with a second go if the connection drops.
export async function grab(url) {
  for (let go = 0; ; go++) try { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; } catch (e) { if (go) throw e; await new Promise((r) => setTimeout(r, 700)); }
}
export const file = (path) => new URL('../' + path, import.meta.url).href + (version ? `?v=${version}` : '');
// Files that are needed before the first match, asked for once and as early as possible.
const asked = new Map();
export const early = (path) => { if (!asked.has(path)) { const p = grab(file(path)).then((r) => r.blob()); p.catch(() => {}); asked.set(path, p); } return asked.get(path); };
export const firstOf = (path) => path.replace(/([^/]+)$/, 'first/$1');
