// Third-person camera: free look, or lock-on that keeps both the Drover and a nine-metre animal in frame.
import * as THREE from 'three';
import { V3, clamp, lerp, damp, dampAng, smooth, wrap } from './math.js';
import { ARENA, groundH } from './world.js';
export class Cam {
  constructor(game) { this.g = game; this.c = new THREE.PerspectiveCamera(58, 1, .12, 900); this.yaw = 0; this.pitch = .1; this.dist = 5.4; this.lock = false; this.tr = 0; this.focus = new V3(); this.t = 0; this.fov = 58; this.cine = null; this.n = 0; this.rest = 0; }
  snap(yaw) { this.yaw = yaw; this.pitch = .12; this.focus.copy(this.g.player.pos); this.focus.y = 1.45; this.dist = 5.4; this.tr = 0; }
  shake(a) { this.tr = Math.min(1.1, Math.max(this.tr, a * .9)); }
  update(dt, inp, real) {
    const g = this.g, pl = g.player, cam = this.c; this.t += real; this.tr = Math.max(0, this.tr - real * 1.7);
    if (this.cine) { this.cine(this, dt); } else {
      const L = g.lockPoint, dx = L.x - pl.pos.x, dz = L.z - pl.pos.z, d = Math.hypot(dx, dz); this.pitch = clamp(this.pitch + inp.ly * (g.invert ? -1 : 1), -.62, 1.15); let wantD = 5.3, wantF = 58, sideY = 0;
      if (this.lock) {
        // Slower when she is on top of you, so the view never whips round.
        const k = lerp(1.6, 7.5, smooth(1.5, 7, d)); this.yaw = dampAng(this.yaw, Math.atan2(dx, dz), k, dt); this.yaw += inp.lx * -.35; this.rest = Math.abs(inp.ly) > .001 ? 1 : Math.max(0, this.rest - real); const near = smooth(14, 4, d); if (this.rest <= 0) this.pitch = damp(this.pitch, lerp(.10, .02, near), 2.6, dt); wantD = lerp(5.6, 7.4, near); wantF = lerp(58, 68, near); const hi = smooth(7.2, 10.2, g.cow.headPos.y) * smooth(18, 9, d); this.hi = damp(this.hi || 0, hi, hi > (this.hi || 0) ? 3.5 : 2, dt); wantD += this.hi * 1.6; wantF += this.hi * 7;
      } else { this.yaw -= inp.lx; wantD = 5.4 + smooth(12, 3, d) * 1.2; wantF = 60; }
      inp.lx = inp.ly = 0; this.dist = damp(this.dist, wantD, 3, dt); this.fov = damp(this.fov, wantF + (pl.sprinting ? 4 : 0), 4, real);
      const f = this.focus; f.x = damp(f.x, pl.pos.x, 13, dt); f.z = damp(f.z, pl.pos.z, 13, dt); f.y = damp(f.y, 1.45 + pl.airY * .5 - (pl.state === 'dead' ? .8 : 0), 7, dt);
      const cp = Math.cos(this.pitch), dir = this._d ||= new V3(); dir.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch) + .18, -Math.cos(this.yaw) * cp).normalize(); let D = this.dist;
      // Stay in front of standing stones and above the ground.
      for (const s of g.world.stones) if (!s.broken) { const ox = s.x - f.x, oz = s.z - f.z, t = ox * dir.x + oz * dir.z; if (t > 0 && t < D + 1.2) { const q = Math.hypot(ox - dir.x * t, oz - dir.z * t); if (q < 1.7) D = Math.min(D, Math.max(1.6, t - 1.7)); } }
      this.dn = damp(this.dn ?? D, D, D < (this.dn ?? D) ? 22 : 3.5, real); cam.position.copy(f).addScaledVector(dir, this.dn); const gy = Math.max(0, groundH(cam.position.x, cam.position.z)) + .32; if (cam.position.y < gy) cam.position.y = gy;
      const look = this._l ||= new V3(); look.set(f.x + Math.sin(this.yaw) * 3 * cp, f.y + .28 - Math.sin(this.pitch) * 3.2 + (this.lock ? lerp(.9, 1.5, smooth(12, 4, d)) + (this.hi || 0) * .9 : .1), f.z + Math.cos(this.yaw) * 3 * cp); cam.up.set(0, 1, 0); cam.lookAt(look);
    }
    const s = this.tr * this.tr, t = this.t * 31; if (s > .0004) { cam.position.x += Math.sin(t * 1.3) * s * .22; cam.position.y += Math.abs(Math.sin(t * 1.7 + 1)) * s * .20; cam.rotateZ(Math.sin(t * 1.1 + 2) * s * .035); cam.rotateX(Math.sin(t * 1.9) * s * .022); }
    if (Math.abs(cam.fov - this.fov) > .01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
