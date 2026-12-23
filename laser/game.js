'use strict';
/* ───────── utilidades y guardado ───────── */
const $ = q => document.querySelector(q);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const DEG = Math.PI / 180;
const SAVE_KEY = 'duelo-laser-1';
const S = Object.assign({
  name: '', coins: 120, owned: ['chispa', 'tizon'], load: ['chispa', 'tizon'], parts: {}, eq: {}, paints: ['fab', 'crema'], paint: {},
  tracers: ['cian'], tracer: 'cian', gear: {}, gearOn: [], xp: 0, claimed: 0, wins: 0, matches: 0, drops: 1, spin: '', runs: [],
  set: { snd: 1, flash: 1, vib: 1, sens: 1 }, seen: 0,
}, (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })());
if (!S.paints.includes('fab')) S.paints.unshift('fab');
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch {} }

function statsOf(id, base) {
  const w = ARMA[id], o = { ...w, zoom: w.zoom || 1.35 };
  if (!base) for (const sl of RANURAS) {
    const i = S.eq[id]?.[sl.id]; if (i == null) continue;
    const e = sl.op[i].e;
    for (const k in e) if (k === 'zoom') o.zoom = e.zoom; else if (k === 'sil') o.sil = 1; else o[k] *= e[k];
    o.m = Math.max(1, Math.round(o.m));
  }
  return o;
}

/* ───────── sonido y vibración ───────── */
let AC;
function audioOn() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch {} }
let bus;
function out() { // compresor + eco corto de sala
  if (bus) return bus; bus = AC.createGain(); const c = AC.createDynamicsCompressor(), v = AC.createConvolver(), w = AC.createGain(), b = AC.createBuffer(2, AC.sampleRate * .9, AC.sampleRate);
  for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.4); }
  c.threshold.value = -16; c.ratio.value = 5; v.buffer = b; w.gain.value = .2; bus.connect(c); bus.connect(v).connect(w).connect(c); c.connect(AC.destination); return bus;
}
function tone(f0, f1, t, type = 'square', v = .12, when = 0) {
  if (!AC || !S.set.snd) return;
  const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + t); o.connect(g).connect(out()); o.start(n); o.stop(n + t);
}
let nbuf;
function noise(t, v = .2, fr = 900, type = 'lowpass', to = fr, when = 0) {
  if (!AC || !S.set.snd) return;
  if (!nbuf) { nbuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(), n = AC.currentTime + when;
  s.buffer = nbuf; f.type = type; f.Q.value = 1.1; f.frequency.setValueAtTime(fr, n); f.frequency.exponentialRampToValueAtTime(Math.max(40, to), n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + t);
  s.connect(f).connect(g).connect(out()); s.start(n, Math.random() * .4); s.stop(n + t);
}
const SFX = {
  shot(w) { const v = w.sil ? .35 : 1, j = rnd(.94, 1.06), big = Math.min(1, w.d / 90);
    noise(.03, .3 * v, 5200, 'highpass'); noise(.09 + big * .2, .34 * v, 2600 - big * 1500, 'lowpass', 260); tone((1900 - w.d * 11) * j, 130, .09 + big * .13, 'sawtooth', .085 * v); tone((2500 - w.d * 14) * j, 300, .05, 'square', .035 * v); tone(170 * j, 42, .1 + big * .16, 'sine', (.24 + big * .3) * v);
    if (w.c === 'escopeta') { noise(.3, .4 * v, 1500, 'lowpass', 120); tone(90, 32, .28, 'sine', .4 * v); if (w.m > 2) { noise(.05, .16, 2400, 'bandpass', 1800, .26); noise(.05, .18, 1700, 'bandpass', 2600, .39); } } if (w.blast) { noise(.8, .4, 900, 'lowpass', 90); tone(240, 36, .7, 'sawtooth', .16); } },
  hit() { tone(2100, 1500, .035, 'square', .05); noise(.03, .12, 4200, 'bandpass'); }, eye() { tone(1700, 3100, .1, 'sine', .17); tone(2550, 4200, .12, 'sine', .08); noise(.04, .14, 5000, 'highpass'); }, kill() { tone(880, 880, .07, 'triangle', .16); tone(1320, 1320, .14, 'triangle', .16, .06); },
  clang() { [820, 1370, 2210, 3050].forEach((f, i) => tone(f, f * .97, .34 - i * .05, 'triangle', .07)); noise(.08, .2, 3200, 'bandpass'); }, armor() { tone(1050, 820, .06, 'triangle', .09); noise(.025, .1, 3000, 'bandpass'); },
  boom() { noise(.9, .55, 1500, 'lowpass', 70); noise(.12, .3, 4000, 'highpass'); tone(120, 28, .6, 'sine', .5); }, hurt() { noise(.16, .34, 700, 'lowpass', 160); tone(190, 55, .22, 'sawtooth', .13); },
  out() { noise(.05, .2, 1900, 'bandpass', 900); tone(240, 170, .05, 'square', .05); }, in() { noise(.05, .26, 1300, 'bandpass', 2400); tone(170, 260, .05, 'square', .07); }, ready() { noise(.04, .22, 2800, 'bandpass'); tone(380, 900, .16, 'sine', .07, .03); },
  empty() { noise(.02, .16, 2600, 'bandpass'); }, good() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .2, 'triangle', .13, i * .09)); }, bad() { [392, 330, 262].forEach((f, i) => tone(f, f, .24, 'triangle', .13, i * .14)); },
  tick() { tone(760, 760, .08, 'triangle', .13); }, tap() { noise(.018, .1, 3200, 'bandpass'); tone(520, 640, .03, 'sine', .05); }, lock() { tone(900, 1700, 1.4, 'sine', .05); }, warp() { tone(180, 1200, .3, 'sine', .07); noise(.3, .08, 500, 'bandpass', 3400); },
};
const buzz = p => { if (S.set.vib && navigator.vibrate) try { navigator.vibrate(p); } catch {} };

/* ───────── sensores: cámara y movimiento ───────── */
const Sens = { cam: false, motion: false, stream: null, asked: false, perm: null, q: null };
const HOSTED = !!window.claude?.use;
if (HOSTED) claude.use('permissions').then(async p => { Sens.perm = p; if (p?.state) Sens.ok = (await Promise.all(['camera', 'motion'].map(k => p.state(k)))).every(x => (x?.state || x) === 'granted'); }).catch(() => {});
addEventListener('deviceorientation', e => {
  if (e.alpha == null || (e.alpha === 0 && e.beta === 0 && e.gamma === 0)) return;
  Sens.motion = true; Sens.q = e;
});
async function sensorsOn() {
  audioOn();
  const direct = () => {
    // las dos llamadas salen dentro del mismo toque: iOS lo exige
    const D = window.DeviceOrientationEvent, m = D?.requestPermission ? D.requestPermission().catch(() => 0) : Promise.resolve();
    const c = navigator.mediaDevices?.getUserMedia ? navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }) : Promise.reject(Error('sin cámara'));
    return Promise.allSettled([c, m]);
  };
  if (Sens.perm?.request && !Sens.ok) { Sens.ok = true; try { await Sens.perm.request(['camera', 'motion']); } catch {} }
  const [c] = await direct();
  if (c.status === 'fulfilled') {
    Sens.stream?.getTracks().forEach(t => t.stop());
    Sens.stream = c.value; const v = $('#cam'); v.srcObject = c.value; v.classList.add('on'); Sens.cam = true; if (Duel.on) Ojo.load(); v.play().catch(() => {});
  }
  await new Promise(r => setTimeout(r, 900));
  Sens.asked = true;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && Sens.cam) $('#cam').play().catch(() => {}); });
let wake; const keepAwake = async on => { try { if (on) wake = await navigator.wakeLock?.request('screen'); else { wake?.release(); wake = null; } } catch {} };

/* ───────── escena 3D ───────── */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const canvas = $('#gl');
const R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
const PR = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(PR); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.autoClear = false; R.info.autoReset = true;
Arte.studio(R); const lin = Arte.lin, drop = Arte.drop;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .02, 60), world = new THREE.Group(); scene.add(cam, world);
const sun = s => { const d = new THREE.DirectionalLight('#fff4e6', 1.7), e = new THREE.DirectionalLight('#ff7a55', .5); d.position.set(3, 6, 4); e.position.set(-4, -2, -3); s.add(d, e); };
sun(scene); const boomLight = new THREE.PointLight('#ffb37a', 0, 9, 2); scene.add(boomLight);
// el arma va en su propia capa: no se mete dentro de los drones ni se deforma con el zoom
const gunScene = new THREE.Scene(), gunCam = new THREE.PerspectiveCamera(48, 1, .008, 5), hand = new THREE.Group(); gunScene.add(hand); sun(gunScene); const muzLight = new THREE.PointLight('#ffffff', 0, 1.2, 2); gunScene.add(muzLight);
const flash = [0, 1].map(i => { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: i ? Arte.T.glow : Arte.T.flash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false })); f.visible = false; gunScene.add(f); return f; });
let W = 1, H = 1, fov = 60;
function size() {
  W = innerWidth; H = innerHeight; R.setPixelRatio(PR); R.setSize(W, H, false);
  cam.aspect = showCam.aspect = gunCam.aspect = W / H; fov = W > H ? 42 : 62; { const v = $('#cam'); if (Sens.cam && v.videoWidth) fov = 2 * Math.atan(H / 2 / (Ojo.focal(v) * Math.max(W / v.videoWidth, H / v.videoHeight))) / DEG; } gunCam.fov = W > H ? 44 : 62; [cam, showCam, gunCam].forEach(c => c.updateProjectionMatrix());
}
// pantallita de munición que lleva cada arma
const ammoCv = document.createElement('canvas'); ammoCv.width = 108; ammoCv.height = 68; const ammoTex = new THREE.CanvasTexture(ammoCv);
function drawAmmo(n, m, c, rel) { const g = ammoCv.getContext('2d'); g.fillStyle = '#050607'; g.fillRect(0, 0, 108, 68); g.fillStyle = n <= m * .25 ? '#ff4a30' : c; g.font = '800 46px "Saira Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(rel ? '– –' : n, 54, 30); g.fillRect(8, 56, 92 * n / m, 6); ammoTex.needsUpdate = true; }

/* arena virtual, para cuando no hay cámara */
const room = new THREE.Group();
{
  const k = new Arte.Kit(), m = Arte.mats, red = m.light('#ff3a22'), cy = m.light('#39e4ff');
  const floor = Arte.tex(Arte.cv(512, 512, g => { g.fillStyle = '#17110f'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 20 + ((x * 7 + y * 13) % 5) * 3; g.fillStyle = `rgb(${v + 8},${v + 2},${v})`; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122); } g.strokeStyle = '#7d2417'; g.lineWidth = 3; g.strokeRect(1, 1, 510, 510); }), 1); floor.repeat.set(9, 9); floor.encoding = THREE.sRGBEncoding;
  const f = new THREE.Mesh(new THREE.CircleGeometry(13, 60), new THREE.MeshPhysicalMaterial({ map: floor, envMap: Arte.env, envMapIntensity: .7, metalness: .55, roughness: .32 })); f.rotation.x = -Math.PI / 2; f.position.y = -1.5; room.add(f);
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 12, 48, 1, true), new THREE.MeshBasicMaterial({ side: 1, toneMapped: false, map: Arte.srgb(Arte.cv(64, 256, g => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#0d0807'); q.addColorStop(.45, '#241110'); q.addColorStop(.68, '#5a1c12'); q.addColorStop(.74, '#9b2c18'); q.addColorStop(.76, '#1a0f0d'); q.addColorStop(1, '#0d0807'); g.fillStyle = q; g.fillRect(0, 0, 64, 256); })) })); sky.position.y = 3; room.add(sky);
  for (let i = 0; i < 14; i++) { const a = (i + .5) * TAU / 14, x = Math.sin(a), z = -Math.cos(a), q = 9.6; k.box(m.dark(), 1, 5.6, .8, x * q, 1.2, z * q, 0, -a, 0, .1); k.box(i % 2 ? red : cy, .07, 4.4, .03, x * (q - .43), 1.3, z * (q - .43), 0, -a, 0, .005); k.box(m.gun(), 1.4, .3, 1.1, x * q, -1.35, z * q, 0, -a, 0, .06); k.box(m.gun(), 1.3, .24, 1, x * q, 3.7, z * q, 0, -a, 0, .06); }
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + .2, q = 6.8 + (i % 3) * .7, w = .9 + (i % 2) * .5; k.box(m.dark(), w, .9, .7, Math.sin(a) * q, -1.05, -Math.cos(a) * q, 0, -a + .3, 0, .07); k.box(i % 2 ? red : m.gun(), w + .02, .03, .72, Math.sin(a) * q, -1.05, -Math.cos(a) * q, 0, -a + .3, 0, .02); }
  k.add(red, new THREE.TorusGeometry(9.1, .025, 6, 90), 0, -1.48, 0, Math.PI / 2); k.add(cy, new THREE.TorusGeometry(2.2, .012, 6, 70), 0, -1.485, 0, Math.PI / 2); k.done(room);
}
scene.add(room);

/* salón del menú: piso espejado y tubos de luz */
const show = new THREE.Scene(), showCam = new THREE.PerspectiveCamera(30, 1, .1, 40); sun(show); showCam.position.set(0, .12, 3.2);
{
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshBasicMaterial({ toneMapped: false, map: Arte.srgb(Arte.cv(512, 512, g => { g.fillStyle = '#120a09'; g.fillRect(0, 0, 512, 512); const q = g.createRadialGradient(256, 236, 8, 256, 236, 220); q.addColorStop(0, '#f0402a'); q.addColorStop(.3, '#b3231a'); q.addColorStop(.62, '#4a1410'); q.addColorStop(1, 'rgba(18,10,9,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); })) })); bg.position.set(0, .4, -7); show.add(bg);
  const k = new Arte.Kit(), m = Arte.mats; for (let i = -4; i <= 4; i++) { if (!i) continue; k.box(m.dark(), .3, 9, .3, i * 1.25, 2, -5.4, 0, 0, 0, .03); k.box(m.light(i % 2 ? '#ff5a3a' : '#ffd9c4'), .035, 7, .02, i * 1.25, 2.2, -5.23, 0, 0, 0, .004); } k.done(show);
}
const showFloor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: lin('#160c0b'), transparent: true, opacity: .8 })); showFloor.rotation.x = -Math.PI / 2; show.add(showFloor);
$('#cam').addEventListener('resize', size); $('#cam').addEventListener('loadedmetadata', size); addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250)); size();

const TV = () => TRAZAS.find(t => t.id === S.tracer).v, paintOf = id => { const p = S.paint[id]; return (p && p !== 'fab' && PINTURAS.find(x => x.id === p).v) || ARMA[id].col; };
const buildGun = (id, live) => Arte.arma(id, { pintura: paintOf(id), traza: TV(), eq: S.eq[id] || {}, nombre: ARMA[id].n.toUpperCase(), zoom: statsOf(id).zoom, pantalla: live ? ammoTex : null });
// miniaturas para los menús, sacadas con el mismo motor
const thumbs = new Map();
function thumb(key, make, ang = 1.98, w = 420, h = 200) {
  if (thumbs.has(key)) return thumbs.get(key); const s = new THREE.Scene(), g = new THREE.Group(), o = make(), b = new THREE.Box3().setFromObject(o), c = b.getCenter(V(0, 0, 0)), q = b.getSize(V(0, 0, 0)); sun(s); o.position.sub(c); g.add(o); g.rotation.set(.16, ang, 0); s.add(g);
  const side = Math.abs(Math.sin(ang)), ww = q.z * side + q.x * (1 - side * .8), ca = new THREE.PerspectiveCamera(16, w / h, .1, 30); ca.position.z = Math.max(ww / (w / h), q.y) * .56 / Math.tan(8 * DEG) + Math.max(q.x, q.z) * .3; R.setPixelRatio(1); R.setSize(w, h, false); R.setClearColor('#000', 0); R.clear(); R.render(s, ca);
  const u = Arte.cv(w, h, x => x.drawImage(canvas, 0, 0, w, h)).toDataURL('image/png'); drop(g); size(); thumbs.set(key, u); return u;
}
const gunThumb = id => thumb('a' + id + paintOf(id) + S.tracer + JSON.stringify(S.eq[id] || {}), () => buildGun(id)), droneThumb = id => thumb('d' + id, () => Arte.drone(DRONES[id] || JEFES.find(j => j.id === id), id, !DRONES[id]), .5, 300, 240);

/* ── partículas ── */
const Fx = {
  n: 0, a: Array.from({ length: 260 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; scene.add(m); return { m, t: 0 }; }), chunks: [],
  put(tex, c, p, o) { const e = this.a[this.n = (this.n + 1) % this.a.length], m = e.m.material; m.map = Arte.T[tex]; m.color.copy(typeof c === 'string' ? lin(c) : c); m.blending = o.mix ? THREE.NormalBlending : THREE.AdditiveBlending; m.rotation = o.rot ?? Math.random() * TAU; e.m.position.copy(p); e.t = e.T = o.t; e.v = o.v || null; e.g = o.g || 0; e.s0 = o.s; e.s1 = o.s1 ?? o.s; e.o = o.o ?? 1; e.sp = o.sp || 0; e.wait = o.wait || 0; e.m.visible = false; return e; },
  step(dt) {
    for (const e of this.a) { if (e.t <= 0) continue; if (e.wait > 0) { e.wait -= dt; continue; } e.t -= dt; if (e.t <= 0) { e.m.visible = false; continue; } const q = 1 - e.t / e.T, k = 1 - (1 - q) * (1 - q); e.m.visible = true; e.m.scale.setScalar(e.s0 + (e.s1 - e.s0) * k); e.m.material.opacity = e.o * (1 - q); e.m.material.rotation += e.sp * dt; if (e.v) { e.v.y -= e.g * dt; e.m.position.addScaledVector(e.v, dt); } }
    for (const c of this.chunks) { c.t -= dt; c.v.y -= 6 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; c.m.rotation.z += c.w.z * dt; if (c.m.position.y < -1.45) { c.m.position.y = -1.45; c.v.y *= -.35; c.v.x *= .6; c.v.z *= .6; } if (c.t < .3) c.m.scale.multiplyScalar(Math.max(0, 1 - dt * 6)); if (c.smoke && Math.random() < dt * 14) this.put('smoke', '#4a4340', c.m.position, { t: .7, s: .08, s1: .34, o: .4, mix: 1 }); if (c.t <= 0) drop(c.m); } this.chunks = this.chunks.filter(c => c.t > 0);
    boomLight.intensity *= Math.exp(-dt * 9);
  },
  dir: k => V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(k),
  throw(m, from, k) { m.updateWorldMatrix(true, false); const p = m.getWorldPosition(V(0, 0, 0)), q = m.getWorldQuaternion(new THREE.Quaternion()), s = m.getWorldScale(V(1, 1, 1)); m.parent.remove(m); m.position.copy(p); m.quaternion.copy(q); m.scale.copy(s); world.add(m); this.chunks.push({ m, t: rnd(1, 1.7), v: p.clone().sub(from).normalize().multiplyScalar(k).add(this.dir(k * .5)).add(V(0, 1.4, 0)), w: this.dir(11), smoke: Math.random() < .5 }); },
  spark(p, c, n, k) { for (let i = 0; i < n; i++) this.put('glow', i % 3 ? c : '#ffffff', p, { t: rnd(.22, .6), s: rnd(.03, .09), s1: .005, v: this.dir(rnd(.4, 1) * k).add(V(0, k * .2, 0)), g: 5 }); },
  impact(p, c, k = 1) { this.put('flash', '#ffffff', p, { t: .09, s: .3 * k, s1: .5 * k }); this.put('glow', c, p, { t: .2, s: .55 * k, s1: .2 * k, o: .9 }); this.spark(p, c, 5 * k | 0, 1.9); },
  boom(p, c, s) {
    boomLight.position.copy(p).multiplyScalar(.85); boomLight.intensity = 9 * s; this.put('flash', '#fff6e0', p, { t: .16, s: 1.1 * s, s1: 2 * s }); this.put('glow', '#ffb45a', p, { t: .42, s: 2.2 * s, s1: 1.1 * s }); this.put('ring', c, p, { t: .42, s: .3 * s, s1: 2.7 * s, o: .8, rot: 0 });
    for (let i = 0; i < 9; i++) this.put('smoke', pick(['#ff9a3a', '#ff5a1f', '#ffd27a']), p.clone().add(this.dir(.12 * s)), { t: rnd(.28, .5), s: .3 * s, s1: rnd(.7, 1.1) * s, v: this.dir(.8 * s), sp: rnd(-2, 2), o: 1 });
    for (let i = 0; i < 7; i++) this.put('smoke', '#39322f', p.clone().add(this.dir(.18 * s)), { t: rnd(.8, 1.4), s: .4 * s, s1: rnd(1, 1.5) * s, v: this.dir(.35 * s).add(V(0, .35, 0)), sp: rnd(-1, 1), o: .55, mix: 1, wait: .1 }); this.spark(p, '#ffb04a', 18, 3.4 * s);
  },
  clear() { this.a.forEach(e => { e.t = 0; e.m.visible = false; }); this.chunks.forEach(c => drop(c.m)); this.chunks = []; boomLight.intensity = 0; },
};

/* ───────── orientación ───────── */
const YUP = V(0, 1, 0), ZAX = V(0, 0, 1);
const qX = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), eul = new THREE.Euler(), raw = new THREE.Quaternion(), qz = new THREE.Quaternion(), qOff = new THREE.Quaternion();
let dragYaw = 0, dragPitch = 0;
const dirOf = (yaw, p, d = 1) => V(Math.sin(yaw) * Math.cos(p) * d, Math.sin(p) * d, -Math.cos(yaw) * Math.cos(p) * d);
const yawOf = v => Math.atan2(v.x, -v.z), pitOf = v => Math.asin(clamp(v.y / (v.length() || 1), -1, 1));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function readPose() {
  if (Sens.motion && Sens.q) {
    const e = Sens.q, o = (screen.orientation?.angle ?? window.orientation ?? 0) * DEG;
    eul.set(e.beta * DEG, e.alpha * DEG, -e.gamma * DEG, 'YXZ'); raw.setFromEuler(eul).multiply(qX).multiply(qz.setFromAxisAngle(ZAX, -o));
  } else raw.setFromEuler(eul.set(dragPitch, -dragYaw, 0, 'YXZ'));
  cam.quaternion.copy(qOff).multiply(raw);
}
function recenter() { qOff.identity(); readPose(); const f = V(0, 0, -1).applyQuaternion(raw); qOff.setFromAxisAngle(YUP, yawOf(f)); readPose(); }
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId || Sens.motion) return; const k = .0052 * S.set.sens / (G?.ads ? G.w.zoom ** .7 : 1); dragYaw += (e.clientX - drag.x) * -k; dragPitch = clamp(dragPitch + (e.clientY - drag.y) * k, -1.3, 1.3); drag.x = e.clientX; drag.y = e.clientY; });
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => { if (drag?.id === e.pointerId) drag = null; }));

/* ───────── motor de partida ───────── */
let G = null; // partida en curso
const aimDir = () => V(Math.tan(G.off.x), Math.tan(G.off.y), -1).normalize().applyQuaternion(cam.quaternion);
function startGame(mode, opt = {}) {
  endGame();
  G = { mode, t: 0, hp: HP_MAX, max: HP_MAX, slot: 0, off: { x: 0, y: 0 }, ads: false, adsT: 0, fire: false, cd: 0, burst: 0, rel: 0, ammo: [], gearN: {}, cool: 0, smoke: 0, blind: 0, hurt: 0, kick: 0,
    drones: [], shots: [], fx: [], rc: { z: 0, x: 0, y: 0, r: 0 }, rv: { z: 0, x: 0, y: 0, r: 0 }, sway: { x: 0, y: 0 }, lastQ: null, up: 1, shake: 0, quiet: 0, streak: 0, streakT: 0, heat: 0, spinV: 0, pumpT: 1, fl: 0, later: [], kills: 0, coins: 0, acc: [0, 0], base: !!opt.base, paused: false, over: false, live: true, core: {}, nhit: 0, foes: [], ...opt };
  G.guns = S.load.map(id => ({ s: statsOf(id, G.base), m: buildGun(id, 1) })); G.guns.forEach(g => { g.m.visible = false; hand.add(g.m); });
  G.ammo = G.guns.map(g => g.s.m); refillGear();
  document.body.classList.add('play'); $('#ctl').style.display = ''; $('#mark').style.display = 'none'; $('#boss').style.display = 'none'; $('#pause').textContent = mode === 'duelo' ? 'Salir' : 'Pausa';
  room.visible = !Sens.cam; setSlot(0); dragPitch = 0; recenter(); drawGear(); hud(); keepAwake(true);
}
function refillGear() { G.gearN = {}; S.gearOn.forEach(id => { G.gearN[id] = S.gear[id] || 0; }); }
function endGame() {
  if (!G) return; G.guns.forEach(g => drop(g.m)); [...world.children].forEach(drop); Fx.clear(); if (G.allyM) drop(G.allyM); $('#scope').style.opacity = 0; canvas.style.transform = $('#cam').style.transform = ''; flash.forEach(f => { f.visible = false; }); $('#dirs').textContent = ''; $('#feed').textContent = ''; $('#foes').textContent = ''; $('#smoke').style.opacity = 0; $('#white').style.opacity = 0; $('#hurt').style.opacity = 0; $('#msg').style.opacity = 0;
  G = null; document.body.classList.remove('play'); keepAwake(false);
}
function setSlot(i) { G.slot = i; G.w = G.guns[i].s; G.rel = 0; G.up = 1; G.ads = false; $('#aim').className = ''; G.burst = 0; G.cd = .32; SFX.in(); G.guns.forEach((g, k) => { g.m.visible = k === i; }); $('#swap').textContent = G.guns[1 - i] ? G.guns[1 - i].s.n : '—'; if (G.ammo[i] <= 0) reload(); hud(); }
function reload() { if (!G || G.rel > 0 || G.ammo[G.slot] >= G.w.m) return; G.rel = G.w.rl; G.burst = 0; const g = G, w = G.w, sl = G.slot, on = f => () => { if (G === g && G.slot === sl && G.rel > 0) f(); }; SFX.out(); later(w.rl * .58, on(SFX.in)); later(w.rl * .84, on(SFX.ready)); hud(); }
const later = (t, f) => G && G.later.push({ t: G.t + t, f });
let msgT; function msg(t, s = '', ms = 1900) { const m = $('#msg'); m.textContent = t; if (s) { const e = document.createElement('small'); e.textContent = s; m.append(e); } m.style.opacity = 1; clearTimeout(msgT); msgT = setTimeout(() => { m.style.opacity = 0; }, ms); }

function targets() { // todo lo que se puede impactar, en ángulos
  const a = [];
  for (const d of G.drones) if (!d.dead) a.push({ d, dir: d.pos, dist: d.pos.length() });
  for (const s of G.shots) if (s.hp > 0) a.push({ s, dir: s.pos, dist: s.pos.length() });
  for (const f of G.foes) if (f.dir && f.alive) a.push({ f, dir: f.dir, dist: f.hh ? clamp(.85 / Math.tan(f.hh), 1.5, 12) : 4 });
  return a.sort((x, y) => x.dist - y.dist);
}
function test(t, dir) { // 0 no, 1 cuerpo, 2 ojo
  if (t.f && t.f.hh) { const f = t.f, dy = Math.abs(wrap(yawOf(dir) - yawOf(t.dir))) * Math.cos(pitOf(dir)), up = (pitOf(dir) - pitOf(t.dir)) / f.hh, w = Math.max(1.1 * DEG, f.hw * .92); return dy < w && Math.abs(up) < 1.02 ? (up > .68 && dy < w * .6 ? 2 : 1) : 0; }
  if (t.f) { const dy = Math.abs(wrap(yawOf(dir) - yawOf(t.dir))) * Math.cos(pitOf(dir)), dp = Math.abs(pitOf(dir) - pitOf(t.dir)); return dy < 4.6 * DEG && dp < 13 * DEG ? (pitOf(dir) - pitOf(t.dir) > 7.5 * DEG && dy < 3 * DEG ? 2 : 1) : 0; }
  const an = dir.angleTo(t.dir);
  if (t.s) return an < Math.atan((t.s.r + .1) / t.dist) ? 1 : 0;
  const r = Math.atan(t.d.t.sz * 1.15 / t.dist); return an > r ? 0 : an < r * .38 ? 2 : 1;
}
function shoot() {
  const w = G.w, i = G.slot; G.ammo[i]--; G.acc[1]++;
  const base = aimDir(), sp = w.s * DEG * (G.ads ? .28 : 1) * (G.cool > 0 ? .6 : 1), n = w.pel || 1; let any = 0; const mz = muzzlePos(), per = new Map(), fall = CAIDA[w.c];
  for (let k = 0; k < n; k++) {
    const a = rnd(0, 6.283), rr = Math.sqrt(Math.random()) * sp, d = base.clone(), side = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion);
    d.addScaledVector(side, Math.cos(a) * rr).addScaledVector(up, Math.sin(a) * rr).normalize();
    let end = 14, touched = false;
    for (const t of targets()) {
      const h = test(t, d); if (!h) continue; any = Math.max(any, h); touched = true;
      const key = t.d || t.s || t.f, o = per.get(key) || { t, dmg: 0, eye: 0 }, q = fall && !t.f ? 1 - (1 - fall[1]) * clamp((t.dist - fall[0]) / 3.2, 0, 1) : 1; o.dmg += w.d / n * q; o.eye = Math.max(o.eye, h === 2 ? 1 : 0); per.set(key, o); end = t.dist;
      if (!G.core.perfora) break;
    }
    const to = d.clone().multiplyScalar(end * (touched ? .95 : 1)); tracer(mz, to, w.blast ? .05 : .012 + Math.min(.014, w.d / n / 4200)); if (touched && k < 4) Fx.impact(to, TV(), w.d > 40 ? 1.5 : .85);
    if (w.blast && k === 0) boomAt(d, end, w.blast, w.d * .5, new Set([...per.keys()]));
  }
  per.forEach(o => hitTarget(o.t, o.dmg, o.eye)); if (!G) return;
  if (any) G.acc[0]++;
  if (G.cool <= 0) { const k = w.k * DEG * (G.ads ? .7 : 1); G.off.y = Math.min(G.off.y + k, 7 * DEG); G.off.x = clamp(G.off.x + rnd(-.5, .5) * k, -4 * DEG, 4 * DEG); }
  const p = (.5 + w.k * .55) * (G.ads ? .55 : 1); G.rv.z += .85 * p; G.rv.x += 2.7 * p; G.rv.y += rnd(-1, 1) * .9 * p; G.rv.r += rnd(-1, 1) * 1.6 * p; G.heat = Math.min(1, G.heat + .05 + w.d / 420); G.fl = 1; G.spinV = 34; if (ARMA[w.id].c === 'escopeta') G.pumpT = 0; if (w.d > 60) G.shake = Math.max(G.shake, .35);
  SFX.shot(w); buzz(w.d > 40 ? 30 : 12); if (G.ammo[i] <= 0) { G.burst = 0; reload(); } hud();
}
const CAIDA = { escopeta: [2.8, .45], pistola: [4.2, .78], subfusil: [3.6, .7] }; // [metros desde donde cae, mínimo]
function muzzlePos() { const m = G.guns[G.slot].m; m.updateWorldMatrix(true, false); const p = m.localToWorld(m.userData.muzzle.clone()), k = Math.tan(cam.fov * DEG / 2) / Math.tan(gunCam.fov * DEG / 2); p.x *= k; p.y *= k; return p.applyQuaternion(cam.quaternion); }
function hitTarget(t, dmg, eye) {
  if (t.s) { t.s.hp -= dmg; if (t.s.hp <= 0) { Fx.boom(t.s.pos.clone(), '#ffd23f', .4); SFX.eye(); } return mark(1); }
  if (t.f) { if (G.smoke > 0 || t.f.smoke) return; if (t.f.lost) { if (!t.f.said || G.t - t.f.said > 1.5) { t.f.said = G.t; feed('Tapado'); } return; } if (eye) dmg *= 1.4; hitFoe(t.f, dmg); num(t.dir.clone().multiplyScalar(t.dist), dmg, eye); return mark(eye, t.f.hp <= 0); }
  const d = t.d; if (d.dead) return; if (eye) dmg *= 2 + (G.core.ojo || 0); else if (d.pl.length && !d.shieldOn) return hitPlate(d, dmg);
  if (d.shieldOn) { dmg *= .08; SFX.armor(); }
  hurtDrone(d, dmg, eye); mark(eye, d.dead);
  if (G.core.pulso && ++G.nhit % [6, 4, 3][G.core.pulso - 1] === 0) { d.stun = 1.4; Fx.put('ring', '#39e4ff', d.pos, { t: .4, s: .2, s1: 1.4, rot: 0 }); Fx.spark(d.pos, '#39e4ff', 10, 2); }
}
function hitPlate(d, dmg) { // las placas absorben el tiro hasta que se sueltan
  const p = d.pl[d.pl.length - 1]; p.hp -= dmg; d.flash = .08; d.bar = 1.6; num(d.pos, dmg, 0, 1); SFX.armor(); mark(0);
  if (p.hp <= 0) { d.pl.pop(); SFX.clang(); Fx.spark(d.pos, '#ffd9a0', 14, 2.6); Fx.throw(p.m, V(0, 0, 0), 1.5); if (!d.pl.length) feed('Blindaje roto'); }
}
function feed(t, big) { const e = document.createElement('div'); e.textContent = t; if (big) e.className = 'big'; const f = $('#feed'); f.prepend(e); while (f.children.length > 3) f.lastChild.remove(); setTimeout(() => e.remove(), 1700); }
function hurtDrone(d, dmg, eye) {
  if (d.dead) return; d.hp -= dmg; d.flash = .1; d.bar = 1.6; d.knock = Math.min(.5, (d.knock || 0) + dmg / (d.boss ? 900 : 160)); if (d.lock) { d.lock = 0; d.cd = d.t.cd; if (d.beam) { drop(d.beam); d.beam = null; } }
  num(d.pos, dmg, eye);
  if (d.t.coins && Math.random() < .3) { G.coins += 2; }
  if (d.t.split && d.hp > 0) { const seg = Math.floor(d.hp / d.max * 3); if (seg < d.seg) { d.seg = seg; for (let i = 0; i < 2; i++) spawn('explorador', d.yaw + rnd(-.5, .5)); } }
  if (d.hp <= 0) killDrone(d);
}
function killDrone(d) {
  d.dead = true; G.kills++; let c = d.boss ? 60 + G.wave * 2 : d.t.coin; G.streak = G.streakT > 0 ? G.streak + 1 : 1; G.streakT = 2.6; if (G.streak > 1) { c += G.streak * 2; feed(['', '', 'Doble', 'Triple', 'Cuádruple'][G.streak] || `Racha de ${G.streak}`, 1); }
  if (G.mode === 'solo') { G.coins += c; feed(`+${c} ${d.boss ? d.t.n : ''}`); } const sz = d.boss ? 1.9 : .7 + d.t.sz;
  for (const f of [...d.m.userData.fans]) Fx.throw(f.parent, d.pos, 2.2); d.pl.forEach(p => Fx.throw(p.m, d.pos, 2.4)); Fx.boom(d.pos.clone(), d.t.col, sz); if (d.boss) for (let i = 1; i < 5; i++) later(i * .13, () => { Fx.boom(d.pos.clone().add(Fx.dir(.6)), d.t.col, rnd(.7, 1.2)); SFX.boom(); });
  G.shake = Math.max(G.shake, d.boss ? 1.4 : .45); SFX.boom(); SFX.kill(); buzz(d.boss ? [60, 40, 90] : 40); if (d.beam) drop(d.beam); if (d.el) d.el.remove(); drop(d.m);
  if (G.core.esquirla) for (const o of [...G.drones]) if (!o.dead && o.pos.distanceTo(d.pos) < 1.7) hurtDrone(o, 10 + 30 * G.core.esquirla, 0);
  if (d.t.twin) G.drones.forEach(o => { if (!o.dead && o.t.twin) { o.rage = 1; msg('¡El otro se enfureció!', '', 1200); } });
}
function mark(eye, kill) { eye ? SFX.eye() : SFX.hit(); const r = $('#ret'); r.className = kill ? 'hit kill' : eye ? 'hit crit' : 'hit'; clearTimeout(mark.t); mark.t = setTimeout(() => { r.className = ''; }, kill ? 260 : 110); }
function boomAt(dir, dist, deg, dmg, skip = new Set()) {
  Fx.boom(dir.clone().multiplyScalar(Math.min(dist, 5)), '#ff6a2b', 1.7); SFX.boom(); G.shake = Math.max(G.shake, .9);
  for (const t of targets()) { const o = t.d || t.s || t.f; if (skip.has(o)) continue; if (dir.angleTo(t.dir) < deg * DEG) hitTarget(t, dmg, 0); }
}
/* efectos */
const boltG = new THREE.CylinderGeometry(1, 1, 1, 7); boltG.dispose = () => {};
function tracer(a, b, w) { // proyectil que viaja más estela que se apaga
  const l = a.distanceTo(b), dir = b.clone().sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(YUP, dir), mk = (c, o) => { const m = new THREE.Mesh(boltG, new THREE.MeshBasicMaterial({ color: lin(c), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.quaternion.copy(q); world.add(m); return m; };
  const c = TV(), T = Math.max(.05, l / 62); G.fx.push({ t: T + .1, T: T + .1, k: 0, a: a.clone(), dir, l, w, L: Math.min(1.6, l * .5), trail: mk(c, .3), core: mk('#ffffff', 1), glow: mk(c, .6) });
}
function stepTracers(dt) {
  for (const f of G.fx) { f.t -= dt; f.k += dt * 62; const h = Math.min(f.l, f.k), b = Math.max(0, f.k - f.L), n = Math.max(.001, h - b), mid = f.a.clone().addScaledVector(f.dir, (h + b) / 2); for (const [m, w] of [[f.core, f.w * .5], [f.glow, f.w * 1.9]]) { m.position.copy(mid); m.scale.set(w, n, w); m.visible = b < f.l; } f.trail.position.copy(f.a).addScaledVector(f.dir, h / 2); f.trail.scale.set(f.w * .7, h, f.w * .7); f.trail.material.opacity = .32 * Math.max(0, f.t / f.T); if (f.t <= 0) [f.core, f.glow, f.trail].forEach(drop); }
  G.fx = G.fx.filter(f => f.t > 0);
}
const pv = V(0, 0, 0), inv = new THREE.Quaternion();
function project(p) { pv.copy(p).applyQuaternion(inv.copy(cam.quaternion).invert()); const back = pv.z >= -.01, t = Math.tan(cam.fov * DEG / 2), z = Math.max(.01, Math.abs(pv.z)); return { back, vx: pv.x, vy: pv.y, vz: pv.z, x: W / 2 + pv.x / z / (t * cam.aspect) * W / 2, y: H / 2 - pv.y / z / t * H / 2 }; }
function num(p, v, eye, arm) { const q = project(p); if (q.back || v < 1) return; const e = document.createElement('div'); e.className = 'dmg' + (eye ? ' eye' : arm ? ' arm' : ''); e.textContent = Math.round(v); $('#foes').append(e); const x = q.x + rnd(-14, 14); e.animate?.([{ transform: `translate(${x}px,${q.y - 24}px) scale(${eye ? 1.7 : 1.35})`, opacity: 1 }, { transform: `translate(${x + rnd(-8, 8)}px,${q.y - 44}px) scale(1)`, opacity: 1, offset: .25 }, { transform: `translate(${x + rnd(-24, 24)}px,${q.y - 88}px) scale(.85)`, opacity: 0 }], 700); setTimeout(() => e.remove(), 620); }
function hurt(v, from) {
  if (!G || G.over || !G.live) return; if (G.smoke > 0) v *= .25; G.hp -= v; G.hurt = Math.min(1, .55 + v / 90); G.quiet = 0; G.shake = Math.max(G.shake, .4 + v / 80); if (from) hitDir(from); SFX.hurt(); buzz(60); hud();
  if (G.hp <= 0) { G.hp = 0; soloOver(); }
}

function hitDir(p) { const q = project(p), a = q.back || Math.hypot(q.vx, q.vy) > .2 ? Math.atan2(q.vx, q.back ? -Math.abs(q.vz) : q.vy) : 0, e = document.createElement('i'); e.style.transform = `rotate(${a}rad)`; $('#dirs').append(e); setTimeout(() => e.remove(), 900); }
/* equipo */
function useGear(id) {
  if (!G || !G.live || !(G.gearN[id] > 0)) return; G.gearN[id]--; drawGear(); G.up = Math.max(G.up, .6); buzz(25); const dir = aimDir();
  if (id === 'granada') { SFX.tap(); later(.6, () => boomAt(dir, 4, 15, G.mode === 'duelo' ? 110 : 160)); }
  if (id === 'flash') later(.5, () => { SFX.boom(); G.blind = Math.max(G.blind, .5); for (const t of targets()) if (dir.angleTo(t.dir) < 28 * DEG) { if (t.d) { t.d.stun = 3; } if (t.f) flashFoe(t.f); } });
  if (id === 'humo') { G.smoke = 5; noise(.8, .15, 500); if (Duel.on) Duel.push(); }
  if (id === 'frio') { G.ammo[G.slot] = G.w.m; G.rel = 0; G.cool = 3; tone(1200, 300, .4, 'sine', .12); hud(); }
}
function drawGear() { const b = $('#gear'); b.textContent = ''; for (const id in G.gearN) { const e = document.createElement('button'), q = EQUIPO.find(x => x.id === id); e.textContent = `${q.n} ${G.gearN[id]}`; e.disabled = !G.gearN[id]; e.addEventListener('pointerdown', () => useGear(id)); b.append(e); } }
function hud() {
  if (!G) return; const l = $('#life'); l.firstElementChild.textContent = Math.ceil(G.hp); l.querySelector('b').style.width = 100 * G.hp / G.max + '%'; l.classList.toggle('low', G.hp < G.max * .3);
  $('#ammo').innerHTML = G.rel > 0 ? '<small>Recargando</small>' : `${G.ammo[G.slot]}<small>/${G.w.m}</small>`; $('#ammo').className = G.ammo[G.slot] <= G.w.m * .25 ? 'low' : ''; drawAmmo(G.ammo[G.slot], G.w.m, TV(), G.rel > 0);
  const i = $('#info');
  if (G.mode === 'solo') i.innerHTML = `Oleada ${G.wave}<small>${G.coins} monedas</small>`; else if (G.mode === 'practica') i.innerHTML = `Práctica<small>${G.acc[1] ? Math.round(100 * G.acc[0] / G.acc[1]) : 0}% de precisión</small>`;
  else i.innerHTML = Duel.hudText();
}

/* ───────── drones ───────── */
function spawn(type, yaw, boss) {
  const t = boss || DRONES[type], k = G.mode === 'practica' ? 1 : boss ? 1 + G.wave * .045 : 1 + G.wave * .06, arc = Math.min(2.7, .8 + G.wave * .09);
  const d = { t, type, boss: !!boss, hp: t.hp * k, max: t.hp * k, yaw: yaw ?? rnd(-arc, arc), pit: rnd(-.12, .35), dist: 9, seg: 2, cd: rnd(1.2, t.cd + 1), stun: 0, flash: 0, t0: rnd(0, 9), pos: V(0, 0, 0) };
  retarget(d); d.m = Arte.drone(t, boss ? boss.id : type, !!boss); d.pl = d.m.userData.plates.map(m => ({ m, hp: boss ? d.max * .06 : 48 * k })); d.in = 0; d.dist = d.td + .8; Fx.put('ring', '#39e4ff', dirOf(d.yaw, d.pit, d.dist), { t: .5, s: 1.6 * (t.sz * 3), s1: .1, rot: 0 }); Fx.put('glow', '#39e4ff', dirOf(d.yaw, d.pit, d.dist), { t: .45, s: .2, s1: t.sz * 7 }); SFX.warp(); d.pos.copy(dirOf(d.yaw, d.pit, d.dist)); d.m.position.copy(d.pos); world.add(d.m); G.drones.push(d); return d;
}
function retarget(d) { const far = d.t.far ? 6.5 : d.boss ? 4.4 : rnd(2.8, 5); d.ty = d.yaw + rnd(-1, 1) * (d.t.v + .3); if (G.mode !== 'practica' && G.wave < 6) d.ty = clamp(d.ty, -1.3, 1.3); d.tp = rnd(-.22, .42); d.td = far; d.rt = rnd(1.4, 3.2) / (d.t.v + .4); }
function shotAt(d, o = {}) {
  const m = new THREE.Group(), c = o.c || '#ff3b1f', r = o.r || .07, K = new Arte.Kit(); K.add(Arte.mats.light(o.hp > 40 ? '#ff5a2a' : c), new THREE.SphereGeometry(r * .62, 16, 12)); K.halo(c, 0, 0, 0, r * 9, .95); K.halo('#ffffff', 0, 0, 0, r * 3.4, .9); if (o.hp > 40) for (let i = 0; i < 4; i++) K.add(Arte.mats.gun(), new THREE.TorusGeometry(r, r * .16, 8, 26), 0, 0, 0, i * .785, i * 1.1);
  if (o.disc) K.add(Arte.mats.steel(), new THREE.TorusGeometry(r * 1.8, r * .34, 10, 30)); K.done(m); Fx.put('flash', c, d.pos.clone().multiplyScalar(.93), { t: .12, s: .5, s1: .9 });
  const p = d.pos.clone(); m.position.copy(p); world.add(m); const s = { m, c, pos: p, v: o.v || 3.4, d: d.t.d * (1 + G.wave * .012), hp: o.hp || 8, r, bow: o.bow || 0, back: o.back || 0, side: V(0, 1, 0).cross(p).normalize(), life: 0 }; G.shots.push(s); tone(700, 300, .12, 'square', .04); return s;
}
function attack(d) {
  const a = d.t.atk;
  if (a === 'dive') { d.dive = 1; tone(300, 900, .5, 'sawtooth', .06); }
  else if (a === 'snipe') { d.lock = 1.6; SFX.lock(); d.beam = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1, 5), new THREE.MeshBasicMaterial({ color: '#ff2a14', transparent: true, opacity: .75 })); world.add(d.beam); }
  else if (a === 'volley') for (let i = 0; i < 5; i++) later(i * .14, () => !d.dead && shotAt(d, { bow: (i - 2) * .7 }));
  else if (a === 'bomb') shotAt(d, { v: 1.15, r: .17, hp: 45, c: '#5d8f3a' });
  else if (a === 'slash') { shotAt(d, { v: 6, bow: 1.4, c: '#ffd23f' }); shotAt(d, { v: 6, bow: -1.4, c: '#ffd23f' }); }
  else if (a === 'boom') shotAt(d, { v: 3.6, bow: 1.8, disc: 1, back: 1, hp: 22, c: '#b8ff3b', r: .1 });
  else shotAt(d);
}
const WHITE = new THREE.Color(3, 3, 3), REDEYE = lin('#ff2a14').multiplyScalar(3);
function stepDrones(dt) {
  for (const d of G.drones) {
    if (d.dead) continue; d.t0 += dt; d.flash -= dt; d.in = Math.min(1, d.in + dt * 2.6); d.bar -= dt; d.knock = (d.knock || 0) * Math.exp(-dt * 7); if (d.hp < d.max * .45 && Math.random() < dt * 9) Fx.put('smoke', '#3d3633', d.pos.clone().add(Fx.dir(d.t.sz * .5)), { t: .9, s: d.t.sz * .8, s1: d.t.sz * 2.4, o: .5, mix: 1, v: V(0, .5, 0) }); if (d.hp < d.max * .25 && Math.random() < dt * 6) Fx.spark(d.pos, '#ffc56a', 4, 1.6); if (d.boss && !d.rage && d.hp < d.max * .35) { d.rage = 1; feed(`${d.t.n} enfurecido`, 1); }
    if (d.stun > 0) d.stun -= dt;
    else {
      const sp = d.t.v * (d.rage ? 1.8 : 1);
      if ((d.rt -= dt) < 0) retarget(d);
      if (d.dive) { d.dist -= dt * (d.boss ? 3 : 3.8); if (d.dist < .9) { d.dive = 0; hurt(d.t.d * (1 + G.wave * .012), d.pos.clone()); Fx.impact(d.pos, '#ff5a2a', 2); d.dist = 1.2; } }
      else d.dist += (d.td - d.dist) * Math.min(1, dt * 1.1 * (sp + .4));
      d.yaw += clamp(d.ty - d.yaw, -1, 1) * dt * sp; d.pit += (d.tp - d.pit) * dt * sp;
      if (d.lock > 0) { d.lock -= dt; if (d.lock <= 0) { drop(d.beam); d.beam = null; hurt(d.t.d * (1 + G.wave * .012), d.pos.clone()); tone(1800, 200, .25, 'sawtooth', .12); if (!G) return; d.cd = d.t.cd; } }
      else if (G.mode === 'solo' && G.smoke <= 0 && !d.dive && d.dist < 7.5 && (d.cd -= dt * (d.rage ? 1.7 : 1)) < 0) { d.cd = d.t.cd * rnd(.85, 1.25); attack(d); }
    }
    const ox = d.pos.x, oz = d.pos.z; d.pos.copy(dirOf(d.yaw, d.pit + Math.sin(d.t0 * 2) * .02, d.dist + d.knock)); d.m.position.copy(d.pos); d.m.lookAt(0, 0, 0); d.bank = (d.bank || 0) + (clamp(((d.pos.x - ox) * Math.cos(d.yaw) + (d.pos.z - oz) * Math.sin(d.yaw)) / Math.max(dt, .004) * .5, -.6, .6) - (d.bank || 0)) * Math.min(1, dt * 5); d.m.rotateZ(d.bank + (d.stun > 0 ? Math.sin(d.t0 * 30) * .25 : 0)); d.m.rotateX(-d.knock * .8);
    const ud = d.m.userData; ud.fans.forEach((f, i) => { f.rotation.y += dt * (i % 2 ? 38 : -38); }); d.m.scale.setScalar((1 - Math.pow(1 - d.in, 3)) * (d.flash > 0 ? 1.05 : 1) || .001); ud.eye.material.color.copy(d.flash > 0 ? WHITE : d.lock > 0 || d.rage ? REDEYE : ud.col = ud.col || lin(ud.ec).multiplyScalar(2.2)); ud.eye.rotation.z += dt * (d.lock > 0 ? 9 : .8); ud.eh.scale.setScalar(d.t.sz * (1.5 + (d.lock > 0 ? 2.4 * (1.6 - d.lock) : Math.sin(d.t0 * 3) * .12)));
    if (d.t.shield) { d.shieldOn = d.stun <= 0 && d.t0 % 7 > 4; ud.sh.visible = d.shieldOn; ud.sh.material.uniforms.t.value = d.t0; }
    if (d.t.cloak) { const hid = !(d.flash > 0) && d.t0 % 6 > 2.5; if (hid !== d.hid) { d.hid = hid; d.m.traverse(e => { if (e.isMesh && e !== ud.eye) e.visible = !hid; }); Fx.put('ring', '#8a7ad0', d.pos, { t: .4, s: .3, s1: 1.8, rot: 0 }); } }
    if (d.beam) { const from = d.pos, to = V(0, -.25, 0); d.beam.position.copy(from).lerp(to, .5); d.beam.scale.y = from.distanceTo(to); d.beam.quaternion.setFromUnitVectors(YUP, to.clone().sub(from).normalize()); d.beam.material.opacity = .4 + .5 * Math.abs(Math.sin(d.t0 * 12)); }
  }
  G.drones = G.drones.filter(d => !d.dead);
  for (const s of G.shots) {
    s.life += dt; const l = s.pos.length(), dir = s.pos.clone().multiplyScalar(-1 / l);
    s.pos.addScaledVector(dir, s.v * dt * (s.out ? -1 : 1)); if (s.bow && l > 1.4) s.pos.addScaledVector(s.side, s.bow * dt * Math.cos(s.life * 2.4)); s.m.position.copy(s.pos); s.m.rotation.x += dt * 8; if (Math.random() < dt * 40) Fx.put('glow', s.c, s.pos, { t: .3, s: s.r * 4, s1: .01, o: .7 });
    if (s.hp <= 0) s.end = 1; else if (!s.out && l < .45) { hurt(s.d, s.pos.clone()); Fx.impact(s.pos, s.c, 1.4); if (!G) return; if (s.back) { s.back = 0; s.out = 1; } else s.end = 1; } else if (s.out && l > 4) s.out = 0;
    if (s.end) drop(s.m);
  }
  G.shots = G.shots.filter(s => !s.end);
}

/* ───────── solo y práctica ───────── */
function startSolo() { startGame('solo', { wave: 0, order: [...JEFES].sort(() => Math.random() - .5), queue: [], rest: 0 }); nextWave(); }
function nextWave() {
  G.wave++; const w = G.wave, bi = OLAS_JEFE.indexOf(w), over = w > 50; G.queue = []; G.bossWave = false; if (w > 1) G.hp = Math.min(G.max, G.hp + 45);
  const types = ['explorador', 'asalto', 'embestidor', 'baluarte', 'cazador'].slice(0, clamp(1 + Math.floor(w / 2), 1, 5));
  if (bi >= 0 || (over && w % 5 === 0)) {
    const b = bi >= 0 ? G.order[bi] : pick(JEFES); G.bossWave = true; msg(b.n, b.t, 3600); SFX.bad(); spawn(null, 0, b); if (b.twin) spawn(null, .7, b); if (w > 20) G.queue = [pick(types), pick(types)];
  } else { const n = Math.min(12, 2 + Math.floor(w * .55)); for (let i = 0; i < n; i++) G.queue.push(i < 2 ? types[types.length - 1] : pick(types)); msg(over ? `Sobrecarga ${w}` : `Oleada ${w}`, w === 1 ? 'Girá para buscarlos. El ojo hace más daño.' : '', 1700); SFX.tick(); }
  G.sp = 1; if (w % 10 === 1) refillGear(), drawGear(); hud();
}
function stepSolo(dt) {
  G.sp -= dt; G.quiet += dt; if (G.quiet > 5 && G.hp < G.max * .4) { G.hp = Math.min(G.max * .4, G.hp + dt * 16); hud(); } const cap = 2 + Math.min(4, Math.floor(G.wave / 6));
  if (G.queue.length && G.sp <= 0 && G.drones.length < cap) { const a = G.queue.splice(0, 2), y = G.wave < 4 ? rnd(-.5, .5) : rnd(-1, 1) * Math.min(2.6, .7 + G.wave * .08); a.forEach((t, i) => spawn(t, y + i * .3)); G.sp = 2.2; }
  if (!G.queue.length && !G.drones.length && !G.wait) { G.wait = 1; G.shots.forEach(s => { s.hp = 0; }); if (G.bossWave) later(1, chooseCore); else later(1.6, () => { G.wait = 0; nextWave(); }); }
  if (G.core.aliado) { G.ally = (G.ally || 0) - dt; if (!G.allyM) { G.allyM = Arte.drone({ sz: .075, col: '#1787a8', kind: 'explorador' }, 'explorador'); G.allyM.rotation.y = Math.PI - .4; G.allyM.position.set(-.3, .16, -.95); cam.add(G.allyM); } G.allyM.userData.fans.forEach(f => { f.rotation.y += dt * 36; }); G.allyM.position.y = .16 + Math.sin(G.t * 2) * .015; if (G.ally <= 0 && G.drones.length) { G.ally = .9; const d = pick(G.drones), p = G.allyM.getWorldPosition(V(0, 0, 0)); tracer(p, d.pos.clone(), .008); Fx.impact(d.pos, TV(), .5); hurtDrone(d, 8 + 10 * G.core.aliado, 0); } }
  const b = G.drones.filter(d => d.boss), e = $('#boss'); e.style.display = b.length ? 'block' : 'none'; if (b.length) { e.firstElementChild.textContent = b[0].t.n; e.querySelector('b').style.width = 100 * b.reduce((s, d) => s + Math.max(0, d.hp), 0) / b.reduce((s, d) => s + d.max, 0) + '%'; }
}
function chooseCore() {
  G.paused = true; G.fire = false; const ops = NUCLEOS.filter(n => !n.max || (G.core[n.id] || 0) < n.max).sort(() => Math.random() - .5).slice(0, 3); SFX.good();
  modal(`<h2>Elegí un núcleo</h2><p>Dura toda la partida y se acumula.</p>${ops.map(n => `<button class="tile" data-c="${n.id}"><span><b>${n.n}${G.core[n.id] ? ' ' + 'I'.repeat(G.core[n.id] + 1) : ''}</b><small>${n.t(G.core[n.id] || 0)}</small></span></button>`).join('')}`,
    e => { const id = e.dataset.c; if (!id) return; if (id === 'botin') S.drops++; else G.core[id] = (G.core[id] || 0) + 1; if (id === 'parche') { G.max += 150; G.hp = G.max; } save(); closeModal(); G.paused = false; G.wait = 0; nextWave(); });
}
function soloOver() {
  if (G.over) return; G.over = true; G.live = false; SFX.bad(); const w = G.wave, k = G.kills, c = G.coins, xp = w * 45 + k * 6, ac = G.acc[1] ? Math.round(100 * G.acc[0] / G.acc[1]) : 0, best = Math.max(0, ...S.runs.map(r => r.w));
  S.coins += c; S.xp += xp; S.runs.push({ w, k, d: new Date().toLocaleDateString('es') }); S.runs.sort((a, b) => b.w - a.w || b.k - a.k); S.runs.length = Math.min(10, S.runs.length); save(); msg('Te bajaron', '', 1500);
  setTimeout(() => { endGame(); go('home'); modal(`<h2>${w > best ? 'Nuevo récord: ' : ''}Oleada ${w}</h2><p>${k} drones derribados, ${ac}% de precisión.</p><p>Ganaste <b>${c} monedas</b> y <b>${xp} XP</b>.</p><div class="row"><button class="hot grow" data-a="again">Otra vez</button><button class="line" data-a="x">Volver</button></div>`, e => { if (!e.dataset.a) return; closeModal(); if (e.dataset.a === 'again') startSolo(); }); }, 1500);
}
function startPractice() { startGame('practica', { wave: 0 }); msg('Práctica', 'Nadie te dispara. Probá armas y puntería.', 2600); [-.4, 0, .45].forEach((y, i) => spawn(['explorador', 'asalto', 'baluarte'][i], y)); }
function stepPractice() { if (G.drones.length < 3 && !G.wait) { G.wait = 1; later(.8, () => { G.wait = 0; spawn(pick(Object.keys(DRONES)), rnd(-1, 1)); }); } }

/* ───────── red: misma interfaz para la sala de Claude y para server.js ───────── */
const Net = {
  room: null, ready: null, p2p: false,
  init() { this.ready = HOSTED ? claude.use('room').then(r => { this.room = r; return !!r; }).catch(() => false) : (/^https?:/.test(location.protocol) ? fetch('salud').then(r => r.ok ? r.text() : '').then(t => { this.p2p = t !== 'duelo-laser'; return true; }).catch(() => { this.p2p = true; return true; }) : Promise.resolve(false)); },
  async join(name, onChange, host) {
    if (!await this.ready) throw Error('sin-sala');
    return this.room ? this.viaClaude(name, onChange) : this.p2p ? this.viaPeer(name, onChange, host) : this.viaWS(name, onChange);
  },
  async viaClaude(name, onChange) {
    const r = await this.room.join('dl-' + name), h = { me: null, peers: new Map(), send: s => r.presence({ s }).catch(() => {}), leave: () => { off(); r.leave().catch(() => {}); } };
    let ok; const first = new Promise(z => { ok = z; });
    const off = r.onPeers(c => { h.peers = new Map(); for (const p of c.peers) if (p.sameTab) { h.me = p.peer; ok(); } else if (p.presence.s && typeof p.presence.s === 'object') h.peers.set(p.peer, p.presence.s); if (h.me) onChange(h); }, () => onChange(null));
    await Promise.race([first, new Promise((_, no) => setTimeout(() => no(Error('sin respuesta')), 9000))]); return h;
  },
  // Sin servidor propio: los teléfonos se conectan entre sí. PeerJS sólo los presenta; el que crea la sala reparte los estados.
  async viaPeer(name, onChange, host) {
    if (name === 'vestibulo') throw Error('sin-lista');
    if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('sin servidor')); document.head.append(s); });
    const ID = 'duelo-laser-uy-' + name, o = window.PEER_OPT, P = host ? new Peer(ID, o) : new Peer(o), links = new Map(), seen = new Map();
    const h = { me: null, peers: new Map(), send: s => { h.last = s; cast({ i: h.me, s }); }, leave: () => { h.bye = 1; clearInterval(beat); P.destroy(); } };
    const cast = (m, not) => links.forEach((c, k) => { if (k !== not && c.open) c.send(m); });
    const gone = k => { if (!links.delete(k)) return; h.peers.delete(k); if (h.bye) return; if (host) { cast({ x: k }); onChange(h); } else onChange(null); };
    const wire = c => { c.on('data', m => { seen.set(c.peer, Date.now()); if (!m || typeof m !== 'object') return; if (m.x && !host) { h.peers.delete(m.x); return onChange(h); } if (!m.s || typeof m.s !== 'object') return; const k = host ? c.peer : String(m.i); if (k === h.me) return; h.peers.set(k, m.s); if (host) cast({ i: k, s: m.s }, k); onChange(h); }); c.on('close', () => gone(c.peer)); c.on('error', () => gone(c.peer)); };
    const beat = setInterval(() => { cast({ p: 1 }); seen.forEach((t, k) => { if (links.has(k) && Date.now() - t > 9000) { links.get(k).close(); gone(k); } }); }, 2000);
    P.on('disconnected', () => { if (!h.bye) setTimeout(() => { if (!h.bye && !P.destroyed) P.reconnect(); }, 1500); });
    if (host) P.on('connection', c => c.on('open', () => { if (links.size >= 7) return c.close(); links.set(c.peer, c); seen.set(c.peer, Date.now()); wire(c); h.peers.forEach((s, i) => c.send({ i, s })); if (h.last) c.send({ i: h.me, s: h.last }); }));
    return new Promise((ok, no) => {
      const bad = e => { clearTimeout(to); if (h.me) return; h.leave(); no(Error(e)); }, to = setTimeout(() => bad('tarda'), 15000);
      P.on('error', e => { if (e.type === 'peer-unavailable') { h.me = null; bad('no-existe'); } else if (!h.me) bad(e.type); });
      P.on('open', id => { if (h.me) return; if (host) { clearTimeout(to); h.me = id; return ok(h); } const c = P.connect(ID, { reliable: true }); c.on('open', () => { clearTimeout(to); h.me = id; links.set(c.peer, c); seen.set(c.peer, Date.now()); wire(c); ok(h); }); });
    });
  },
  viaWS(name, onChange) {
    return new Promise((ok, no) => {
      const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host), h = { me: null, peers: new Map(), send: s => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'state', room: name, s })), leave: () => { h.bye = 1; ws.close(); } };
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: name })); ws.onerror = () => no(Error('sin servidor')); ws.onclose = () => { if (!h.bye) onChange(null); };
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'joined') { h.me = m.id; m.peers.forEach(([k, s]) => h.peers.set(k, s)); ok(h); } else if (m.t === 'state' && m.s && typeof m.s === 'object') h.peers.set(m.id, m.s); else if (m.t === 'left') h.peers.delete(m.id); onChange(h); };
    });
  },
};
Net.init();

/* ───────── ojo: reconoce y sigue a las personas con la cámara ─────────
   Un worker detecta gente en cada cuadro. Cada detección se pasa a una dirección del espacio con la orientación
   que tenía el teléfono en ese instante, y se asigna al rival que corresponde por cercanía y por color de ropa. */
const Ojo = {
  w: null, ok: false, fail: false, busy: false, n: 0, people: [], log: [], cv: null, last: 0, FOV: 65, LAG: 70,
  focal(v) { return Math.max(v.videoWidth, v.videoHeight) / 2 / Math.tan(this.FOV * DEG / 2); },
  load() {
    if (this.w || this.fail || !Sens.cam) return;
    try { this.w = new Worker('vision/worker.js'); } catch { this.fail = true; return; }
    this.w.onerror = () => { this.fail = true; this.ok = false; }; this.w.onmessage = e => { const m = e.data; if (m.fail) { this.fail = true; this.ok = false; } else if (m.ready) this.ok = true; else this.got(m); if (G?.mode === 'duelo' && Duel.m?.ph === 'mark' && !m.boxes) Duel.markUI(); }; this.w.postMessage({ init: 1 });
  },
  get on() { return this.ok && !this.fail && Sens.cam; },
  frame(now) { // se llama en cada cuadro del duelo
    this.log.push([now, cam.quaternion.clone()]); if (this.log.length > 40) this.log.shift();
    const v = $('#cam'); if (!this.on || this.busy || now - this.last < 60 || v.readyState < 2 || !v.videoWidth) return;
    const vw = v.videoWidth, vh = v.videoHeight, q = this.log.reduce((a, b) => Math.abs(b[0] - now + this.LAG) < Math.abs(a[0] - now + this.LAG) ? b : a)[1].clone(); let x = 0, y = 0, w = vw, h = vh;
    if (this.n++ % 2) { // cuadro por medio, recorte ampliado donde está el rival: así se lo ve de lejos
      const f = G.foes.filter(f => f.alive && f.dir).map(f => ({ f, p: this.toVideo(f.dir, q, vw, vh) })).filter(o => o.p && o.p[0] > 0 && o.p[0] < vw && o.p[1] > 0 && o.p[1] < vh).sort((a, b) => (a.f.seen || 0) - (b.f.seen || 0))[0], c = f ? f.p : [vw / 2, vh / 2], need = f?.f.hh ? 2 * Math.tan(f.f.hh) * this.focal(v) * 2.4 : 0, z = clamp(need, Math.min(vw, vh) * .42, Math.min(vw, vh)); w = h = z; x = clamp(c[0] - z / 2, 0, vw - z); y = clamp(c[1] - z / 2, 0, vh - z);
    }
    const k = 320 / Math.max(w, h), iw = Math.round(w * k), ih = Math.round(h * k); this.cv = this.cv || document.createElement('canvas'); if (this.cv.width !== iw || this.cv.height !== ih) { this.cv.width = iw; this.cv.height = ih; } const g = this.cx = this.cx || this.cv.getContext('2d', { willReadFrequently: true });
    try { g.drawImage(v, x, y, w, h, 0, 0, iw, ih); const img = g.getImageData(0, 0, iw, ih); this.job = { x, y, w, h, k, vw, vh, q, img, now, f: this.focal(v) }; this.busy = true; this.last = now; this.w.postMessage({ id: this.n, img }); } catch { this.fail = true; }
  },
  toVideo(dir, q, vw, vh) { const p = dir.clone().applyQuaternion(q.clone().invert()); if (p.z > -.05) return null; const f = Math.max(vw, vh) / 2 / Math.tan(this.FOV * DEG / 2); return [vw / 2 - p.x / p.z * f, vh / 2 + p.y / p.z * f]; },
  sign(img, b) { // huella de color del torso
    const h = new Float32Array(32), x0 = Math.max(0, b[0] + b[2] * .25) | 0, x1 = Math.min(img.width, b[0] + b[2] * .75) | 0, y0 = Math.max(0, b[1] + b[3] * .18) | 0, y1 = Math.min(img.height, b[1] + b[3] * .5) | 0; let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * img.width + x) * 4, R = img.data[i], Gc = img.data[i + 1], B = img.data[i + 2], mx = Math.max(R, Gc, B), mn = Math.min(R, Gc, B), d = mx - mn; let k; if (d < 26 || d < mx * .2) k = 24 + Math.min(7, mx >> 5); else { let u = mx === R ? ((Gc - B) / d + 6) % 6 : mx === Gc ? (B - R) / d + 2 : (R - Gc) / d + 4; k = Math.min(11, u * 2 | 0) * 2 + (mx > 120 ? 1 : 0); } h[k]++; n++; }
    if (!n) return null; for (let i = 0; i < 32; i++) h[i] /= n; const o = new Float32Array(32); for (let i = 0; i < 32; i++) { const e = i < 24; o[i] = h[i] * .7 + (e ? (h[(i + 22) % 24] + h[(i + 2) % 24]) * .15 : ((h[i - 1 < 24 ? i : i - 1]) + (h[i + 1 > 31 ? i : i + 1])) * .15); } return o;
  },
  like(a, b) { if (!a || !b) return .5; let s = 0; for (let i = 0; i < 32; i++) s += Math.sqrt(a[i] * b[i]); return Math.min(1, s); },
  got(m) {
    this.busy = false; const j = this.job; if (!j || !G || G.mode !== 'duelo') return; const full = j.w === j.vw && j.h === j.vh, a = [];
    for (const b of m.boxes.sort((p, q) => q[4] - p[4])) {
      if (b[3] < 14 || b[2] > b[3] * 1.6) continue; const e = 3, cut = (b[0] < e && j.x > 1) || (b[0] + b[2] > j.w * j.k - e && j.x + j.w < j.vw - 1) || (b[1] < e && j.y > 1) || (b[1] + b[3] > j.h * j.k - e && j.y + j.h < j.vh - 1); if (cut && !full) continue;
      if (a.some(o => { const c = o.b, ix = Math.max(0, Math.min(b[0] + b[2], c[0] + c[2]) - Math.max(b[0], c[0])), iy = Math.max(0, Math.min(b[1] + b[3], c[1] + c[3]) - Math.max(b[1], c[1])), i = ix * iy; return i / Math.min(b[2] * b[3], c[2] * c[3]) > .7; })) continue;
      const cx = j.x + (b[0] + b[2] / 2) / j.k, cy = j.y + (b[1] + b[3] / 2) / j.k; a.push({ b, dir: V((cx - j.vw / 2) / j.f, -(cy - j.vh / 2) / j.f, -1).normalize().applyQuaternion(j.q), hw: Math.atan(b[2] / j.k / 2 / j.f), hh: Math.atan(b[3] / j.k / 2 / j.f), sig: this.sign(j.img, b), at: j.now, sc: b[4] });
    }
    this.people = this.people.filter(p => j.now - p.at < (full ? 1 : 220)).concat(a); if (Duel.m?.ph === 'mark' && G.foes.every(f => !f.dir)) return; this.match(a, j);
  },
  match(a, j) {
    const solo = Object.keys(Duel.m.pl).length === 2, foes = G.foes.filter(f => f.dir), prs = [];
    for (const f of foes) for (const p of a) { const lost = f.seen ? (j.now - f.seen) / 1000 : 0, gate = (7 + Math.min(60, 26 * lost)) * DEG, an = (f.aim || f.dir).angleTo(p.dir), sim = this.like(f.sig, p.sig); if (an > gate) continue; if (lost > .8 && sim < (solo ? .45 : .68)) continue; if (!solo && sim < .45) continue; const sz = f.hh ? Math.abs(Math.log(p.hh / f.hh)) : 0; prs.push({ f, p, c: an / gate + (1 - sim) * (solo ? .6 : 1.4) + Math.min(.5, sz * .4) }); }
    prs.sort((x, y) => x.c - y.c); const uf = new Set(), up = new Set(); for (const { f, p } of prs) { if (uf.has(f) || up.has(p)) continue; uf.add(f); up.add(p); this.lock(f, p); }
    for (const f of foes) if (!uf.has(f)) { const v = this.toVideo(f.aim || f.dir, j.q, j.vw, j.vh); if (v && v[0] > j.x + j.w * .06 && v[0] < j.x + j.w * .94 && v[1] > j.y && v[1] < j.y + j.h) f.miss = (f.miss || 0) + 1; }
  },
  lock(f, p) { // actualiza dirección, tamaño, velocidad y ropa del rival
    const dt = f.seen ? (p.at - f.seen) / 1000 : 9, re = dt > .7; if (re) { f.vy = 0; f.vp = 0; } else if (dt > .02) { const k = .45; f.vy = (f.vy || 0) * (1 - k) + clamp(wrap(yawOf(p.dir) - yawOf(f.aim)) / dt, -1.6, 1.6) * k; f.vp = (f.vp || 0) * (1 - k) + clamp((pitOf(p.dir) - pitOf(f.aim)) / dt, -1, 1) * k; }
    f.aim = p.dir.clone(); f.hw = f.hw && !re ? f.hw + (p.hw - f.hw) * .4 : p.hw; f.hh = f.hh && !re ? f.hh + (p.hh - f.hh) * .4 : p.hh; f.seen = p.at; f.miss = 0; f.got = (f.got || 0) + 1; if (p.sig) f.sig = f.sig ? f.sig.map((v, i) => v + (p.sig[i] - v) * .06) : p.sig;
  },
  step(dt, now) { // entre detecciones, predice y suaviza
    for (const f of G.foes) { if (!f.aim) continue; const age = Math.min(.3, (now - f.seen) / 1000), to = dirOf(yawOf(f.aim) + f.vy * age, clamp(pitOf(f.aim) + f.vp * age, -1.4, 1.4)); f.dir.lerp(to, 1 - Math.exp(-dt * 20)).normalize(); f.lost = this.on && f.got > 6 && f.miss > 9 && now - f.seen > 1100; }
  },
  near(dir, max) { return this.people.filter(p => performance.now() - p.at < 500).map(p => ({ p, a: p.dir.angleTo(dir) })).filter(o => o.a < Math.max(max, o.p.hw * 1.3)).sort((x, y) => x.a - y.a)[0]?.p; },
};

/* ───────── duelos ─────────
   Cada teléfono publica su estado completo. El que dispara suma daño acumulado por rival (d) y cada
   jugador calcula su propia vida con lo que publican los demás: si un mensaje se pierde, el próximo lo corrige. */
const N0 = v => clamp(Number(v) || 0, 0, 1e5);
const Duel = {
  on: false, net: null, code: '', s: null, m: null, shown: '',
  async open(code, cfg) {
    this.close(); this.code = code; this.shown = ''; this.m = cfg ? { mode: cfg, rounds: 3, even: true, ph: 'lobby', rd: 0, sc: {}, pl: {}, n: 0 } : null;
    this.s = { n: S.name, host: cfg ? 1 : 0, tm: 0, rdy: cfg ? 1 : 0, wins: S.wins, rd: 0, al: 1, hp: HP_MAX, mk: 0, d: {}, fl: {}, sm: 0, m: this.m };
    this.net = await Net.join(code.toLowerCase(), h => this.change(h), !!cfg); this.on = true;
    if (!cfg) { await new Promise(r => setTimeout(r, 1600)); this.change(this.net); if (!this.hostId()) { this.close(); throw Error('no-existe'); }
      if (this.m.ph !== 'lobby') { this.close(); throw Error('empezada'); } if (this.net.peers.size >= this.max()) { this.close(); throw Error('llena'); }
      if (this.m.mode === 'equipos') { const c = [0, 0]; this.net.peers.forEach(p => c[p.tm ? 1 : 0]++); this.s.tm = c[1] < c[0] ? 1 : 0; } }
    this.push(); Ojo.load(); this.beat = setInterval(() => this.host() && this.tick(), 250); go('sala'); Lobby.publish();
  },
  max() { return this.m?.mode === 'equipos' ? 6 : 4; },
  close() { clearInterval(this.beat); clearTimeout(this.pt); this.pt = 0; this.net?.leave(); this.net = null; this.on = false; this.m = null; Lobby.publish(); },
  push() { if (!this.net || this.pt) return; this.pt = setTimeout(() => { this.pt = 0; if (!this.net) return; this.s.m = this.host() ? this.m : null; this.net.send(JSON.parse(JSON.stringify(this.s))); }, 90); },
  all() { const a = [[this.net.me, this.s]]; this.net.peers.forEach((p, k) => a.push([k, p])); return a; },
  hostId() { if (this.s.host) return this.net.me; for (const [k, p] of this.net.peers) if (p.host) return k; return null; },
  host() { return !!this.net && !!this.s.host; },
  nm(k) { const p = k === this.net.me ? this.s : this.net.peers.get(k); return String(p?.n || 'Jugador').slice(0, 14); },
  change(h) {
    if (!h) { if (this.on) { this.close(); endGame(); go('home'); modal('<h2>Se cortó la conexión</h2><p>Volvé a entrar a la sala con el mismo código.</p><button data-a="x">Entendido</button>', closeModal); } return; }
    this.net = this.net || h; if (this.net !== h) return; const id = this.hostId();
    if (id && id !== h.me) { const m = h.peers.get(id).m; if (m && typeof m === 'object' && m.pl && m.sc) this.m = m; }
    else if (!id && this.on && this.m && [h.me, ...h.peers.keys()].sort()[0] === h.me) { this.s.host = 1; this.m = JSON.parse(JSON.stringify(this.m)); this.push(); } // se fue el anfitrión
    if (this.on && this.m) this.sync();
  },
  mates(k) { return this.m.mode === 'equipos' && this.m.pl[k] === this.m.pl[this.net.me]; },
  sync() {
    const m = this.m, key = m.ph + m.rd + '.' + m.n;
    if (key !== this.shown) { this.shown = key; this.phase(); }
    if (!G || G.mode !== 'duelo') { if (m.ph === 'lobby' && screenNow === 'sala') go('sala'); return; }
    let took = 0;
    for (const [k, p] of this.net.peers) {
      const f = G.foes.find(x => x.id === k); if (f) { f.smoke = !!p.sm; if (N0(p.rd) === m.rd) { f.alive = !!p.al; f.hp = clamp(N0(p.hp), 0, HP_MAX); } }
      if (N0(p.rd) === m.rd && !this.mates(k)) took += N0(p.d?.[this.net.me]);
      const fl = N0(p.fl?.[this.net.me]); if (fl > (this.flSeen[k] || 0)) { this.flSeen[k] = fl; G.blind = 2.4; SFX.boom(); }
    }
    G.foes.forEach(f => { if (!this.net.peers.has(f.id)) f.alive = false; });
    const hp = Math.max(0, HP_MAX - took);
    if (m.ph === 'play' && this.s.al && hp < G.hp) { G.hp = hp; G.hurt = 1; SFX.hurt(); buzz(60); this.s.hp = hp; if (hp <= 0) { this.s.al = 0; G.live = false; G.fire = false; msg('Te bajaron', 'Mirá cómo termina la ronda', 2500); SFX.bad(); } this.push(); }
    hud(); if (m.ph === 'mark') this.markUI();
  },
  phase() { // cambio de fase anunciado por el anfitrión
    const m = this.m, me = this.net.me;
    if (m.ph === 'lobby') { if (G) endGame(); this.s.rdy = this.s.host ? 1 : 0; this.s.mk = 0; this.push(); return go('sala'); }
    if (!(me in m.pl)) return;
    if (m.ph === 'mark') {
      closeModal(); startGame('duelo', { base: m.even, wave: 0 }); G.live = false; this.flSeen = {}; for (const [k, p] of this.net.peers) this.flSeen[k] = N0(p.fl?.[me]);
      G.foes = Object.keys(m.pl).filter(k => k !== me && !this.mates(k)).map(k => ({ id: k, n: this.nm(k), dir: null, alive: true, hp: HP_MAX })); this.s.mk = 0; $('#ctl').style.display = 'none'; this.markUI(); this.push();
    }
    if (m.ph === 'count' && G) {
      this.s.rd = m.rd; this.s.al = 1; this.s.hp = HP_MAX; this.s.d = {}; this.s.sm = 0; this.push(); G.hp = HP_MAX; G.live = false; G.fire = false; G.smoke = 0; G.ammo = G.guns.map(g => g.s.m); G.rel = 0; refillGear(); drawGear(); G.foes.forEach(f => { f.alive = true; f.hp = HP_MAX; });
      $('#ctl').style.display = ''; $('#mark').style.display = 'none'; let n = 3; const t = () => { if (!G || this.m?.ph !== 'count') return; msg(n ? String(n) : '¡Ya!', `Ronda ${m.rd}`, 900); SFX.tick(); if (n--) setTimeout(t, 900); }; t();
    }
    if (m.ph === 'play' && G) { G.live = true; msg('¡Ya!', '', 700); }
    if (m.ph === 'rend' && G) { G.live = false; G.fire = false; const w = m.win, mine = w != null && String(w) === this.key(me); msg(w == null ? 'Empate' : mine ? 'Ronda ganada' : `Ganó ${this.keyName(w)}`, this.scoreText(), 3200); mine ? SFX.good() : SFX.bad(); }
    if (m.ph === 'end') {
      const mine = String(m.win) === this.key(me), c = mine ? 60 : 25, xp = mine ? 220 : 120; S.matches++; if (mine) { S.wins++; S.drops++; } S.coins += c; S.xp += xp; this.s.wins = S.wins; save(); endGame(); go('sala'); mine ? SFX.good() : SFX.bad();
      modal(`<h2>${mine ? '¡Ganaste!' : 'Ganó ' + esc(this.keyName(m.win))}</h2><p>${esc(this.scoreText())}</p><p>${c} monedas y ${xp} XP${mine ? ', más una caja de suministros' : ''}.</p><button class="hot" data-a="x">Volver a la sala</button>`, () => { closeModal(); });
    }
  },
  key(k) { return this.m.mode === 'equipos' ? 't' + this.m.pl[k] : k; }, keyName(k) { return k === 't0' ? 'Equipo Cian' : k === 't1' ? 'Equipo Sol' : this.nm(k); },
  scoreText() { const ks = [...new Set(Object.keys(this.m.pl).map(k => this.key(k)))]; return ks.map(k => `${this.keyName(k)} ${this.m.sc[k] || 0}`).join(' · '); },
  hudText() { return this.m ? `Ronda ${this.m.rd || 1}<small>${esc(this.scoreText())}</small>` : ''; },
  start() {
    const a = this.all().slice(0, this.max()), pl = {}; a.forEach(([k, p]) => { pl[k] = this.m.mode === 'equipos' ? (p.tm ? 1 : 0) : 0; }); const v = Object.values(pl);
    if (a.length < 2) return toast('Hacen falta al menos dos jugadores.'); if (this.m.mode === 'equipos' && (!v.includes(0) || !v.includes(1))) return toast('Tiene que haber alguien en cada equipo.'); if (v.filter(x => x).length > 3 || (this.m.mode === 'equipos' && v.filter(x => !x).length > 3)) return toast('Máximo tres por equipo.');
    if (a.some(([k, p]) => k !== this.net.me && !p.rdy)) return toast('Falta que todos toquen "Estoy listo".');
    this.set({ ph: 'mark', pl, sc: {}, rd: 0, win: null, n: this.m.n + 1 });
  },
  set(o) { Object.assign(this.m, o); this.at = Date.now(); this.s.m = this.m; this.push(); this.sync(); },
  tick() { // sólo el anfitrión: decide cuándo cambia la fase
    const m = this.m, el = Date.now() - (this.at || 0), st = new Map(this.all()), ids = Object.keys(m.pl).filter(k => st.has(k));
    if (m.ph === 'mark' && el > 700 && ids.every(k => st.get(k).mk === m.n)) return this.set({ ph: 'count', rd: 1 });
    if (['mark', 'count', 'play', 'rend'].includes(m.ph) && new Set(ids.map(k => this.key(k))).size < 2) return this.set({ ph: 'end', win: ids.length ? this.key(ids[0]) : null });
    if (m.ph === 'count' && el > 3000) return this.set({ ph: 'play' });
    if (m.ph === 'play' && el > 600) { const al = new Set(ids.filter(k => { const p = st.get(k); return N0(p.rd) !== m.rd || p.al; }).map(k => this.key(k))); if (al.size < 2) { const w = [...al][0] ?? null, sc = { ...m.sc }; if (w) sc[w] = (sc[w] || 0) + 1; return this.set({ ph: 'rend', win: w, sc }); } }
    if (m.ph === 'rend' && el > 3800) { const need = Math.ceil(m.rounds / 2), w = Object.keys(m.sc).find(k => m.sc[k] >= need); return this.set(w ? { ph: 'end', win: w } : { ph: 'count', rd: m.rd + 1 }); }
    if (m.ph === 'end' && el > 1500) this.set({ ph: 'lobby' });
  },
  markUI() {
    if (!G) return; const f = G.foes.find(x => !x.dir), b = $('#mark'), st = Ojo.on ? `Poné la mira sobre ${f?.n} hasta que su marco se ponga amarillo y tocá Marcar. Después el juego lo sigue solo.` : Sens.cam && !Ojo.fail ? 'Cargando el reconocimiento de personas… La primera vez tarda un poco.' : `Poné la mira en el pecho de ${f?.n} y tocá Marcar. Sin reconocimiento, quédense en su lugar.`;
    b.style.display = 'grid'; b.firstElementChild.textContent = f ? st : 'Listo. Esperando a los demás…'; b.lastElementChild.style.display = f ? '' : 'none';
  },
  markOn(f) { const p = Ojo.on && Ojo.near(aimDir(), 5 * DEG); f.seen = 0; f.aim = null; f.sig = null; f.lost = false; f.miss = 0; f.got = 0; f.hw = f.hh = 0; f.dir = aimDir(); if (p) { f.dir = p.dir.clone(); f.aim = p.dir.clone(); Ojo.lock(f, p); } SFX.eye(); buzz(30); return !!p; },
  markNow() { if (!G) return; const f = G.foes.find(x => !x.dir); if (!f) return; if (Ojo.on && !Ojo.near(aimDir(), 5 * DEG) && !(f.tries >= 2)) { f.tries = (f.tries || 0) + 1; SFX.empty(); msg('No veo a nadie ahí', 'Apuntale al cuerpo entero, con luz', 1500); return; } this.markOn(f); if (G.foes.every(x => x.dir)) { this.s.mk = this.m.n; this.push(); } this.markUI(); },
};
function hitFoe(f, dmg) { const d = Duel.s.d; d[f.id] = Math.round(((d[f.id] || 0) + dmg) * 10) / 10; f.hp = Math.max(0, f.hp - dmg); f.hit = .15; Duel.push(); }
function flashFoe(f) { const d = Duel.s.fl; d[f.id] = (d[f.id] || 0) + 1; Duel.push(); }

/* salas abiertas: todos los que tienen el juego abierto comparten un vestíbulo */
const Lobby = {
  h: null, p: null, last: '',
  async enter() { if (this.h || this.p) return this.p; this.p = Net.join('vestibulo', h => { if (!h) { this.h = null; this.p = null; } if (screenNow === 'unirse') this.draw(); }).then(h => { this.h = h; this.publish(); this.draw(); }).catch(() => { this.p = null; }); return this.p; },
  publish() { const open = Duel.on && Duel.host() && Duel.m?.ph === 'lobby', d = open ? { c: Duel.code, n: S.name, m: Duel.m.mode, k: Duel.net.peers.size + 1 } : null; if (!open && !this.h) return; if (Net.p2p) return; if (open && !this.h) { this.enter(); return; } const j = JSON.stringify(d); if (j !== this.last) { this.last = j; this.h.send({ q: d }); } },
  draw() { const b = $('#open'); if (!b) return; const a = this.h ? [...this.h.peers.values()].map(s => s.q).filter(q => q && /^[A-Z]{4}$/.test(q.c)) : []; b.innerHTML = a.length ? a.map(q => `<button class="tile" data-code="${q.c}"><span><b>Sala de ${esc(String(q.n).slice(0, 14))}</b><small>${q.m === 'equipos' ? 'Equipos' : 'Todos contra todos'}, ${N0(q.k)} adentro</small></span><span class="pr">${q.c}</span></button>`).join('') : `<p class="muted">${Net.p2p ? 'Pedile el código o el link a quien creó la sala.' : 'No hay salas abiertas en este momento.'}</p>`; },
};

/* ───────── bucle ───────── */
let lastT = 0, preview = null, pvId = '';
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - lastT) / 1000 || 0); lastT = now;
  if (G) { readPose(); if (!G.paused) step(dt); if (G) { draw(dt); if (G) { R.clear(); R.render(scene, cam); if (hand.visible) { R.clearDepth(); R.render(gunScene, gunCam); } } } } else menu3D(dt);
}
function step(dt) {
  G.t += dt; const w = G.w, l = G.later.filter(x => x.t <= G.t); if (l.length) { G.later = G.later.filter(x => x.t > G.t); for (const x of l) { x.f(); if (!G || G.paused) return; } }
  G.cd -= dt; G.cool -= dt; G.streakT -= dt; G.up = Math.max(0, G.up - dt * 3.4); G.heat = Math.max(0, G.heat - dt * .45); G.blind -= dt; G.hurt = Math.max(0, G.hurt - dt * 2.4); if (G.smoke > 0 && (G.smoke -= dt) <= 0 && Duel.on) Duel.push(); if (G.mode === 'duelo') { const n = performance.now(); Ojo.frame(n); Ojo.step(dt, n); } if (Duel.on) Duel.s.sm = G.smoke > 0 ? 1 : 0;
  if (G.rel > 0 && (G.rel -= dt) <= 0) { G.ammo[G.slot] = w.m; hud(); }
  if (G.live && G.rel <= 0 && G.cd <= 0 && G.ammo[G.slot] > 0) {
    if (G.burst > 0) { shoot(); if (!G) return; G.burst--; G.cd = G.burst > 0 ? .065 : 60 / w.r; }
    else if (G.fire || G.fresh) { G.fresh = false; if (w.burst) { G.burst = w.burst; } else { shoot(); if (!G) return; G.cd = 60 / w.r; } }
  }
  const k = Math.exp(-dt * 7); G.off.x *= k; G.off.y *= k; G.kick *= Math.exp(-dt * 11); G.adsT = clamp(G.adsT + (G.ads && G.rel <= 0 ? 1 : -1) * dt / w.a, 0, 1);
  if (G.mode !== 'duelo') stepDrones(dt); if (!G || G.over) return; if (G.mode === 'solo') stepSolo(dt); if (G.mode === 'practica') stepPractice();
}
const sm = x => x * x * (3 - 2 * x), seg = (u, a, b) => sm(clamp((u - a) / (b - a), 0, 1));
function poseGun(dt, w, a, scoped) {
  const g = G.guns[G.slot].m, u = g.userData, P = W < H, c = G.rc, v = G.rv, e = sm(a);
  for (let i = 0; i < 2; i++) for (const k of ['z', 'x', 'y', 'r']) { v[k] += (-c[k] * 260 - v[k] * 21) * dt / 2; c[k] += v[k] * dt / 2; } // resorte del retroceso
  const f = V(0, 0, -1).applyQuaternion(cam.quaternion), y = yawOf(f), p = pitOf(f); if (G.lastQ) { const k = Math.min(1, dt * 11); G.sway.x += (clamp(wrap(y - G.lastQ[0]) / Math.max(dt, .008) * .02, -.09, .09) - G.sway.x) * k; G.sway.y += (clamp((p - G.lastQ[1]) / Math.max(dt, .008) * .02, -.09, .09) - G.sway.y) * k; } G.lastQ = [y, p];
  const br = Math.sin(G.t * 1.7) * .0016 * (1 - e * .8), bx = Math.cos(G.t * .85) * .0014 * (1 - e * .8), q = 1 - e;
  const small = ARMA[w.id].c === 'pistola', hx = P ? .042 : .1, hy = P ? -.135 : -.112, hz = (P ? -.34 : -.3) - (small ? .08 : 0), S2 = u.sight, az = S2.f - (S2.f ? .235 : .36);
  let x = hx * q + bx, yy = hy * q - S2.y * e + br, z = hz * q + az * e, rx = .02 * q, ry = (P ? .1 : .07) * q, rz = 0;
  x -= G.sway.x * .35; yy -= G.sway.y * .35; ry += G.sway.x * 1.1; rx -= G.sway.y * .9; rz += G.sway.x * .7; z += c.z * .055; rx += c.x * .06; ry += c.y * .035; rz += c.r * .04; yy += c.x * .004;
  const up = sm(G.up); yy -= up * .2; rx -= up * .7; rz += up * .25;
  // recarga: ladea, suelta la celda, entra la nueva y golpe final
  const cell = u.cell; if (G.rel > 0) { const t = 1 - G.rel / w.rl, tilt = seg(t, 0, .16) * (1 - seg(t, .84, 1)); rx += tilt * .32; rz -= tilt * .5; ry += tilt * .22; x -= tilt * hx * .35; yy += tilt * .035; const outs = seg(t, .12, .32), ins = seg(t, .4, .6); cell.visible = t < .32 || t > .4; cell.position.y = t < .36 ? -outs * .24 : -(1 - ins) * .2; cell.rotation.x = t < .36 ? outs * .5 : (1 - ins) * -.25; const hit = Math.exp(-Math.pow((t - .61) * 28, 2)) + Math.exp(-Math.pow((t - .85) * 28, 2)); yy += hit * .012; rx += hit * .05; if (u.pump) u.pump.position.z = .05 * Math.exp(-Math.pow((t - .84) * 18, 2)); } else { cell.visible = true; cell.position.y = 0; cell.rotation.x = 0; if (u.pump) { G.pumpT = Math.min(1, G.pumpT + dt * 1.9); const k = Math.sin(Math.PI * seg(G.pumpT, .32, 1)); u.pump.position.z = k * .062; rx += k * .07; rz -= k * .05; } }
  if (u.spin) { u.spin.rotation.z += G.spinV * dt; G.spinV *= Math.exp(-dt * 1.7); }
  g.position.set(x, yy, z); g.rotation.set(rx, ry, rz); hand.visible = !(scoped && a > .82) && $('#mark').style.display !== 'grid'; $('#scope').style.opacity = scoped && a > .82 ? 1 : 0;
  u.halos.forEach(h => { h.material.opacity = Math.min(1, h.userData.o * (.75 + G.heat * 2)); });
  G.fl = Math.max(0, G.fl - dt * 17); const on = G.fl > 0 && hand.visible, k = w.sil ? .35 : 1, sz = (.1 + Math.min(.16, w.d / 520)) * k; if (on) { g.updateMatrixWorld(true); const m = g.localToWorld(u.muzzle.clone()); flash.forEach((s, i) => { s.position.copy(m); s.material.color.copy(i ? lin(TV()) : WHITE); s.material.opacity = G.fl; s.scale.setScalar(sz * (i ? 2.6 : 1.2) * (1.3 - G.fl * .3)); if (!i && G.fl > .9) s.material.rotation = rnd(0, 6); }); muzLight.position.copy(m); muzLight.color.copy(lin(TV())); } flash.forEach(s => { s.visible = on; }); muzLight.intensity = on ? G.fl * 5 * k : 0;
}
const arrows = [];
function draw(dt) {
  const w = G.w, a = G.adsT, scoped = w.zoom > 2; cam.fov = 2 * Math.atan(Math.tan(fov * DEG / 2) / (1 + (w.zoom - 1) * a)) / DEG; cam.updateProjectionMatrix();
  stepTracers(dt); if (!G.paused) Fx.step(dt);
  G.shake *= Math.exp(-dt * 7); const sx = G.shake > .02 ? rnd(-9, 9) * G.shake : 0, sy = G.shake > .02 ? rnd(-9, 9) * G.shake : 0, tr = sx || sy ? `translate(${sx}px,${sy}px) ` : ''; canvas.style.transform = tr; $('#cam').style.transform = tr + (a > .01 ? `scale(${1 + (w.zoom - 1) * a})` : tr ? 'scale(1.03)' : '');
  poseGun(dt, w, a, scoped);
  const r = $('#ret'), d = aimDir(), p = project(d), gap = 7 + (w.s * (a > .5 ? .4 : 1) + Math.hypot(G.off.x, G.off.y) / DEG) * 4; r.style.transform = `translate(${p.x - W / 2}px,${p.y - H / 2}px)`; const c = r.children; c[0].style.top = -gap - 12 + 'px'; c[1].style.top = gap + 'px'; c[2].style.left = -gap - 12 + 'px'; c[3].style.left = gap + 'px';
  for (let i = 0; i < 4; i++) c[i].style.opacity = a > .6 ? 0 : 1; if (!r.className.startsWith('hit')) r.className = targets().some(t => test(t, d)) ? 'foe' : '';
  $('#hurt').style.opacity = G.hurt * .8; $('#white').style.opacity = clamp(G.blind * 1.2, 0, 1) * (S.set.flash ? 1 : 0); $('#white').style.background = '#fff'; if (!S.set.flash && G.blind > 0) { $('#white').style.opacity = .85; $('#white').style.background = '#6b5a55'; } $('#smoke').style.opacity = G.smoke > 0 ? .5 : 0;
  // rivales marcados y flechas hacia lo que está fuera de cuadro
  const foes = $('#foes'), off = [];
  for (const f of G.foes) {
    if (!f.dir) continue; if (!f.el) { f.el = document.createElement('div'); f.el.className = 'foe'; f.el.innerHTML = '<div class="fr"></div><div class="lb"><span></span><i><b></b></i></div>'; f.el.querySelector('span').textContent = f.n; foes.append(f.el); }
    const q = project(f.dir), u = H / 2 / Math.tan(cam.fov * DEG / 2), fw = 2 * Math.tan(f.hw || 4.6 * DEG) * u, fh = 2 * Math.tan(f.hh || 13 * DEG) * u, vis = f.alive && !q.back; f.hit = (f.hit || 0) - dt; f.el.style.display = vis ? '' : 'none'; f.el.className = 'foe' + (f.hit > 0 ? ' h' : '') + (f.lost ? ' lost' : ''); f.el.querySelector('span').textContent = f.lost ? `Buscando a ${f.n}` : f.n; f.el.style.opacity = f.smoke ? .3 : 1;
    f.el.style.transform = `translate(${q.x}px,${q.y}px)`; f.el.firstChild.style.width = fw + 'px'; f.el.firstChild.style.height = fh + 'px'; f.el.lastChild.style.top = -fh / 2 - 6 + 'px'; f.el.querySelector('b').style.width = 100 * f.hp / HP_MAX + '%'; if (f.alive && G.live) off.push(q);
  }
  if (G.mode === 'duelo') { // marcos de las personas vistas, mientras se marca
    const mk = Duel.m?.ph === 'mark' || G.remark, pp = mk ? Ojo.people.filter(p => performance.now() - p.at < 500 && !G.foes.some(f => f.aim && f.aim.angleTo(p.dir) < p.hw)) : [], u = H / 2 / Math.tan(cam.fov * DEG / 2), pick1 = mk && Ojo.near(d, 5 * DEG);
    G.pp = G.pp || []; pp.forEach((p, i) => { if (!G.pp[i]) { G.pp[i] = document.createElement('div'); G.pp[i].className = 'per'; foes.append(G.pp[i]); } const q = project(p.dir), e = G.pp[i], w = 2 * Math.tan(p.hw) * u, h = 2 * Math.tan(p.hh) * u; e.className = 'per' + (p === pick1 ? ' on' : ''); e.style.cssText = q.back ? 'display:none' : `width:${w}px;height:${h}px;transform:translate(${q.x - w / 2}px,${q.y - h / 2}px)`; }); for (let i = pp.length; i < G.pp.length; i++) G.pp[i].style.display = 'none';
    const lost = G.live && G.foes.find(f => f.alive && (f.lost || (!Ojo.on && f.dir))); G.remark = !!(lost && lost.lost); $('#remark').style.display = lost ? '' : 'none'; if (lost) $('#remark').textContent = `Marcar a ${lost.n}`; G.rm = lost;
  } else $('#remark').style.display = 'none';
  for (const o of G.drones) { const q = project(o.pos); off.push(q); const see = o.bar > 0 && !q.back && !o.boss && !o.dead; if (see && !o.el) { o.el = document.createElement('div'); o.el.className = 'bar'; o.el.innerHTML = '<b></b>'; foes.append(o.el); } if (o.el) { o.el.style.display = see ? '' : 'none'; if (see) { o.el.style.transform = `translate(${q.x - 28}px,${q.y - 1.7 * o.t.sz / o.dist * H / 2 / Math.tan(cam.fov * DEG / 2) - 12}px)`; o.el.firstChild.style.width = 100 * o.hp / o.max + '%'; } } }
  let n = 0; for (const q of off) { if (!q.back && q.x > 0 && q.x < W && q.y > 0 && q.y < H) continue; if (!arrows[n]) { arrows[n] = document.createElement('div'); arrows[n].className = 'arr'; } if (!arrows[n].parentNode) foes.append(arrows[n]); const an = Math.atan2(-q.vy, q.vx), rr = Math.min(W, H) * .33; arrows[n].style.cssText = `display:block;transform:translate(${W / 2 + Math.cos(an) * rr}px,${H / 2 + Math.sin(an) * rr}px) rotate(${an}rad)`; n++; }
  for (; n < arrows.length; n++) arrows[n].style.display = 'none';
}
let spinDrag = 0, pvPtr = null; canvas.addEventListener('pointerdown', e => { if (!G) pvPtr = e.clientX; }); addEventListener('pointermove', e => { if (pvPtr != null && !G) { spinDrag += (e.clientX - pvPtr) * .012; pvPtr = e.clientX; } }); addEventListener('pointerup', () => { pvPtr = null; });
function menu3D(dt) {
  const on = screenNow === 'home' || screenNow === 'arma', id = viewGun || S.load[0], key = id + JSON.stringify(S.eq[id] || {}) + paintOf(id) + S.tracer;
  if (on && key !== pvId) { if (preview) drop(preview); pvId = key; preview = new THREE.Group(); const g = buildGun(id), b = new THREE.Box3().setFromObject(g), c = b.getCenter(V(0, 0, 0)); g.position.set(-c.x, -c.y, -c.z); const h = g.clone(); h.scale.y = -1; h.position.y = c.y; const a = new THREE.Group(), m = new THREE.Group(); a.add(g); m.add(h); preview.add(a, m); preview.userData = { a, m, t: 0, l: b.max.z - b.min.z, h: b.max.y - b.min.y }; show.add(preview); }
  if (preview) { preview.visible = on; const u = preview.userData, P = W < H, hh = Math.tan(15 * DEG) * 3.2, ww = hh * W / H; u.t += dt; const s = P ? Math.min(ww * 1.72 / u.l, hh * .62 / u.h) : Math.min(ww * .84 / u.l, hh * .95 / u.h), ang = 1.95 + Math.sin(u.t * .45) * .22 + spinDrag, y = hh * .1 + showCam.position.y, fl = y - u.h * s * .5 - .07, bob = Math.sin(u.t * 1.1) * .012; preview.scale.setScalar(s); preview.position.set(P ? 0 : ww * .5, 0, 0); u.a.position.y = (y + bob) / s; u.a.rotation.set(0, ang, 0); u.m.position.y = (2 * fl - y - bob) / s; u.m.rotation.set(0, ang, 0); showFloor.position.y = fl; if (pvPtr == null) spinDrag *= Math.exp(-dt * .8); }
  if (W < H) showCam.setViewOffset(W, H, 0, H * (screenNow === 'home' ? .13 : .235), W, H); else showCam.clearViewOffset();
  R.setClearColor('#120a09', 1); R.clear(); R.render(show, showCam); R.setClearColor('#000000', 0);
}

/* ───────── controles ───────── */
const hold = (q, down, up) => { const e = $(q); e.addEventListener('pointerdown', ev => { ev.preventDefault(); try { e.setPointerCapture(ev.pointerId); } catch {} down(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => e.addEventListener(t, () => up?.())); };
hold('#fire', () => { if (!G) return; G.fire = true; G.fresh = true; if (G.live && G.ammo[G.slot] <= 0) SFX.empty(); }, () => { if (G) G.fire = false; });
hold('#aim', () => { if (G) { G.ads = !G.ads; $('#aim').className = G.ads ? 'on' : ''; } });
hold('#reload', reload); hold('#swap', () => G && G.guns[1] && setSlot(1 - G.slot));
$('#mark button').addEventListener('click', () => Duel.markNow()); hold('#remark', () => { if (G?.rm && Duel.on) { if (Duel.markOn(G.rm) || !Ojo.on) feed(`${G.rm.n} marcado`); else { G.rm.dir = aimDir(); feed('No lo veo'); } } });
$('#pause').addEventListener('click', () => {
  if (!G || G.over) return; if (G.mode === 'duelo') return modal('<h2>¿Salir del duelo?</h2><p>La partida sigue sin vos.</p><div class="row"><button class="hot grow" data-a="no">Seguir jugando</button><button class="line" data-a="si">Salir</button></div>', e => { if (!e.dataset.a) return; closeModal(); if (e.dataset.a === 'si') { Duel.close(); endGame(); go('home'); } });
  G.paused = true; G.fire = false; modal(`<h2>Pausa</h2><button class="hot" data-a="go">Seguir</button><button data-a="cen">Centrar la vista</button>${G.mode === 'solo' ? '<button class="line" data-a="end">Terminar y cobrar</button>' : '<button class="line" data-a="end">Salir</button>'}`, e => { const a = e.dataset.a; if (!a) return; if (a === 'cen') { recenter(); } closeModal(); G.paused = false; if (a === 'end') { if (G.mode === 'solo') soloOver(); else { endGame(); go('home'); } } });
});
addEventListener('keydown', e => { if (!G || e.repeat) return; if (e.code === 'Space') { G.fire = G.fresh = true; e.preventDefault(); } if (e.key === 'r') reload(); if (e.key === 'q') setSlot(1 - G.slot); if (e.key === 'Shift') $('#aim').dispatchEvent(new PointerEvent('pointerdown')); });
addEventListener('keyup', e => { if (G && e.code === 'Space') G.fire = false; });
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

/* ───────── menús ───────── */
let screenNow = '', viewGun = '', tab = '', modalCb = null;
const M = $('#modal'), UI = $('#ui');
function modal(h, cb) { M.innerHTML = `<div class="card">${h}</div>`; M.className = 'on'; modalCb = cb; }
function closeModal() { M.className = ''; modalCb = null; }
M.addEventListener('click', e => { const b = e.target.closest('button'); if (b && modalCb) { SFX.tap(); modalCb(b); } });
const toast = t => modal(`<p>${esc(t)}</p><button data-a="x">Entendido</button>`, closeModal);
const rank = () => [...RANGOS].reverse().find(r => S.wins >= r.v);
const level = () => Math.min(50, Math.floor(S.xp / XP_NIVEL));
const head = (t, back = 'home') => `<div class="head"><button class="dark" data-go="${back}">Volver</button><h2>${t}</h2><span class="coin">${S.coins}</span></div>`;
const price = p => p === 0 ? 'Gratis' : p;
const SCR = {
  home: () => `<div class="home"><div><div class="row sp"><span><b>${esc(S.name || 'Jugador')}</b>, ${rank().n}</span><span class="row"><claude-share></claude-share><span class="coin">${S.coins}</span></span></div><h1 style="margin-top:12px">Duelo <br>Láser</h1></div>
    <div class="stack"><div class="modes"><button class="pic" data-play="solo" style="--p:url(${droneThumb('metralla')})">Solo<small>Oleadas de drones y 11 jefes</small></button><button class="pic" data-play="todos" style="--p:url(${gunThumb('portazo')})">Todos contra todos<small>2 a 4 jugadores</small></button><button class="pic" data-play="equipos" style="--p:url(${gunThumb('eclipse')})">Equipos<small>Hasta 3 contra 3</small></button><button class="hot" data-play="unirse">Unirse<small>Con código o sala abierta</small></button></div>
    <div class="nav"><button data-go="armas">Armas</button><button data-go="equipo">Equipo</button><button data-go="botin">Botín${S.drops || S.spin !== today() ? ' •' : ''}</button><button data-go="pase">Pase${level() > S.claimed ? ' •' : ''}</button><button data-go="ajustes">Ajustes</button></div></div></div>`,
  armas: () => { tab = tab || 'pistola'; return head('Armas') + `<div class="tabs">${Object.entries(CLASES).map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div><div class="list">${ARMAS.filter(a => a.c === tab).map(a => { const o = S.owned.includes(a.id), l = S.load.indexOf(a.id); return `<button class="tile ${l >= 0 ? 'on' : ''}" data-gun="${a.id}"><img alt="" src="${gunThumb(a.id)}"><span class="grow"><b>${a.n}</b><small>${a.d} de daño, ${Math.round(a.r)} por minuto, cargador ${a.m}</small></span><span class="pr">${l >= 0 ? ['Principal', 'Secundaria'][l] : o ? 'Tuya' : a.p ?? 'Pase'}</span></button>`; }).join('')}</div><p style="margin-top:14px"><button class="line" data-play="practica">Probar en práctica</button></p>`; },
  arma: () => {
    const a = ARMA[viewGun], w = statsOf(viewGun), own = S.owned.includes(a.id), l = S.load.indexOf(a.id), sl = RANURAS.find(r => r.id === slotTab), e = S.eq[a.id] || {}, pr = S.parts[a.id] || [];
    const bar = (n, v, m, t) => `<span>${n}</span><i><b style="width:${clamp(100 * v / m, 3, 100)}%"></b></i><span>${t}</span>`;
    const sw = (arr, own, cur, k) => arr.map(p => `<button class="tile ${cur === p.id ? 'on' : ''}" data-${k}="${p.id}"><span class="row"><span class="sw" style="background:${p.v || ARMA[viewGun].col}"></span><b>${p.n}</b></span><span class="pr">${cur === p.id ? 'Puesta' : own.includes(p.id) ? 'Tuya' : p.p == null ? p.nota : price(p.p)}</span></button>`).join('');
    return `<div class="arm">${head(a.n, 'armas')}<div class="gunspace"></div><div class="stack"><div class="bars">${bar('Daño', w.d, 100, Math.round(w.d))}${bar('Cadencia', w.r, 900, Math.round(w.r))}${bar('Cargador', w.m, 60, w.m)}${bar('Recarga', 3.6 - w.rl, 3, w.rl.toFixed(1) + ' s')}${bar('Control', 3 - w.k, 3, w.k.toFixed(1))}${bar('Precisión', 4.5 - w.s, 4.5, w.s.toFixed(1) + '°')}</div>
    ${own ? `<div class="row"><button class="grow ${l === 0 ? 'hot' : ''}" data-load="0">${l === 0 ? 'Es tu principal' : 'Usar de principal'}</button><button class="grow ${l === 1 ? 'hot' : ''}" data-load="1">${l === 1 ? 'Es tu secundaria' : 'Usar de secundaria'}</button></div>
    <h3 style="font-size:26px">Taller</h3><div class="tabs">${RANURAS.map(r => `<button class="${r.id === slotTab ? 'on' : ''}" data-slot="${r.id}">${r.n}${e[r.id] != null ? ' •' : ''}</button>`).join('')}<button class="${slotTab === 'pint' ? 'on' : ''}" data-slot="pint">Pintura</button><button class="${slotTab === 'traza' ? 'on' : ''}" data-slot="traza">Trazador</button></div>
    <div class="list">${sl ? `<button class="tile ${e[sl.id] == null ? 'on' : ''}" data-part="-1"><b>De fábrica</b></button>` + sl.op.map((o, i) => `<button class="tile ${e[sl.id] === i ? 'on' : ''}" data-part="${i}"><span><b>${o.n}</b><small>${fx(o.e)}</small></span><span class="pr">${e[sl.id] === i ? 'Puesta' : pr.includes(sl.id + i) ? 'Tuya' : o.p}</span></button>`).join('') : slotTab === 'pint' ? sw(PINTURAS, S.paints, S.paint[a.id] || 'fab', 'paint') : sw(TRAZAS, S.tracers, S.tracer, 'tracer')}</div>`
      : a.p == null ? `<p>Se consigue en el nivel 50 del pase.</p>` : `<button class="hot" data-buy="${a.id}" ${S.coins < a.p ? 'disabled' : ''}>${S.coins < a.p ? `Te faltan ${a.p - S.coins} monedas` : `Desbloquear por ${a.p}`}</button>`}</div></div>`;
  },
  equipo: () => head('Equipo') + `<p style="margin-bottom:14px">Llevás hasta tres a cada partida. Se recargan en cada ronda y cada diez oleadas.</p><div class="list">${EQUIPO.map(q => { const t = S.gear[q.id] || 0, on = S.gearOn.includes(q.id); return `<div class="tile" style="flex-direction:column;align-items:stretch"><span><b>${q.n}${t ? `, ${t} por ronda` : ''}</b><small>${q.t}</small></span><span class="row">${t < 2 ? `<button class="grow" data-gbuy="${q.id}" ${S.coins < q.p[t] ? 'disabled' : ''}>${t ? 'Llevar dos' : 'Desbloquear'}: ${q.p[t]}</button>` : ''}${t ? `<button class="grow ${on ? 'hot' : 'line'}" data-gon="${q.id}">${on ? 'Equipada' : 'Equipar'}</button>` : ''}</span></div>`; }).join('')}</div>`,
  botin: () => head('Botín') + `<div class="stack"><div class="tile" style="flex-direction:column;align-items:stretch"><span><b style="font-size:30px">${S.drops} ${S.drops === 1 ? 'caja' : 'cajas'} de suministros</b><small>Salen de jefes, duelos ganados y el pase. ${CAJA.map(c => `${c.n} ${c.p}%`).join(', ')}.</small></span><button class="hot" data-a="caja" ${S.drops ? '' : 'disabled'}>Abrir una</button></div>
    <div class="tile" style="flex-direction:column;align-items:stretch"><span><b style="font-size:30px">Giro del día</b><small>Uno gratis por día: monedas, pintura, una granada o tu próxima arma.</small></span><button data-a="giro" ${S.spin === today() ? 'disabled' : ''}>${S.spin === today() ? 'Volvé mañana' : 'Girar'}</button></div></div>`,
  pase: () => { const l = level(); return head('Pase') + `<div class="stack"><div><div class="row sp"><h3 style="font-size:28px">Nivel ${l} de 50</h3><span>${l < 50 ? `${S.xp % XP_NIVEL} de ${XP_NIVEL} XP` : 'Completo'}</span></div><div class="xp"><b style="width:${l < 50 ? S.xp % XP_NIVEL / XP_NIVEL * 100 : 100}%"></b></div></div>${l > S.claimed ? `<button class="hot" data-a="cobrar">Cobrar ${l - S.claimed} ${l - S.claimed === 1 ? 'premio' : 'premios'}</button>` : ''}
    <div class="tabs">${PASE.map((p, i) => i >= S.claimed - 1 ? `<button class="${i < l ? 'on' : ''}">${i + 1}<br>${p.n}</button>` : '').join('')}</div>
    <h3 style="font-size:28px">Rango: ${rank().n}</h3><p>${S.wins} duelos ganados de ${S.matches}. ${RANGOS.filter(r => r.v > S.wins).slice(0, 1).map(r => `Te faltan ${r.v - S.wins} para ${r.n}.`).join('')}</p>
    <h3 style="font-size:28px">Tus mejores oleadas</h3><div class="list">${S.runs.length ? S.runs.map((r, i) => `<div class="tile"><span><b>${i + 1}. Oleada ${r.w}</b><small>${r.k} drones</small></span><span>${esc(r.d)}</span></div>`).join('') : '<p class="muted">Todavía no jugaste en solitario.</p>'}</div></div>`; },
  ajustes: () => head('Ajustes') + `<div class="stack" style="max-width:520px"><label>Tu nombre<input type="text" id="nm" maxlength="14" value="${esc(S.name)}" autocomplete="off"></label>${[['snd', 'Sonido'], ['vib', 'Vibración (sólo Android)'], ['flash', 'Destellos blancos']].map(([k, n]) => `<button class="tile ${S.set[k] ? 'on' : ''}" data-set="${k}"><b>${n}</b><span class="pr">${S.set[k] ? 'Sí' : 'No'}</span></button>`).join('')}<button class="tile" data-set="sens"><b>Sensibilidad al arrastrar</b><span class="pr">${S.set.sens}×</span></button><button data-a="sens">Volver a pedir cámara y movimiento</button><p class="muted">Jugá en un lugar privado y despejado, sin correr. Hay destellos: si te afectan las luces intermitentes, apagalos o no juegues. El progreso queda guardado en este navegador.</p></div>`,
  unirse: () => head('Unirse') + `<div class="stack" style="max-width:520px"><input type="text" id="code" maxlength="4" placeholder="Código de 4 letras" autocapitalize="characters" autocomplete="off" autocorrect="off" style="text-transform:uppercase"><button class="hot" data-a="entrar">Entrar</button><h3 style="font-size:26px">Salas abiertas</h3><div id="open" class="stack"><p class="muted">Buscando…</p></div></div>`,
  sala: () => {
    const m = Duel.m; if (!m) return SCR.home(); const h = Duel.host(), eq = m.mode === 'equipos', a = Duel.all();
    return `<div class="head"><button class="dark" data-a="salir">Salir</button><h2>${eq ? 'Equipos' : 'Todos contra todos'}</h2></div><div class="stack" style="max-width:640px"><div class="row sp"><span>Código de la sala<br><span class="code">${esc(Duel.code)}</span></span>${HOSTED ? '<claude-share></claude-share>' : '<button data-a="invitar">Invitar</button>'}</div><div class="list">${a.map(([k, p]) => `<div class="tile ${p.rdy ? 'on' : ''}"><span><b>${esc(Duel.nm(k))}${k === Duel.net.me ? ' (vos)' : ''}</b><small>${[...RANGOS].reverse().find(r => N0(p.wins) >= r.v).n}${eq ? `, ${p.tm ? 'Equipo Sol' : 'Equipo Cian'}` : ''}</small></span><span class="pr">${p.host ? 'Anfitrión' : p.rdy ? 'Listo' : 'Esperando'}</span></div>`).join('')}</div>
    ${eq ? '<button data-a="team">Cambiarme de equipo</button>' : ''}
    ${h ? `<div class="row"><button class="grow line" data-a="rounds">Al mejor de ${m.rounds}</button><button class="grow line" data-a="even">${m.even ? 'Sin mejoras: iguales' : 'Con mejoras del taller'}</button></div><button class="hot" data-a="start">Empezar</button>` : `<p>Al mejor de ${m.rounds}, ${m.even ? 'armas sin mejoras' : 'con mejoras del taller'}.</p><button class="${Duel.s.rdy ? '' : 'hot'}" data-a="ready">${Duel.s.rdy ? 'Listo. Tocá para cancelar' : 'Estoy listo'}</button>`}
    <p class="muted">Pónganse separados unos metros, viéndose de cuerpo entero y con buena luz. Cada uno marca a sus rivales y el juego los sigue por la cámara aunque se muevan; taparse sirve. Muévanse de a pasos cortos y mirando por dónde van.</p></div>`;
  },
};
let slotTab = 'mira';
const FXN = { d: ['daño', 1], r: ['cadencia', 1], m: ['cargador', 1], rl: ['tiempo de recarga', 0], a: ['tiempo de apuntado', 0], k: ['retroceso', 0], s: ['dispersión', 0] };
const fx = e => Object.entries(e).map(([k, v]) => k === 'zoom' ? `Aumento ${v}×` : k === 'sil' ? 'disparo silencioso' : `${v > 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 100)}% ${FXN[k][0]}`).join(', ');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function go(s) { const same = s === screenNow, y = UI.scrollTop, tx = same ? UI.querySelector('.tabs')?.scrollLeft : 0; screenNow = s; if (s === 'home') viewGun = ''; UI.innerHTML = SCR[s](); UI.scrollTop = same ? y : 0; if (tx) UI.querySelector('.tabs').scrollLeft = tx; if (s === 'unirse') { Lobby.enter().then(() => Lobby.draw()); Net.ready.then(ok => { if (!ok && $('#open')) $('#open').innerHTML = `<p>${netMsg('sin-sala')}</p>`; }); } if (s === 'sala') Lobby.publish(); }
const netMsg = c => ({ tarda: 'No se pudieron conectar los teléfonos. Prueben los dos en el mismo wifi.', 'sin-sala': HOSTED ? 'Para jugar con otros, abrí el juego en Safari con tu cuenta de Claude iniciada. Quien juegue con vos necesita que le compartas el juego.' : 'Falta el servidor. Iniciá server.js y abrí el juego desde ahí.', 'no-existe': 'No hay ninguna sala con ese código.', empezada: 'Esa partida ya empezó. Esperá a que termine.', llena: 'La sala está llena.' }[c] || 'No se pudo conectar. Probá de nuevo.');

function giveGun(id) { if (S.owned.includes(id)) { S.coins += 400; return '400 monedas'; } S.owned.push(id); return `el arma ${ARMA[id].n}`; }
function openBox() {
  if (!S.drops) return; S.drops--; let r = Math.random() * 100, i = 0; while (r > CAJA[i].p && i < 3) r -= CAJA[i++].p; let t;
  const lock = arr => arr.filter(x => !S.paints.includes(x.id) && !S.tracers.includes(x.id));
  if (i < 2) { const c = Math.round(i ? rnd(80, 150) : rnd(25, 55)); S.coins += c; t = `${c} monedas`; }
  else if (i === 2) { const p = pick(lock([...PINTURAS, ...TRAZAS]).concat([null])); if (p) { (PINTURAS.includes(p) ? S.paints : S.tracers).push(p.id); t = `${PINTURAS.includes(p) ? 'la pintura' : 'el trazador'} ${p.n}`; } else { S.coins += 300; t = '300 monedas'; } }
  else { const g = ARMAS.filter(a => a.p && !S.owned.includes(a.id)); if (g.length) t = giveGun(pick(g).id); else { S.coins += 800; t = '800 monedas'; } }
  save(); SFX.good(); go('botin'); modal(`<h2>Caja ${CAJA[i].n.toLowerCase()}</h2><p>Te tocó ${t}.</p><button class="hot" data-a="x">Guardar</button>`, closeModal);
}
function spinDay() {
  if (S.spin === today()) return; S.spin = today(); const r = Math.random(); let t;
  if (r < .72) { const c = pick([30, 50, 75, 120]); S.coins += c; t = `${c} monedas`; } else if (r < .86) { S.drops++; t = 'una caja de suministros'; }
  else if (r < .97) { if (!S.gear.granada) { S.gear.granada = 1; if (S.gearOn.length < 3) S.gearOn.push('granada'); t = 'la granada'; } else { S.coins += 150; t = '150 monedas'; } }
  else { const g = ARMAS.filter(a => a.p && !S.owned.includes(a.id)).sort((a, b) => a.p - b.p)[0]; if (g) t = giveGun(g.id); else { S.coins += 500; t = '500 monedas'; } }
  save(); SFX.good(); go('botin'); modal(`<h2>Giro del día</h2><p>Te tocó ${t}.</p><button class="hot" data-a="x">Guardar</button>`, closeModal);
}
function claimPass() { const got = []; while (S.claimed < level()) { const p = PASE[S.claimed++]; got.push(p.n); if (p.t === 'mon') S.coins += p.v; if (p.t === 'caja') S.drops++; if (p.t === 'arma') giveGun(p.id); if (p.t === 'pint' && !S.paints.includes(p.id)) S.paints.push(p.id); if (p.t === 'traza' && !S.tracers.includes(p.id)) S.tracers.push(p.id); } save(); SFX.good(); go('pase'); modal(`<h2>Premios del pase</h2><p>${got.join(', ')}.</p><button class="hot" data-a="x">Guardar</button>`, closeModal); }

/* antes de la primera partida: nombre, reglas y permisos */
function ready(next) {
  if (S.name && Sens.asked) return next();
  modal(`<h2>Antes de jugar</h2><label>Tu nombre<input type="text" id="pn" maxlength="14" value="${esc(S.name)}" autocomplete="off" placeholder="Jugador"></label><p>El juego usa la cámara para mostrar el lugar y el movimiento del teléfono para apuntar. La imagen no sale de tu teléfono.</p><p>Jugá en un lugar privado y despejado. En los duelos el juego reconoce a las personas para seguirlas, todo dentro del teléfono. No corras mirando la pantalla. Hay destellos.</p><button class="hot" data-a="ok">Activar cámara y movimiento</button><button class="line" data-a="no">Jugar sin cámara</button>`,
    async b => {
      S.name = ($('#pn').value.trim() || 'Jugador').slice(0, 14); save(); b.disabled = true;
      if (b.dataset.a === 'ok') { b.textContent = 'Activando…'; await sensorsOn(); } else { audioOn(); Sens.asked = true; }
      closeModal(); if (screenNow === 'home') go('home');
      if (b.dataset.a === 'ok' && (!Sens.cam || !Sens.motion)) modal(`<h2>${Sens.cam ? 'Sin sensor de movimiento' : Sens.motion ? 'Sin cámara' : 'Sin cámara ni movimiento'}</h2><p>${HOSTED ? 'Dentro de la app de Claude no están disponibles. Abrí este juego en Safari para tener la cámara y apuntar girando.' : 'Revisá los permisos de Safari para esta página y que la dirección empiece con https.'}</p><p>Mientras tanto podés jugar igual${Sens.motion ? '' : ': arrastrá el dedo por la pantalla para apuntar'}.</p><button class="hot" data-a="again">Probar otra vez</button><button class="line" data-a="x">Seguir así</button>`, async x => { if (!x.dataset.a) return; if (x.dataset.a === 'again') { x.disabled = true; x.textContent = 'Activando…'; await sensorsOn(); } closeModal(); next(); }); else next();
    });
}
const newCode = () => Array.from({ length: 4 }, () => pick([...'ABCDEFGHJKLMNPRSTUVXYZ'])).join('');
async function openSquad(code, cfg) { modal('<h2>Conectando…</h2>', null); try { await Duel.open(code, cfg); closeModal(); } catch (e) { Duel.close(); toast(netMsg(e.message)); } }
const PLAY = { solo: () => ready(startSolo), practica: () => ready(startPractice), todos: () => ready(() => openSquad(newCode(), 'todos')), equipos: () => ready(() => openSquad(newCode(), 'equipos')), unirse: () => ready(() => go('unirse')) };
UI.addEventListener('change', e => { if (e.target.id === 'nm') { S.name = e.target.value.trim().slice(0, 14) || 'Jugador'; save(); } });
UI.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; audioOn(); SFX.tap(); const d = b.dataset, pay = p => { if (S.coins < p) { toast(`Te faltan ${p - S.coins} monedas.`); return false; } S.coins -= p; return true; };
  if (d.go) return go(d.go); if (d.play) return PLAY[d.play](); if (d.code) return openSquad(d.code);
  if (d.tab) { tab = d.tab; return go('armas'); } if (d.gun) { viewGun = d.gun; return go('arma'); } if (d.slot) { slotTab = d.slot; return go('arma'); }
  const g = viewGun, own = S.eq[g] = S.eq[g] || {};
  if (d.buy && pay(ARMA[g].p)) { S.owned.push(g); SFX.good(); }
  if (d.load) { const i = +d.load, j = S.load.indexOf(g); if (j >= 0 && j !== i) S.load[j] = S.load[i]; S.load[i] = g; }
  if (d.part) { const i = +d.part; if (i < 0) delete own[slotTab]; else { const k = slotTab + i, l = S.parts[g] = S.parts[g] || []; if (!l.includes(k)) { if (!pay(RANURAS.find(r => r.id === slotTab).op[i].p)) return; l.push(k); } own[slotTab] = i; } }
  for (const [k, arr, list] of [['paint', PINTURAS, S.paints], ['tracer', TRAZAS, S.tracers]]) if (d[k]) { const p = arr.find(x => x.id === d[k]); if (!list.includes(p.id)) { if (p.p == null || !pay(p.p)) return; list.push(p.id); } if (k === 'paint') S.paint[g] = p.id; else S.tracer = p.id; }
  if (d.buy || d.load || d.part || d.paint || d.tracer) { save(); return go('arma'); }
  if (d.gbuy) { const q = EQUIPO.find(x => x.id === d.gbuy), t = S.gear[q.id] || 0; if (!pay(q.p[t])) return; S.gear[q.id] = t + 1; if (!t && S.gearOn.length < 3) S.gearOn.push(q.id); save(); return go('equipo'); }
  if (d.gon) { const i = S.gearOn.indexOf(d.gon); if (i >= 0) S.gearOn.splice(i, 1); else if (S.gearOn.length < 3) S.gearOn.push(d.gon); else return toast('Ya llevás tres. Sacá una primero.'); save(); return go('equipo'); }
  if (d.set) { S.set[d.set] = d.set === 'sens' ? { 1: 1.5, 1.5: 2, 2: .6, .6: 1 }[S.set.sens] || 1 : S.set[d.set] ? 0 : 1; save(); return go('ajustes'); }
  switch (d.a) {
    case 'caja': return openBox(); case 'giro': return spinDay(); case 'cobrar': return claimPass();
    case 'sens': Sens.asked = false; return ready(() => {});
    case 'entrar': { const c = $('#code').value.toUpperCase().replace(/[^A-Z]/g, ''); return c.length === 4 ? openSquad(c) : toast('El código tiene cuatro letras.'); }
    case 'invitar': { const url = location.origin + location.pathname + '#' + Duel.code, t = { title: 'Duelo Láser', text: `Entrá a mi sala: ${Duel.code}`, url }; return navigator.share ? navigator.share(t).catch(() => {}) : navigator.clipboard?.writeText(url).then(() => toast('Link copiado.'), () => toast(url)); }
    case 'salir': Duel.close(); return go('home');
    case 'ready': Duel.s.rdy = Duel.s.rdy ? 0 : 1; Duel.push(); return go('sala');
    case 'team': Duel.s.tm = Duel.s.tm ? 0 : 1; Duel.push(); return go('sala');
    case 'rounds': Duel.m.rounds = { 1: 3, 3: 5, 5: 1 }[Duel.m.rounds]; Duel.push(); return go('sala');
    case 'even': Duel.m.even = !Duel.m.even; Duel.push(); return go('sala');
    case 'start': return Duel.start();
  }
});
go('home'); requestAnimationFrame(frame); document.fonts?.ready.then(() => { thumbs.clear(); pvId = ''; if (screenNow === 'home' && !G) go('home'); });
{ const c = location.hash.slice(1).toUpperCase(); if (!HOSTED && /^[A-Z]{4}$/.test(c)) { history.replaceState(null, '', location.pathname); ready(() => openSquad(c)); } }
