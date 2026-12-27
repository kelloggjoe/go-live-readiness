// The menus first, and the 3D game behind them. The menus are small and work at once; the game takes longer to arrive.
import { failed } from './menu.js';
import { early, firstOf } from './assets.js';
import './saved.js'; import './balls.js'; import './sim.js'; import './egg.js'; import './levels.js'; import './plans.js'; import './motion.js'; import './trophies.js'; import './audio.js'; import './assets.js'; import './gait.js'; // named here so they are all fetched together

// The game asks for all of these too, but only once its own scripts are here.
early('models/soccer.bin'); for (const f of ['models/soccer_color', 'models/soccer_normal', 'textures/grass_color', 'textures/grass_normal', 'textures/concrete_color', 'textures/concrete_normal', 'textures/paving_color', 'textures/paving_normal', 'textures/crowd']) early(firstOf(f + '.webp'));
import('./game.js').then(keepIt).catch((e) => { failed(e.shown ?? 'Could not load. Refresh the page to try again.'); throw e; });

// Once the game is up, keep it on this device for next time. See sw.js.
function keepIt() {
  if (!('serviceWorker' in navigator) || !document.querySelector('meta[name="asset-version"]')) return;
  setTimeout(() => navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active.postMessage(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.startsWith(r.scope)))).catch(() => {}), 4000);
}
