// What each arcade power-up looks like, as a flat outline. The same outline is cut out in 3D on the pitch and drawn
// on the screen while it works. Points run from -1 to 1.
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, (i / n) * Math.PI * 2)), at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
const heart = ring(40, (_, a) => [0.95 * Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + 0.1]);
export const SHAPES = {
  turbo: [[0.3, 1], [-0.62, -0.14], [-0.06, -0.14], [-0.3, -1], [0.62, 0.2], [0.06, 0.2]],
  freeze: ring(6, (i) => i).flatMap((i) => { const a = i * Math.PI / 3, w = 0.085; return [[-w, 0.15], [-w, 0.5], [-0.33, 0.68], [-0.24, 0.84], [-w, 0.74], [-w, 1.04], [w, 1.04], [w, 0.74], [0.24, 0.84], [0.33, 0.68], [w, 0.5], [w, 0.15]].map(([x, y]) => [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)]); }),
  iron: ring(16, (i, a) => at(a, i % 2 ? 0.66 : 1)),
  shield: [[0, 1], [0.8, 0.7], [0.78, 0], [0.5, -0.58], [0, -1], [-0.5, -0.58], [-0.78, 0], [-0.8, 0.7]],
  life: heart,
};
export const powerIcon = (k) => `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${SHAPES[k].map(([x, y], i) => `${i ? 'L' : 'M'}${(x * 10).toFixed(1)} ${(-y * 10).toFixed(1)}`).join('')}Z"/></svg>`;
