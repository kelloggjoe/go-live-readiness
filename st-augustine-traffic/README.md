# Bridge of Lions traffic simulator

Simulated traffic within a mile of Casa Reina in St. Augustine, FL, including Bridge of Lions openings.
Live at https://joeferber.com/st-augustine/ (source of truth: the `joe-ferber-portfolio` repo).

- Run locally: `python3 -m http.server` in this folder and open `http://localhost:8000/`
- Test: `node tests/sim.test.mjs`
- `lib/network.js` holds the streets, signals, demand and bridge rules. `lib/sim.js` is the engine.
