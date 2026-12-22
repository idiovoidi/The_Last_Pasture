// Turns a list of rounded shapes into one smooth skin (naive surface nets), with bone weights.
import * as THREE from 'three';
import { clamp } from './math.js';
// prim: {a:[x,y,z], b:[x,y,z], ra, rb, k, sx, bone, fur, skin}  k<0 carves instead of adding
function dPrim(p, x, y, z) {
  const sx = p.sx || 1; x = (x - p.a[0]) / sx; y -= p.a[1]; z -= p.a[2];
  const bx = (p.b[0] - p.a[0]) / sx, by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2], bb = bx * bx + by * by + bz * bz;
  const h = bb < 1e-9 ? 0 : clamp((x * bx + y * by + z * bz) / bb);
  x -= bx * h; y -= by * h; z -= bz * h;
  return (Math.sqrt(x * x + y * y + z * z) - (p.ra + (p.rb - p.ra) * h)) * Math.min(1, sx);
}
export function evalSdf(prims, x, y, z) {
  let d = 1e9;
  for (const p of prims) {
    const e = dPrim(p, x, y, z), k = Math.abs(p.k || .3);
    if (p.cut) { const h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k * .25; }
    else { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25; }
  }
  return d;
}
export function meshSdf(prims, min, max, vox, boneNames, detail) {
  const f = detail ? (x, y, z) => evalSdf(prims, x, y, z) + detail(x, y, z) : (x, y, z) => evalSdf(prims, x, y, z);
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / vox) + 1), [nx, ny, nz] = n;
  const g = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), B = 6;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(min[0] + (i + B / 2) * vox, min[1] + (j + B / 2) * vox, min[2] + (k + B / 2) * vox);
    if (Math.abs(c) > B * vox * 1.35) { if (c < 0) for (let c3 = k; c3 < Math.min(nz, k + B); c3++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) g[id(a, b, c3)] = -1; continue; }
    for (let c3 = k; c3 < Math.min(nz, k + B); c3++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) g[id(a, b, c3)] = f(min[0] + a * vox, min[1] + b * vox, min[2] + c3 * vox);
  }
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, cx = 0, cy = 0, cz = 0, cn = 0; const v = [];
    for (let c = 0; c < 8; c++) { const q = g[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(q); if (q < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    for (let c = 0; c < 8; c++) for (const ax of [1, 2, 4]) { if (c & ax) continue; const e = c | ax; if ((v[c] < 0) === (v[e] < 0)) continue; const t = v[c] / (v[c] - v[e]); cx += (c & 1) + (ax === 1 ? t : 0); cy += ((c >> 1) & 1) + (ax === 2 ? t : 0); cz += (c >> 2) + (ax === 4 ? t : 0); cn++; }
    vi[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + cx / cn) * vox, min[1] + (j + cy / cn) * vox, min[2] + (k + cz / cn) * vox);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== (g[id(i + 1, j, k)] < 0)) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
    if (s !== (g[id(i, j + 1, k)] < 0)) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
    if (s !== (g[id(i, j, k + 1)] < 0)) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), info = new Float32Array(N * 3), e = vox * .5;
  const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), names = boneNames || [];
  for (let v = 0; v < N; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], a, b, c, l;
    for (let it = 0; it < 2; it++) {
      a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); c = f(x, y, z + e) - f(x, y, z - e);
      l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
      if (it === 0) { const d = f(x, y, z); x -= a * d * .8; y -= b * d * .8; z -= c * d * .8; }
    }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3] = a; nor[v * 3 + 1] = b; nor[v * 3 + 2] = c;
    let ao = 0; for (const s of [.25, .6, 1.2]) ao += clamp(f(x + a * s, y + b * s, z + c * s) / s); info[v * 3 + 2] = ao / 3;
    if (!names.length) continue;
    const per = {}; let fur = 0, skin = 0, ws = 0;
    for (const p of prims) { if (p.cut) continue; const d = dPrim(p, x, y, z), w = Math.exp(-Math.max(d, -.3) * 7); fur += w * (p.fur ?? .2); skin += w * (p.skin || 0); ws += w; if (per[p.bone] === undefined || d < per[p.bone]) per[p.bone] = d; }
    info[v * 3] = fur / ws; info[v * 3 + 1] = skin / ws;
    const top = Object.entries(per).map(([n, d]) => [names.indexOf(n), Math.exp(-Math.max(d, -.6) * 5)]).sort((p, q) => q[1] - p[1]).slice(0, 4);
    const sum = top.reduce((q, t) => q + t[1], 0); top.forEach((t, i) => { si[v * 4 + i] = t[0]; sw[v * 4 + i] = t[1] / sum; });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('info', new THREE.BufferAttribute(info, 3)); geo.setIndex(idx);
  if (names.length) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
  return geo;
}
// A tube that tapers along a list of points: horns, ribs, tail bones.
export function taperTube(points, radii, seg = 24, rad = 10, squash = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const fr = curve.computeFrenetFrames(seg, false), pos = [], idx = [], uv = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPoint(t), q = t * (radii.length - 1), a = Math.min(radii.length - 2, Math.floor(q)), r = radii[a] + (radii[a + 1] - radii[a]) * (q - a);
    for (let j = 0; j <= rad; j++) { const th = j / rad * Math.PI * 2, N = fr.normals[i], Bn = fr.binormals[i], c = Math.cos(th) * r, s = Math.sin(th) * r * squash; pos.push(p.x + N.x * c + Bn.x * s, p.y + N.y * c + Bn.y * s, p.z + N.z * c + Bn.z * s); uv.push(j / rad, t); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
