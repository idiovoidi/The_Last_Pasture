// Keyboard, mouse and gamepad become one small state: move, look, held buttons, and a short queue of presses.
import { clamp } from './math.js';
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.mx = this.my = 0; this.lx = this.ly = 0; this.sprint = this.heavy = false; this.queue = []; this.now = 0; this.locked = false; this.edge = 0; this.sens = 1; this.device = 'keys'; this.pad = {}; this.bot = null; this.any = null; this.enabled = false;
    const K = { Space: 'roll', KeyE: 'heal', KeyR: 'heal', KeyQ: 'lock', Tab: 'lock', KeyJ: 'light', KeyF: 'light', Escape: 'pause', KeyP: 'pause', Enter: 'confirm' };
    addEventListener('keydown', e => { if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.enabled) e.preventDefault(); this.device = 'keys'; if (e.repeat) return; this.keys.add(e.code); if (e.code === 'KeyK') this.press('heavy'); if (K[e.code]) this.press(K[e.code]); this.any?.(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mb2 = false; });
    el.addEventListener('mousedown', e => { if (!this.enabled) return; e.preventDefault(); this.device = 'keys'; if (e.button === 0) this.press('light'); if (e.button === 2) { this.press('heavy'); this.mb2 = true; } if (e.button === 1) this.press('lock'); if (!this.locked) this.grab(); });
    addEventListener('mouseup', e => { if (e.button === 2) this.mb2 = false; }); addEventListener('contextmenu', e => { if (this.enabled) e.preventDefault(); });
    addEventListener('mousemove', e => { if (!this.enabled) return; if (this.locked || this.fallback) { this.lx += clamp(e.movementX, -160, 160) * .0023 * this.sens; this.ly += clamp(e.movementY, -160, 160) * .0023 * this.sens; } const u = e.clientX / innerWidth; this.edge = this.locked ? 0 : u < .06 ? -1 : u > .94 ? 1 : 0; });
    document.addEventListener('mouseleave', () => { this.edge = 0; });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) this.fallback = false; else if (was && this.enabled) this.onUnlock?.(); });
    document.addEventListener('pointerlockerror', () => { this.fallback = true; });
  }
  // Pointer lock can be refused inside a frame. Then plain mouse movement, the screen edges and the arrow keys turn the camera.
  grab() { try { const p = this.el.requestPointerLock?.(); if (p?.catch) p.catch(() => { this.fallback = true; }); if (!this.el.requestPointerLock) this.fallback = true; } catch { this.fallback = true; } }
  release() { try { document.exitPointerLock?.(); } catch { } }
  press(a) { this.queue.push({ a, t: this.now }); if (this.queue.length > 6) this.queue.shift(); }
  // Take the newest buffered press among `acts`, if it is still fresh.
  take(acts, win = .32) { for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if (this.now - q.t > win) break; if (acts.includes(q.a)) { this.queue.length = 0; return q.a; } } return null; }
  clear() { this.queue.length = 0; }
  poll(dt, real) {
    this.now += dt; const k = this.keys; let x = 0, y = 0;
    if (this.bot) { const b = this.bot; this.mx = b.x || 0; this.my = b.y || 0; this.sprint = !!b.sprint; this.heavy = !!b.heavy; return; }
    if (k.has('KeyW')) y++; if (k.has('KeyS')) y--; if (k.has('KeyD')) x++; if (k.has('KeyA')) x--;
    this.sprint = k.has('ShiftLeft') || k.has('ShiftRight'); this.heavy = !!this.mb2 || k.has('KeyK');
    const a = 2.6 * real; if (k.has('ArrowLeft')) this.lx -= a; if (k.has('ArrowRight')) this.lx += a; if (k.has('ArrowUp')) this.ly -= a * .6; if (k.has('ArrowDown')) this.ly += a * .6; this.lx += this.edge * a * .8;
    let gp = null; try { gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected); } catch { }
    if (gp) {
      const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, gx = dz(gp.axes[0] || 0), gy = -dz(gp.axes[1] || 0), P = this.pad, hit = (i, act) => { const d = !!gp.buttons[i]?.pressed, was = P[i]; P[i] = d; if (d && !was) { this.device = 'pad'; act && this.press(act); this.any?.('pad'); } return d; };
      if (gx || gy) { x = gx; y = gy; this.device = 'pad'; } this.lx += dz(gp.axes[2] || 0) * 3.2 * real; this.ly += dz(gp.axes[3] || 0) * 2.1 * real;
      hit(5, 'light'); if (hit(7, 'heavy')) this.heavy = true; hit(2, 'heal'); hit(11, 'lock'); hit(9, 'pause'); hit(0, 'confirm');
      const b = !!gp.buttons[1]?.pressed; if (b) { this.bT = (this.bT || 0) + real; if (this.bT > .24) this.sprint = true; } else { if (this.bT && this.bT <= .24) { this.device = 'pad'; this.press('roll'); } this.bT = 0; }
    }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.mx = x; this.my = y;
  }
}
