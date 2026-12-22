// Small maths kit shared by everything: easing, keyframe tracks, noise, IK, distance tests.
import * as THREE from 'three';
export const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const D2R = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const dampAng = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const turnTo = (a, b, max) => a + clamp(wrap(b - a), -max, max);

// Seedable so the scripted tests can repeat a fight.
let seed = (Math.random() * 1e9) | 0;
export const setSeed = s => { seed = s | 0; };
export const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const range = (a, b) => a + (b - a) * rnd();
export function mulberry(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const EASE = {
  io: t => t * t * (3 - 2 * t), l: t => t, in: t => t * t * t, out: t => 1 - (1 - t) ** 3,
  in2: t => t * t, out2: t => 1 - (1 - t) ** 2,
  back: t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
  hold: t => t < 1 ? 0 : 1,
};
// keys: [[time, value, easeIntoThisKey], ...]
export function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (t < b[0]) { const a = keys[i - 1]; return lerp(a[1], b[1], EASE[b[2] || 'io']((t - a[0]) / (b[0] - a[0]))); }
  }
  return keys[keys.length - 1][1];
}

const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), u), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v),
    l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
}
export const fbm3 = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };

// Two-bone IK. Writes the mid joint to `mid` and returns the clamped end in `end`.
const _d = new V3(), _p = new V3();
export function ik2(a, target, l1, l2, pole, mid, end) {
  _d.subVectors(target, a); let d = _d.length() || 1e-4; _d.divideScalar(d);
  d = clamp(d, Math.abs(l1 - l2) + .01, (l1 + l2) * .999);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  end.copy(a).addScaledVector(_d, d);
  mid.copy(a).addScaledVector(_d, x).addScaledVector(_p, h);
}

// Closest distance between segments p1q1 and p2q2.
const d1 = new V3(), d2 = new V3(), rr = new V3(), c1 = new V3(), c2 = new V3();
export function segSeg(p1, q1, p2, q2, outOn2) {
  d1.subVectors(q1, p1); d2.subVectors(q2, p2); rr.subVectors(p1, p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(rr); let s, t;
  if (a < 1e-8 && e < 1e-8) { s = t = 0; }
  else if (a < 1e-8) { s = 0; t = clamp(f / e); }
  else {
    const c = d1.dot(rr);
    if (e < 1e-8) { t = 0; s = clamp(-c / a); }
    else { const b = d1.dot(d2), den = a * e - b * b; s = den > 1e-8 ? clamp((b * f - c * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); } }
  }
  c1.copy(p1).addScaledVector(d1, s); c2.copy(p2).addScaledVector(d2, t);
  if (outOn2) outOn2.copy(c2);
  return c1.distanceTo(c2);
}
