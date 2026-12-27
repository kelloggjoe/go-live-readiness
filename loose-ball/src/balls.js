import { file } from './assets.js';

// A fat five-pointed star, used for the pick-ups on the pitch and the icons on the screens.
export const STAR = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.53 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; });

// The balls you can roll as in the soccer game. stars: how many season stars unlock it (there are 279), and was: how
// many it took when there were 99. How they look is in ball.js, which the menus do not need.
export const SHELF = [
  { id: 'classic', name: 'Classic', stars: 0, was: 0 },
  { id: 'leather', name: 'Old leather', stars: 6, was: 6 },
  { id: 'home', name: 'Home kit', stars: 16, was: 13 },
  { id: 'beach', name: 'Beach ball', stars: 32, was: 22 },
  { id: 'tiger', name: 'Tiger', stars: 55, was: 33 },
  { id: 'melon', name: 'Watermelon', stars: 85, was: 45 },
  { id: 'disco', name: 'Disco', stars: 125, was: 58 },
  { id: 'lava', name: 'Lava', stars: 175, was: 74 },
  { id: 'gold', name: 'Solid gold', stars: 235, was: 90 },
];
export const ballPicture = (id) => file(`textures/balls/${id}.webp`); // drawn by tools, so the shop opens at once
