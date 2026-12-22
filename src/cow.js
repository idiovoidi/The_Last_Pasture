// Moorwen, the Unherded: walking, choosing, attacking. Every attack is data: pose keys, live windows, events.
import * as THREE from 'three';
import { CowBody, LEGS } from './cowbody.js';
import { U } from './shade.js';
import { ARENA } from './world.js';
import { V3, Q4, D2R, clamp, lerp, damp, dampAng, turnTo, wrap, track, smooth, segSeg, rnd, range } from './math.js';
const CH = ['bp', 'bx', 'by', 'bz', 'br', 'byaw', 'np', 'ny', 'hp', 'hy', 'hr', 'jaw', 'chew', 'ear', 'earD', 'tail', 'tailUp', 'tailS', 'ud', 'udr', 'toe', 'fb'], FT = ['fl', 'fr', 'hl', 'hr'];
for (const l of FT) for (const c of 'xyzw') CH.push(l + c);
const HEAD = ['head', 'hornL', 'hornR'];
const D = 1; // shorthand for readability below
// s is the side (+1 her left, -1 her right). Values are offsets from her standing pose.
export const MOVES = {
  sweep: { tell: 1.0, dur: 2.55, turn: t => t < .85 ? 62 : 0, move: [[.94, 1.36, 4.3]], hits: [{ t: [1.03, 1.46], caps: HEAD, dmg: 31, kb: 9, type: 'hit' }], sfx: [[.15, 'snort'], [1.0, 'swing']],
    k: s => ({ ny: [[0, 0], [.72, 60 * s], [1.0, 66 * s], [1.44, -62 * s, 'io'], [1.85, -50 * s], [2.55, 0]], hy: [[0, 0], [.72, 66 * s], [1.0, 74 * s], [1.44, -78 * s, 'io'], [1.85, -58 * s], [2.55, 0]], hr: [[0, 0], [.95, 20 * s], [1.44, -16 * s], [2.3, 0]], np: [[0, 0], [.7, 26], [1.04, 56, 'in2'], [1.46, 56], [2.0, 48], [2.55, 0]], hp: [[0, 0], [.7, 12], [1.04, 32], [1.46, 32], [2.0, 24], [2.55, 0]], bp: [[0, 0], [.7, 4], [1.04, 11], [1.5, 11], [2.0, 7], [2.55, 0]], by: [[0, 0], [.7, -.15], [1.04, -.62], [1.5, -.6], [2.55, 0]], byaw: [[0, 0], [.95, 10 * s], [1.44, -12 * s], [2.4, 0]], br: [[0, 0], [.95, -5 * s], [1.44, 5 * s], [2.4, 0]], ear: [[0, 0], [.4, -35], [2, -30], [2.5, 0]] }) },
  gore: { tell: .92, dur: 2.7, turn: t => t < .72 ? 75 : 0, move: [[.86, 1.14, 5.6]], hits: [{ t: [.90, 1.30], caps: HEAD, dmg: 34, kb: 7, up: 10.5, type: 'down' }], sfx: [[.1, 'snort'], [.86, 'swing']],
    k: () => ({ bz: [[0, 0], [.72, -1.0], [.86, -1.1], [1.10, .5, 'out2'], [2.4, 0]], np: [[0, 0], [.6, 60], [1.08, 60], [1.32, -14, 'out2'], [1.7, 20], [2.1, 34], [2.7, 0]], hp: [[0, 0], [.6, 44], [1.08, 40], [1.32, -40, 'out2'], [1.75, 10], [2.7, 0]], bp: [[0, 0], [.7, 13], [1.08, 11], [1.32, -9, 'out2'], [1.7, 4], [2.7, 0]], by: [[0, 0], [.7, -.75], [1.08, -.6], [1.32, .1], [1.8, -.25], [2.7, 0]], ear: [[0, 0], [.4, -40], [1.8, -30], [2.5, 0]], jaw: [[1.3, 0], [1.45, 14], [2.2, 0]] }) },
  stomp: { tell: .82, dur: 2.0, turn: t => t < .5 ? 26 : 0, hits: [{ t: [.76, .93], caps: 'foot', dmg: 35, kb: 5, type: 'down', up: 4 }], sfx: [[.05, 'huff']],
    k: s => ({ br: [[0, 0], [.5, -7 * s], [.78, -7 * s], [.92, 4 * s, 'in2'], [2, 0]], bx: [[0, 0], [.5, -.45 * s], [.92, .1 * s], [2, 0]], bp: [[0, 0], [.55, -6], [.92, 5, 'in2'], [2, 0]], np: [[0, 0], [.55, 38], [1.5, 42], [2, 0]], ny: [[0, 0], [.5, 20 * s], [1.5, 20 * s], [2, 0]], hy: [[0, 0], [.5, 26 * s], [1.5, 26 * s], [2, 0]], hp: [[0, 0], [.5, 34], [1.5, 34], [2, 0]] }) },
  rear: { tell: 1.55, dur: 3.7, turn: t => t < 1.3 ? 40 : 0, move: [[1.36, 1.62, 3.6]], hits: [{ t: [1.47, 1.70], caps: ['flU', 'flD', 'frU', 'frD', 'chest', 'neck'], dmg: 47, kb: 8, type: 'down', up: 5 }], sfx: [[.1, 'mooRise']],
    k: () => ({ bp: [[0, 0], [.35, 8], [1.15, -40, 'io'], [1.44, -43], [1.62, 12, 'in2'], [1.9, 9], [2.9, 8], [3.7, 0]], by: [[0, 0], [.35, -.6], [1.15, -.35], [1.62, -.75, 'in2'], [2.0, -.55], [2.9, -.5], [3.7, 0]], np: [[0, 0], [.35, 30], [1.1, 14], [1.45, 0], [1.62, 58, 'in2'], [2.9, 62], [3.7, 0]], hp: [[0, 0], [.35, 10], [1.1, -8], [1.62, 30, 'in2'], [2.9, 34], [3.7, 0]], hr: [[0, 0], [.7, 8], [1.1, -8], [1.5, 0]], jaw: [[0, 0], [.8, 24], [1.5, 26], [1.62, 0], [2.0, 10], [2.9, 6], [3.7, 0]], fb: [[0, 0], [.3, 1], [1.60, 1], [1.62, 0, 'l']],
      flw: [[.24, 0], [.42, 1], [1.61, 1], [1.62, 0, 'l']], frw: [[.32, 0], [.5, 1], [1.61, 1], [1.62, 0, 'l']], fly: [[.24, 0], [.8, 1.25], [1.05, .7], [1.3, 1.3], [1.6, .1, 'in2']], fry: [[.32, 0], [.9, .7], [1.15, 1.4], [1.4, .8], [1.6, .1, 'in2']], flz: [[.24, 0], [.8, 1.0], [1.05, .3], [1.3, .9], [1.6, .3]], frz: [[.32, 0], [.9, .3], [1.15, 1.0], [1.4, .5], [1.6, .3]], ear: [[0, 0], [.6, -40], [2, -40], [3.5, 0]] }), ev: [[1.62, 'slam']] },
  kick: { tell: .72, dur: 1.95, turn: () => 0, move: [[.62, .84, -1.7]], hits: [{ t: [.68, .92], caps: ['hlU', 'hlD', 'hrU', 'hrD'], dmg: 37, kb: 14, type: 'down', up: 6 }], sfx: [[.05, 'huff'], [.68, 'swing']],
    k: s => ({ bp: [[0, 0], [.42, 6], [.66, 9], [.82, 14, 'out2'], [1.3, 2], [1.95, 0]], by: [[0, 0], [.42, -.4], [.8, .1], [1.3, -.3], [1.95, 0]], bz: [[0, 0], [.42, .5], [.8, -.5, 'in2'], [1.95, 0]], ny: [[0, 0], [.38, 42 * s], [.8, 30 * s], [1.6, 0]], hy: [[0, 0], [.38, 70 * s], [.8, 50 * s], [1.6, 0]], np: [[0, 0], [.4, 30], [1.6, 0]], tailUp: [[0, 0], [.4, -46], [1.1, -40], [1.8, 0]], ear: [[0, 0], [.3, -45], [1.5, 0]],
      hlw: [[.2, 0], [.36, 1], [1.12, 1], [1.24, 0]], hrw: [[.24, 0], [.42, 1], [1.16, 1], [1.28, 0]], hly: [[.2, 0], [.5, 1.35], [.66, 1.2], [.80, .75, 'out2'], [1.0, .9], [1.2, 0]], hry: [[.24, 0], [.54, 1.45], [.68, 1.2], [.82, .85, 'out2'], [1.02, .9], [1.24, 0]], hlz: [[.2, 0], [.5, 1.2], [.66, 1.1], [.80, -2.7, 'out'], [.92, -2.5], [1.18, 0]], hrz: [[.24, 0], [.54, 1.1], [.68, 1.0], [.82, -2.9, 'out'], [.94, -2.6], [1.22, 0]] }) },
  sidekick: { tell: .64, dur: 1.75, turn: () => 0, hits: [{ t: [.60, .84], caps: 'hind', dmg: 34, kb: 12, type: 'down', up: 5 }], sfx: [[.05, 'huff'], [.6, 'swing']],
    k: s => { const n = s > 0 ? 'hl' : 'hr'; return { br: [[0, 0], [.4, -9 * s], [.58, -10 * s], [.74, -5 * s], [1.4, 0]], bx: [[0, 0], [.4, -.35 * s], [1.4, 0]], ny: [[0, 0], [.35, 48 * s], [1.2, 40 * s], [1.7, 0]], hy: [[0, 0], [.35, 80 * s], [1.2, 60 * s], [1.7, 0]], np: [[0, 0], [.4, 26], [1.6, 0]], tailS: [[0, 0], [.4, -40 * s], [1.2, 0]], ear: [[0, 0], [.3, -45], [1.5, 0]], [n + 'w']: [[.12, 0], [.26, 1], [1.02, 1], [1.16, 0]], [n + 'y']: [[.12, 0], [.42, 1.5], [.58, 1.25], [.72, .55, 'out2'], [.86, .7], [1.12, 0]], [n + 'x']: [[.12, 0], [.42, -.35 * s], [.58, -.3 * s], [.72, 2.75 * s, 'out'], [.86, 2.3 * s], [1.12, 0]], [n + 'z']: [[.12, 0], [.42, 1.9], [.58, 1.9], [.72, 1.3], [1.12, 0]] }; } },
  flop: { tell: .95, dur: 3.9, turn: () => 0, hits: [{ t: [.90, 1.12], caps: ['chest', 'barrel', 'udder'], dmg: 50, kb: 11, type: 'down', up: 4 }], sfx: [[.02, 'mooShort']],
    k: () => ({ by: [[0, 0], [.62, .22], [.84, .26], [1.08, -3.05, 'in2'], [1.2, -2.85], [2.5, -2.95], [3.05, -2.2], [3.7, 0]], bp: [[0, 0], [.6, -3], [1.08, 2, 'in2'], [2.5, 0], [2.95, -9], [3.7, 0]], np: [[0, 0], [.6, -18], [1.08, 20], [1.5, 6], [2.6, 10], [3.7, 0]], hp: [[0, 0], [.6, -18], [1.1, 16], [1.6, 8], [3.7, 0]], jaw: [[0, 0], [.5, 18], [1.0, 20], [1.2, 0]], chew: [[1.4, 0], [1.6, 9], [1.8, -9], [2.0, 9], [2.2, -9], [2.4, 0]], ear: [[0, 0], [.5, 30], [1.1, -20], [2, 0]], tailUp: [[0, 0], [.6, -36], [1.1, 0]] }), ev: [[1.08, 'flop']] },
  cud: { tell: 1.0, dur: 2.3, turn: t => t < 1.2 ? 80 : 10, hits: [], sfx: [[.1, 'chew'], [.5, 'chew']],
    k: () => ({ np: [[0, 0], [.7, -22], [.92, -28], [1.05, 22, 'out2'], [1.2, 8], [1.34, 20], [2.3, 0]], hp: [[0, 0], [.7, -22], [.92, -30], [1.05, 10, 'out2'], [1.6, 4], [2.3, 0]], jaw: [[0, 0], [.15, 10], [.3, 0], [.45, 11], [.6, 0], [.75, 8], [.9, 0], [1.0, 32], [1.4, 26], [1.7, 0]], chew: [[0, 0], [.2, 9], [.4, -9], [.6, 9], [.8, -6], [.95, 0]], bz: [[0, 0], [.9, -.5], [1.05, .35], [2, 0]], bp: [[0, 0], [.9, -5], [1.05, 4], [2, 0]] }), ev: [[1.0, 'cud'], [1.13, 'cud'], [1.26, 'cud']] },
  lowing: { tell: 1.3, dur: 4.5, turn: t => t < 1 ? 45 : 0, hits: [], sfx: [[.05, 'inhale'], [1.2, 'mooBig']],
    k: () => ({ bp: [[0, 0], [1.05, -10], [1.3, 3, 'out2'], [2.9, 2], [3.4, 6], [4.5, 0]], by: [[0, 0], [1.05, .15], [1.3, -.4], [2.9, -.35], [4.5, 0]], np: [[0, 0], [1.05, -34], [1.3, 4, 'out2'], [2.8, 0], [3.2, 56], [3.9, 58], [4.5, 0]], hp: [[0, 0], [1.05, -46], [1.3, -20, 'out2'], [2.8, -22], [3.2, 30], [3.9, 32], [4.5, 0]], jaw: [[0, 0], [1.1, 4], [1.28, 36], [2.7, 32], [3.0, 0]], ear: [[0, 0], [1, 35], [1.3, -45], [2.8, -45], [3.5, 0]], tailUp: [[0, 0], [1.1, -50], [2.8, -40], [3.4, 0]] }), ev: [[1.3, 'low'], [1.95, 'low'], [2.6, 'low']] },
  milk: { tell: 1.05, dur: 3.3, turn: () => 0, hits: [], sfx: [[.05, 'mooShort'], [1.0, 'spray'], [1.6, 'spray']],
    k: () => ({ by: [[0, 0], [.8, -.75], [1.0, -.8], [1.2, .15, 'out2'], [2.5, .05], [3.3, 0]], bp: [[0, 0], [.8, -5], [2.4, -6], [3.3, 0]], tailUp: [[0, 0], [.8, -56], [2.4, -56], [3.2, 0]], np: [[0, 0], [.8, -8], [2.4, -16], [3.3, 0]], hp: [[0, 0], [.8, -10], [2.4, -14], [3.3, 0]], jaw: [[.7, 0], [.9, 20], [2.4, 14], [2.8, 0]], byaw: [[1.0, 0], [1.2, 7], [1.45, -7], [1.7, 7], [1.95, -7], [2.2, 5], [2.5, 0]], udr: [[1.0, 0], [1.2, 9], [1.45, -9], [1.7, 9], [1.95, -9], [2.5, 0]] }) },
  toll: { tell: 1.0, dur: 4.0, turn: t => t < 3 ? 34 : 0, hits: [], sfx: [[.05, 'inhale']],
    k: () => ({ np: [[0, 0], [.8, -26], [3.0, -20], [3.4, 40], [4.0, 0]], hp: [[0, 0], [.8, -20], [3.0, -18], [3.4, 24], [4, 0]], ny: [[.7, 0], [.95, 24], [1.2, -24], [1.5, 24], [1.8, -24], [2.1, 24], [2.4, -24], [2.7, 20], [3.0, 0]], hy: [[.7, 0], [.95, 34], [1.2, -34], [1.5, 34], [1.8, -34], [2.1, 34], [2.4, -34], [2.7, 26], [3.0, 0]], hr: [[.7, 0], [.95, -16], [1.2, 16], [1.5, -16], [1.8, 16], [2.1, -16], [2.4, 16], [3.0, 0]], bp: [[0, 0], [.8, -7], [3, -6], [3.5, 4], [4, 0]] }), ev: [[1.0, 'toll'], [1.6, 'toll'], [2.2, 'toll'], [2.8, 'toll']] },
};
const N0 = { np: 10, hp: 4, earD: 14 };
export class Cow {
  constructor(scene, game, q) {
    this.g = game; this.body = new CowBody(scene, q); this.pos = new V3(); this.feet = {}; for (const n of FT) this.feet[n] = { pos: new V3(), q: new Q4(), from: new V3(), to: new V3(), t: 1, d: .4, on: false }; this.P = {}; for (const c of CH) this.P[c] = 0; this.off = {}; this.maxHp = 3900; this.headPos = new V3(); this.chestPos = new V3(); this.rumpPos = new V3(); this.muzzle = new V3(); this.reset();
  }
  reset() {
    Object.assign(this, { hp: this.maxHp, stance: 0, stanceT: 0, phase: 1, state: 'graze', t: 0, yaw: Math.PI, vf: 0, vturn: 0, cool: 1.2, a: null, last: [], offT: 1, offD: .3, underT: 0, rage: 0, milk: 0, dis: 0, gal: 0, galP: 0, shake: 0, tipS: 1, grazeW: 1, nextMoo: 6, landed: false, tiredT: 0, critUsed: false, hitN: 0, charges: 0 });
    this.pos.set(0, 0, 8); for (const c of CH) this.off[c] = 0; for (const c of CH) this.P[c] = 0; this.place(); for (const n of FT) { const f = this.feet[n]; this.home(n, f.pos); f.on = false; f.t = 1; } this.body.uRage.value = this.body.uDis.value = this.body.uMilk.value = 0; this.body.eyeM.emissiveIntensity = 0; this.body.hornL.forEach(l => l.intensity = 0); this.body.bell.visible = true; this.show(true); this.solve(0);
  }
  show(v) { this.body.skin.visible = v; if (this.body.fur) this.body.fur.visible = v; for (const p of this.body.parts) p.visible = v; this.body.bell.visible = v; }
  place() { this.body.root.position.copy(this.pos); this.body.root.rotation.y = this.yaw; this.body.root.updateMatrixWorld(true); }
  home(n, out) { const l = LEGS[n].low, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(this.pos.x + l[0] * c + l[2] * s, 0, this.pos.z - l[0] * s + l[2] * c); }
  local(p) { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: dx * c - dz * s, z: dx * s + dz * c }; }
  fwd(d, x = 0) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return new V3(this.pos.x + s * d + c * x, 0, this.pos.z + c * d - s * x); }
  blend(d = .2) { for (const c of CH) this.off[c] = this.P[c]; this.offT = 0; this.offD = d; this.fresh = true; }
  go(state, d = .25) { this.state = state; this.t = 0; this.a = null; this.landed = false; this.blend(d); }
  get rate() { return this.phase === 2 ? 1.12 : 1; }
  get vulnerable() { return !['phase', 'dying', 'dead', 'graze', 'wake'].includes(this.state); }

  start(name, side, t0 = 0) {
    const m = MOVES[name]; this.state = 'attack'; this.t = t0; this.a = { name, m, side, k: m ? m.k(side) : null, ev: new Set(), hit: new Set(), foot: new V3(), n: 0 }; this.blend(t0 ? .28 : .22); this.last.unshift(name); this.last.length = Math.min(this.last.length, 3); this.g.onCowAttack?.(name);
    if (m) for (const [i, e] of (m.sfx || []).entries()) if (e[0] < t0) this.a.ev.add('s' + i);
    if (name === 'charge') { this.a.ph = 'paw'; this.a.pawT = this.phase === 2 ? .95 : 1.35; this.g.audio.play('snort'); }
  }
  choose() {
    const pl = this.g.player.pos, l = this.local(pl), d = Math.hypot(l.x, l.z), an = Math.abs(Math.atan2(l.x, l.z)) / D2R, side = l.x >= 0 ? 1 : -1, P2 = this.phase === 2, W = {};
    const under = Math.abs(l.x) < 1.7 && l.z > -3.8 && l.z < 3.2;
    if (an < 62 && d > 5 && d < 11.6) W.sweep = 3; if (an < 24 && d > 7.5 && d < 15.5) W.gore = 2.6; if (l.z > .2 && l.z < 7 && Math.abs(l.x) < 4.2) W.stomp = 3; if (an < 40 && d < 13) W.rear = d < 5 ? 1 : 1.6;
    if (an < 40 && d > 12.5) { W.charge = 3.4; W.cud = 1.7; } else if (an < 40 && d > 9) W.charge = 1.4; if (l.z < -1.2 && Math.abs(l.x) < 2.9 && l.z > -7.2) W.kick = 5; if (l.z > -5 && l.z < 1.4 && Math.abs(l.x) > .9 && Math.abs(l.x) < 5.2) W.sidekick = 3.6; if (under && this.underT > .8) W.flop = 5;
    if (P2) { if (d < 22 && an < 90) W.lowing = 1.3; W.milk = under || an > 100 ? 2.6 : .7; if (d > 9) W.toll = 1.8; }
    for (const k of this.last) if (W[k]) W[k] *= .33; if (this.last[0] && this.last[0] === this.last[1]) delete W[this.last[0]];
    if (this.force) { const f = this.force; this.force = null; return this.start(f, side); }
    let s = 0; for (const k in W) s += W[k]; if (!s) return false; let r = rnd() * s; for (const k in W) { r -= W[k]; if (r <= 0) { const sd = k === 'sweep' ? (rnd() < .5 ? 1 : -1) : side; this.start(k, sd); return true; } } return false;
  }
  end(cool) { this.go('idle', .3); this.cool = cool ?? (this.phase === 2 ? range(.35, .95) : range(.8, 1.5)); }

  // ── Being struck ──
  damage(n, stance) {
    if (!this.vulnerable) return 0; const tipped = this.state === 'tipped'; if (tipped) n *= 1.25; if (this.state === 'stun') n *= 1.15; n = Math.round(n); this.hp = Math.max(0, this.hp - n); this.stanceT = 3.5; if (!tipped) this.stance += stance; this.shake = Math.min(1, this.shake + .4);
    if (this.hp <= 0) { this.g.onCowDead(); this.go('dying', .3); this.tipS = this.local(this.g.player.pos).x >= 0 ? -1 : 1; return n; }
    if (this.phase === 1 && this.hp <= this.maxHp * .55 && !tipped) this.beginPhase2(); else if (this.stance >= 100 && !tipped && !(this.a && this.a.name === 'charge' && this.a.ph === 'run')) this.tip(); return n;
  }
  tip() { this.stance = 0; this.critUsed = false; const l = this.local(this.g.player.pos); this.go('tipped', .15); this.tipS = l.x >= 0 ? -1 : 1; this.g.audio.play('mooHurt'); this.g.audio.play('break'); this.g.stop(.16, .05); this.g.cam.shake(.5); }
  beginPhase2() { this.phase = 2; this.stance = 0; this.go('phase', .35); this.g.onPhase2(); }

  // ── Per step ──
  update(dt) {
    const g = this.g, pl = g.player, l = this.local(pl.pos), d = Math.hypot(l.x, l.z), st = this.state; this.t += dt * (st === 'attack' && this.a?.name !== 'charge' ? this.rate : 1); this.offT += dt; this.stanceT -= dt; if (this.stanceT < 0) this.stance = Math.max(0, this.stance - 7 * dt); this.shake = damp(this.shake, 0, 7, dt);
    this.underT = Math.abs(l.x) < 1.9 && l.z > -4 && l.z < 3.4 ? this.underT + dt : Math.max(0, this.underT - dt * 2); let vf = 0, turn = 0; const want = Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z), T = {}; this.gallop = false;
    if (st === 'graze') { this.grazeW = damp(this.grazeW, 1, 1.2, dt); if (pl.dead && this.t > 3 && d > 10) { turn = 18; vf = Math.abs(wrap(want - this.yaw)) < .5 ? 1.2 : 0; } }
    else this.grazeW = damp(this.grazeW, 0, st === 'wake' ? 2.2 : 6, dt);
    if (st === 'wake') { if (this.t > 1.6) turn = 30; if (this.t > 3.0) { this.go('idle'); this.cool = .5; } }
    else if (st === 'idle') {
      if (pl.dead) { this.go('graze', .8); } else {
        const a = Math.abs(wrap(want - this.yaw)); turn = (this.phase === 2 ? 66 : 48) * smooth(.04, .5, a); const reach = 8.6; if (a < .9 && d > reach) vf = Math.min(this.phase === 2 ? 4.8 : 3.6, (d - reach) * 1.5 + .6); else if (d < 4.6 && l.z > 0) vf = -1.5;
        this.cool -= dt * (d > 12 ? 1.2 : 1); if (this.cool <= 0 && !(this.cool > -1.5 && a > 1.0 && d > 9.5)) if (!this.choose() && this.cool < -.6) this.cool = .1;
      }
    } else if (st === 'attack') this.attack(dt, T, l, want, (v, t) => { vf = v; turn = t; });
    else if (st === 'stun') { Object.assign(T, { np: track([[0, 20], [.4, 64], [3.0, 60], [3.8, 0]], this.t), hp: track([[0, 0], [.4, 34], [3, 30], [3.8, 0]], this.t), by: track([[0, 0], [.35, -1.7, 'in2'], [2.9, -1.6], [3.8, 0]], this.t), bp: track([[0, 0], [.35, 13, 'in2'], [2.9, 12], [3.8, 0]], this.t), hr: Math.sin(this.t * 4) * 9 * smooth(3.4, 2, this.t), ny: Math.sin(this.t * 2.3) * 12 * smooth(3.4, 2, this.t), ear: 30, jaw: 10 }); if (this.t > 3.8) this.end(.3); }
    else if (st === 'tipped' || st === 'dying') this.fallen(dt, T, st === 'dying');
    else if (st === 'phase') this.transition(dt, T);
    // Turning has weight.
    this.vturn = damp(this.vturn, turn, turn > this.vturn ? 5 : 9, dt); if (this.vturn > .5) this.yaw = turnTo(this.yaw, want, this.vturn * D2R * dt); if (st !== 'attack' || !this.a?.direct) this.vf = damp(this.vf, vf, 4, dt); else this.vf = vf;
    this.pos.x += Math.sin(this.yaw) * this.vf * dt; this.pos.z += Math.cos(this.yaw) * this.vf * dt; const R = ARENA - 4, r = Math.hypot(this.pos.x, this.pos.z); if (r > R) { this.pos.x *= R / r; this.pos.z *= R / r; }
    if (st !== 'attack' || !this.gallop) for (const s of g.world.stones) if (!s.broken) { const dx = this.pos.x - s.x, dz = this.pos.z - s.z, q = Math.hypot(dx, dz); if (q < 3.6) { this.pos.x = s.x + dx / q * 3.6; this.pos.z = s.z + dz / q * 3.6; } }
    this.place(); this.steps(dt); this.pose(dt, T); this.solve(dt); this.strike();
    // Rage visuals.
    const B = this.body; const rg = this.phase === 2 && (st !== 'phase' || this.t > 1.55) && st !== 'dying' ? 1 : 0; this.rage = damp(this.rage, rg, 2.5, dt); B.uRage.value = this.rage; B.eyeM.emissiveIntensity = this.rage * 5; const fl = .75 + .25 * Math.sin(U.uTime.value * 17) * Math.sin(U.uTime.value * 7.3); for (const h of B.hornL) h.intensity = this.rage * 60 * fl; this.milk = damp(this.milk, this.a?.name === 'milk' && this.t < 2.5 ? 1 : 0, 4, dt); B.uMilk.value = this.milk; if (this.rage > .3 && Math.random() < dt * 90) g.fx.hornFire(B.hornTip[Math.random() < .5 ? 0 : 1], this.rage);
  }
  attack(dt, T, l, want, drive) {
    const a = this.a, g = this.g, t = this.t; if (a.name === 'charge') return this.charge(dt, T, l, want, drive);
    const m = a.m; for (const c in a.k) T[c] = track(a.k[c], t); let v = 0; for (const [t0, t1, dist] of m.move || []) if (t >= t0 && t < t1) v = dist / (t1 - t0) * this.rate; a.direct = true; drive(v, m.turn(t) * (this.phase === 2 ? 1.2 : 1));
    for (const [i, e] of (m.sfx || []).entries()) if (t >= e[0] && !a.ev.has('s' + i)) { a.ev.add('s' + i); g.audio.play(e[1]); if (e[1] === 'snort') g.fx.steam(this.muzzle, this.yaw); }
    for (const [i, e] of (m.ev || []).entries()) if (t >= e[0] && !a.ev.has(i)) { a.ev.add(i); this.event(e[1]); }
    if (a.name === 'stomp') { // the hoof follows you until it commits
      const n = a.side > 0 ? 'fl' : 'fr', L = LEGS[n].low; if (t < .60) { a.foot.set(clamp(l.x, a.side > 0 ? -.4 : -3.1, a.side > 0 ? 3.1 : .4), 0, clamp(l.z, .9, 6.0)); a.fx = lerp(a.fx ?? L[0], a.foot.x, 1 - Math.exp(-7 * dt)); a.fz = lerp(a.fz ?? L[2], a.foot.z, 1 - Math.exp(-7 * dt)); }
      T[n + 'w'] = track([[.06, 0], [.2, 1], [1.45, 1], [1.6, 0]], t); T[n + 'y'] = track([[.06, 0], [.5, 2.5], [.78, 2.7], [.90, 0, 'in2'], [1.4, 0]], t); T[n + 'x'] = a.fx - L[0]; T[n + 'z'] = a.fz - L[2]; T.toe = t < .78 ? 0 : 0;
      if (t >= .90 && !a.ev.has('land')) { a.ev.add('land'); const p = this.fwd(a.fz, a.fx); this.feet[n].pos.copy(p); g.fx.slam(p, 1.0); g.audio.play('slam'); g.cam.shake(.45); g.fx.ring({ x: p.x, z: p.z, speed: 11, max: 5.2, dmg: 14, kb: 5, h: .6 }); }
      a.caps = [n + 'D']; if (t > 1.45 && !a.ev.has('re')) { a.ev.add('re'); this.feet[n].pos.copy(this.fwd(a.fz, a.fx)); }
    } else if (a.name === 'sidekick') a.caps = [(a.side > 0 ? 'hl' : 'hr') + 'D', (a.side > 0 ? 'hl' : 'hr') + 'U'];
    else if (a.name === 'milk' && t > 1.05 && t < 2.35) { a.n += dt * this.rate * 13; while (a.n > 1) { a.n--; a.c = (a.c || 0) + 1; const th = a.c * 2.4 + a.side, R = 2.6 + (a.c * .618 % 1) * 8.5, to = a.c % 4 === 0 ? g.player.pos.clone().addScaledVector(g.player.vel, .8) : this.fwd(-1.9 + Math.cos(th) * R, Math.sin(th) * R); const from = this.body.cap.udder[0].b.clone(); g.fx.glob({ from, to, T: range(.95, 1.25), h: 5.5, kind: 'milk', dmg: 17, r: 1.5, pool: 5.5 }); } }
    if (t > m.dur) { this.end(); return; }
    // Chains.
    const P2 = this.phase === 2; if (a.name === 'sweep' && t > 1.72 && !a.ch) { a.ch = 1; const an = Math.abs(Math.atan2(l.x, l.z)) / D2R, dd = Math.hypot(l.x, l.z); if (!a.second && dd < 14 && an < 80 && rnd() < (P2 ? .75 : .35)) { const s = -a.side; if (P2 && an < 25 && dd > 7 && rnd() < .4) this.start('gore', 1, .38); else { this.start('sweep', s, .38); this.a.second = 1; } } }
    if (a.name === 'stomp' && P2 && t > 1.22 && !a.ch) { a.ch = 1; if (!a.second && l.z > .5 && l.z < 7 && Math.abs(l.x) < 4.2 && rnd() < .7) { this.feet[a.side > 0 ? 'fl' : 'fr'].pos.copy(this.fwd(a.fz, a.fx)); this.start('stomp', -a.side, .1); this.a.second = 1; } }
    if (a.name === 'rear' && P2 && t > 2.05 && !a.ch) { a.ch = 1; if (a.again) { this.start('rear', 1, .3); this.a.second = 1; } }
  }
  event(e) {
    const g = this.g, P2 = this.phase === 2; 
    if (e === 'slam') { for (const n of ['fl', 'fr']) { this.home(n, this.feet[n].pos); this.feet[n].on = false; } const p = this.fwd(3); g.fx.slam(p, 2.2, P2); g.audio.play('slamBig'); g.cam.shake(1); g.fx.ring({ x: p.x, z: p.z, speed: 13.5, max: 24, dmg: 20, kb: 7, h: 1.25, fire: P2 }); if (P2 && !this.a.second) { if (rnd() < .4) this.a.again = 1; else g.fx.ring({ x: p.x, z: p.z, speed: 13.5, max: 24, dmg: 20, kb: 7, h: 1.25, fire: true, delay: .75 }); } }
    else if (e === 'flop') { const p = this.fwd(0); g.fx.slam(p, 2.4); g.audio.play('slamBig'); g.audio.play('bellS'); g.cam.shake(1); g.fx.ring({ x: p.x, z: p.z, speed: 10, max: 6.2, dmg: 12, kb: 7, h: .9, r0: 2 }); }
    else if (e === 'cud') { const a = this.a; a.n++; const p = g.player, lead = [.95, .25, 1.35][a.n % 3]; const to = p.pos.clone().addScaledVector(p.vel, lead); if (a.n === 3) to.add(new V3(range(-2.5, 2.5), 0, range(-2.5, 2.5))); g.fx.glob({ from: this.muzzle.clone(), to, T: 1.05, h: 4, kind: 'cud', dmg: 22, r: 1.9, pool: 4 }); g.audio.play('spit'); if (P2 && a.n === 3) for (let i = 0; i < 3; i++) g.fx.glob({ from: this.muzzle.clone(), to: p.pos.clone().add(new V3(range(-6, 6), 0, range(-6, 6))), T: range(1.1, 1.5), h: 5, kind: 'cud', dmg: 22, r: 1.9, pool: 4 }); }
    else if (e === 'low') { const p = this.fwd(6.5); g.fx.ring({ x: p.x, z: p.z, speed: 15, max: 34, dmg: 21, kb: 8, h: 1.7, sound: true }); g.cam.shake(.55); }
    else if (e === 'toll') { g.audio.play('bell'); const p = g.player, to = p.pos.clone().addScaledVector(p.vel, .45); g.fx.bolt({ x: to.x, z: to.z, delay: .88, r: 2.3, dmg: 30 }); this.body.bellW.y += 6 * (Math.random() < .5 ? 1 : -1); }
  }
  charge(dt, T, l, want, drive) {
    const a = this.a, g = this.g, P2 = this.phase === 2; a.direct = true; const low = { np: 54, hp: 34, bp: 6, by: -.35, ear: -45 };
    if (a.ph === 'paw') { const t = this.t, u = smooth(0, .4, t); for (const k in low) T[k] = low[k] * u; T.bz = -.7 * u; const n = a.side > 0 ? 'fl' : 'fr', c = (t * 2.1) % 1; T[n + 'w'] = u; T[n + 'y'] = c < .45 ? Math.sin(c / .45 * Math.PI) * 1.0 : 0; T[n + 'z'] = c < .45 ? lerp(-1.1, .8, c / .45) : lerp(.8, -1.1, (c - .45) / .55); if (c > .45 && Math.floor(t * 2.1) !== a.pw) { a.pw = Math.floor(t * 2.1); g.audio.play('paw'); g.fx.spray(this.fwd(2.6, a.side), -Math.sin(this.yaw), -Math.cos(this.yaw)); g.fx.steam(this.muzzle, this.yaw); } drive(0, 90); if (t > a.pawT) { a.ph = 'run'; this.t = 0; a.dir = want; a.dist = 0; a.cap = clamp(Math.hypot(l.x, l.z) + 11, 16, 44); this.blend(.18); g.audio.play('mooShort'); a.hit.clear(); this.galP = 0; } }
    else if (a.ph === 'run') { this.gallop = true; const v = Math.min(P2 ? 21 : 18, 5 + this.t * 26); a.dist += v * dt; const s = Math.sin(this.galP); for (const k in low) T[k] = low[k]; T.bp = 6 + s * 5; T.by = -.25 + Math.cos(this.galP) * .28; T.np = 52 - s * 6; drive(v, l.z > 7 ? (P2 ? 34 : 24) : 0); this.galV = v; g.cam.shake(.05);
      const f = this.fwd(6); for (const st of g.world.stones) if (!st.broken) { const dx = st.x - f.x, dz = st.z - f.z; if (Math.hypot(dx, dz) < 2.7 || Math.hypot(st.x - this.pos.x, st.z - this.pos.z) < 3.4) { g.world.breakStone(st, Math.sin(this.yaw), Math.cos(this.yaw)); g.fx.slam(new V3(st.x, 1, st.z), 1.8); g.audio.play('stone'); g.audio.play('mooHurt'); g.cam.shake(1); g.stop(.12, .05); this.stance = Math.min(92, this.stance + 45); this.vf = 0; this.go('stun', .12); for (const n of FT) this.home(n, this.feet[n].pos); g.ui.hint?.('stone'); return; } }
      const F = this.fwd(3), edge = Math.hypot(F.x, F.z) > ARENA - 2.5 && (F.x * Math.sin(this.yaw) + F.z * Math.cos(this.yaw)) > 0; if (a.dist > a.cap || edge) { a.ph = 'skid'; this.t = 0; a.v = v; this.blend(.25); g.audio.play('skid'); for (const n of FT) { const F = this.feet[n]; F.on = false; } } }
    else { const t = this.t; a.v = Math.max(0, a.v - 30 * dt); T.bp = track([[0, 6], [.25, -9], [.8, -4], [1.6, 0]], t); T.by = track([[0, -.3], [.25, -.9], [.9, -.4], [1.6, 0]], t); T.np = track([[0, 50], [.3, -8], [.9, 10], [1.6, 0]], t); T.hp = track([[0, 30], [.3, -10], [1.6, 0]], t); drive(a.v, t > .55 ? 70 : 0); if (a.v > 3 && Math.random() < dt * 40) g.fx.spray(this.fwd(-2 + Math.random() * 5, Math.random() * 2 - 1), Math.sin(this.yaw) * .6, Math.cos(this.yaw) * .6);
      const again = P2 && this.charges < 2; if (t > (again ? .95 : 1.75)) { if (again && Math.hypot(l.x, l.z) > 9) { this.charges++; this.start('charge', a.side); this.a.pawT = .7; } else { this.charges = 0; this.end(P2 ? .5 : .9); } } }
  }
  fallen(dt, T, dying) {
    const t = this.t, s = this.tipS, g = this.g, up = dying ? 0 : smooth(4.3, 5.5, t), k = smooth(.12, .92, t) ** 1.8 * (1 - up), rise = dying ? 0 : Math.sin(up * Math.PI);
    T.br = 84 * s * k; T.by = -3.45 * k - .5 * Math.sin(clamp(t / .4) * Math.PI) * (1 - k) - rise * .8; T.bx = -s * 1.2 * k; T.fb = clamp(k * 6); T.np = lerp(0, 8, k) + 20 * rise; T.ny = -s * 6 * k; T.hy = -s * 14 * k; T.hr = 74 * s * k; T.hp = 10 * k; T.jaw = 14 * k; T.ear = 24 * k; T.tailUp = -10 * k; const fl = dying ? Math.exp(-t * .9) : smooth(3.9, 1.2, t) * .8 + .2;
    for (const [i, n] of FT.entries()) { T[n + 'w'] = clamp(k * 5); T[n + 'y'] = (.35 + Math.sin(t * 7 + i * 1.9) * .55 * fl) * k; T[n + 'z'] = Math.sin(t * 6 + i * 2.6) * .8 * fl * k; T[n + 'x'] = -LEGS[n].s * .1 * k; }
    if (t > .86 && !this.landed) { this.landed = true; const p = this.fwd(0, s * -2); g.fx.slam(p, 2.6); g.audio.play('slamBig'); g.audio.play('bellS'); g.cam.shake(1); if (!dying) g.ui.hint?.('tip'); }
    if (up > 0 && !this.reset2) { this.reset2 = true; for (const n of FT) this.home(n, this.feet[n].pos); g.audio.play('huff'); }
    if (!dying && t > 5.5) { this.reset2 = false; this.end(.35); }
    if (dying && t > 2.6) { this.dis = clamp((t - 2.6) / 5) * .95; this.body.uDis.value = this.dis; if (this.dis < .8 && t < 7.5) g.fx.ash(this.body.caps, dt); if (this.dis > .72 && this.state !== 'dead') { this.show(false); this.state = 'dead'; } }
  }
  transition(dt, T) {
    const t = this.t, g = this.g, k = this.a || (this.a = { ev: new Set(), hit: new Set(), name: 'phase' }); const ev = (at, id, f) => { if (t >= at && !k.ev.has(id)) { k.ev.add(id); f(); } };
    T.by = track([[0, 0], [.7, -1.9, 'in2'], [2.1, -1.9], [3.0, -.3], [3.5, .1], [6.2, 0]], t); T.bp = track([[0, 0], [.7, 17, 'in2'], [2.1, 17], [3.0, -6], [3.6, -13], [5.4, -10], [6.2, 0]], t); T.np = track([[0, 0], [.8, 58], [1.7, 62], [2.2, 50], [3.4, -30], [5.3, -26], [6.2, 0]], t); T.hp = track([[0, 0], [.8, 38], [1.8, 40], [3.4, -44], [5.3, -40], [6.2, 0]], t); T.jaw = track([[3.3, 0], [3.5, 38], [5.2, 34], [5.6, 0]], t); T.hr = t > 1.7 && t < 2.8 ? Math.sin(t * 50) * 4 : 0; T.ear = track([[0, 0], [1, 30], [3.4, -45], [5.6, -30], [6.2, 0]], t);
    ev(.7, 'knee', () => { g.fx.slam(this.fwd(3), 1.6); g.audio.play('slam'); g.cam.shake(.7); g.audio.play('mooHurt'); }); ev(1.6, 'strike', () => { const h = this.body.hornTip[0].getWorldPosition(new V3()); g.fx.lightning(h.x, h.z, h.y); g.world.flash(1.6); g.audio.play('thunder'); g.cam.shake(1.2); g.world.setPhase(1); g.stop(.18, .08); g.audio.music('two'); }); ev(1.95, 's2', () => { const h = this.body.hornTip[1].getWorldPosition(new V3()); g.fx.lightning(h.x, h.z, h.y); g.world.flash(1); }); ev(3.4, 'moo', () => { g.audio.play('mooBig'); const p = this.fwd(5); for (let i = 0; i < 3; i++) g.fx.ring({ x: p.x, z: p.z, speed: 17, max: 34, dmg: 0, kb: 6, h: 1.5, sound: true, delay: i * .4 }); g.cam.shake(1); }); ev(4.2, 'n', () => g.ui.phase?.());
    if (t > 6.2) this.end(.4);
  }
  // Feet stay where they are put until the body has moved far enough, then step in diagonal pairs.
  steps(dt) {
    const g = this.g; if (this.gallop) { const v = this.galV, o = this.galP; this.galP += dt * (5.2 + v * .42); const ph = { fl: 0, fr: .8, hl: Math.PI, hr: Math.PI + .8 }, amp = clamp(v * .13, .5, 2.2), h = new V3(); for (const n of FT) { const q = this.galP + ph[n], f = this.feet[n], c = Math.cos(q), s = Math.sin(q); this.home(n, h); f.pos.set(h.x + Math.sin(this.yaw) * c * amp, Math.max(0, -s) * 1.15, h.z + Math.cos(this.yaw) * c * amp); f.on = false; if (Math.sin(o + ph[n]) < 0 && s >= 0) { g.fx.puff(f.pos, 4, 1.1); g.audio.play('gallop'); g.cam.shake(.16); } } return; }
    if (['tipped', 'dying', 'dead'].includes(this.state) && !this.reset2) return; const h = this._h ||= new V3(), sp = Math.abs(this.vf), lead = clamp(this.vf * .16, -1, 1.4); let on = 0; for (const n of FT) if (this.feet[n].on) on++;
    for (const n of FT) {
      const f = this.feet[n]; this.home(n, h); h.x += Math.sin(this.yaw) * lead; h.z += Math.cos(this.yaw) * lead;
      if (f.on) { f.t += dt / f.d; const e = clamp(f.t); f.to.lerp(h, clamp(dt * 8)); f.pos.lerpVectors(f.from, f.to, e * e * (3 - 2 * e)); f.pos.y = Math.sin(e * Math.PI) * f.h; if (f.t >= 1) { f.on = false; f.pos.y = 0; if (f.h > .4) { g.audio.play('hoof', clamp(1.4 - this.g.player.pos.distanceTo(f.pos) / 40, .25, 1)); g.fx.puff(f.pos, 3, .9); g.cam.shake(.10 * clamp(1.5 - this.g.player.pos.distanceTo(f.pos) / 14)); } } continue; }
      const e = Math.hypot(f.pos.x - h.x, f.pos.z - h.z), busy = this.P[n + 'w'] > .1; if (busy) continue; const pair = { fl: 'fr', fr: 'fl', hl: 'hr', hr: 'hl' }[n]; const thr = sp > .4 ? .75 : this.vturn > 4 ? .6 : .35;
      if (e > thr && !this.feet[pair].on && (on < 2 || e > 2.4) || e > 3.2) { f.on = true; on++; f.t = 0; f.from.copy(f.pos); f.to.copy(h); f.d = sp > 7 ? .17 : clamp(.52 - sp * .035, .26, .52); f.h = clamp(e * .55, .25, .95); }
    }
  }
  pose(dt, T) {
    const t = U.uTime.value, P = this.P, G = this.grazeW, idle = this.state === 'idle' || this.state === 'graze' || this.state === 'wake'; const pl = this.g.player, l = this.local(pl.pos), look = this.state === 'idle' ? clamp(Math.atan2(l.x, l.z) / D2R, -58, 58) : 0; this.lookY = damp(this.lookY || 0, look, 4, dt || 0); let lift = 0; for (const n of FT) lift += this.feet[n].on ? Math.sin(clamp(this.feet[n].t) * Math.PI) * LEGS[n].s : 0;
    const sh = this.shake * Math.sin(t * 70); for (const c of CH) P[c] = (T[c] || 0) + (N0[c] || 0) * (1 - G);
    P.by += Math.sin(t * 1.5) * .045 + this.rage * Math.sin(t * 3.1) * .03; P.bp += Math.sin(t * 1.5 + .4) * .4; P.np += Math.sin(t * 1.5 - .5) * 1.4; P.hp += Math.sin(t * 1.5 - 1) * 1.2; P.br += -lift * 1.6 + sh * 1.1; P.bx += -lift * .09; P.hr += sh * 2; P.ny += this.lookY * .55; P.hy += this.lookY * .95; P.ear += Math.max(0, Math.sin(t * .9) - .93) * 420 * Math.sin(t * 22); P.tail += 4 + this.rage * 10 + Math.max(0, Math.sin(t * .47)) * 14;
    if (this.vf > .3 && !this.gallop) { P.np += Math.sin(t * 4) * 2.5; P.hp += 4; }
    if (idle && G < .5) { P.jaw += this.phase === 1 ? Math.max(0, Math.sin(t * 4.2)) * 5 : 6; P.chew += this.phase === 1 ? Math.sin(t * 4.2 + 1) * 5 : 0; }
    if (G > .01) { P.np = lerp(P.np, 80 + Math.sin(t * .8) * 3, G); P.hp = lerp(P.hp, 38 + Math.sin(t * 2.4) * 4, G); P.bp += 7 * G; P.by -= .3 * G; P.ny += Math.sin(t * .37) * 13 * G; P.hy += Math.sin(t * .37 + .2) * 16 * G; P.jaw = lerp(P.jaw, Math.max(0, Math.sin(t * 5)) * 13, G); P.chew = lerp(P.chew, Math.sin(t * 5 + 1) * 7, G); P.earD = lerp(P.earD, 22, G); }
    if (this.fresh) { this.fresh = false; for (const c of CH) this.off[c] -= P[c]; } const a = smooth(0, this.offD, this.offT); if (a < 1) for (const c of CH) P[c] += this.off[c] * (1 - a);
  }
  solve(dt) {
    this.body.solve(this.P, this.feet, dt); const by = this.body.by, r = by.head.rest; this.muzzle.set(0, 5.95 - r.y, 8.3 - r.z).applyMatrix4(by.head.matrixWorld); this.headPos.set(0, 6.6 - r.y, 6.9 - r.z).applyMatrix4(by.head.matrixWorld); this.chestPos.set(0, -.1, 2.4).applyMatrix4(by.body.matrixWorld); this.rumpPos.set(0, 0, -2.8).applyMatrix4(by.body.matrixWorld);
    const tr = U.uTram.value; FT.forEach((n, i) => { const f = this.feet[n].pos; tr[i].set(f.x, f.z, 1.3, f.y < .3 ? 1 : .2); }); const down = this.state === 'tipped' || this.state === 'dying' || (this.a?.name === 'flop' && this.t > 1); tr[4].set(this.pos.x, this.pos.z, 4.5, down ? 1 : 0); tr[5].set(this.headPos.x, this.headPos.z, 2.0, this.headPos.y < 2.6 ? .9 : 0);
  }
  strike() {
    const a = this.a, pl = this.g.player; if (this.state !== 'attack' || pl.dead) return; let list = [];
    if (a.name === 'charge') { if (a.ph === 'run' && !a.hit.has(0)) list = [[0, { caps: [...HEAD, 'flD', 'frD', 'hlD', 'hrD', 'flU', 'frU'], dmg: 44, kb: 13, type: 'down', up: 8.5 }]]; } else a.m.hits.forEach((h, i) => { if (this.t >= h.t[0] && this.t <= h.t[1] && !a.hit.has(i)) list.push([i, h]); });
    for (const [i, h] of list) { const names = Array.isArray(h.caps) ? h.caps : a.caps || []; for (const n of names) for (const c of this.body.cap[n]) if (this.touch(c, .30)) { const mx = (c.a.x + c.b.x) / 2 - (c.pa.x + c.pb.x) / 2, mz = (c.a.z + c.b.z) / 2 - (c.pa.z + c.pb.z) / 2, dx = pl.pos.x - this.pos.x, dz = pl.pos.z - this.pos.z, L = Math.hypot(dx, dz) || 1, M = Math.hypot(mx, mz) || 1; if (pl.hurt({ dmg: h.dmg * (this.phase === 2 ? 1.06 : 1), dx: dx / L * .6 + mx / M, dz: dz / L * .6 + mz / M, kb: h.kb, up: h.up, type: h.type, heavy: h.dmg > 35 })) { a.hit.add(i); return; } } }
  }
  touch(c, r) { const pl = this.g.player, A = this._a ||= new V3(), B = this._b ||= new V3(); for (const f of [0, .5]) { A.lerpVectors(c.a, c.pa, f); B.lerpVectors(c.b, c.pb, f); if (segSeg(A, B, pl.segLo, pl.segHi) < c.r * .94 + r) return true; } return false; }
}
