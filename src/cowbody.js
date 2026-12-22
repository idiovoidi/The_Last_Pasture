// Moorwen's body: one sculpted skin, a skeleton, fur shells, horns, bell, and the solver that turns pose channels into bones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, patch } from './shade.js';
import { meshSdf, taperTube } from './sdf.js';
import { V3, Q4, D2R, clamp, lerp, ik2, damp } from './math.js';

// Joints in the rest pose, metres. +Z is forward, +X is her left.
const J = {
  body: [0, 5.1, -.2], neck1: [0, 5.85, 3.0], neck2: [0, 6.25, 3.95], neck3: [0, 6.65, 4.9], head: [0, 7.05, 5.75], jaw: [0, 6.45, 6.35],
  earL: [.72, 7.15, 5.95], earR: [-.72, 7.15, 5.95], udder: [0, 3.7, -1.9],
  tail1: [0, 6.75, -4.15], tail2: [0, 6.2, -4.75], tail3: [0, 5.3, -4.95], tail4: [0, 4.4, -5.0], tail5: [0, 3.5, -5.0], tail6: [0, 2.6, -5.0],
};
export const LEGS = {
  fl: { s: 1, f: 1, root: [.98, 5.2, 2.5], up: [1.02, 3.95, 2.25], mid: [1.0, 2.2, 2.45], low: [1.0, .78, 2.3] },
  fr: { s: -1, f: 1, root: [-.98, 5.2, 2.5], up: [-1.02, 3.95, 2.25], mid: [-1.0, 2.2, 2.45], low: [-1.0, .78, 2.3] },
  hl: { s: 1, f: 0, root: [.9, 5.4, -2.75], up: [1.08, 4.0, -2.25], mid: [1.02, 2.35, -3.3], low: [1.02, .78, -3.0] },
  hr: { s: -1, f: 0, root: [-.9, 5.4, -2.75], up: [-1.08, 4.0, -2.25], mid: [-1.02, 2.35, -3.3], low: [-1.02, .78, -3.0] },
};
const P = (bone, a, b, ra, rb, k = .5, o = {}) => ({ bone, a, b, ra, rb, k, ...o });
function prims() {
  const L = [
    P('body', [0, 5.25, 2.5], [0, 4.95, .2], 1.62, 1.78, .1, { sx: .84, fur: .26 }), P('body', [0, 4.95, .2], [0, 5.35, -2.7], 1.8, 1.5, .5, { sx: .86, fur: .24 }),
    P('body', [0, 6.75, 2.3], [0, 6.72, -3.6], .42, .3, .7, { fur: .26 }), P('body', [0, 6.72, 2.55], [0, 6.75, 1.7], .55, .45, .6, { fur: .34 }),
    P('body', [.95, 6.42, -2.3], [.4, 6.6, -2.4], .36, .3, .55), P('body', [-.95, 6.42, -2.3], [-.4, 6.6, -2.4], .36, .3, .55),
    P('body', [.52, 6.0, -4.0], [.6, 5.4, -3.3], .34, .6, .5), P('body', [-.52, 6.0, -4.0], [-.6, 5.4, -3.3], .34, .6, .5),
    P('body', [0, 4.15, 3.4], [0, 4.6, 2.4], .72, .9, .7, { sx: .75, fur: .36 }),
    P('neck1', [0, 5.7, 3.0], [0, 6.1, 4.0], 1.3, 1.12, .7, { sx: .78, fur: .38 }), P('neck2', [0, 6.1, 4.0], [0, 6.55, 4.9], 1.12, .95, .5, { sx: .78, fur: .38 }), P('neck3', [0, 6.55, 4.9], [0, 6.95, 5.7], .95, .78, .45, { sx: .82, fur: .34 }),
    P('neck1', [0, 4.6, 3.5], [0, 5.2, 4.4], .42, .4, .6, { sx: .5, fur: .42 }), P('neck2', [0, 5.2, 4.4], [0, 5.9, 5.2], .4, .3, .5, { sx: .5, fur: .36 }),
    // Head: long flat face, square wet muzzle, heavy brow.
    P('head', [0, 7.0, 5.95], [0, 6.35, 7.6], .72, .46, .35, { fur: .11 }), P('head', [0, 7.32, 5.95], [0, 7.05, 6.7], .5, .4, .4, { fur: .20 }),
    P('head', [.42, 7.12, 6.4], [.34, 6.95, 6.7], .3, .22, .25, { fur: .08 }), P('head', [-.42, 7.12, 6.4], [-.34, 6.95, 6.7], .3, .22, .25, { fur: .08 }),
    P('head', [.24, 6.12, 7.95], [-.24, 6.12, 7.95], .47, .47, .35, { skin: 1, fur: .0 }), P('head', [.3, 6.28, 8.12], [.3, 6.2, 8.2], .27, .25, .2, { skin: 1, fur: 0 }), P('head', [-.3, 6.28, 8.12], [-.3, 6.2, 8.2], .27, .25, .2, { skin: 1, fur: 0 }),
    P('head', [.4, 6.32, 8.46], [.26, 6.28, 8.2], .14, .1, .1, { cut: 1 }), P('head', [-.4, 6.32, 8.46], [-.26, 6.28, 8.2], .14, .1, .1, { cut: 1 }),
    P('head', [.68, 6.98, 6.62], [.8, 6.98, 6.62], .19, .22, .12, { cut: 1 }), P('head', [-.68, 6.98, 6.62], [-.8, 6.98, 6.62], .19, .22, .12, { cut: 1 }),
    P('jaw', [0, 6.42, 6.35], [0, 5.72, 7.75], .5, .27, .18, { fur: .12, sx: .9 }), P('jaw', [.12, 5.72, 7.8], [-.12, 5.72, 7.8], .27, .27, .12, { fur: .03, skin: .8 }),
    P('udder', [0, 3.72, -1.75], [0, 3.6, -2.25], .86, .8, .35, { skin: 1, fur: .0, sx: .95 }),
  ];
  for (const x of [.34, -.34]) for (const z of [-1.55, -2.35]) L.push(P('udder', [x, 3.1, z], [x * 1.1, 2.52, z], .17, .11, .16, { skin: 1, fur: 0 }));
  for (const [n, g] of Object.entries(LEGS)) {
    const s = g.s;
    if (g.f) L.push(P('body', [s * .82, 5.5, 2.5], [s * .95, 4.7, 2.35], .92, .78, .6, { sx: .7 }), P(n + '1', [s * .98, 4.7, 2.35], g.up, .74, .56, .5, { fur: .22 }), P(n + '2', g.up, g.mid, .55, .37, .35, { fur: .17 }), P(n + '2', [s, 2.32, 2.5], [s, 2.05, 2.5], .40, .37, .25, { fur: .12 }), P(n + '3', g.mid, g.low, .33, .29, .2, { fur: .18 }), P(n + '4', g.low, [s, .5, 2.42], .33, .36, .2, { fur: .30 }));
    else L.push(P('body', [s * .72, 5.5, -2.9], [s * .92, 4.7, -2.7], 1.05, .92, .6, { sx: .75 }), P(n + '1', [s * .95, 4.8, -2.7], g.up, .96, .72, .5, { fur: .24 }), P(n + '2', g.up, g.mid, .68, .34, .4, { fur: .18 }), P(n + '2', [s * 1.02, 2.5, -3.42], [s * 1.02, 2.2, -3.32], .34, .34, .25, { fur: .14 }), P(n + '3', g.mid, g.low, .33, .30, .2, { fur: .18 }), P(n + '4', g.low, [s * 1.02, .5, -2.88], .34, .37, .2, { fur: .30 }));
  }
  return L;
}
const COAT = `
varying vec3 vBd;varying vec3 vInf;varying float vSh;
float patchN(vec3 p){vec3 q=p*vec3(.30,.36,.30)+vec3(3.7,1.2,8.4);q+=.35*vec3(vn3(p*.9),vn3(p*.9+9.),vn3(p*.9+17.));float n=vn3(q*1.25)*.72+vn3(q*3.1+5.)*.28;
 n+=smoothstep(2.3,1.5,p.y)*.6; n-=smoothstep(5.6,6.2,p.z)*.42; n+=smoothstep(.34,.12,abs(p.x)+vn3(p*3.)*.12)*smoothstep(6.0,6.5,p.z)*.9; n+=smoothstep(7.55,7.9,p.z)*.5; return n-.56;}
`;
export class CowBody {
  constructor(scene, q) {
    this.root = new THREE.Group(); scene.add(this.root); this.q = q; this.bones = []; this.by = {};
    const add = (n, p, parent) => { const b = new THREE.Bone(); b.name = n; b.rest = new V3(...p); const pr = parent ? this.by[parent].rest : new V3(); b.position.copy(b.rest).sub(pr); (parent ? this.by[parent] : this.root).add(b); this.bones.push(b); this.by[n] = b; b.qr = new Q4(); b.par = parent; };
    add('body', J.body); for (const [n, p] of [['neck1', 'body'], ['neck2', 'neck1'], ['neck3', 'neck2'], ['head', 'neck3'], ['jaw', 'head'], ['earL', 'head'], ['earR', 'head'], ['udder', 'body'], ['tail1', 'body'], ['tail2', 'tail1'], ['tail3', 'tail2'], ['tail4', 'tail3'], ['tail5', 'tail4'], ['tail6', 'tail5']]) add(n, J[n], p);
    for (const [n, g] of Object.entries(LEGS)) { add(n + '1', g.root, 'body'); add(n + '2', g.up, n + '1'); add(n + '3', g.mid, n + '2'); add(n + '4', g.low, n + '3'); g.v = { root: new V3(...g.root), up: new V3(...g.up), mid: new V3(...g.mid), low: new V3(...g.low) }; g.l1 = g.v.up.distanceTo(g.v.mid); g.l2 = g.v.mid.distanceTo(g.v.low); }
    this.geo = meshSdf(prims(), [-2.4, .2, -5.2], [2.4, 8.4, 8.9], q.vox, this.bones.map(b => b.name));
    this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(this.bones); this.mats = []; this.uDis = { value: 0 }; this.uRage = { value: 0 }; this.uHurt = { value: 0 };
    const dis = `float dn=fbm(vBd*1.3)*.75+vn3(vBd*6.)*.25;if(dn<uDis)discard;`;
    const color = `
      float pn=patchN(vBd);float blk=1.-smoothstep(-.012,.012,pn+(vn3(vBd*vec3(14.,14.,5.))-.5)*.05);
      vec3 cb=mix(vec3(.013,.011,.010),vec3(.055,.038,.026),vn3(vBd*2.3)),cw=mix(vec3(.60,.53,.41),vec3(.36,.28,.18),smoothstep(.35,.8,fbm(vBd*1.1+4.)));
      vec3 cs=mix(vec3(.42,.21,.17),vec3(.62,.36,.30),vn3(vBd*4.));cs=mix(cs,vec3(.05,.035,.035),smoothstep(6.,6.4,vBd.z)*smoothstep(.45,.62,vn3(vBd*2.6+2.))*.9);
      vec3 co=mix(cw,cb,blk);co=mix(co,cs,smoothstep(.35,.7,vInf.y));co=mix(co,vec3(.07,.05,.032),smoothstep(3.1,.5,vBd.y+fbm(vBd*1.4)*1.6-.8)*.8);
      float tip=vSh;co*=mix(.42,1.2,tip)*mix(.35,1.,vInf.z);diffuseColor.rgb=co;`;
    const emissive = `float ed=smoothstep(.055,.0,abs(patchN(vBd)))*smoothstep(.35,.7,fbm(vBd*1.7+vec3(0.,-uTime*.25,0.)));totalEmissiveRadiance+=vec3(5.,.85,.12)*ed*uRage*(1.-smoothstep(.3,.7,vInf.y))*mix(1.,.35,vSh);
      totalEmissiveRadiance+=vec3(1.4,.5,.28)*uRage*smoothstep(.5,.9,vInf.y)*smoothstep(4.6,3.0,vBd.y)*uMilk;
      totalEmissiveRadiance+=vec3(8.,2.2,.5)*smoothstep(uDis+.07,uDis,dn)*step(.001,uDis);
      float rim=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=uSunCol*rim*.16*mix(.3,1.,vSh)*diffuseColor.rgb*3.;`;
    this.uMilk = { value: 0 };
    const uni = { uDis: this.uDis, uRage: this.uRage, uMilk: this.uMilk, uFurN: { value: 1 } };
    const mk = shell => patch(new THREE.MeshStandardMaterial({ roughness: shell ? .92 : .8, envMapIntensity: .7, alphaToCoverage: false }), {
      fade: true, uniforms: uni,
      vPars: `attribute vec3 info;varying vec3 vBd;varying vec3 vInf;varying float vSh;${shell ? 'attribute float iSh;' : ''}`,
      vert: `vBd=position;vInf=info;${shell ? `vSh=iSh;float ln=info.x*1.15;vec3 comb=normalize(vec3(sin(position.z*2.)*.25,-1.,-.55));transformed+=normal*ln*iSh*(1.-.35*iSh)+comb*ln*iSh*iSh*.75;` : 'vSh=0.12;'}`,
      fPars: `uniform float uDis,uRage,uMilk;${COAT}`,
      discard: dis + (shell ? `if(vInf.x<.025)discard;float cl=vn3(vBd*4.5);float st=vn3(vBd*30.)*.62+vn3(vBd*vec3(55.,38.,55.))*.38;if(st<vSh*(.50+.42*cl)+.10)discard;` : ''),
      color, rough: `roughnessFactor=mix(roughnessFactor,.32,smoothstep(.6,.95,vInf.y)*smoothstep(7.,7.6,vBd.z));`, emissive,
    });
    const skin = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; scene.add(m); return m; };
    this.skin = skin(this.geo, mk(false)); this.skin.castShadow = this.skin.receiveShadow = true;
    this.skin.customDepthMaterial = this.depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    if (q.shells > 0) {
      const g = new THREE.InstancedBufferGeometry(); g.index = this.geo.index; for (const k in this.geo.attributes) g.setAttribute(k, this.geo.attributes[k]);
      g.setAttribute('iSh', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: q.shells }, (_, i) => (i + 1) / q.shells)), 1)); g.instanceCount = q.shells;
      this.fur = skin(g, mk(true)); this.fur.receiveShadow = true;
    }
    this.extras(); this.capsules(); this.rest = {}; this.tailV = 0; this.tmp = Array.from({ length: 10 }, () => new V3());
  }
  attach(bone, geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); const r = this.by[bone].rest; m.position.set(-r.x, -r.y, -r.z); m.castShadow = cast; m.receiveShadow = true; this.by[bone].add(m); this.parts.push(m); return m; }
  extras() {
    this.parts = []; const dUni = { uDis: this.uDis, uRage: this.uRage, uBreak: { value: 0 } }; const disc = 'if(fbm(vO*1.6)<uDis)discard;', vv = { vPars: 'varying vec3 vO;', vert: 'vO=position;', fade: true, uniforms: dUni };
    const hornM = patch(new THREE.MeshStandardMaterial({ roughness: .45 }), { ...vv, fPars: 'varying vec3 vO;uniform float uDis,uRage;', discard: disc, color: 'float hx=smoothstep(.7,3.1,abs(vO.x));float rg=.5+.5*sin(length(vO.xz-vec2(0.,5.9))*26.+vn3(vO*3.)*3.);diffuseColor.rgb=mix(vec3(.34,.28,.19),vec3(.035,.026,.022),smoothstep(.35,.95,hx))*mix(.7,1.,rg);', emissive: 'float he=smoothstep(.25,1.,hx)*uRage;totalEmissiveRadiance+=mix(vec3(2.6,.35,.05),vec3(6.,2.,.5),smoothstep(.6,1.,hx))*he*(.55+.45*vn3(vec3(vO.xy*4.,uTime*3.)));' });
    this.hornPts = s => [[s * .5, 7.45, 5.85], [s * 1.35, 7.6, 5.75], [s * 2.25, 7.65, 6.15], [s * 2.75, 7.95, 7.1], [s * 2.65, 8.55, 8.05]];
    for (const s of [1, -1]) this.attach('head', taperTube(this.hornPts(s), [.40, .36, .29, .19, .025], 34, 14), hornM);
    const furM = patch(new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }), { ...vv, fPars: 'varying vec3 vO;uniform float uDis;', discard: disc, color: 'diffuseColor.rgb=mix(vec3(.02,.016,.013),vec3(.10,.07,.045),vn3(vO*vec3(14.,2.,14.)));' });
    for (const s of [1, -1]) { // ears: cupped leaves that droop
      const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (x + 1) / 2, w = Math.sin(Math.PI * Math.pow(t, .7)) * .9 + .14; p.setXYZ(i, s * (.62 + t * 1.45), 7.12 - t * t * .42 + y * .10 * w - z * z * .16 * w, 5.95 + z * .36 * w - t * .15); } g.computeVertexNormals(); if (s < 0) g.index.array.reverse(); this.attach(s > 0 ? 'earL' : 'earR', g, furM);
    }
    // Shaggy fringe between the horns.
    const tuft = []; for (let i = 0; i < 26; i++) { const x = ((i * .618) % 1 - .5) * 1.0, z = 5.75 + ((i * .37) % 1) * .55, l = .55 + ((i * .73) % 1) * .6; tuft.push(taperTube([[x, 7.62, z], [x * 1.25, 7.6, z + .42], [x * 1.4, 7.6 - l * .75, z + .72]], [.09, .075, .008], 6, 5)); } this.attach('head', mergeGeometries(tuft), furM);
    this.eyeM = patch(new THREE.MeshStandardMaterial({ color: 0x050302, roughness: .04, emissive: 0xfff0d8, emissiveIntensity: 0, envMapIntensity: 2 }), { fade: true });
    for (const s of [1, -1]) { const g = new THREE.SphereGeometry(.2, 20, 14); g.translate(s * .60, 6.98, 6.62); this.attach('head', g, this.eyeM); }
    const lid = patch(new THREE.MeshStandardMaterial({ roughness: .8 }), { ...vv, fPars: 'varying vec3 vO;uniform float uDis;', discard: disc, color: 'diffuseColor.rgb=vec3(.02,.016,.014);' });
    for (const s of [1, -1]) { const g = new THREE.TorusGeometry(.215, .055, 8, 20, Math.PI); g.rotateY(s * Math.PI / 2); g.rotateX(.35); g.translate(s * .66, 6.99, 6.62); this.attach('head', g, lid); }
    const hoofM = patch(new THREE.MeshStandardMaterial({ roughness: .5 }), { ...vv, fPars: 'varying vec3 vO;uniform float uDis,uRage;', discard: disc, color: 'diffuseColor.rgb=mix(vec3(.018,.015,.013),vec3(.12,.09,.06),fbm(vO*vec3(2.,9.,2.)));', emissive: 'totalEmissiveRadiance+=vec3(2.,.35,.05)*uRage*smoothstep(.25,.02,vO.y);' });
    for (const [n, g] of Object.entries(LEGS)) { const x = g.low[0], z = g.low[2], hs = []; for (const c of [-1, 1]) { const h = new THREE.CylinderGeometry(.21, .29, .56, 14, 3); const p = h.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), zz = p.getZ(i); p.setXYZ(i, p.getX(i) * .88 + x + c * .22, y + .28, zz * 1.45 + z + .18 + (.28 - y) * .32 + (zz > 0 ? .04 : 0)); } h.computeVertexNormals(); hs.push(h); } this.attach(n + '4', mergeGeometries(hs), hoofM); }
    // Tail switch.
    const sw = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .06 + (i % 5) * .035; sw.push(taperTube([[0, 2.75, -5], [Math.cos(a) * r * 2.4, 2.1, -5 + Math.sin(a) * r * 2.4], [Math.cos(a) * r, 1.15 + (i % 7) * .1, -5 + Math.sin(a) * r]], [.06, .085, .008], 7, 5)); } this.attach('tail6', mergeGeometries(sw), furM);
    for (let i = 1; i < 6; i++) { const a = J['tail' + i], b = J['tail' + (i + 1)]; this.attach('tail' + i, taperTube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], [.24 - i * .025, .23 - i * .025, .215 - i * .025], 5, 8), furM); }
    // Collar and the great bell.
    const leather = patch(new THREE.MeshStandardMaterial({ color: 0x1c100a, roughness: .7 }), { fade: true }), col = new THREE.TorusGeometry(1.13, .13, 8, 40); col.scale(.86, 1.12, 1.5); col.rotateX(-.95); col.translate(0, 5.95, 4.02); this.attach('neck2', col, leather);
    const pr = [[0, .95], [.18, .94], [.3, .86], [.38, .6], [.44, .3], [.56, .06], [.6, 0], [.54, 0], [.46, .1], [.38, .3], [.3, .7], [0, .8]].map(p => new THREE.Vector2(p[0] * 1.05, p[1] * 1.15));
    this.bellM = patch(new THREE.MeshStandardMaterial({ color: 0x9a6a2c, metalness: .95, roughness: .38, envMapIntensity: 1.3 }), { fade: true }); const bg = mergeGeometries([new THREE.LatheGeometry(pr, 28).toNonIndexed(), new THREE.TorusGeometry(.17, .05, 6, 14).translate(0, 1.2, 0).toNonIndexed(), new THREE.SphereGeometry(.15, 10, 8).translate(0, -.03, 0).toNonIndexed()]);
    this.bell = new THREE.Group(); const bm = new THREE.Mesh(bg, this.bellM); bm.position.y = -1.3; bm.castShadow = true; this.bell.add(bm); this.bell.position.set(0, 4.75 - J.neck2[1], 4.75 - J.neck2[2]); this.by.neck2.add(this.bell); this.bellA = new THREE.Vector2(); this.bellW = new THREE.Vector2(); this.bellLast = new V3();
    this.hornTip = [1, -1].map(s => { const o = new THREE.Object3D(); const p = this.hornPts(s)[3]; o.position.set(p[0], p[1], p[2]).sub(this.by.head.rest); this.by.head.add(o); return o; });
    this.hornL = [0, 1].map(i => { const l = new THREE.PointLight(0xff6a22, 0, 26, 1.8); this.hornTip[i].add(l); return l; });
  }
  capsules() {
    const c = (name, part, ba, a, bb, b, r) => ({ name, part, ba: this.by[ba], bb: this.by[bb], la: new V3(...a).sub(this.by[ba].rest), lb: new V3(...b).sub(this.by[bb].rest), r, a: new V3(), b: new V3(), pa: new V3(), pb: new V3() });
    this.caps = [c('head', 'head', 'head', [0, 6.95, 6.0], 'head', [0, 6.05, 7.95], .66), c('neck', 'neck', 'neck1', [0, 5.7, 3.2], 'neck3', [0, 6.8, 5.5], .95), c('chest', 'body', 'body', [0, 5.2, 2.4], 'body', [0, 4.95, .2], 1.6), c('barrel', 'body', 'body', [0, 4.95, .2], 'body', [0, 5.3, -2.7], 1.6), c('udder', 'udder', 'udder', [0, 3.6, -1.7], 'udder', [0, 3.3, -2.3], .85)];
    for (const s of [1, -1]) { const p = this.hornPts(s), n = s > 0 ? 'hornL' : 'hornR'; this.caps.push(c(n, 'horn', 'head', p[0], 'head', p[2], .33), c(n, 'horn', 'head', p[2], 'head', p[4], .24)); }
    for (const [n, g] of Object.entries(LEGS)) this.caps.push(c(n + 'U', 'leg', n + '2', g.up, n + '3', g.mid, .5), c(n + 'D', 'leg', n + '3', g.mid, n + '4', [g.low[0], .3, g.low[2] + .15], .42));
    this.cap = {}; for (const k of this.caps) (this.cap[k.name] ||= []).push(k);
  }
  // Pose channels: by bz bx (offsets) bp br byaw (body), np ny (neck), hp hy hr (head, relative to her facing), jaw, ear, tail, and per foot x y z w (w=1 → body space, 0 → planted)
  solve(p, feet, dt) {
    const T = this.tmp, R = this.rest, by = this.by, inv = new Q4(), q = new Q4(), E = new THREE.Euler(0, 0, 0, 'YXZ');
    const bq = by.body.qr.setFromEuler(E.set(p.bp * D2R, p.byaw * D2R, p.br * D2R));
    const piv = T[0].set(0, 4.4, -2.75), roll = Math.abs(p.br) > 25 ? 1 : 0; if (roll) piv.set(0, 5.1, -.2);
    by.body.position.set(...J.body).sub(piv).applyQuaternion(bq).add(piv); by.body.position.x += p.bx; by.body.position.y += p.by; by.body.position.z += p.bz; by.body.quaternion.copy(bq);
    const nk = [.42, .33, .25]; for (let i = 0; i < 3; i++) { const b = by['neck' + (i + 1)]; b.quaternion.setFromEuler(E.set(p.np * nk[i] * D2R, p.ny * nk[i] * D2R, 0)); b.qr.copy(by[b.par].qr).multiply(b.quaternion); }
    by.head.qr.setFromEuler(E.set(p.hp * D2R, p.hy * D2R, p.hr * D2R)); by.head.quaternion.copy(inv.copy(by.neck3.qr).invert()).multiply(by.head.qr);
    by.jaw.quaternion.setFromEuler(E.set(p.jaw * D2R, 0, (p.chew || 0) * D2R));
    by.earL.quaternion.setFromEuler(E.set(0, p.ear * D2R, -p.earD * D2R)); by.earR.quaternion.setFromEuler(E.set(0, -p.ear * D2R, p.earD * D2R));
    const t = U.uTime.value; for (let i = 1; i <= 6; i++) by['tail' + i].quaternion.setFromEuler(E.set(((i === 1 ? p.tailUp : p.tailUp * .25) + Math.sin(t * 1.3 + i * .6) * 3) * D2R, 0, (Math.sin(t * 1.9 - i * .55) * (6 + p.tail) + p.tailS) * D2R));
    by.udder.quaternion.setFromEuler(E.set(Math.sin(t * 2.2) * 2 * D2R + p.ud * .02, 0, p.udr * .02)); by.udder.scale.setScalar(1 + this.uMilk.value * .16);
    // Legs.
    for (const [n, g] of Object.entries(LEGS)) {
      const f = feet[n], w = p[n + 'w'], root = T[1].copy(g.v.root).sub(by.body.rest).applyQuaternion(bq).add(by.body.position), tgt = T[2], fq = f.q;
      const wl = T[3].copy(f.pos); this.root.worldToLocal(wl); wl.y += g.v.low.y; // planted, in her own space
      const bs = T[4].set(g.v.low.x + p[n + 'x'], g.v.low.y + p[n + 'y'], g.v.low.z + p[n + 'z']);
      if (p.fb > 0) { const bb = T[5].copy(bs).sub(by.body.rest).applyQuaternion(bq).add(by.body.position); bs.lerp(bb, p.fb); }
      tgt.lerpVectors(wl, bs, w);
      const s1 = by[n + '1'], s2 = by[n + '2'], s3 = by[n + '3'], s4 = by[n + '4'];
      const r0 = T[6].copy(g.v.low).sub(g.v.root), r1 = T[7].copy(tgt).sub(root); inv.copy(bq).invert(); const r1b = T[8].copy(r1).applyQuaternion(inv).normalize(); r0.normalize(); q.setFromUnitVectors(r0, r1b); q.slerp(new Q4(), .55); s1.quaternion.copy(q); s1.qr.copy(bq).multiply(q);
      const up = T[5].copy(g.v.up).sub(g.v.root).applyQuaternion(s1.qr).add(root), pole = T[8].set(0, 0, g.f ? 1 : -1).applyQuaternion(bq), mid = T[7], end = T[9];
      ik2(up, tgt, g.l1, g.l2, pole, mid, end);
      const rd = T[6].copy(g.v.mid).sub(g.v.up).normalize(), dd = T[3].copy(mid).sub(up).normalize(); rd.applyQuaternion(s1.qr); s2.qr.setFromUnitVectors(rd, dd).multiply(s1.qr); s2.quaternion.copy(inv.copy(s1.qr).invert()).multiply(s2.qr);
      rd.copy(g.v.low).sub(g.v.mid).normalize().applyQuaternion(s2.qr); dd.copy(end).sub(mid).normalize(); s3.qr.setFromUnitVectors(rd, dd).multiply(s2.qr); s3.quaternion.copy(inv.copy(s2.qr).invert()).multiply(s3.qr);
      const lift = clamp((tgt.y - g.v.low.y) * .9, 0, 1); q.setFromEuler(E.set((p.toe * D2R) + lift * (g.f ? .9 : .7), 0, 0)); s4.qr.identity().slerp(s3.qr, clamp(w * .7 + lift * .5 + p.fb)).multiply(q); s4.quaternion.copy(inv.copy(s3.qr).invert()).multiply(s4.qr);
    }
    // Bell pendulum.
    const bw = T[1]; this.by.neck2.getWorldPosition(bw); if (dt > 0) { const ax = clamp((bw.x - this.bellLast.x) / dt, -20, 20), az = clamp((bw.z - this.bellLast.z) / dt, -20, 20), c = Math.cos(this.root.rotation.y), s = Math.sin(this.root.rotation.y), lx = ax * c - az * s, lz = ax * s + az * c; this.bvx = this.bvx || 0; this.bvz = this.bvz || 0; const jx = (lx - this.bvx), jz = (lz - this.bvz); this.bvx = lx; this.bvz = lz; this.bellW.x += (-this.bellA.x * 14) * dt + jz * .10; this.bellW.y += (-this.bellA.y * 14) * dt - jx * .10; this.bellW.multiplyScalar(Math.exp(-.9 * dt)); this.bellA.addScaledVector(this.bellW, dt); this.bellA.x = clamp(this.bellA.x, -1.1, 1.1); this.bellA.y = clamp(this.bellA.y, -1.1, 1.1); } this.bellLast.copy(bw);
    this.bell.quaternion.copy(inv.copy(by.neck2.qr).invert()).multiply(q.setFromEuler(E.set(this.bellA.x, 0, this.bellA.y)));
    this.root.updateMatrixWorld(true);
    for (const c of this.caps) { c.pa.copy(c.a); c.pb.copy(c.b); c.a.copy(c.la).applyMatrix4(c.ba.matrixWorld); c.b.copy(c.lb).applyMatrix4(c.bb.matrixWorld); }
  }
}
