// The Drover: a small armoured figure posed with inverse kinematics, so every blade path is drawn once and used for both looks and hits.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, U } from './shade.js';
import { V3, Q4, D2R, clamp, lerp, damp, dampAng, turnTo, track, ik2, smooth, wrap, range } from './math.js';
import { ARENA } from './world.js';
const STANCE = { hx: 0, hy: -.05, hz: 0, hp: 4, hyw: -12, hr: 0, tp: 8, ty: 16, tr: 0, hdp: 0, hdy: 0, gx: -.20, gy: 1.02, gz: .34, by: 38, bp: 38, lx: .02, ly: 0, lz: .16, rx: -.05, ry: 0, rz: -.16, tum: 0, tuck: 0, lh: 1, ux: .1, uy: 1.2, uz: .3, spin: 0 };
const RUN = { gx: -.34, gy: .98, gz: -.02, by: -150, bp: -8, ty: -4, tp: 16, hyw: 0, lh: 0, hy: -.03, hp: 6 };
// Attacks. Times in seconds; `hit` is when the edge is live, `cancel` when a roll may interrupt, `next` when a chained blow may start.
export const ATTACKS = {
  l1: { dur: .80, hit: [.23, .40], cancel: .46, next: .45, dmg: 46, stam: 15, move: [.14, .38, 1.05], nextA: 'l2', stop: .055, k: { gx: [[0, -.2], [.20, -.46], [.31, .02, 'l'], [.42, .42, 'out2'], [.80, -.2]], gy: [[0, 1.02], [.20, 1.42], [.31, 1.10, 'l'], [.42, .98, 'out2'], [.8, 1.02]], gz: [[0, .34], [.2, -.08], [.31, .60, 'l'], [.42, .28, 'out2'], [.8, .34]], by: [[0, 38], [.2, -135, 'out2'], [.40, 95, 'io'], [.50, 118, 'out2'], [.80, 38]], bp: [[0, 38], [.2, 34], [.32, -14], [.42, -6], [.8, 38]], ty: [[0, 16], [.2, -46], [.40, 42], [.8, 16]], tp: [[0, 8], [.2, 2], [.34, 20], [.8, 8]], hyw: [[0, -12], [.2, -28], [.4, 18], [.8, -12]], lz: [[0, .16], [.26, .46], [.8, .16]], rz: [[0, -.16], [.3, -.36], [.8, -.16]], hy: [[0, -.05], [.34, -.17], [.8, -.05]] } },
  l2: { dur: .78, hit: [.20, .37], cancel: .43, next: .43, dmg: 48, stam: 15, move: [.12, .36, .95], nextA: 'l3', stop: .055, k: { gx: [[0, .40], [.17, .44], [.28, .02, 'l'], [.39, -.46, 'out2'], [.78, -.2]], gy: [[0, .98], [.17, 1.12], [.28, 1.14, 'l'], [.39, 1.28, 'out2'], [.78, 1.02]], gz: [[0, .28], [.17, .06], [.28, .60, 'l'], [.39, .22, 'out2'], [.78, .34]], by: [[0, 115], [.17, 140, 'out2'], [.37, -92, 'io'], [.47, -116, 'out2'], [.78, 38]], bp: [[0, -6], [.17, -4], [.28, -6], [.39, 14], [.78, 38]], ty: [[0, 40], [.17, 50], [.37, -44], [.78, 16]], tp: [[0, 14], [.28, 18], [.78, 8]], hyw: [[0, 16], [.17, 26], [.37, -26], [.78, -12]], rz: [[0, -.16], [.24, .40], [.78, -.16]], lz: [[0, .16], [.26, -.32], [.78, .16]], hy: [[0, -.08], [.3, -.16], [.78, -.05]] } },
  l3: { dur: .98, hit: [.31, .46], cancel: .58, next: .60, dmg: 66, stam: 19, move: [.20, .44, 1.25], nextA: 'l1', stop: .085, k: { gx: [[0, -.4], [.26, -.08], [.44, .0], [.98, -.2]], gy: [[0, 1.28], [.26, 1.90], [.38, 1.55, 'l'], [.45, .80, 'out2'], [.62, .82], [.98, 1.02]], gz: [[0, .2], [.26, -.10], [.38, .55, 'l'], [.45, .55], [.98, .34]], by: [[0, -110], [.18, -10], [.26, 0], [.7, 0], [.98, 38]], bp: [[0, 14], [.26, 138], [.45, -24, 'in2'], [.64, -22], [.98, 38]], ty: [[0, -40], [.26, -10], [.44, 6], [.98, 16]], tp: [[0, 8], [.26, -14], [.45, 40], [.64, 38], [.98, 8]], hyw: [[0, -26], [.44, 0], [.98, -12]], hy: [[0, -.05], [.26, .03], [.45, -.30], [.64, -.28], [.98, -.05]], lz: [[0, .16], [.40, .48], [.7, .46], [.98, .16]], rz: [[0, -.16], [.4, -.42], [.98, -.16]] } },
  h1: { dur: 1.30, hit: [.50, .72], cancel: .92, next: .92, charge: .36, dmg: 98, stam: 28, move: [.42, .70, 1.7], nextA: 'h2', stop: .12, k: { gx: [[0, -.2], [.34, -.36], [.60, -.05], [1.30, -.2]], gy: [[0, 1.02], [.34, .92], [.56, 1.92], [.70, .78], [.98, .80], [1.3, 1.02]], gz: [[0, .34], [.34, -.26], [.56, .10], [.70, .60], [1.3, .34]], by: [[0, 38], [.16, 8], [.34, 0], [1.0, 0], [1.3, 38]], bp: [[0, 38], [.34, 206], [.50, 178, 'in2'], [.70, -28, 'l'], [1.0, -24], [1.3, 38]], ty: [[0, 16], [.34, -56], [.66, 14], [1.3, 16]], tp: [[0, 8], [.34, 14], [.54, -8], [.70, 46], [1.0, 42], [1.3, 8]], hyw: [[0, -12], [.34, -34], [.66, 4], [1.3, -12]], hy: [[0, -.05], [.34, -.22], [.55, .04], [.70, -.36], [1.0, -.32], [1.3, -.05]], lz: [[0, .16], [.34, .22], [.62, .56], [1.0, .52], [1.3, .16]], rz: [[0, -.16], [.34, -.34], [.62, -.46], [1.3, -.16]] } },
  h2: { dur: 1.25, hit: [.34, .66], cancel: .84, next: .86, dmg: 104, stam: 28, move: [.26, .60, 1.2], nextA: 'h1', stop: .12, k: { gx: [[0, 0], [.28, -.35], [.5, .05], [.70, .40], [1.25, -.2]], gy: [[0, .8], [.28, 1.1], [.7, 1.15], [1.25, 1.02]], gz: [[0, .55], [.28, .15], [.5, .62], [.7, .3], [1.25, .34]], by: [[0, 0], [.28, -110], [.70, 100], [.85, 112], [1.25, 38]], bp: [[0, -24], [.28, 4], [.7, 2], [1.25, 38]], spin: [[0, 0], [.24, -30], [.68, 360, 'io'], [1.25, 360]], ty: [[0, 10], [.28, -46], [.7, 40], [1.25, 16]], tp: [[0, 38], [.3, 12], [.7, 16], [1.25, 8]], hy: [[0, -.3], [.3, -.14], [.7, -.2], [1.25, -.05]], lz: [[0, .4], [.7, .3], [1.25, .16]], rz: [[0, -.4], [.7, -.3], [1.25, -.16]] } },
  run: { dur: 1.05, hit: [.30, .50], cancel: .66, next: .68, dmg: 70, stam: 20, move: [.05, .46, 3.6], nextA: 'l2', stop: .09, k: { gx: [[0, -.3], [.24, -.08], [1.05, -.2]], gy: [[0, 1], [.24, 1.92], [.38, 1.5, 'l'], [.48, .78, 'out2'], [.7, .8], [1.05, 1.02]], gz: [[0, 0], [.24, -.05], [.4, .58], [.7, .55], [1.05, .34]], by: [[0, -40], [.2, 0], [.72, 0], [1.05, 38]], bp: [[0, 60], [.26, 142], [.48, -26, 'in2'], [.7, -24], [1.05, 38]], tp: [[0, 14], [.26, -10], [.48, 44], [.7, 40], [1.05, 8]], hy: [[0, 0], [.22, .42, 'out2'], [.46, -.32, 'in2'], [.7, -.3], [1.05, -.05]], ly: [[0, 0], [.2, .55], [.44, 0, 'in2'], [1.05, 0]], ry: [[0, 0], [.2, .35], [.46, 0, 'in2'], [1.05, 0]], lz: [[0, .2], [.44, .5], [1.05, .16]], rz: [[0, -.2], [.44, -.45], [1.05, -.16]] } },
  roll: { dur: .74, hit: [.17, .32], cancel: .42, next: .42, dmg: 50, stam: 15, move: [.05, .28, 1.7], nextA: 'l2', stop: .06, k: { gx: [[0, -.3], [.14, -.34], [.26, -.02], [.74, -.2]], gy: [[0, .9], [.14, 1.0], [.26, 1.28], [.74, 1.02]], gz: [[0, .1], [.14, -.22], [.26, .74, 'out2'], [.4, .66], [.74, .34]], by: [[0, 10], [.14, -8], [.26, 0], [.45, 0], [.74, 38]], bp: [[0, 0], [.26, 6], [.45, 8], [.74, 38]], ty: [[0, -20], [.14, -42], [.26, 34], [.74, 16]], tp: [[0, 20], [.26, 24], [.74, 8]], hy: [[0, -.3], [.26, -.2], [.74, -.05]], lz: [[0, .2], [.26, .55], [.74, .16]], rz: [[0, -.2], [.26, -.45], [.74, -.16]] } },
  crit: { dur: 2.05, hit: [9, 9], cancel: 1.85, next: 1.85, dmg: 0, stam: 0, move: [.1, .5, .6], nextA: 'l1', stop: .2, k: { gx: [[0, -.2], [.5, -.05], [2.05, -.2]], gy: [[0, 1.02], [.42, 2.0], [.62, 2.02], [.74, .92, 'in2'], [1.45, .90], [1.62, 1.35], [2.05, 1.02]], gz: [[0, .34], [.42, .15], [.74, .72, 'in2'], [1.45, .72], [1.62, .2], [2.05, .34]], by: [[0, 38], [.3, 0], [1.6, 0], [2.05, 38]], bp: [[0, 38], [.42, -62], [.74, -58], [1.45, -56], [1.62, -10], [2.05, 38]], tp: [[0, 8], [.5, -16], [.74, 42, 'in2'], [1.45, 46], [1.65, -4], [2.05, 8]], hy: [[0, -.05], [.5, .05], [.74, -.34, 'in2'], [1.45, -.38], [1.65, -.1], [2.05, -.05]], lz: [[0, .16], [.7, .5], [1.5, .5], [2.05, .16]], rz: [[0, -.16], [.7, -.4], [1.5, -.4], [2.05, -.16]] } },
};
const BLADE = 1.62;
export class Player {
  constructor(scene, game) {
    this.g = game; this.scene = scene; this.root = new THREE.Group(); this.tum = new THREE.Group(); this.root.add(this.tum); scene.add(this.root);
    this.pos = new V3(); this.vel = new V3(); this.pose = { ...STANCE }; this.off = {}; this.offT = 1; this.offD = .15; this.build(); this.cape(); this.trail();
    this.bladeA = new V3(); this.bladeB = new V3(); this.pA = new V3(); this.pB = new V3(); this.segLo = new V3(); this.segHi = new V3(); this.reset();
  }
  reset(x = 0, z = -26, yaw = 0) {
    Object.assign(this, { hp: 100, stam: 100, flasks: 4, state: 'move', t: 0, yaw, speed: 0, phase: 0, inv: 0, stamWait: 0, atk: null, heldCharge: 0, chain: null, airY: 0, vy: 0, kvx: 0, kvz: 0, dead: false, lastHurt: 0, exhausted: false, healed: false, locoW: 0, moveYaw: yaw, glow: 0 });
    this.pos.set(x, 0, z); this.off = {}; this.offT = 1; this.pose = { ...STANCE }; this.animate(0); this.resetCape(); this.trailN = 0; for (const p of this.trailPts) { p.a.copy(this.bladeA); p.b.copy(this.bladeB); p.w = 0; }
  }
  build() {
    const steel = patch(new THREE.MeshStandardMaterial({ color: 0x6d6c68, metalness: .92, roughness: .42, envMapIntensity: 1.25 }), { vPars: 'varying vec3 vO;', vert: 'vO=position;', fPars: 'varying vec3 vO;', color: 'float g=fbm(vO*9.);diffuseColor.rgb*=mix(.35,1.15,g);', rough: 'roughnessFactor=mix(.72,.30,fbm(vO*7.+3.));' });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d1815, roughness: .85 }), leather = new THREE.MeshStandardMaterial({ color: 0x3a2517, roughness: .72 }), cloth = new THREE.MeshStandardMaterial({ color: 0x4a1512, roughness: .95, side: THREE.DoubleSide }), brass = new THREE.MeshStandardMaterial({ color: 0xa07a3a, metalness: .9, roughness: .4 });
    const merge = a => mergeGeometries(a.map(g => g.index ? g.toNonIndexed() : g)), M = (g, m, parent) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; parent.add(x); return x; };
    const seg = () => { const g = new THREE.Group(); this.tum.add(g); return g; };
    const cyl = (r1, r2, y0, y1, n = 12) => new THREE.CylinderGeometry(r2, r1, y1 - y0, n).translate(0, (y0 + y1) / 2, 0), sph = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z);
    // Limbs run along +Y from joint to joint.
    this.S = { hips: seg(), torso: seg(), head: seg(), ual: seg(), uar: seg(), fal: seg(), far: seg(), thl: seg(), thr: seg(), shl: seg(), shr: seg(), ftl: seg(), ftr: seg(), sword: seg() };
    const S = this.S;
    M(merge([sph(.165, 0, .0, 0, 1.05, .8, .85)]), dark, S.hips); M(merge([new THREE.TorusGeometry(.165, .026, 6, 20).rotateX(Math.PI / 2).scale(1.05, 1, .86).translate(0, .07, 0)]), leather, S.hips);
    const sk = new THREE.CylinderGeometry(.165, .275, .36, 18, 4, true); { const p = sk.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)); const k = 1 + .08 * Math.sin(a * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * .9); } sk.translate(0, -.12, 0); sk.computeVertexNormals(); } M(sk, cloth, S.hips);
    M(merge([new THREE.CapsuleGeometry(.075, .07, 4, 10).translate(-.19, -.05, .05)]), brass, S.hips);
    M(merge([new THREE.LatheGeometry([[.145, .0], [.15, .08], [.185, .2], [.205, .32], [.18, .42], [.10, .49]].map(p => new THREE.Vector2(...p)), 20).scale(1.06, 1, .80)]), steel, S.torso);
    M(merge([new THREE.TorusGeometry(.15, .062, 8, 18).rotateX(Math.PI / 2).scale(1.18, 1, 1).translate(0, .465, 0), sph(.17, 0, .44, -.03, 1.15, .5, 1)]), cloth, S.torso); // mantle
    M(merge([-1, 1].map(s => new THREE.SphereGeometry(.125, 16, 10, 0, 6.3, 0, 1.9).scale(1.1, .95, 1.15).rotateZ(-s * .55).translate(s * .235, .40, 0)).concat([-1, 1].map(s => new THREE.TorusGeometry(.115, .017, 6, 18).rotateX(1.57).rotateZ(-s * .55).translate(s * .262, .365, 0)))), steel, S.torso);
    // Helm: closed face with a narrow slit and a low crest.
    M(merge([new THREE.LatheGeometry([[.085, -.02], [.118, .03], [.126, .12], [.112, .2], [.07, .26], [0, .285]].map(p => new THREE.Vector2(...p)), 22).scale(1, 1, 1.14), new THREE.ConeGeometry(.075, .13, 10).rotateX(1.57).scale(1, 1.1, 1).translate(0, .07, .135), new THREE.TorusGeometry(.125, .012, 6, 22).rotateX(1.57).scale(1, 1, 1.14).translate(0, .155, 0), new THREE.BoxGeometry(.014, .05, .24).translate(0, .275, -.01)]), steel, S.head);
    M(merge([new THREE.BoxGeometry(.17, .014, .03).translate(0, .128, .128), new THREE.BoxGeometry(.012, .07, .03).translate(0, .075, .195)]), new THREE.MeshBasicMaterial({ color: 0x050403 }), S.head);
    for (const k of ['ual', 'uar']) { M(cyl(.062, .05, 0, .29), dark, S[k]); M(cyl(.07, .058, .10, .23), steel, S[k]); }
    for (const k of ['fal', 'far']) { M(merge([cyl(.052, .042, 0, .27)]), dark, S[k]); M(merge([cyl(.066, .05, .03, .23), sph(.062, 0, 0, 0), sph(.05, 0, .275, 0, 1, 1.15, .8)]), steel, S[k]); }
    for (const k of ['thl', 'thr']) { M(cyl(.09, .066, 0, .45), dark, S[k]); M(cyl(.098, .076, .12, .38), steel, S[k]); }
    for (const k of ['shl', 'shr']) { M(merge([cyl(.066, .048, 0, .44)]), leather, S[k]); M(merge([cyl(.074, .056, .05, .38), sph(.078, 0, 0, .012)]), steel, S[k]); }
    for (const k of ['ftl', 'ftr']) M(merge([new THREE.CapsuleGeometry(.05, .15, 4, 10).rotateX(1.57).scale(1.05, .85, 1).translate(0, -.035, .06), sph(.056, 0, 0, 0)]), steel, S[k]);
    // Greatsword: broad fullered blade.
    const sh = new THREE.Shape(); sh.moveTo(-.052, 0); sh.lineTo(-.046, BLADE - .22); sh.lineTo(0, BLADE); sh.lineTo(.046, BLADE - .22); sh.lineTo(.052, 0);
    const bl = new THREE.ExtrudeGeometry(sh, { depth: .001, bevelEnabled: true, bevelThickness: .013, bevelSize: .014, bevelSegments: 1 }).translate(0, .16, 0);
    this.bladeM = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: .97, roughness: .22, envMapIntensity: 1.7, emissive: 0xfff1cf, emissiveIntensity: 0 }); M(bl, this.bladeM, S.sword);
    M(merge([new THREE.CylinderGeometry(.018, .022, .42, 8).translate(0, -.06, 0)]), leather, S.sword); M(merge([taperBar(), sph(.036, 0, -.28, 0)]), brass, S.sword);
    function taperBar() { return new THREE.CylinderGeometry(.02, .02, .40, 8).rotateZ(1.57).translate(0, .15, 0); }
    // Milk flask, only in hand while drinking.
    this.flask = new THREE.Group(); M(new THREE.CylinderGeometry(.035, .05, .15, 12), new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0xfff3da, emissiveIntensity: 1.6, roughness: .3 }), this.flask); M(new THREE.CylinderGeometry(.018, .02, .06, 8).translate(0, .1, 0), leather, this.flask); this.tum.add(this.flask); this.flask.visible = false;
    this.lamp = new THREE.PointLight(0xffc98a, 2.2, 7, 1.6); this.lamp.position.set(0, 1.5, .6); this.root.add(this.lamp);
  }
  cape() {
    this.cw = 7; this.ch = 9; const n = this.cw * this.ch; this.cp = Array.from({ length: n }, () => new V3()); this.cq = Array.from({ length: n }, () => new V3());
    const g = new THREE.PlaneGeometry(1, 1, this.cw - 1, this.ch - 1); this.capeG = g; const m = patch(new THREE.MeshStandardMaterial({ color: 0x571713, roughness: .96, side: THREE.DoubleSide }), { vPars: 'varying vec2 vQ;', vert: 'vQ=uv;', fPars: 'varying vec2 vQ;', discard: 'if(vQ.y<.10+.11*vn3(vec3(vQ.x*13.,1.,2.)))discard;', color: 'diffuseColor.rgb*=mix(.45,1.15,fbm(vec3(vQ*vec2(6.,4.),1.)))*mix(.55,1.,vQ.y);' });
    this.capeM = new THREE.Mesh(g, m); this.capeM.castShadow = true; this.capeM.frustumCulled = false; this.scene.add(this.capeM); this._v = new V3(); this._w = new V3();
  }
  capeAnchor(i, out) { const u = i / (this.cw - 1) * 2 - 1; return out.set(u * .20, .425 - Math.abs(u) * .02, -.135 + Math.abs(u) * .045).applyMatrix4(this.S.torso.matrixWorld); }
  resetCape() { for (let j = 0; j < this.ch; j++) for (let i = 0; i < this.cw; i++) { const k = j * this.cw + i; this.capeAnchor(i, this.cp[k]); this.cp[k].y -= j * .125; this.cp[k].x -= Math.sin(this.yaw) * j * .02; this.cp[k].z -= Math.cos(this.yaw) * j * .02; this.cq[k].copy(this.cp[k]); } this.writeCape(); }
  writeCape() { const p = this.capeG.attributes.position; for (let i = 0; i < this.cp.length; i++) p.setXYZ(i, this.cp[i].x, this.cp[i].y, this.cp[i].z); p.needsUpdate = true; this.capeG.computeVertexNormals(); }
  updateCape(dt) {
    if (dt <= 0) return; const W = this.cw, H = this.ch, v = this._v, t = U.uTime.value, gx = Math.sin(t * 1.3) * 1.2 + 1.2, gz = 3 + Math.sin(t * 2.1 + this.pos.x) * 1.6, dt2 = Math.min(dt, .02) ** 2;
    for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, p = this.cp[k], q = this.cq[k]; v.subVectors(p, q).multiplyScalar(.965); q.copy(p); p.add(v); p.y -= 9.5 * dt2; p.x += gx * dt2 * (1 + Math.sin(i * 1.4 + t * 5) * .5); p.z += gz * dt2 * .6; }
    const spine = this._w.set(0, 0, 0).applyMatrix4(this.S.torso.matrixWorld);
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < W; i++) this.capeAnchor(i, this.cp[i]);
      const con = (a, b, l) => { v.subVectors(this.cp[b], this.cp[a]); const d = v.length() || 1e-5, f = (d - l) / d; if (a < W) this.cp[b].addScaledVector(v, -f); else { this.cp[a].addScaledVector(v, f * .5); this.cp[b].addScaledVector(v, -f * .5); } };
      for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; con(k - W, k, .128); if (i) con(k - 1, k, .068 + j * .009); }
      for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const p = this.cp[j * W + i]; if (p.y < this.pos.y + .03) p.y = this.pos.y + .03; const dx = p.x - spine.x, dz = p.z - spine.z, d = Math.hypot(dx, dz), R = .2 + j * .007; if (d < R && p.y > spine.y - .85 && p.y < spine.y + .5) { const f = R / (d || 1e-4); p.x = spine.x + dx * f; p.z = spine.z + dz * f; } }
    }
  }
  trail() {
    this.trailPts = Array.from({ length: 20 }, () => ({ a: new V3(), b: new V3(), w: 0 })); this.trailN = 0; const g = new THREE.BufferGeometry(), n = 20; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('aw', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } g.setIndex(ix);
    this.trailMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(1.1, 1.05, .95) } }, vertexShader: 'attribute vec2 aw;varying vec2 v;void main(){v=aw;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 uC;void main(){float a=v.x*v.x*pow(clamp(v.y,0.,1.),2.2);gl_FragColor=vec4(uC*a*.5,1.);}' });
    this.trailMesh = new THREE.Mesh(g, this.trailMat); this.trailMesh.frustumCulled = false; this.scene.add(this.trailMesh);
  }
  updateTrail(live) { const T = this.trailPts, l = T.pop(); l.a.copy(this.bladeA); l.b.copy(this.bladeB); l.w = live; T.unshift(l); const p = this.trailMesh.geometry.attributes.position, a = this.trailMesh.geometry.attributes.aw; T.forEach((q, i) => { p.setXYZ(i * 2, q.a.x, q.a.y, q.a.z); p.setXYZ(i * 2 + 1, q.b.x, q.b.y, q.b.z); const f = q.w * (1 - i / 19); a.setXY(i * 2, f, .0); a.setXY(i * 2 + 1, f, 1); }); p.needsUpdate = a.needsUpdate = true; }

  // ── Rules ──
  set(state, blend = .12) { this.state = state; this.t = 0; this.off = {}; for (const k in STANCE) this.off[k] = this.pose[k]; this.offT = 0; this.offD = blend; this.fresh = true; }
  spend(n) { this.stam -= n; this.stamWait = this.stam <= 0 ? .95 : .45; if (this.stam < -15) this.stam = -15; }
  get busy() { return this.state !== 'move'; }
  hurt(h) {
    if (this.dead || this.inv > 0 || this.g.god) return false;
    if (h.type === 'tick') { this.hp = Math.max(1, this.hp - h.dmg); this.lastHurt = 0; this.g.onPlayerHurt(h); return true; }
    this.hp -= h.dmg; this.lastHurt = 0; const l = Math.hypot(h.dx || 0, h.dz || 0) || 1, ux = (h.dx || 0) / l, uz = (h.dz || 0) / l, kb = h.kb || 4; this.atk = null; this.flask.visible = false;
    this.g.onPlayerHurt(h);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.kvx = ux * kb; this.kvz = uz * kb; this.vy = h.type === 'down' ? 5 : 0; this.airY = Math.max(this.airY, .01); this.set('dead', .1); this.g.onPlayerDead(); return true; }
    if (h.type === 'down') { this.set('down', .08); this.vy = h.up || 5.5; this.airY = .02; this.kvx = ux * kb; this.kvz = uz * kb; this.yaw = Math.atan2(-ux, -uz); this.inv = 9; }
    else { this.set('hit', .06); this.kvx = ux * kb; this.kvz = uz * kb; this.inv = .28; }
    return true;
  }
  tryActions(inp, allow) {
    const a = inp.take(allow); if (!a) return false; const mv = Math.hypot(inp.mx, inp.my) > .2;
    if (a === 'roll') { if (this.stam <= 0) return false; this.spend(mv ? 21 : 13); if (mv) { this.yaw = this.moveYaw = this.g.cam.yaw + Math.atan2(-inp.mx, inp.my); this.rollYaw = this.yaw; this.set('roll', .07); } else this.set('back', .07); this.chain = null; this.g.audio.play('roll'); this.g.fx.puff(this.pos, 5, .5); return true; }
    if (a === 'light' || a === 'heavy') {
      if (this.stam <= 0) return false; const B = this.g.cow; let n;
      if (a === 'light' && this.g.canCrit()) { n = 'crit'; } else if (a === 'light') n = this.fromRoll > 0 ? 'roll' : this.sprinting ? 'run' : this.chain && this.chain[0] === 'l' ? this.chain : 'l1'; else n = this.chain && this.chain[0] === 'h' ? this.chain : 'h1';
      this.startAttack(n, mv, inp); return true;
    }
    if (a === 'heal') { if (this.flasks <= 0) { this.g.audio.play('empty'); return false; } this.healed = false; this.set('heal', .15); return true; }
    return false;
  }
  startAttack(n, mv, inp) {
    const A = ATTACKS[n]; this.atk = A; this.atkName = n; this.hitDone = false; this.charge = 0; this.charging = false; this.spend(A.stam); this.set('attack', n === 'l2' || n === 'l3' || n === 'h2' ? .09 : .12); this.whooshed = false;
    // Blows lean toward the nearest part of her within reach, otherwise where you point.
    const t = this.g.aimPoint(this.pos, 5.2); this.aimYaw = n === 'crit' ? Math.atan2(this.g.critPoint.x - this.pos.x, this.g.critPoint.z - this.pos.z) : (this.g.cam.lock || !mv) && t ? Math.atan2(t.x - this.pos.x, t.z - this.pos.z) : mv ? this.g.cam.yaw + Math.atan2(-inp.mx, inp.my) : this.yaw;
    if (n === 'crit') { this.inv = 2.2; this.g.startCrit(); }
  }
  update(dt, inp) {
    this.t += dt; this.offT += dt; this.lastHurt += dt; this.inv = Math.max(0, this.inv - dt); this.fromRoll = Math.max(0, (this.fromRoll || 0) - dt); const mv = Math.hypot(inp.mx, inp.my); let live = 0, wantYaw = null, vx = 0, vz = 0; this.sprinting = false; const st = this.state;
    if (mv > .15) this.moveYaw = this.g.cam.yaw + Math.atan2(-inp.mx, inp.my);
    if (this.stamWait > 0) this.stamWait -= dt; else if (!(st === 'move' && inp.sprint && mv > .2)) this.stam = Math.min(100, this.stam + (st === 'heal' ? 24 : 46) * dt);
    if (this.stam > 25) this.exhausted = false;
    if (st === 'move') {
      const can = inp.sprint && !this.exhausted && this.stam > 0 && mv > .3; let sp = 0;
      if (mv > .15) { sp = can ? 7.9 : lerp(1.8, 5.3, clamp((mv - .15) / .75)); if (can) { this.sprinting = true; this.stam -= 13 * dt; this.stamWait = .25; if (this.stam <= 0) this.exhausted = true; } }
      this.speed = damp(this.speed, sp, sp > this.speed ? 11 : 13, dt); vx = Math.sin(this.moveYaw) * this.speed; vz = Math.cos(this.moveYaw) * this.speed;
      const L = this.g.cam.lock && !can ? this.g.lockPoint : null; wantYaw = L ? Math.atan2(L.x - this.pos.x, L.z - this.pos.z) : mv > .15 ? this.moveYaw : null; if (wantYaw !== null) this.yaw = dampAng(this.yaw, wantYaw, 14, dt);
      if (this.t > .55) this.chain = null;
      this.tryActions(inp, ['light', 'heavy', 'roll', 'heal']);
    } else if (st === 'roll' || st === 'back') {
      const back = st === 'back', D = back ? .5 : .66, u = this.t / D; this.inv = Math.max(this.inv, this.t < (back ? .30 : .46) && this.t > .015 ? .02 : 0); const s = back ? 8.2 * Math.max(0, 1 - u) ** 1.2 : 9.6 * (u < .7 ? 1 : 1 - (u - .7) / .3 * .8); const y = this.yaw + (back ? Math.PI : 0); vx = Math.sin(y) * s; vz = Math.cos(y) * s; this.speed = back ? 0 : s * .55;
      if (u > .74) { this.fromRoll = .22; if (this.tryActions(inp, ['light', 'heavy', 'roll', 'heal'])) return this.finish(dt, 0, 0, 0); } if (u >= 1) { this.set('move', .14); this.moveYaw = this.yaw; }
    } else if (st === 'attack') {
      const A = this.atk; if (A.charge && this.t >= A.charge && !this.charging && this.charge === 0 && inp.heavy) this.charging = true;
      if (this.charging) { this.charge += dt; this.t = A.charge; if (this.charge > .16 && this.charge < .8 && Math.random() < .3) this.g.fx.charge(this.bladeB); if (!inp.heavy || this.charge > 1.0) { this.charging = false; if (this.charge > .8) this.g.audio.play('chargeFull'); } }
      const ch = clamp(this.charge / .85); this.bladeM.emissiveIntensity = damp(this.bladeM.emissiveIntensity, ch * 1.6, 12, dt);
      if (this.t < A.hit[0] + .02) this.yaw = turnTo(this.yaw, this.aimYaw, 11 * dt);
      const [m0, m1, d] = A.move; if (this.t >= m0 && this.t < m1) { const s = d * (1 + ch * .5) / (m1 - m0); vx = Math.sin(this.yaw) * s; vz = Math.cos(this.yaw) * s; } this.speed = damp(this.speed, 0, 9, dt);
      if (this.t >= A.hit[0] - .06 && !this.whooshed) { this.whooshed = true; if (this.atkName !== 'crit') this.g.audio.play(A.dmg > 60 ? 'whooshBig' : 'whoosh'); }
      live = this.t > A.hit[0] - .05 && this.t < A.hit[1] + .05 ? 1 : 0; this.liveEdge = this.t >= A.hit[0] && this.t <= A.hit[1];
      if (this.atkName === 'crit') { if (this.t > .72 && !this.hitDone) { this.hitDone = true; this.g.critHit(); } live = this.t > .6 && this.t < .8 ? 1 : 0; this.liveEdge = false; }
      if (this.atkName === 'l3' || this.atkName === 'h1' || this.atkName === 'run') if (this.t > A.hit[1] - .02 && !this.slammed && this.bladeB.y < .5) { this.slammed = true; this.g.fx.puff(this.bladeB, 6, .7); this.g.audio.play('thudS'); }
      if (this.t >= A.cancel) { this.chain = A.nextA; const al = ['roll']; if (this.t >= A.next) al.push('light', 'heavy', 'heal'); if (this.tryActions(inp, al)) { this.slammed = false; return this.finish(dt, 0, 0, live); } if (mv > .3 && this.t > A.cancel + .16) this.set('move', .22); }
      if (this.state === 'attack' && this.t >= A.dur) this.set('move', .1); if (this.state === 'move') { this.slammed = false; this.t = 0; }
    } else if (st === 'heal') {
      const s = mv > .15 ? 1.7 : 0; this.speed = damp(this.speed, s, 10, dt); vx = Math.sin(this.moveYaw) * this.speed; vz = Math.cos(this.moveYaw) * this.speed; const L = this.g.cam.lock ? this.g.lockPoint : null; if (L) this.yaw = dampAng(this.yaw, Math.atan2(L.x - this.pos.x, L.z - this.pos.z), 8, dt); this.flask.visible = this.t > .12 && this.t < 1.0;
      if (this.t > .62 && !this.healed) { this.healed = true; this.flasks--; this.healLeft = 50; this.g.audio.play('drink'); this.g.fx.heal(this.pos); this.g.ui.flasks(this.flasks); } if (this.t > .86 && this.tryActions(inp, ['roll'])) { this.flask.visible = false; return this.finish(dt, 0, 0, 0); } if (this.t > 1.22) this.set('move', .18);
    } else if (st === 'hit') { const k = Math.exp(-this.t * 6); vx = this.kvx * k; vz = this.kvz * k; this.speed = 0; if (this.t > .36 && this.tryActions(inp, ['roll'])) return this.finish(dt, 0, 0, 0); if (this.t > .52) this.set('move', .16); }
    else if (st === 'down' || st === 'dead') {
      if (this.airY > 0) { this.vy -= 19 * dt; this.airY += this.vy * dt; vx = this.kvx; vz = this.kvz; if (this.airY <= 0) { this.airY = 0; this.g.fx.puff(this.pos, 9, .9); this.g.audio.play('armor'); this.landT = this.t; } } else { const k = Math.exp(-(this.t - (this.landT || 0)) * 6); vx = this.kvx * k * .5; vz = this.kvz * k * .5; }
      this.speed = 0; if (st === 'down' && this.airY === 0) { const u = this.t - this.landT; if (u > .5 && this.stam > 0 && inp.take(['roll'], .3)) { this.inv = 0; if (mv > .2) this.yaw = this.moveYaw; this.spend(18); this.set('roll', .1); this.g.audio.play('roll'); } else if (u > 1.15) { this.inv = .35; this.set('move', .2); } }
    }
    if (this.healLeft > 0 && !this.dead) { const h = Math.min(this.healLeft, 120 * dt); this.healLeft -= h; this.hp = Math.min(100, this.hp + h); }
    if (this.state !== 'attack') { this.liveEdge = false; this.bladeM.emissiveIntensity = damp(this.bladeM.emissiveIntensity, 0, 8, dt); }
    this.finish(dt, vx, vz, live);
  }
  finish(dt, vx, vz, live) {
    this.vel.set(vx, 0, vz); this.pos.x += vx * dt; this.pos.z += vz * dt; this.g.collide(this); const R = ARENA - (U.uPhase.value > .5 ? 1.3 : .6), r = Math.hypot(this.pos.x, this.pos.z); if (r > R) { this.pos.x *= R / r; this.pos.z *= R / r; }
    // Footsteps follow the stride.
    if (this.state === 'move' && this.speed > .6) { const o = this.phase; this.phase += dt * lerp(5.5, 11.5, clamp(this.speed / 7.9)) * (this.speed < 1.8 ? .8 : 1); if (Math.floor(o / Math.PI) !== Math.floor(this.phase / Math.PI)) { this.g.audio.play('step', this.speed / 8); if (this.sprinting) this.g.fx.puff(this.pos, 1, .35); } }
    this.locoW = damp(this.locoW, (this.state === 'move' || this.state === 'heal') ? clamp(this.speed / 2.2) : 0, 14, dt); this.animate(dt); this.updateTrail(live);
  }
  target() {
    const P = { ...STANCE }, st = this.state, t = this.t, T = U.uTime.value;
    if (st === 'move' || st === 'heal') {
      const w = this.locoW, run = smooth(3.4, 7.4, this.speed) , jog = Math.max(run, this.g.cam.lock && !this.sprinting ? 0 : w * .85); for (const k in RUN) P[k] = lerp(P[k], RUN[k], jog); const dir = wrap(this.moveYaw - this.yaw), A = lerp(.20, .56, clamp(this.speed / 7.9)) * w, H = lerp(.10, .34, clamp(this.speed / 7.9)) * w;
      for (const [f, o] of [['l', 0], ['r', Math.PI]]) { const c = Math.cos(this.phase + o), s = Math.sin(this.phase + o); P[f + 'x'] = lerp(P[f + 'x'], 0, w) + Math.sin(dir) * c * A; P[f + 'z'] = lerp(P[f + 'z'], 0, w) + Math.cos(dir) * c * A; P[f + 'y'] = Math.max(0, -s) * H; }
      P.hy += (Math.abs(Math.sin(this.phase + .5)) * .05 - .03) * w + Math.sin(T * 1.7) * .008 * (1 - w); P.hyw += Math.cos(this.phase) * 10 * w; P.ty -= Math.cos(this.phase) * 16 * w; P.gy += Math.sin(this.phase * 2) * .018 * w + Math.sin(T * 1.7 + 1) * .008; P.tr = -Math.sin(dir) * 7 * w; P.tp += Math.cos(dir) * 5 * w; if (this.sprinting) P.tp += 8;
      if (!P.lh) { const c = Math.cos(this.phase); P.ux = .32; P.uy = 1.02 - c * .10 * w; P.uz = .10 + c * .26 * w; } else if (P.lh < .99) { const c = Math.cos(this.phase); P.ux = .32; P.uy = 1.02; P.uz = .1 + c * .26 * w; }
      if (st === 'heal') { const k = track([[0, 0], [.32, 1], [.88, 1], [1.2, 0]], t); P.lh = lerp(P.lh, 0, k); P.ux = lerp(P.ux, .05, k); P.uy = lerp(P.uy, 1.60, k); P.uz = lerp(P.uz, .26, k); P.hdp = -26 * k; P.tp = lerp(P.tp, -6, k); P.gx = lerp(P.gx, -.38, k); P.gy = lerp(P.gy, .92, k); P.gz = lerp(P.gz, .16, k); P.by = lerp(P.by, -25, k); P.bp = lerp(P.bp, -38, k); }
    } else if (st === 'roll') { const u = clamp(t / .66), k = track([[0, 0], [.16, 1], [.62, 1], [1, 0]], u); P.tum = track([[0, 0], [.10, 25, 'in2'], [.74, 352, 'l'], [1, 360, 'out2']], u); P.tuck = k; P.lh = 1 - k; P.ux = .2; P.uy = .8; P.uz = .35; P.gx = -.24; P.gy = lerp(1.02, .72, k); P.gz = .3; P.by = lerp(38, 168, k); P.bp = lerp(38, 14, k); P.tp = lerp(8, 62, k); P.hp = 20 * k; P.hdp = 40 * k; P.hy = lerp(-.05, -.42, k); P.lx = .06; P.rx = -.06; P.ly = .24 * k; P.ry = .2 * k; P.lz = lerp(.16, .12, k); P.rz = lerp(-.16, .02, k); }
    else if (st === 'back') { const u = clamp(t / .5); P.hy = track([[0, -.05], [.2, -.2], [.45, .1], [.8, -.24], [1, -.05]], u); P.tp = track([[0, 8], [.3, 26], [1, 8]], u); P.ly = track([[0, 0], [.4, .22], [.75, 0], [1, 0]], u); P.ry = track([[0, 0], [.3, .25], [.7, 0], [1, 0]], u); P.lz = track([[0, .16], [.4, .5], [1, .16]], u); }
    else if (st === 'attack') { for (const k in this.atk.k) P[k] = track(this.atk.k[k], t); if (this.charging) { P.gy += Math.sin(T * 60) * .006 * this.charge; P.hy -= .04 * clamp(this.charge); } }
    else if (st === 'hit') { const k = Math.exp(-t * 4.5) * smooth(0, .05, t); P.tp = 8 - 36 * k; P.hdp = -20 * k; P.ty = 16 - 30 * k; P.hz = -.10 * k; P.hy = -.05 - .14 * k; P.gx = -.42; P.gy = 1.0 + .3 * k; P.by = 38 - 90 * k; P.lh = 1 - k; P.ux = .55; P.uy = 1.35; P.uz = .1; P.rz = -.5 * k - .16; }
    else if (st === 'down' || st === 'dead') {
      const lt = this.airY > 0 ? 0 : t - (this.landT || 0), up = st === 'dead' ? 0 : smooth(.55, 1.15, lt), fall = this.airY > 0 ? smooth(0, .4, t) : 1, k = fall * (1 - up); P.tum = -86 * k; P.lh = 0; P.ux = lerp(.3, .62, k); P.uy = lerp(1, 1.25, k); P.uz = lerp(.2, .12, k); P.gx = -.5; P.gy = lerp(1, 1.1, k); P.gz = .14; P.by = lerp(38, -95, k); P.bp = lerp(38, 2, k); P.tp = lerp(8, this.airY > 0 ? 30 : -4, k); P.hp = 4 * (1 - k); P.hy = lerp(-.05, 0, k) - Math.sin(up * Math.PI) * .42; P.lz = lerp(.16, .22, k); P.ly = this.airY > 0 ? .3 * k : .05 * k; P.rz = lerp(-.16, .02, k); P.ry = this.airY > 0 ? .15 : .0; P.hdp = this.airY > 0 ? 25 : 0;
    }
    return P;
  }
  animate(dt) {
    const P = this.target(), a = smooth(0, this.offD, this.offT); if (this.fresh) { this.fresh = false; if (Math.abs(this.off.tum) > 180) this.off.tum -= 360; if (this.off.spin > 180) this.off.spin -= 360; for (const k in STANCE) this.off[k] -= P[k]; this.off.by = ((this.off.by + 540) % 360) - 180; }
    if (a < 1) for (const k in this.off) P[k] += this.off[k] * (1 - a); this.pose = P;
    const S = this.S, E = new THREE.Euler(0, 0, 0, 'YXZ'), up = new V3(0, 1, 0), q = new Q4(), tmp = new V3();
    this.root.position.copy(this.pos); this.root.position.y += this.airY; this.root.rotation.y = this.yaw + P.spin * D2R; const pv = lerp(.55, .42, P.tuck); this.tum.rotation.x = P.tum * D2R; const lay = clamp(-P.tum / 86) * (P.tum < 0 ? 1 : 0); this.tum.position.set(0, pv - Math.cos(P.tum * D2R) * pv - lay * (pv - .17), -Math.sin(P.tum * D2R) * pv + (P.tum < 0 ? lay * .3 : 0));
    const hips = new V3(P.hx, .95 + P.hy, P.hz), hq = new Q4().setFromEuler(E.set(P.hp * D2R, P.hyw * D2R, P.hr * D2R)), tq = new Q4().setFromEuler(E.set(P.tp * D2R, P.ty * D2R, P.tr * D2R));
    S.hips.position.copy(hips); S.hips.quaternion.copy(hq); S.torso.position.copy(hips).add(tmp.set(0, .07, 0).applyQuaternion(hq)); S.torso.quaternion.copy(tq);
    const chest = p => new V3(...p).applyQuaternion(tq).add(S.torso.position); S.head.position.copy(chest([0, .52, .02])); S.head.quaternion.setFromEuler(E.set((P.tp * .35 + P.hdp) * D2R, (P.ty * .35 + P.hdy) * D2R, 0));
    const place = (g, a, b, fwd) => { g.position.copy(a); tmp.subVectors(b, a).normalize(); q.setFromUnitVectors(up, tmp); g.quaternion.copy(q); if (fwd) { const f = new V3(0, 0, 1).applyQuaternion(q), w = new V3().copy(fwd).addScaledVector(tmp, -fwd.dot(tmp)).normalize(); g.quaternion.premultiply(new Q4().setFromUnitVectors(f, w)); } };
    // Sword first, then both arms reach for it.
    const by = P.by * D2R, bp = P.bp * D2R, dir = new V3(Math.sin(by) * Math.cos(bp), Math.sin(bp), Math.cos(by) * Math.cos(bp)), shR = chest([-.225, .40, 0]), shL = chest([.225, .40, 0]), grip = new V3(P.gx, P.gy + P.hy * .6, P.gz), mid = new V3(), end = new V3();
    ik2(shR, grip, .29, .28, new V3(-.6, -.7, -.45), mid, end); place(S.uar, shR, mid); place(S.far, mid, end); S.sword.position.copy(end);
    const tip = end.clone().addScaledVector(dir, 1.7); this.tipL ||= tip.clone(); const mvv = tip.clone().sub(this.tipL); this.tipL.copy(tip); this.edge ||= new V3(1, 0, 0); if (mvv.lengthSq() > .0025) this.edge.lerp(mvv.normalize(), .35); const ed = this.edge.clone().addScaledVector(dir, -this.edge.dot(dir)); if (ed.lengthSq() < 1e-4) ed.set(1, 0, 0); ed.normalize(); const flat = new V3().crossVectors(ed, dir); S.sword.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ed, dir, flat));
    const off = end.clone().addScaledVector(dir, -.17), free = new V3(P.ux, P.uy + P.hy * .6, P.uz); off.lerp(free, 1 - clamp(P.lh)); ik2(shL, off, .29, .28, new V3(.6, -.7, -.45), mid, end); place(S.ual, shL, mid); place(S.fal, mid, end); this.flask.position.copy(end).add(tmp.set(-.02, .06, .05)); this.flask.rotation.set(-1.9, 0, 0);
    for (const [s, k] of [[1, 'l'], [-1, 'r']]) { const hp = new V3(s * .10, -.03, 0).applyQuaternion(hq).add(hips), ft = new V3(s * .11 + P[k + 'x'], .085 + P[k + 'y'], P[k + 'z']); if (P.tuck > 0) ft.lerp(new V3(s * .12, hips.y - .28, hips.z + .30), P.tuck * .9); ik2(hp, ft, .45, .45, new V3(s * .12, 0, 1), mid, end); place(S['th' + k], hp, mid, new V3(0, 0, 1)); place(S['sh' + k], mid, end, new V3(0, 0, 1)); S['ft' + k].position.copy(end); S['ft' + k].quaternion.setFromEuler(E.set(clamp(P[k + 'y'] * 2.6, 0, 1.1) + P.tuck * .8, s * .12, 0)); }
    this.root.updateMatrixWorld(true); this.pA.copy(this.bladeA); this.pB.copy(this.bladeB); this.bladeA.set(0, .3, 0).applyMatrix4(S.sword.matrixWorld); this.bladeB.set(0, .16 + BLADE, 0).applyMatrix4(S.sword.matrixWorld);
    this.segLo.set(this.pos.x, this.pos.y + this.airY + .35, this.pos.z); this.segHi.set(this.pos.x, this.pos.y + this.airY + (this.state === 'roll' ? .8 : 1.5), this.pos.z);
  }
}
