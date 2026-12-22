// The Last Pasture. Boot, loop, rules that join the Drover and the cow, and the screens.
import * as THREE from 'three';
import { U } from './shade.js';
import { World, ARENA } from './world.js';
import { Cow } from './cow.js';
import { Player, ATTACKS } from './player.js';
import { FX } from './fx.js';
import { Cam } from './camera.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Post } from './post.js';
import { V3, clamp, lerp, damp, smooth, segSeg, setSeed } from './math.js';
const $ = id => document.getElementById(id), show = (id, v) => $(id).classList.toggle('on', v);
const QUAL = { high: { shadow: 3072, grass: 210000, blade: 1, vox: .1, shells: 22, msaa: 4, bloom: 1, rays: 1, pr: 1.75 }, medium: { shadow: 2048, grass: 95000, blade: 1.35, vox: .115, shells: 11, msaa: 2, bloom: 1, rays: 1, pr: 1.25 }, low: { shadow: 1024, grass: 34000, blade: 2, vox: .135, shells: 0, msaa: 0, bloom: 0, rays: 0, pr: 1 } };
const store = { get(k, d) { try { return localStorage.getItem('pasture.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('pasture.' + k, v); } catch { } } };

class Game {
  constructor(q) { this.q = q; this.mode = 'load'; this.stopT = 0; this.stopS = 1; this.slow = 1; this.time = 0; this.deaths = +store.get('deaths', 0) || 0; this.lockPoint = new V3(0, 4, 8); this.critPoint = new V3(); this.invert = store.get('invert', '') === '1'; this.hurtA = 0; this.grey = 0; this.black = 1; this.recent = 0; this.recentT = 0; this.lag = 1; this.plag = 1; this.hintT = 0; this.seen = {}; }
  async build(canvas, prog) {
    const tick = (p, s) => { prog(p, s); return new Promise(r => setTimeout(r, 16)); }; await tick(.05, 'Opening the gate');
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.NoToneMapping; this.scene = new THREE.Scene(); this.input = new Input(canvas); this.audio = new Audio(); this.audio.vol = +store.get('vol', .8); this.audio.mvol = +store.get('mus', .6);
    this.cam = new Cam(this); await tick(.15, 'Growing the grass'); this.world = new World(this.scene, this.r, this.q); await tick(.45, 'Raising the herd'); this.fx = new FX(this.scene, this); this.ui = this.makeUi(); this.cow = new Cow(this.scene, this, this.q); await tick(.8, 'Sharpening'); this.player = new Player(this.scene, this); this.post = new Post(this.r, this.scene, this.cam.c, this.q); this.resize(); addEventListener('resize', () => this.resize());
    this.input.onUnlock = () => { if (this.mode === 'fight' || this.mode === 'intro') this.pause(true); }; await tick(.9, 'Lighting the sky'); this.title(); this.world.update(0, this.player.pos); this.updateLock(1); this.cam.update(.016, this.input, .016); this.warm(); this.post.render(.016); await tick(1, '');
  }
  // Draw everything hidden once while loading, so nothing stutters the first time it appears.
  warm() { const off = []; this.scene.traverse(o => { if (!o.visible) { off.push(o); o.visible = true; } }); this.post.render(.016); for (const o of off) o.visible = false; }
  resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.q.pr) * (this.scale || 1); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.post.size(w, h, pr); this.cam.c.aspect = w / h; this.cam.c.updateProjectionMatrix(); }
  makeUi() {
    const g = this; let n = 0; return {
      flasks: k => { $('flasks').innerHTML = Array.from({ length: 4 }, (_, i) => `<i class="${i < k ? 'full' : ''}"></i>`).join(''); $('flaskn').textContent = k; },
      hint: k => { if (g.seen[k]) return; g.seen[k] = 1; const t = { stone: 'She is stunned. Strike her head.', tip: 'She is down. Light attack at her head for a killing blow.', slow: 'Running slowly? Leave the field and pick a lower Detail on the title screen.' }[k]; if (t) { $('hint').textContent = t; $('hint').classList.add('on'); g.hintT = 4; } }, phase: () => { } };
  }
  // ── Screens ──
  title() { this.mode = 'title'; this.world.reset(); this.fx.reset(); this.cow.reset(); this.player.reset(0, -40, 0); this.cam.lock = false; this.grey = this.hurtA = 0; this.black = 1; this.blackT = 0; const c = this.cam; c.cine = (k, dt) => { const t = k.t * .05; k.c.position.set(-9.8 + Math.sin(t) * 2.2, 1.35 + Math.sin(t * 1.4) * .3, -7.5 + Math.cos(t * .8) * 1.2); k.c.lookAt(2.6 + (innerWidth / innerHeight > 1.2 ? 4.4 : 0), 4.6, 8); k.fov = 46; }; show('title', true); show('hud', false); show('boss', false); show('end', false); show('pause', false); document.body.classList.remove('play'); this.input.enabled = false; this.audio.music('title'); this.best(); }
  best() { const b = +store.get('best', 0); $('best').textContent = b ? `Best time ${fmt(b)}. Deaths ${this.deaths}.` : this.deaths ? `Deaths ${this.deaths}.` : ''; }
  begin(quick) {
    this.audio.start(); this.input.clear(); this.input.enabled = true; document.body.classList.add('play'); show('title', false); show('end', false); show('pause', false); this.world.reset(); this.fx.reset(); this.cow.reset(); this.time = 0; this.slow = 1; this.stopT = 0; this.grey = 0; this.hurtA = 0; this.lag = this.plag = 1; this.recent = 0; this.dmgDone = 0; this.hits = 0; this.ui.flasks(4); show('hud', false); show('boss', false); $('hint').classList.remove('on'); $('crit').classList.remove('on'); this.black = 1; this.blackT = 0; this.endT = 0; this.critMode = false;
    if (quick) { this.player.reset(0, -19, 0); this.cam.cine = null; this.cam.lock = true; this.updateLock(1); this.cam.snap(0); this.fight(); this.cow.go('wake', .6); this.cow.t = 1.2; return; }
    this.mode = 'intro'; this.introT = 0; this.player.reset(0, -39, 0); this.cam.lock = false; this.audio.music(null); this.woke = false; this.cam.cine = (k) => {
      const t = this.introT, P = this.player.pos; if (t < 3.0) { k.c.position.set(1.7, 1.25, P.z - 4.2); k.c.lookAt(-.4, 2.4, P.z + 9); k.fov = 52; } else if (t < 8.0) { const u = (t - 3) / 5; k.c.position.set(3.2 - u * 1.1, .85 + u * .25, -5.6 - u * 1.0); const h = this.cow.headPos; k.c.lookAt(h.x * .7, lerp(1.6, h.y - .5, smooth(.1, .6, u)), h.z); k.fov = 50; } else { this.cam.cine = null; } };
  }
  fight() { this.mode = 'fight'; this.cam.cine = null; show('hud', true); show('boss', true); show('name', false); this.audio.music('one'); $('stats').innerHTML = ''; }
  intro(dt) {
    const p = this.player; this.introT += dt; const t = this.introT; if (t < 3) { this.input.mx = 0; this.input.my = 1; this.cam.yaw = 0; if (p.pos.z > -29) this.input.my = 0; } else this.input.mx = this.input.my = 0; this.input.sprint = false;
    if (t > 3 && p.pos.z < -20) { p.pos.set(0, 0, -20); p.root.position.copy(p.pos); p.animate(0); p.resetCape(); } if (t > 3.0 && !this.woke) { this.woke = true; this.audio.play('bellBig'); } if (t > 4.3 && this.cow.state === 'graze') { this.cow.go('wake', .4); this.cow.t = -2.2; this.audio.play('huff'); } if (t > 5.2 && !this.named) { this.named = true; show('name', true); this.audio.play('mooFar'); }
    if (this.input.take(['roll', 'light', 'confirm', 'heavy'], .3) && t > .6) this.introT = Math.max(t, 8); if (this.introT >= 8) { this.named = false; if (this.cow.state === 'graze') this.cow.go('wake', .4); this.cow.t = Math.max(this.cow.t, 1.4); p.pos.set(0, 0, -20); p.animate(0); p.resetCape(); this.cam.lock = true; this.updateLock(1); this.cam.snap(0); this.input.clear(); this.fight(); }
  }
  pause(v) { if (v && (this.mode === 'fight' || this.mode === 'intro')) { this.was = this.mode; this.mode = 'pause'; this.pausedAt = performance.now(); show('pause', true); document.body.classList.remove('play'); this.input.release(); this.input.enabled = false; this.audio.c?.suspend?.(); } else if (!v && this.mode === 'pause') { this.mode = this.was; show('pause', false); document.body.classList.add('play'); this.input.enabled = true; this.input.clear(); this.audio.c?.resume?.(); this.input.grab(); } }
  // ── Joining rules ──
  stop(d, s = .04) { this.stopT = Math.max(this.stopT, d); this.stopS = s; }
  canCrit() { const c = this.cow; if (c.state !== 'tipped' || c.critUsed || c.t < .95 || c.t > 4.1) return false; this.critPoint.copy(c.headPos); return Math.hypot(this.player.pos.x - c.headPos.x, this.player.pos.z - c.headPos.z) < 3.7; }
  startCrit() { this.cow.critUsed = true; this.cow.t = Math.min(this.cow.t, 1.9); this.critMode = true; }
  critHit() { const p = this.cow.headPos.clone(); p.y = Math.max(.7, p.y); const d = this.cow.damage(270, 0); this.note(d); this.fx.blood(p, new V3(0, 1, 0), 40, 1.6); this.audio.play('crit'); this.audio.play('mooHurt'); this.cam.shake(.8); this.stop(.22, .03); this.critMode = false; }
  aimPoint(pos, max) { let best = null, bd = max; const p = this._p ||= new V3(); for (const c of this.cow.body.caps) { if (Math.min(c.a.y, c.b.y) - c.r > 2.2) continue; for (let i = 0; i <= 4; i++) { p.lerpVectors(c.a, c.b, i / 4); if (p.y - c.r > 2.4) continue; const d = Math.hypot(p.x - pos.x, p.z - pos.z) - c.r - (c.part === 'head' ? .9 : 0); if (d < bd) { bd = d; best = p.clone(); } } } return best || (this.cam.lock ? this.lockPoint : null); }
  collide(p) {
    for (const s of this.world.stones) { const r = s.broken ? 0 : s.r + .35; if (!r) continue; const dx = p.pos.x - s.x, dz = p.pos.z - s.z, d = Math.hypot(dx, dz); if (d < r) { p.pos.x = s.x + dx / d * r; p.pos.z = s.z + dz / d * r; } }
    if (['dead', 'dying'].includes(this.cow.state) && this.cow.dis > .3) return; const q = this._q ||= new V3(), top = 1.55; for (const c of this.cow.body.caps) { if (c.part === 'horn' || Math.min(c.a.y, c.b.y) - c.r > top) continue; for (let i = 0; i <= 5; i++) { q.lerpVectors(c.a, c.b, i / 5); const dy = Math.max(0, q.y - top); if (dy >= c.r) continue; const R = Math.sqrt(c.r * c.r - dy * dy) * .9 + .26, dx = p.pos.x - q.x, dz = p.pos.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < R) { const m = Math.min(R - d, .16); p.pos.x += dx / d * m; p.pos.z += dz / d * m; } } }
  }
  strikeCow() {
    const p = this.player; if (!p.liveEdge || p.hitDone || !this.cow.vulnerable) return; const A = this._a ||= new V3(), B = this._b ||= new V3(), at = new V3(), W = { head: 5, udder: 4, neck: 3, leg: 2, body: 2, horn: 1 }; let best = null; for (const c of this.cow.body.caps) for (const f of [0, .34, .67]) { A.lerpVectors(p.bladeA, p.pA, f); B.lerpVectors(p.bladeB, p.pB, f); const d = segSeg(A, B, c.a, c.b, at); if (d < c.r + .16 && (!best || W[c.part] > W[best.c.part])) { best = { c, p: A.clone().lerp(B, .72).lerp(at, .5) }; } }
    if (!best) return; p.hitDone = true; const A0 = p.atk, ch = clamp(p.charge / .85), part = best.c.part, mul = { head: 1.45, neck: 1.1, udder: 1.35, leg: .95, body: 1, horn: .5 }[part], heavy = A0.dmg > 60; const st = (heavy ? 15 * (1 + ch) : 6.5) * ({ head: 1.7, udder: 1.3, leg: 1.1 }[part] || 1); const d = this.cow.damage(A0.dmg * (1 + ch * .75) * mul, st); this.note(d); const dir = new V3(p.pos.x - best.p.x, 0, p.pos.z - best.p.z).normalize();
    if (part === 'horn') { this.fx.sparks(best.p, 22); this.audio.play('clang'); } else { this.fx.blood(best.p, dir, heavy ? 20 : 11, heavy ? 1.4 : 1); this.audio.play(heavy ? 'hitBig' : 'hit'); } this.stop(A0.stop * (1 + ch * .6), .03); this.cam.shake(heavy ? .34 : .18); }
  note(d) { this.recent += d; this.recentT = 1.7; this.dmgDone = (this.dmgDone || 0) + d; }
  onPlayerHurt(h) { if (h.type === 'tick') { this.audio.play('tick'); this.hurtA = Math.max(this.hurtA, .35); return; } this.hurtA = 1; this.audio.play('hurt'); this.stop(h.heavy ? .13 : .07, .04); this.cam.shake(h.heavy ? 1 : .6); this.fx.blood(this.player.segHi.clone(), new V3(h.dx || 0, 0, h.dz || 0).normalize(), 9); this.hits = (this.hits || 0) + 1; }
  onPlayerDead() { if (this.mode !== 'fight') return; this.mode = 'dead'; this.endT = 0; this.deaths++; store.set('deaths', this.deaths); this.slow = .35; this.audio.music('lose'); }
  onCowDead() { this.mode = 'win'; this.endT = 0; this.slow = .22; this.stop(.3, .02); this.audio.play('mooDie'); this.audio.play('crit'); this.audio.music('win'); const b = +store.get('best', 0); this.newBest = !b || this.time < b; if (this.newBest) store.set('best', this.time.toFixed(2)); this.fx.reset(); this.player.inv = 99; }
  onPhase2() { this.cam.shake(.6); }
  updateLock(dt) { const c = this.cow, p = this.player.pos, L = this._L ||= new V3(); L.set(0, 0, 0); let w = 0; for (const [q, k] of [[c.headPos, 1.2], [c.chestPos, 1], [c.rumpPos, 1]]) { const f = k / (Math.hypot(q.x - p.x, q.z - p.z) ** 2.5 + 2); L.addScaledVector(q, f); w += f; } L.divideScalar(w); L.y = clamp(L.y, 1, 4.6); if (dt >= 1) this.lockPoint.copy(L); else this.lockPoint.lerp(L, 1 - Math.exp(-6 * dt)); }
  // One small step of the fight. The scripted tests call this directly.
  sim(dt) { this.player.update(dt, this.input); this.cow.update(dt); this.strikeCow(); this.fx.step(dt); this.updateLock(dt); }
  step(real) {
    const inp = this.input; inp.poll(real, real); if (inp.take(['pause'], .2)) return this.pause(true); if (this.mode === 'intro') this.intro(real); if (inp.take(['lock'], .2)) { this.cam.lock = !this.cam.lock; this.audio.play('ui'); }
    let s = this.slow; if (this.stopT > 0) { this.stopT -= real; s *= this.stopS; } const dt = real * s, n = Math.max(1, Math.ceil(dt / (1 / 100))); if (['dead', 'win'].includes(this.mode)) { inp.clear(); inp.mx *= this.mode === 'win' ? 1 : 0; inp.my *= this.mode === 'win' ? 1 : 0; } for (let i = 0; i < n; i++) this.sim(dt / n); if (this.mode === 'fight') this.time += dt; this.after(dt, real);
  }
  after(dt, real) {
    if (this.mode === 'dead') { this.endT += real; this.slow = damp(this.slow, 1, .9, real); this.grey = damp(this.grey, .9, 1, real); if (this.endT > 1.5 && !this.shown) this.end(false); } if (this.mode === 'win') { this.endT += real; this.slow = this.endT < 1.3 ? .22 : damp(this.slow, 1, 2, real); if (this.endT > 4.6 && !this.shown) this.end(true); }
    this.lastDt = dt; }
  end(win) { this.shown = true; this.input.enabled = false; this.input.release(); document.body.classList.remove('play'); this.hintT = 0; $('hint').classList.remove('on'); $('end').className = 'screen ' + (win ? 'win' : 'lose'); $('endt').textContent = win ? 'The bell is silent' : 'Put out to pasture'; $('ends').textContent = win ? `Moorwen fell in ${fmt(this.time)}${this.newBest ? ', your best yet' : ''}. Hits taken: ${this.hits || 0}.` : `She had ${Math.ceil(this.cow.hp / this.cow.maxHp * 100)}% left. ${tip(this.cow.phase, this.deaths)}`; $('again').textContent = win ? 'Fight her again' : 'Rise again'; show('end', true); show('boss', false); if (win) this.audio.play('bellBig'); }
  retry() { this.shown = false; this.hits = 0; this.begin(true); }
  frame(now) {
    const real = clamp((now - (this.prev || now)) / 1000, 0, .1); this.prev = now; if (this.mode === 'pause') { this.input.poll(0, 0); if (this.input.take(['pause'], 9) && performance.now() - this.pausedAt > 350) this.pause(false); return; }
    let dt = real; if (this.mode === 'title') { this.cow.update(real); this.updateLock(real); this.lastDt = real; } else { if (this.shown && this.input.device === 'pad' && this.input.take(['confirm'], .2)) this.retry(); this.step(Math.min(real, .05)); dt = this.lastDt || 0; }
    this.draw(dt, real); this.adapt(real);
  }
  // If a machine struggles, drop resolution before anything else.
  adapt(real) { if (!real || real > .09 || document.hidden) return; this.avg = lerp(this.avg || real, real, .03); this.ad = (this.ad || 0) + real; if (this.ad > 3) { this.ad = 0; const s = this.scale || 1; if (this.avg > 1 / 42 && s > .55) { this.scale = Math.max(.55, s * .85); this.resize(); } else if (this.avg > 1 / 30 && s <= .56 && this.qn !== 'low') this.ui.hint('slow'); } }
  draw(dt, real) {
    const c = this.cow, p = this.player, mid = this._m ||= new V3(); this.cam.update(Math.max(dt, real * .25), this.input, real); mid.set((p.pos.x + c.pos.x) / 2, 0, (p.pos.z + c.pos.z) / 2); if (this.mode === 'title') mid.copy(c.pos); this.world.update(dt, mid); this.fx.update(dt); p.updateCape(dt); p.writeCape(); U.uPlayer.value.set(p.pos.x, p.pos.y + p.airY + 1.05, p.pos.z); if (this.mode === 'title' || this.cam.cine) U.uPlayer.value.copy(this.cam.c.position).add(new V3(0, -50, 0)); U.uTram.value[6].set(p.pos.x, p.pos.z, .7, p.airY > .3 ? 0 : .8); p.lamp.intensity = lerp(1.2, 3.2, U.uPhase.value);
    this.hurtA = damp(this.hurtA, p.hp < 26 && !p.dead ? .30 + Math.sin(this.cam.t * 5) * .08 : 0, 4, real); this.black = damp(this.black, this.blackT || 0, 3.2, real); const u = this.post.fin.uniforms; u.uHurt.value = this.hurtA; u.uGrey.value = this.grey; u.uBlack.value = this.black; this.post.render(real); this.hud(real);
  }
  hud(real) {
    if (this.mode === 'title') return; const p = this.player, c = this.cow, ph = p.hp / 100, ch = c.hp / c.maxHp; this.plag = this.plag < ph ? ph : damp(this.plag, ph, p.lastHurt > .5 ? 5 : 0, real); this.recentT -= real; if (this.recentT <= 0) { this.recent = 0; this.lag = damp(this.lag, ch, 5, real); } this.lag = Math.max(this.lag, ch);
    const w = (id, v) => { $(id).style.transform = `scaleX(${clamp(v)})`; }; w('hp', ph); w('hpl', this.plag); w('st', p.stam / 100); w('bh', ch); w('bl', this.lag); $('dmg').textContent = this.recent > 0 ? Math.round(this.recent) : ''; $('st').parentNode.classList.toggle('low', p.exhausted || p.stam <= 0); $('crit').classList.toggle('on', this.mode === 'fight' && this.canCrit() && p.state !== 'attack'); if (this.hintT > 0 && (this.hintT -= real) <= 0) $('hint').classList.remove('on');
    const dot = $('lock'); if (this.cam.lock && this.mode === 'fight' && !this.cam.cine) { const v = this._v ||= new V3(); v.copy(this.lockPoint).project(this.cam.c); dot.style.display = v.z < 1 ? 'block' : 'none'; dot.style.transform = `translate(${(v.x * .5 + .5) * innerWidth}px,${(-v.y * .5 + .5) * innerHeight}px)`; } else dot.style.display = 'none';
  }
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const TIPS = [['When she raises a hoof, it stops following you just before it falls. Roll then.', 'Roll through the ring on the ground, not away from it.', 'Stand in front of a stone when she paws the earth, then get out of the way.', 'Do not linger beneath her. When she lifts herself up, leave.', 'After she rears and slams, her head stays low. That is your moment.', 'Heavy blows wear down her balance. Enough of them will tip her over.'], ['Three calls make three rings. Roll once for each.', 'When the bell tolls, keep moving and do not run straight.', 'The second charge follows the first. Save some stamina.', 'Her milk burns for a few seconds. Fight on clean ground.', 'Her horns sweep back the other way more often now.']], tip = (p, n) => TIPS[p - 1][n % TIPS[p - 1].length];

// First visit: strong graphics cards start on High, everything else lower. The player's own choice is remembered.
function guessQuality() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), x = gl.getExtension('WEBGL_debug_renderer_info'), n = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|basic render|mali|adreno|powervr/i.test(n)) return 'low'; if (/RTX|GTX 1[0-9]|RX ?[5-9]\d{3}|\bArc\b.*[AB]\d{3}|Apple M\d/i.test(n)) return 'high'; return 'medium';
  } catch { return 'medium'; }
}
async function boot() {
  const touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches; if (touch) $('note').textContent = 'This fight needs a keyboard and mouse, or a gamepad.'; const qn = store.get('quality', touch ? 'low' : guessQuality()), g = window.game = new Game(QUAL[qn] || QUAL.high); g.qn = qn;
  for (const b of document.querySelectorAll('[data-q]')) { b.setAttribute('aria-pressed', b.dataset.q === qn); b.onclick = () => { if (b.dataset.q === qn) return; store.set('quality', b.dataset.q); location.reload(); }; }
  try { await g.build($('c'), (p, s) => { $('bar').style.transform = `scaleX(${p})`; if (s) $('stage').textContent = s; }); } catch (e) { console.error(e); $('stage').textContent = 'The pasture could not be drawn. This needs a browser with WebGL 2 turned on.'; $('loadbar').style.display = 'none'; return; }
  show('load', false); $('start').disabled = false; $('start').textContent = 'Enter the pasture'; const go = () => { g.audio.start(); g.audio.play('ui'); g.input.grab(); g.begin(false); }; $('start').onclick = go; $('again').onclick = () => { g.input.grab(); g.retry(); }; $('home').onclick = () => { g.shown = false; g.input.release(); g.title(); }; $('resume').onclick = () => g.pause(false); $('quit').onclick = () => { g.audio.c?.resume?.(); g.mode = 'x'; g.shown = false; g.title(); };
  const sl = (id, v, f) => { $(id).value = v; $(id).oninput = () => f(+$(id).value); }; sl('vol', g.audio.vol, v => { g.audio.setVol(v); store.set('vol', v); }); sl('mus', g.audio.mvol, v => { g.audio.setMus(v); store.set('mus', v); }); g.input.sens = +store.get('sens', 1) || 1; sl('sens', g.input.sens, v => { g.input.sens = v; store.set('sens', v); }); $('inv').checked = g.invert; $('inv').onchange = () => { g.invert = $('inv').checked; store.set('invert', g.invert ? 1 : 0); };
  g.input.any = k => { if (g.mode === 'title' && (k === 'Enter' || k === 'pad') && document.activeElement?.tagName !== 'BUTTON') go(); if (g.shown && (k === 'Enter' || k === 'Space' || k === 'KeyE')) { g.input.grab(); g.retry(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) g.pause(true); }); if (window.__noloop) { window.ready = true; return; } const loop = t => { requestAnimationFrame(loop); g.frame(t); }; requestAnimationFrame(loop); window.ready = true;
}
window.THREE = THREE; window.setSeed = setSeed; window.ATTACKS = ATTACKS; boot();
