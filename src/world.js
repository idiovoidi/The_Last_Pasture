// The Last Pasture: sky, light, ground, grass, standing stones, the bones of the herd, and the fire of the second half.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, patch, GLSL_NOISE } from './shade.js';
import { mulberry, fbm3, noise3, clamp, lerp, smooth, damp, V3 } from './math.js';
import { taperTube, meshSdf } from './sdf.js';
export const ARENA = 32;
export const groundH = (x, z) => { const r = Math.hypot(x, z), k = smooth(ARENA + 3, 90, r); return (fbm3(x * .07 + 9, 0, z * .07, 3) - .45) * .5 * smooth(8, 40, r) + k * (fbm3(x * .022, 3, z * .022, 3) * 22 - 6 + smooth(80, 150, r) * 8); };

export class World {
  constructor(scene, renderer, q) {
    this.scene = scene; this.q = q; this.phase = 0; this.phaseT = 0; this.stones = []; this.chunks = [];
    scene.fog = new THREE.FogExp2(0xa79f86, .0145);
    this.fogA = new THREE.Color(.36, .315, .24); this.fogB = new THREE.Color(.17, .045, .035);
    this.sunA = new THREE.Color(1.55, 1.0, .52); this.sunB = new THREE.Color(1.1, .2, .08);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const c = this.sun.shadow.camera; c.left = c.bottom = -27; c.right = c.top = 27; c.near = 5; c.far = 130;
    this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .06; this.sun.shadow.radius = 3;
    this.hemi = new THREE.HemisphereLight(0xb9c4c9, 0x5d4d33, 1.0);
    // Soft light from behind the player so a backlit cow still reads.
    this.fill = new THREE.DirectionalLight(0xb7c6d6, .9); this.fill.position.set(-14, 22, -30);
    scene.add(this.sun, this.sun.target, this.hemi, this.fill);
    this.sky(); this.env(renderer); this.ground(); this.grass(); this.makeStones(); this.dressing(); this.fire();
  }
  sky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: U.uTime, uPhase: U.uPhase, uSunDir: U.uSunDir, uFlash: U.uFlash },
      vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 vD;uniform float uTime,uPhase,uFlash;uniform vec3 uSunDir;${GLSL_NOISE}
      void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float s=max(dot(d,uSunDir),0.);
      vec3 a=mix(vec3(.62,.52,.36),vec3(.16,.21,.25),pow(smoothstep(0.,.62,y),.62));a+=vec3(1.,.6,.25)*pow(s,8.)*.55+vec3(1.,.75,.4)*pow(s,60.)*1.4;
      vec3 b=mix(vec3(.30,.06,.035),vec3(.018,.008,.014),pow(smoothstep(0.,.5,y),.6));b+=vec3(.8,.12,.04)*pow(s,10.)*.45;
      vec3 c=mix(a,b,uPhase);
      vec2 cp=d.xz/(d.y+.16);float t=uTime*mix(.006,.025,uPhase);
      float n=fbm(vec3(cp*1.05+vec2(t,t*.4),t*.5));float m=fbm(vec3(cp*2.7-vec2(t*1.3,0.),4.+t));float cl=smoothstep(.40,.72,n*.72+m*.34)*smoothstep(.0,.16,d.y);
      vec3 cd=mix(vec3(.25,.25,.25),vec3(.035,.012,.014),uPhase),lit=mix(vec3(1.05,.75,.45),vec3(.65,.09,.03),uPhase);
      vec3 cc=mix(cd,lit,pow(s,2.5)*.8*(1.-cl*.55)+.10+.25*(1.-smoothstep(0.,.5,y)));
      c=mix(c,cc,cl*.88);
      float ang=acos(clamp(dot(d,uSunDir),-1.,1.));
      vec3 sunD=vec3(9.,6.2,3.4)*(1.-smoothstep(.030,.036,ang));
      float cor=smoothstep(.075,.082,ang);float fl=vn3((d-uSunDir*dot(d,uSunDir))/max(length(d-uSunDir*dot(d,uSunDir)),1e-4)*5.+uTime*.25);
      vec3 ecl=vec3(7.,1.3,.35)*exp(-(ang-.08)*mix(34.,15.,fl))*cor;
      c=mix(c+sunD*(1.-cl*.6),mix(c*cor+ecl*(1.-cl*.35),c,smoothstep(.5,.7,ang)),uPhase);
      c+=vec3(.7,.75,1.)*uFlash*(.35+cl*1.2);
      gl_FragColor=vec4(c,1.);}` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.skyMat); m.frustumCulled = false; m.renderOrder = -10; this.scene.add(m); this.dome = m;
  }
  env(renderer) {
    const g = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), m = this.dome.clone(); m.scale.setScalar(50); s.add(m);
    const gr = new THREE.Mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4d412c })); gr.position.y = -3; s.add(gr);
    U.uPhase.value = 0; this.envA = g.fromScene(s, .02).texture; U.uPhase.value = 1; gr.material.color.set(0x1a0a06); this.envB = g.fromScene(s, .02).texture; U.uPhase.value = 0;
    this.scene.environment = this.envA; this.scene.environmentIntensity = .75; g.dispose();
  }
  ground() {
    const g = new THREE.PlaneGeometry(420, 420, 210, 210).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = .32 + .68 * Math.min(1, Math.hypot(x, z) / 210); p.setXYZ(i, x * k, groundH(x * k, z * k), z * k); }
    g.computeVertexNormals();
    const m = patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .4 }), {
      vPars: 'varying vec3 vW;', vert: 'vW=position;', fPars: 'varying vec3 vW;float gB;',
      color: `float n1=fbm(vW*.22+3.),n2=fbm(vW*1.7),n3=vn3(vW*9.);float dirt=smoothstep(.46,.60,n1+n2*.22-.06);float r=length(vW.xz);
      vec3 cG=mix(vec3(.17,.125,.055),vec3(.29,.22,.105),n2),cD=mix(vec3(.10,.066,.04),vec3(.20,.145,.092),n2*.7+n3*.4);
      vec3 col=mix(cG,cD,dirt)*(.7+.5*n3);col=mix(col,col*vec3(.75,.8,.7),smoothstep(40.,90.,r));
      gB=smoothstep(uBurn-2.5,uBurn+2.,r+n2*5.-2.5);col=mix(col,vec3(.012,.010,.010)*(1.+n3),gB*.94);diffuseColor.rgb=col;`,
      emissive: `float cr=smoothstep(.06,.0,abs(fbm(vW*1.1+uTime*.02)-.47));totalEmissiveRadiance+=vec3(2.2,.42,.06)*cr*gB*(.5+.5*sin(uTime*1.7+vW.x))*smoothstep(75.,30.,length(vW.xz));`,
      normal: `{float e=.05;float a=fbm(vW*2.4),bx=fbm((vW+vec3(e,0,0))*2.4),bz=fbm((vW+vec3(0,0,e))*2.4);vec3 wn=normalize(vec3(-(bx-a)/e*.42,1.,-(bz-a)/e*.42));normal=normalize(mix(normal,normalize((viewMatrix*vec4(wn,0.)).xyz),.65));}`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; this.scene.add(mesh);
  }
  grass() {
    const r = mulberry(7), N = this.q.grass, S = 3, blade = new THREE.BufferGeometry(), bp = [], bi = [];
    for (let i = 0; i <= S; i++) { const t = i / S, w = (1 - t * t) * .5; if (i === S) bp.push(0, 1, 0); else bp.push(-w, t, 0, w, t, 0); }
    for (let i = 0; i < S - 1; i++) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } bi.push((S - 1) * 2, (S - 1) * 2 + 1, S * 2);
    blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); blade.setIndex(bi);
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide, envMapIntensity: .5 }), {
      noiseV: true, vPars: 'attribute vec4 iA;attribute vec3 iB;varying vec3 vG;varying float vB;',
      preNormal: 'objectNormal=normalize(vec3(sin(iA.w)*.35,1.,cos(iA.w)*.35));',
      vert: `float t=position.y;vec3 ro=iA.xyz;float c=cos(iA.w),s=sin(iA.w);float R=length(ro.xz);
      vB=smoothstep(uBurn-2.5,uBurn+1.5,R+vn3(ro*.7)*4.-2.);float H=iB.x*(1.-vB*.55);
      float gust=vn3(vec3(ro.xz*.09-uTime*vec2(.35,.9)*mix(1.,1.9,uPhase),0.));float w=(gust*gust*1.5+.12+.10*sin(uTime*3.1+ro.x*1.7+ro.z))*mix(1.,1.5,uPhase);
      vec2 b=vec2(.3,.95)*w*H+vec2(c,s)*iB.y*H;float pr=0.;
      for(int i=0;i<7;i++){vec2 q=ro.xz-uTram[i].xy;float l=length(q)+.001;float k=smoothstep(uTram[i].z,uTram[i].z*.35,l)*uTram[i].w;b+=q/l*k*H*1.1;pr=max(pr,k);}
      H*=1.-pr*.72;transformed=ro+vec3(c,0.,-s)*position.x*iB.z*(1.+R*.012)+vec3(b.x*t*t,H*t*(1.-min(.45,dot(b,b)*.5)*t),b.y*t*t);vG=vec3(t,iA.w,vn3(ro*.16));`,
      fPars: 'varying vec3 vG;varying float vB;',
      color: `vec3 g1=mix(vec3(.13,.12,.045),vec3(.42,.32,.14),smoothstep(.25,.75,vG.z+sin(vG.y*9.)*.16));diffuseColor.rgb=g1*mix(.28,1.35,vG.x);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012),vB*.95);`,
      emissive: `totalEmissiveRadiance+=g1*pow(max(dot(normalize(-vViewPosition),(viewMatrix*vec4(uSunDir,0.)).xyz),0.),3.)*vG.x*uSunCol*.55*(1.-vB);totalEmissiveRadiance+=vec3(3.,.5,.05)*vB*smoothstep(.75,1.,vG.x)*step(.72,fract(vG.y*7.3))*(.5+.5*sin(uTime*2.+vG.y*30.));`,
    });
    const sectors = 24, buckets = Array.from({ length: sectors }, () => ({ a: [], b: [] }));
    for (let i = 0; i < N; i++) {
      const far = i > N * .78, R = far ? ARENA + 1 + Math.pow(r(), .8) * 62 : Math.sqrt(r()) * (ARENA + 1.5), th = r() * Math.PI * 2, x = Math.cos(th) * R, z = Math.sin(th) * R;
      const d = fbm3(x * .22 + 3, groundH(x, z) * .22 + 3, z * .22 + 3, 3) + r() * .16; if (d > .66 && !far) continue;
      const B = buckets[R < 9 ? 0 : 1 + Math.floor(th / (Math.PI * 2) * (sectors - 1))], big = far ? 1.5 + R * .012 : 1;
      B.a.push(x, groundH(x, z) - .03, z, r() * 6.283); B.b.push((.22 + r() * .36 + noise3(x * .3, 1, z * .3) * .26) * big, (r() - .5) * .9, (.035 + r() * .03) * (far ? 2.6 : 1.25) * this.q.blade);
    }
    for (const b of buckets) {
      const g = new THREE.InstancedBufferGeometry(); g.index = blade.index; g.setAttribute('position', blade.attributes.position);
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(blade.attributes.position.count * 3).fill(.577), 3));
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(b.a), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(b.b), 3)); g.instanceCount = b.a.length / 4;
      const box = new THREE.Box3(), v = new V3(); for (let i = 0; i < b.a.length; i += 4) box.expandByPoint(v.set(b.a[i], b.a[i + 1], b.a[i + 2])); box.expandByScalar(1.5); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.scene.add(m);
    }
  }
  rockMat() {
    return this._rock ||= patch(new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .5 }), {
      fade: true, vPars: 'varying vec3 vO,vNw;', vert: 'vO=position;vNw=normalize(mat3(modelMatrix)*normal);', fPars: 'varying vec3 vO,vNw;',
      color: `float a=fbm(vO*1.3),b=fbm(vO*5.);vec3 c=mix(vec3(.085,.08,.075),vec3(.27,.25,.22),a*.7+b*.35);float ln=smoothstep(.55,.62,fbm(vO*2.6+4.));c=mix(c,vec3(.36,.35,.27),ln*.5);float mo=smoothstep(.35,.8,vNw.y+a*.8-.2);c=mix(c,vec3(.075,.09,.03)*(.6+b),mo*(1.-uPhase*.7));diffuseColor.rgb=c;`,
      normal: `{float e=.03;float a0=fbm(vO*4.),ax=fbm((vO+vec3(e,0,0))*4.),ay=fbm((vO+vec3(0,e,0))*4.),az=fbm((vO+vec3(0,0,e))*4.);normal=normalize(normal-(viewMatrix*vec4(vec3(ax-a0,ay-a0,az-a0)/e*.16,0.)).xyz);}`,
    });
  }
  boneMat() {
    return this._bone ||= patch(new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .6 }), {
      fade: true, vPars: 'varying vec3 vO;', vert: 'vO=(modelMatrix*vec4(position,1.)).xyz;', fPars: 'varying vec3 vO;',
      color: `float a=fbm(vO*vec3(.9,.35,.9)),b=fbm(vO*4.);diffuseColor.rgb=mix(vec3(.19,.15,.095),vec3(.60,.54,.42),smoothstep(.25,.7,a+b*.3))*mix(.35,1.,smoothstep(-.5,3.,vO.y));`,
    });
  }
  stoneGeo(seed, w, h, d) {
    const g = new THREE.BoxGeometry(1, 1, 1, 9, 26, 7), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i) + .5, z = p.getZ(i); const l = Math.hypot(x, z) || 1, rd = .56 / Math.max(l, .56); x *= lerp(1, rd, .7); z *= lerp(1, rd, .7);
      const tp = 1 - .34 * y * y, n = (fbm3(x * 2 + seed, y * h * .5, z * 2, 3) - .45) * .55, top = y > .9 ? (noise3(x * 3 + seed, 1, z * 3) - .5) * .9 : 0;
      p.setXYZ(i, (x * w * tp) * (1 + n) + Math.sin(y * 2 + seed) * .22, y * h + top, z * d * tp * (1 + n * 1.3) + Math.sin(y * 1.6 + seed * 2) * .2);
    }
    g.computeVertexNormals(); return g;
  }
  makeStones() {
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + .12 * Math.sin(i * 5), R = 21.5 + Math.sin(i * 3.1) * 1.6, g = this.stoneGeo(i * 3.7 + 1, 2.5, 7.2 + Math.sin(i * 2.2) * 1.1, 1.9);
      const m = new THREE.Mesh(g, this.rockMat()), stump = new THREE.Mesh(this.stoneGeo(i * 3.7 + 1, 2.6, 1.0, 2.0), this.rockMat());
      for (const o of [m, stump]) { o.position.set(Math.cos(a) * R, groundH(Math.cos(a) * R, Math.sin(a) * R) - .3, Math.sin(a) * R); o.rotation.set((i % 2 ? .05 : -.04), -a + Math.PI / 2 + i * .2, .05 * Math.sin(i * 7)); o.castShadow = o.receiveShadow = true; this.scene.add(o); }
      stump.visible = false; this.stones.push({ x: m.position.x, z: m.position.z, r: 1.35, m, stump, broken: false });
    }
    this.chunkGeo = this.stoneGeo(3, 1.4, 1.5, 1.3); this.chunkGeo.translate(0, -.75, 0);
    this.chunkMesh = new THREE.InstancedMesh(this.chunkGeo, this.rockMat(), 72); this.chunkMesh.castShadow = this.chunkMesh.receiveShadow = true; this.chunkMesh.count = 0; this.chunkMesh.frustumCulled = false; this.scene.add(this.chunkMesh);
  }
  breakStone(s, dx, dz) {
    if (s.broken) return; s.broken = true; s.m.visible = false; s.stump.visible = true;
    for (let i = 0; i < 12; i++) this.chunks.push({ p: new V3(s.x + (Math.random() - .5) * 1.6, .8 + i * .55, s.z + (Math.random() - .5) * 1.4), v: new V3(dx * (3 + Math.random() * 8) + (Math.random() - .5) * 6, 2 + Math.random() * 6, dz * (3 + Math.random() * 8) + (Math.random() - .5) * 6), q: new THREE.Quaternion().random(), w: new V3().randomDirection().multiplyScalar(6), s: .35 + Math.random() * .7 });
  }
  dressing() {
    const bone = this.boneMat(), B = [], r = mulberry(21);
    // Rib cages of the older herd, half swallowed by the field.
    const cage = (x, z, yaw, s, n) => {
      const M = new THREE.Matrix4().compose(new V3(x, groundH(x, z) - 1.2 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, (r() - .5) * .2)), new V3(s, s, s));
      const sp = taperTube([[0, 9.3, -n * 1.05], [0, 10.2, 0], [0, 9.6, n * 1.05]], [.35, .55, .4], 24, 8); sp.applyMatrix4(M); B.push(sp);
      for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { if (r() < .14) continue; const zz = (i - (n - 1) / 2) * 2, w = 4.2 * (1 - .06 * Math.abs(i - n / 2)), cut = r() < .25 ? .55 : 1; const pts = [[0, 10, zz], [sd * w * .7, 9.2, zz + .2], [sd * w, 6, zz + .5], [sd * w * .82, 2.4, zz + .9], [sd * w * .35, -.4, zz + 1.2]]; const g = taperTube(cut < 1 ? pts.slice(0, 4) : pts, [.34, .42, .36, .2], 22, 7, .62); g.applyMatrix4(M); B.push(g); }
    };
    cage(-43, 22, 1.0, 1.15, 7); cage(46, 14, -.7, 1.0, 6); cage(-30, -44, .5, .95, 6); cage(36, -42, 2.2, 1.2, 7); cage(4, 62, 1.45, 1.6, 8);
    const ribs = new THREE.Mesh(mergeGeometries(B), bone); ribs.castShadow = true; ribs.receiveShadow = true; this.scene.add(ribs);
    // Skulls.
    const sk = [{ a: [0, 2.3, -.6], b: [0, 1.2, 2.6], ra: 1.05, rb: .5, k: .3 }, { a: [-.75, 2.6, -.4], b: [.75, 2.6, -.4], ra: .62, rb: .62, k: .4 }, { a: [0, .8, 2.9], b: [0, 1.1, 2.0], ra: .5, rb: .6, k: .3 }, { a: [-.95, 2.2, .35], b: [-1.3, 2.2, .4], ra: .5, rb: .55, k: .15, cut: 1 }, { a: [.95, 2.2, .35], b: [1.3, 2.2, .4], ra: .5, rb: .55, k: .15, cut: 1 }, { a: [0, 1.75, 2.5], b: [0, 1.0, 3.5], ra: .3, rb: .4, k: .12, cut: 1 }];
    const skull = meshSdf(sk, [-2, -.2, -2.2], [2, 4, 4], .13); skull.deleteAttribute('info');
    const horns = [-1, 1].map(s => taperTube([[s * 1.1, 2.7, -.5], [s * 2.6, 3.0, -.5], [s * 3.5, 4.1, 0], [s * 3.4, 5.4, .7]], [.42, .36, .24, .04], 20, 9)); horns.forEach(h => h.deleteAttribute('uv'));
    const sg = mergeGeometries([skull, ...horns]);
    for (const [x, z, y, s, rx, rz] of [[-9, -36.5, .55, 1.35, .1, .12], [9.5, -37, -.5, 1.3, .05, -.1], [30, 27, -2.3, 1.1, .3, .35], [-36, 4, 1.8, 1.25, -.1, -.3], [22, -31, -1.2, .8, .5, .6]]) { const m = new THREE.Mesh(sg, bone); m.position.set(x, groundH(x, z) - .5, z); m.rotation.set(rx, y, rz); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; this.scene.add(m); }
    // Drunken fence round the field, broken in places.
    const F = []; let prev = null;
    for (let i = 0; i < 74; i++) {
      const a = i / 74 * Math.PI * 2, R = ARENA + 2.2 + Math.sin(i * 1.7) * .4, x = Math.cos(a) * R, z = Math.sin(a) * R, gate = Math.abs(x) < 5.5 && z < 0; if (gate || r() < .1) { prev = null; continue; }
      const g = new THREE.CylinderGeometry(.1, .15, 1.9, 6), y = groundH(x, z); g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y + .7, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * .4, r() * 3, (r() - .5) * .4)), new V3(1, .8 + r() * .5, 1))); F.push(g);
      if (prev && r() < .78) for (const h of [.65, 1.2]) { if (r() < .2) continue; const p = new V3(x, y + h + (r() - .5) * .2, z), q = new V3(prev.x, prev.y + h + (r() - .5) * .3, prev.z), l = p.distanceTo(q), b = new THREE.BoxGeometry(.06, .16, l + .3); b.applyMatrix4(new THREE.Matrix4().lookAt(p, q, new V3(0, 1, 0)).setPosition(p.clone().lerp(q, .5))); F.push(b); }
      prev = { x, y, z };
    }
    const wood = patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .4 }), { vPars: 'varying vec3 vO;', vert: 'vO=position;', fPars: 'varying vec3 vO;', color: 'diffuseColor.rgb=mix(vec3(.05,.04,.032),vec3(.19,.155,.12),fbm(vO*vec3(4.,1.2,4.)));' });
    const fence = new THREE.Mesh(mergeGeometries(F.map(g => g.index ? g.toNonIndexed() : g)), wood); fence.castShadow = fence.receiveShadow = true; this.scene.add(fence);
    // The ruined great byre on the horizon: pointed frames against the sun.
    const H = [], arch = (z, h, w, broken) => { for (const s of [-1, 1]) { if (broken === s) { H.push(taperTube([[s * w, -3, z], [s * w, h * .45, z], [s * w * .95, h * .62, z]], [.9, .8, .5], 10, 6)); continue; } H.push(taperTube([[s * w, -3, z], [s * w, h * .5, z], [s * w * .72, h * .8, z], [0, h * 1.06, z]], [1, .9, .75, .6], 18, 6)); } };
    for (let i = 0; i < 7; i++) arch(i * 7, 27 - (i % 3), 10, [0, -1, 0, 1, 0, 0, -1][i]);
    H.push(taperTube([[0, 27, -2], [0, 28, 20], [0, 26, 44]], [.5, .5, .5], 8, 6)); H.push(taperTube([[0, 26, 0], [0, 38, 0]], [.8, .1], 4, 6)); H.push(taperTube([[-3, 34, 0], [0, 32.4, 0], [3, 34, 0]], [.15, .5, .15], 10, 6));
    const byre = new THREE.Mesh(mergeGeometries(H), wood); byre.position.set(-44, 4, 104); byre.rotation.y = -.45; this.scene.add(byre);
    // Bare thorn trees.
    const T = [], branch = (p, d, l, rad, n) => { const e = p.clone().addScaledVector(d, l), m = p.clone().lerp(e, .5).add(new V3((r() - .5) * l * .25, 0, (r() - .5) * l * .25)); T.push(taperTube([p.toArray(), m.toArray(), e.toArray()], [rad, rad * .6], 5, 5)); if (n > 0) for (let i = 0; i < 3; i++) branch(m.clone().lerp(e, r()), d.clone().add(new V3((r() - .5) * 1.7, r() * .4 - .1, (r() - .5) * 1.7)).normalize(), l * (.55 + r() * .25), rad * .55, n - 1); };
    for (const [x, z, s] of [[-37, -18, 5], [41, -14, 6], [27, 40, 6.5], [-24, 44, 5.5], [52, 34, 7], [-55, -8, 7], [16, -48, 5]]) branch(new V3(x, groundH(x, z) - .5, z), new V3((r() - .5) * .3, 1, (r() - .5) * .3).normalize(), s, s * .075, 3);
    const trees = new THREE.Mesh(mergeGeometries(T), wood); trees.castShadow = true; this.scene.add(trees);
    // White wall of mist at the gate.
    this.mist = new THREE.Mesh(new THREE.PlaneGeometry(13, 8, 1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uPhase: U.uPhase }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vU;uniform float uTime,uPhase;${GLSL_NOISE}void main(){float n=fbm(vec3(vU*vec2(5.,3.)-vec2(0.,uTime*.22),uTime*.12));float a=smoothstep(0.,.18,vU.x)*smoothstep(1.,.82,vU.x)*smoothstep(1.,.55,vU.y+n*.3-.1);a*=smoothstep(.15,.65,n+.25);gl_FragColor=vec4(mix(vec3(.95,.92,.84),vec3(.9,.25,.12),uPhase)*(.6+n*.7),a*.93);}` }));
    this.mist.position.set(0, 3.6, -ARENA - 1.2); this.scene.add(this.mist);
    // Crows.
    const cg = new THREE.BufferGeometry(), cv = [0, 0, .62, .09, 0, .28, -.09, 0, .28, .09, 0, .28, .07, 0, -.35, -.09, 0, .28, -.09, 0, .28, .07, 0, -.35, -.07, 0, -.35, -.07, 0, -.35, .07, 0, -.35, .2, 0, -.72, -.07, 0, -.35, .2, 0, -.72, -.2, 0, -.72]; for (const s of [1, -1]) cv.push(s * .07, 0, .26, s * .62, 0, .36, s * .07, 0, -.16, s * .62, 0, .36, s * .60, 0, -.10, s * .07, 0, -.16, s * .62, 0, .36, s * 1.35, 0, -.16, s * .60, 0, -.10); cg.setAttribute('position', new THREE.Float32BufferAttribute(cv, 3));
    this.crows = new THREE.InstancedMesh(cg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: U.uTime }, vertexShader: 'uniform float uTime;void main(){vec3 p=position;float id=float(gl_InstanceID);float q=abs(p.x),w=uTime*(5.5+mod(id,3.))+id*2.;float g=smoothstep(-.3,.4,sin(uTime*.5+id*1.7));p.y+=(q*sin(w)*.55+max(q-.6,0.)*sin(w-.9)*.6)*g+q*.16;p*=.8;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(p,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.02,.018,.018,1.);}' }), 14); this.crows.frustumCulled = false; this.scene.add(this.crows);
  }
  fire() {
    // A ring of flame cards that rises when the field catches.
    const n = 150, g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, .5, 0), a = [], r = mulberry(5); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv);
    for (let i = 0; i < n; i++) { const t = (i + r() * .7) / n * Math.PI * 2, R = ARENA + .4 + r() * 3.2; a.push(Math.cos(t) * R, Math.sin(t) * R, 1.7 + r() * 2.3, r() * 20); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = n;
    this.fireMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uAmt: { value: 0 } },
      vertexShader: `attribute vec4 iA;varying vec2 vU;varying float vS;void main(){vU=uv;vS=iA.w;vec3 c=vec3(iA.x,-.25,iA.y);vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);r=normalize(vec3(r.x,0.,r.z));vec3 p=c+r*position.x*iA.z*1.3+vec3(0,1,0)*position.y*iA.z*1.5;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 vU;varying float vS;uniform float uTime,uAmt;${GLSL_NOISE}void main(){vec2 u=vU;float n=fbm(vec3(u.x*2.6,u.y*2.-uTime*1.9,vS+uTime*.3));float s=1.-abs(u.x-.5+(n-.45)*.5*u.y)*2.*(1.+u.y*1.4);float f=s-u.y*1.15+n*.9-.32;float k=smoothstep(.0,.42,f)*uAmt*smoothstep(0.,.06,u.y+.03);gl_FragColor=vec4(mix(vec3(1.6,.22,.02),vec3(3.2,1.7,.5),smoothstep(.2,.75,f))*k,1.);}` });
    this.flames = new THREE.Mesh(g, this.fireMat); this.flames.frustumCulled = false; this.flames.visible = false; this.scene.add(this.flames);
  }
  reset() { this.phaseT = this.phase = 0; this.apply(0); U.uFlash.value = 0; this.chunks.length = 0; this.chunkMesh.count = 0; for (const s of this.stones) { s.broken = false; s.m.visible = true; s.stump.visible = false; } }
  setPhase(v) { this.phaseT = v; }
  flash(v = 1) { U.uFlash.value = Math.max(U.uFlash.value, v); }
  apply(p) {
    U.uPhase.value = p; this.scene.fog.color.copy(this.fogA).lerp(this.fogB, p); U.uSunCol.value.copy(this.sunA).lerp(this.sunB, p); this.scene.fog.density = lerp(.0118, .0135, p);
    this.sun.color.setRGB(lerp(1, 1, p), lerp(.80, .34, p), lerp(.56, .20, p)); this.sun.intensity = lerp(4.6, 3.4, p);
    this.hemi.color.setRGB(lerp(.66, .50, p), lerp(.72, .22, p), lerp(.78, .20, p)); this.hemi.groundColor.setRGB(lerp(.34, .40, p), lerp(.27, .10, p), lerp(.17, .04, p)); this.hemi.intensity = lerp(1.15, 1.25, p);
    this.fill.color.setRGB(lerp(.70, .62, p), lerp(.78, .40, p), lerp(.86, .42, p)); this.fill.intensity = lerp(1.25, 1.15, p);
    this.scene.environment = p > .5 ? this.envB : this.envA; this.scene.environmentIntensity = p > .5 ? 1.1 : .75;
    U.uBurn.value = lerp(80, ARENA - 2.5, smooth(0, .8, p)); this.fireMat.uniforms.uAmt.value = smooth(.3, 1, p); this.flames.visible = p > .3;
  }
  // View-independent part, safe to run without a renderer.
  update(dt, focus) {
    U.uTime.value += dt; if (this.phase !== this.phaseT) { this.phase += clamp(this.phaseT - this.phase, -dt * .55, dt * .55); this.apply(this.phase); }
    U.uFlash.value = damp(U.uFlash.value, 0, 7, dt);
    const s = U.uSunDir.value; this.sun.position.set(focus.x + s.x * 60, 34, focus.z + s.z * 60); this.sun.target.position.set(focus.x, 0, focus.z);
    if (this.chunks.length) {
      const M = new THREE.Matrix4(), e = new THREE.Quaternion(); this.chunkMesh.count = Math.min(72, this.chunks.length);
      this.chunks.forEach((c, i) => {
        if (i >= 72) return; if (!c.rest) { c.v.y -= 22 * dt; c.p.addScaledVector(c.v, dt); e.set(c.w.x * dt * .5, c.w.y * dt * .5, c.w.z * dt * .5, 1).normalize(); c.q.premultiply(e); const f = c.s * .45; if (c.p.y < f) { c.p.y = f; c.v.y *= -.32; c.v.x *= .62; c.v.z *= .62; c.w.multiplyScalar(.55); if (c.v.lengthSq() < .25) c.rest = true; } }
        this.chunkMesh.setMatrixAt(i, M.compose(c.p, c.q, new V3(c.s, c.s, c.s)));
      }); this.chunkMesh.instanceMatrix.needsUpdate = true;
    }
    const t = U.uTime.value, m = new THREE.Matrix4(); for (let i = 0; i < 14; i++) { const a = t * (.10 + i * .006) + i * 1.9, R = 24 + (i * 7) % 30; m.makeRotationY(-a); m.setPosition(Math.cos(a) * R + 6, 24 + (i * 5) % 14 + Math.sin(t * .4 + i) * 2, Math.sin(a) * R + 22); this.crows.setMatrixAt(i, m); } this.crows.instanceMatrix.needsUpdate = true;
  }
}
