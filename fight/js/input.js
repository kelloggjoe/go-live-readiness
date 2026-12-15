// Keyboard + mouse + gamepad input with per-frame edge detection.
export const BINDS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  light: ['KeyJ', 'Mouse0'], heavy: ['KeyK', 'Mouse2'], block: ['KeyL', 'ShiftLeft', 'ShiftRight'], dodge: ['Space', 'KeyI'], focus: ['KeyF', 'KeyO'],
};

export class Input {
  constructor(el) {
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.padPrev = {};
    this.pad = null;
    this.lastDevice = 'kb';
    const kd = (code) => { if (!this.down.has(code)) this.pressed.add(code); this.down.add(code); this.lastDevice = 'kb'; };
    const ku = (code) => { if (this.down.has(code)) this.released.add(code); this.down.delete(code); };
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      kd(e.code);
    });
    window.addEventListener('keyup', (e) => ku(e.code));
    el.addEventListener('mousedown', (e) => { kd('Mouse' + e.button); e.preventDefault(); });
    window.addEventListener('mouseup', (e) => ku('Mouse' + e.button));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => { for (const c of this.down) this.released.add(c); this.down.clear(); });
  }

  any(list, set) { return list.some((c) => set.has(c)); }

  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let p = null;
    for (const g of pads) if (g && g.connected) { p = g; break; }
    this.pad = p;
    const cur = {};
    if (p) {
      const b = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4));
      cur.light = b(2); cur.heavy = b(3); cur.dodge = b(0) || b(1); cur.block = b(4) || b(5) || b(6) || b(7);
      cur.focus = b(11) || b(10); cur.start = b(9); cur.select = b(8);
      cur.up = b(12); cur.down = b(13); cur.left = b(14); cur.right = b(15);
      let x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
      const m = Math.hypot(x, y);
      if (m < 0.22) { x = 0; y = 0; } else { const k = Math.min(1, (m - 0.22) / 0.7) / m; x *= k; y *= k; }
      cur.ax = x; cur.ay = y;
      if (Object.values(cur).some((v) => v === true) || m > 0.3) this.lastDevice = 'pad';
    }
    const prev = this.padPrev;
    this.padEdge = {};
    for (const k of ['light', 'heavy', 'dodge', 'block', 'focus', 'start', 'select', 'up', 'down', 'left', 'right']) {
      this.padEdge[k] = !!cur[k] && !prev[k];
      this.padEdge[k + 'Up'] = !cur[k] && !!prev[k];
    }
    this.padCur = cur;
    this.padPrev = cur;
  }

  // Build the per-frame command for the player fighter.
  sample() {
    this.pollPad();
    const d = this.down, pr = this.pressed, pc = this.padCur, pe = this.padEdge;
    let side = (this.any(BINDS.right, d) ? 1 : 0) - (this.any(BINDS.left, d) ? 1 : 0);
    let fwd = (this.any(BINDS.up, d) ? 1 : 0) - (this.any(BINDS.down, d) ? 1 : 0);
    if (pc.ax || pc.ay) { side = pc.ax; fwd = -pc.ay; }
    if (pc.up || pc.down || pc.left || pc.right) { side = (pc.right ? 1 : 0) - (pc.left ? 1 : 0); fwd = (pc.up ? 1 : 0) - (pc.down ? 1 : 0); }
    const n = Math.hypot(side, fwd);
    if (n > 1) { side /= n; fwd /= n; }
    return {
      fwd, side,
      light: this.any(BINDS.light, pr) || pe.light,
      heavy: this.any(BINDS.heavy, pr) || pe.heavy,
      heavyHeld: this.any(BINDS.heavy, d) || !!pc.heavy,
      block: this.any(BINDS.block, d) || !!pc.block,
      blockPressed: this.any(BINDS.block, pr) || pe.block,
      dodge: this.any(BINDS.dodge, pr) || pe.dodge,
      focus: this.any(BINDS.focus, pr) || pe.focus,
    };
  }

  wasPressed(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.released.clear(); }
}

export const EMPTY_INPUT = { fwd: 0, side: 0, light: false, heavy: false, heavyHeld: false, block: false, blockPressed: false, dodge: false, focus: false };
