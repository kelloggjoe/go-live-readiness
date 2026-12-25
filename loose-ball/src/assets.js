// Every surface in the game has a slot here. The demo ships with none filled,
// so each one uses a flat colour or a small generated pattern.
//
// To make a surface HD, drop image files in textures/ and name them:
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
// Extra optional keys: metalnessMap, metalness, roughness, normalScale.

export const ASSETS = {
  grass: { tile: 4 },
  concrete: { tile: 3 },   // stands
  boards: {},              // advertising boards, one image per 12 m board
  goalFrame: {},
  football: {},            // x goes round the ball, y runs from tip to tip
  ball: {},                // equirectangular (2:1), like a globe
  jersey: {}, shorts: {}, socks: {}, boots: {}, skin: {}, hair: {},
  keeperJersey: {}, gloves: {},
  refJersey: {}, hat: {}, helmet: {}, mower: {},
};

export const DETAIL = {
  grassBlades: 16000,       // 3D blades around the ball. 0 turns them off
  bladeColor: '#3f9a45',   // match this to an HD grass map
  shadowMap: 2048,
  maxPixelRatio: 2,
};
