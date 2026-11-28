import * as THREE from 'three';
import { Pipeline } from './post.js';
import { studio } from './env.js';
import { Mats, U, glassMat } from './mats.js';
import { buildInstrument, screenTexture, pathAt, PERIM, GLOBE, MAG_TOP, GAP, LS, RT } from './model.js';
import { buildCell, updateCell, loadCellMaps, CU, rimHue } from './cell.js';
import { buildFog, updateFog } from './fog.js';
import { buildFigures, updateFigures } from './figures.js';
import * as TL from './timeline.js';
import { TXT } from './text.js';

const qs = new URLSearchParams(location.search);
const num = (k, d) => (qs.has(k) && qs.get(k) !== '' ? parseFloat(qs.get(k)) : d);
const $ = (s) => document.querySelector(s);
const FIG_W = 1028, FIG_H = 700;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const W = (k) => (TAU * k) / 25;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const { sm, jr } = TL;

// ---------- page fit ----------
function fit() {
  const f = Math.max(0.2, Math.min(innerWidth / 1028, innerHeight / 1440));
  document.documentElement.style.setProperty('--fit', f.toFixed(4));
  return f;
}
let FIT = fit();

// ---------- callouts ----------
const coRoot = $('.callouts');
TXT.parts.forEach((p, i) => {
  const el = document.createElement('i');
  el.className = 'co';
  el.innerHTML = `<b>${i + 1}</b><span>${p.name}</span>`;
  coRoot.appendChild(el);
});
const CO = [...document.querySelectorAll('.co')];
const STATUS = $('.foot .status');

// ---------- renderer and the room ----------
const canvas = $('.fig canvas');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
studio(renderer, scene, { env: num('env', 0.62), key: num('key', 2.0), rim: num('rim', 0.75) });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShadowMaterial({ opacity: 0.14, depthWrite: false }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = -2; scene.add(ground);
const softTex = (w, h, r) => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.shadowColor = '#000'; x.shadowBlur = 30; x.shadowOffsetX = 512; x.fillStyle = '#000';
  x.beginPath(); x.roundRect(-512 + 128 - w / 2, 128 - h / 2, w, h, r); x.fill();
  return new THREE.CanvasTexture(c);
};
const blob = new THREE.Mesh(new THREE.PlaneGeometry(7.0 * 1.25, 4.3 * 1.35), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softTex(200, 170, 30), transparent: true, opacity: 0.24, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; blob.position.set(0, 0.003, 0); blob.renderOrder = -1; scene.add(blob);

// ---------- the track ----------
const mats = new Mats();
const { parts, live } = buildInstrument(mats);
const G = {};
for (const p of parts) { scene.add(p.node); G[p.name] = p; }
// LEDs on the front panel each get their own light
const ledMats = live.leds.map((m) => (m.material = new THREE.MeshBasicMaterial({ color: '#ffffff' })));
live.cupLed.material = new THREE.MeshBasicMaterial({ color: '#ffffff' });
// the screen: the temperature of the disc and the lap
const scrTex = screenTexture((x, k, lap) => {
  x.fillStyle = '#7fd8ff'; x.font = '500 44px "JetBrains Mono", monospace'; x.textBaseline = 'middle'; x.textAlign = 'left';
  x.fillText(k, 18, 38); x.font = '500 17px "JetBrains Mono", monospace'; x.fillStyle = '#ff7ac8'; x.fillText('K', 150, 28);
  x.fillStyle = '#9fb3c4'; x.fillText(lap, 18, 76);
});
{ const m = live.screen.material; m.map = scrTex; m.emissiveMap = scrTex; m.emissive = new THREE.Color(1, 1, 1); m.emissiveIntensity = 1.3; m.needsUpdate = true; }
let scrLast = '';
if (document.fonts) document.fonts.ready.then(() => { scrLast = ''; });

// the globe: a thin glass flask of medium, round with a short neck, riding in the cradle
const flask = (() => {
  const R = GLOBE.r, nr = 0.16, top = live.neckY + 0.14 - GLOBE.y, pts = [];
  const phN = Math.asin(nr / R);
  for (let i = 0; i <= 64; i++) { const ph = Math.PI - (Math.PI - phN) * (i / 64); pts.push(new THREE.Vector2(Math.max(1e-4, Math.sin(ph) * R), Math.cos(ph) * R)); }
  pts.push(new THREE.Vector2(nr, top));
  return new THREE.LatheGeometry(pts, 96);
})();
const globe = new THREE.Mesh(flask, glassMat({ base: 0.012, edge: 0.5, iri: 0.28, env: 0.9, tint: '#e6f2ff', clamp: 0.75 }));
globe.renderOrder = 6; scene.add(globe);
// a soft shadow of the cup on the magnets: it never touches them
const onBed = `float onBed(vec3 w){ float ax = abs(w.x) - ${(LS / 2).toFixed(3)};
  float dl = ax <= 0. ? abs(abs(w.z) - ${RT.toFixed(3)}) : abs(length(vec2(ax, w.z)) - ${RT.toFixed(3)});
  return smoothstep(0.6, 0.52, dl); }`;
const cupShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.ShaderMaterial({
  uniforms: { opacity: { value: 0.3 }, uMap: { value: softTex(130, 130, 65) } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float opacity; uniform sampler2D uMap; varying vec2 vUv; varying vec3 vW; ${onBed}
    void main(){ gl_FragColor = vec4(vec3(0.08, 0.1, 0.14), texture2D(uMap, vUv).a * opacity * onBed(vW)); }`
}));
cupShadow.rotation.x = -Math.PI / 2; cupShadow.renderOrder = 2; scene.add(cupShadow);
// the halo: a ring of colour on the magnets under the cup, where the field is pinned
const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.95, 96, 1), new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uA: { value: 1 }, uRamp: CU.uRamp }, transparent: true, depthWrite: false,
  // light added on top of the magnets; the alpha of what is under it is left as it is
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float uT; uniform float uA; uniform sampler2D uRamp; varying vec2 vP; varying vec3 vW;
    void main(){ float r = length(vP), a = atan(vP.y, vP.x);
      // only on the bed: how far from the centre line of the oval
      float ax = abs(vW.x) - ${(LS / 2).toFixed(3)};
      float dl = ax <= 0. ? abs(abs(vW.z) - ${RT.toFixed(3)}) : abs(length(vec2(ax, vW.z)) - ${RT.toFixed(3)});
      float band = exp(-pow((r - 0.66) / 0.12, 2.)) * (0.65 + 0.35 * sin(a * 6. - uT * 2.5132)) * smoothstep(0.6, 0.5, dl);
      vec3 c = texture2D(uRamp, vec2(fract(a / 6.2832 + uT * 0.04), .5)).rgb;
      gl_FragColor = vec4(c * band * uA * 0.55, 1.); }`
}));
halo.rotation.x = -Math.PI / 2; halo.renderOrder = 3; scene.add(halo);
// the vapour
const fog = buildFog();
scene.add(fog.pts);

// debugging: ?hide=fog,halo,shadow,globe,blob takes things out of the picture
if (qs.has('hide')) { const H = { fog: fog.pts, halo, shadow: cupShadow, globe, blob, ground, ...Object.fromEntries(parts.map((p) => [p.name, p.node])) }; qs.get('hide').split(',').forEach((k) => H[k] && (H[k].visible = false)); }

// ---------- the cell, in the globe ----------
const maps = await loadCellMaps();
const cell = buildCell(maps);
const CELL_SCALE = 0.95;
cell.group.scale.setScalar(CELL_SCALE);
cell.group.rotation.order = 'YXZ';
scene.add(cell.group);

// ---------- camera ----------
const camera = new THREE.PerspectiveCamera(18, FIG_W / FIG_H, 0.4, 80);
const pipe = new Pipeline(renderer, CU.uRamp.value);
// each station rides beside the globe and leans toward its organelle, the whole cell and the track round it in frame
const lean = (k, w = 0.34) => { const a = cell.anchors[k]; return [-w * a.x * CELL_SCALE, -w * a.y * CELL_SCALE]; };
// wide: beside the globe, the whole cell and the track in frame; close: zoomed onto the organelle, the paper
// still showing past the edge of the cell
const S = (k, az, el, d) => ({
  wide: TL.P9([0, -0.12, 0], az, el, d, ...lean(k, 0.3), 1, 18),
  close: TL.P9([0, 0, 0], az - 8, el - 4, d * 0.84, ...lean(k, 0.62), 1, 14.5)
});
const camAt = TL.makeCamera([
  S('nucleus', 66, 18, 11.4),
  S('ribosomes', 34, 20, 11.2),
  S('er', 24, 17, 11.4),
  S('golgi', 72, 22, 11.6),
  S('mito', 106, 19, 11.4),
  S('membrane', 138, 16, 11.6)
]);

// ---------- adaptive size: a ladder of quality tiers ----------
const TIERS = [[1, 4, true], [1, 2, true], [0.86, 2, true], [0.86, 2, false], [0.72, 2, false], [0.6, 2, false]];
let tier = Math.min(TIERS.length - 1, num('tier', 0));
const DPR_CAP = num('dpr', 2);
let PW = 0, PH = 0;
function resize() {
  FIT = fit();
  const T = TIERS[tier];
  const pr = Math.min(window.devicePixelRatio || 1, DPR_CAP) * FIT * T[0] * num('scale', 1);
  PW = Math.round(FIG_W * pr); PH = Math.round(FIG_H * pr);
  renderer.setSize(PW, PH, false);
  pipe.msaa = Math.min(num('msaa', 4), T[1]);
  pipe.aoOn = num('ao', 1) > 0 && T[2];
  pipe.setSize(PW, PH);
}
resize();

// ---------- the track at work ----------
const ledCol = new THREE.Color(), tmpC = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
const ride = { p: new THREE.Vector3(), q: null, bank: 0 };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3(), globeC = new THREE.Vector3();
function rideAt(t) {
  const u = TL.lapAt(t), q = pathAt(u);
  // bank into the bends a touch, read off the turn of the heading just ahead and behind
  const a0 = pathAt(u - 0.025).a, a1 = pathAt(u + 0.025).a;
  let da = a1 - a0; if (da < -Math.PI) da += Math.PI * 2;
  ride.q = q; ride.bank = -0.1 * da / 0.785;
  ride.p.set(q.x, Math.sin(W(10) * t) * 0.012, q.z);
  return ride;
}
function updateTrack(t, rd) {
  const u = TL.lapAt(t);
  // magnets near the cup take the colours of the rim; a faint wave runs on ahead of it
  const us = live.magnetU;
  for (let i = 0; i < us.length; i++) {
    let d = us[i] - u; d -= Math.round(d);
    const near = Math.exp(-Math.pow(d * PERIM / 0.95, 2));
    const ahead = 0.25 * Math.max(0, Math.sin((d * PERIM) * 2.2 - W(25) * t * 2)) * Math.exp(-Math.abs(d * PERIM) / 2.2);
    const k = Math.min(1, near + ahead);
    tmpC.setHSL(((rimHue(us[i] * 720 + t * 14.4) / 360) % 1 + 1) % 1, 0.9, 0.62, THREE.SRGBColorSpace);
    live.magnets.setColorAt(i, ledCol.copy(WHITE).lerp(tmpC, k * 0.85));
  }
  live.magnets.instanceColor.needsUpdate = true;
  ledMats.forEach((m, i) => {
    const on = 0.5 + 0.5 * Math.sin(W(25) * t - i * 0.8);
    ledCol.setHSL((i / 10 + t / 25) % 1, 1, 0.55, THREE.SRGBColorSpace).multiplyScalar(0.25 + 1.6 * on * on);
    m.color.copy(ledCol);
  });
  live.cupLed.material.color.setHSL((t / 25 * 3) % 1, 1, 0.6, THREE.SRGBColorSpace).multiplyScalar(1.2 + 0.8 * Math.sin(W(25) * t));
  G.magnets.pulse.value = 0.5 + 0.5 * Math.sin(W(20) * t);
  // the cup: on the track, its heading, a little bank into the bends, a slow turn of its own
  const c = live.cup;
  c.position.set(rd.q.x, MAG_TOP + GAP + rd.p.y, rd.q.z);
  qa.setFromAxisAngle(AY, rd.q.a + W(1) * t);
  qb.setFromAxisAngle(ax.set(Math.cos(rd.q.a), 0, -Math.sin(rd.q.a)), rd.bank);
  c.quaternion.copy(qb).multiply(qa);
  c.updateMatrixWorld(true);
  globeC.set(0, GLOBE.y - MAG_TOP - GAP, 0).applyQuaternion(c.quaternion).add(c.position);
  globe.position.copy(globeC); globe.quaternion.copy(qb);
  cupShadow.position.set(rd.q.x, MAG_TOP + 0.012, rd.q.z);
  cupShadow.material.uniforms.opacity.value = 0.26 + 0.03 * Math.sin(W(10) * t);
  halo.position.set(rd.q.x, MAG_TOP + 0.01, rd.q.z);
  halo.material.uniforms.uT.value = t;
  const kel = (77.36 + 0.05 * Math.sin(W(5) * t) + 0.03 * Math.sin(W(13) * t)).toFixed(1);
  const lap = `lap ${(u * 1.34).toFixed(2)} m  5.3 cm/s`;
  const key = kel + lap;
  if (key !== scrLast) { scrLast = key; scrTex.userData.draw(kel, lap); }
}

// ---------- callouts, status ----------
const proj = new THREE.Vector3();
const KEYS = ['nucleus', 'ribosomes', 'er', 'golgi', 'mito', 'membrane'];
function updateCallouts(t, win) {
  const act = TL.stationAt(t);
  cell.group.updateMatrixWorld(true);
  for (let i = 0; i < CO.length; i++) {
    const el = CO[i];
    if (i < 6) proj.copy(cell.anchors[KEYS[i]]).applyMatrix4(cell.inner.matrixWorld);
    else if (i === 6) proj.set(0, -0.12, 0.58).applyMatrix4(live.cup.matrixWorld);
    else { const q = pathAt(TL.lapAt(t) + 0.085, 0.32); proj.set(q.x, MAG_TOP, q.z); }
    proj.project(camera);
    let v = TL.calloutVis(t, i);
    const on = act === i;
    if (el._on !== on) { el.classList.toggle('on', on); el._on = on; }
    if (win > 0.02 && !on) v *= 1 - Math.min(1, win * 1.4);
    const edge = Math.min(1 - Math.abs(proj.x), 1 - Math.abs(proj.y));
    v *= clamp(edge / 0.06) * (proj.z < 1 ? 1 : 0);
    if (v < 0.01) { if (el._o !== 0) { el.style.opacity = '0'; el._o = 0; } continue; }
    const flip = proj.x > 0.45;
    if (el._f !== flip) { el.classList.toggle('flip', flip); el._f = flip; }
    el.style.transform = `translate3d(${((proj.x * 0.5 + 0.5) * FIG_W).toFixed(2)}px,${((0.5 - proj.y * 0.5) * FIG_H).toFixed(2)}px,0) scale(${(0.6 + 0.4 * v).toFixed(3)})`;
    el.style.opacity = v.toFixed(3); el._o = v;
  }
}
let lastStatus = '';
function updateStatus(t) {
  let e = TXT.events[0]; for (const x of TXT.events) if (t >= x[0]) e = x;
  if (e[1] !== lastStatus) { STATUS.textContent = e[1]; lastStatus = e[1]; }
}
// the scan line crosses the panel every five seconds
function scanU(tm) {
  const p = (((tm - 0.6) % 5) + 5) % 5;
  return p < 3.4 ? -0.06 + 1.4 * p / 3.4 : 9;
}

// ---------- drawings and the three text plates ----------
const FIGS = buildFigures(document);
const PLROOT = $('.plates');
const PL = [...document.querySelectorAll('.pl')].map((el) => ({ el, v: el.querySelector('.v'), u: el.querySelector('s u'), txt: '', w: '', on: false }));
const PLATE_OF = [0, 0, 0, 1, 1, 2];
function updatePlates(t) {
  const st = TL.stationAt(t);
  const act = st >= 0 ? PLATE_OF[st] : 2;
  const back = 1 - sm(jr(t, 22.6, 24.6));          // everything winds back before the loop closes
  const nt = Math.round(1140 * sm(jr(t, 2.6, 9.8)) * back);
  const atp = Math.round(36 * sm(jr(t, 10.2, 14.8)) * back);
  const gap = (12 + 0.04 * Math.sin(W(10) * t)).toFixed(2);
  const vals = [`${nt.toLocaleString('en-US')} nt`, `${atp} ATP`, `${gap} mm`];
  const bars = [jr(t, 2.5, 10) * back, jr(t, 10, 17.5) * back, TL.lapAt(t)];
  PL.forEach((P, i) => {
    if (P.txt !== vals[i]) { P.v.textContent = vals[i]; P.txt = vals[i]; }
    const w = (clamp(bars[i]) * 100).toFixed(1) + '%';
    if (P.w !== w) { P.u.style.width = w; P.w = w; }
    const on = act === i;
    if (P.on !== on) { P.el.classList.toggle('on', on); P.on = on; }
  });
  const touring = true;
  if (PLROOT._t !== touring) { PLROOT.classList.toggle('touring', touring); PLROOT._t = touring; }
}

// ---------- one frame ----------
const camV = { t: new THREE.Vector3(), d: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() };
function frame(t) {
  renderer.info.reset();
  U.uTime.value = t;
  const sw = TL.sweepY(t);
  U.uSweep.value = sw; CU.uSweep.value = sw;
  const rd = rideAt(t);
  updateTrack(t, rd);
  // camera: a fixed point in the room, or an offset that rides with the globe
  const z = qs.has('cam') ? qs.get('cam').split(',').map(Number) : camAt(t);
  const f = z[8] ?? 0;
  camV.t.set(z[0], z[1], z[2]).addScaledVector(globeC, f);
  const az = z[3] * DEG, el = z[4] * DEG;
  camV.d.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  camera.position.copy(camV.t).addScaledVector(camV.d, z[5]);
  camera.lookAt(camV.t);
  camera.updateMatrix();
  camV.r.setFromMatrixColumn(camera.matrix, 0); camV.u.setFromMatrixColumn(camera.matrix, 1);
  camera.position.addScaledVector(camV.r, -(z[6] || 0)).addScaledVector(camV.u, -(z[7] || 0));
  camera.fov = z[9] ?? 18;
  camera.near = Math.max(0.3, z[5] - 9); camera.far = z[5] + 16;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  // the cell turns in the medium to face whoever looks, with a slow sway
  cell.group.position.copy(globeC);
  const hx = camera.position.x - globeC.x, hz = camera.position.z - globeC.z, hy = camera.position.y - globeC.y;
  cell.group.rotation.y = Math.atan2(hx, hz) + 0.07 * Math.sin(W(5) * t);
  cell.group.rotation.x = -0.6 * Math.atan2(hy, Math.hypot(hx, hz)) + 0.03 * Math.sin(W(4) * t + 1);
  const lens = Math.tan(camera.fov / 2 * DEG), pxU = PH / (2 * lens);
  updateCell(cell, t, TL.flowAt(t), pxU * CELL_SCALE);
  updateFog(fog, t, TL.lapAt, live.vent, pxU);
  const win = sm(clamp((12.8 - z[5] * lens / Math.tan(9 * DEG)) / 4));       // how close it looks, lens included
  updateCallouts(t, win);
  updateStatus(t);
  const sU = scanU(Math.max(0, t - 0.5));
  updateFigures(FIGS, t, TL.stationAt(t), TL.lapAt(t), sU);
  updatePlates(t);
  pipe.render(scene, camera, {
    exposure: num('exp', 1.0), ao: num('aos', 0.85), aoRadius: Math.min(0.3, Math.max(0.05, z[5] * 0.012)),
    window: win, bloom: num('bloom', 0.3), scan: sU < 8 ? sU : -9, time: t
  });
}

// ---------- the clock: a 25 s loop, pause on click or space ----------
const FIXED = qs.has('t') ? num('t', 8) : null;
let t0 = performance.now(), paused = false, pausedAt = 0, raf = 0, last = performance.now();
const hint = $('.hint');
const fpsEl = $('.fps');
let showFps = qs.has('fps');
if (showFps) fpsEl.classList.add('on');
const ft = new Float32Array(120); let fi = 0, fn = 0, slow = 0, guard = performance.now() + 2500, lastTier = 0, lastFps = 0;
function watch(now, dt) {
  if (dt > 250 || now < guard) return;
  ft[fi] = dt; fi = (fi + 1) % ft.length; fn = Math.min(fn + 1, ft.length);
  slow = slow * 0.985 + (dt > 21 ? 1 : 0) * 0.015;
  if (!qs.has('lock') && slow > 0.34 && tier < TIERS.length - 1 && now - lastTier > 2200) { tier++; lastTier = now; slow = 0; resize(); }
  if (showFps && now - lastFps > 400) {
    lastFps = now; let s = 0, w = 0; for (let i = 0; i < fn; i++) { s += ft[i]; w = Math.max(w, ft[i]); }
    const a = s / Math.max(1, fn);
    fpsEl.textContent = `${(1000 / a).toFixed(0)} fps · ${a.toFixed(1)} ms avg · ${w.toFixed(1)} ms worst · ${PW}×${PH} · tier ${tier} · ${renderer.info.render.calls} calls · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris`;
  }
}
function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = now - last; last = now;
  frame(((((now - t0) / 1000) % TL.LOOP) + TL.LOOP) % TL.LOOP);
  watch(now, dt);
}
function pause(p) {
  if (FIXED !== null || p === paused) return;
  paused = p;
  if (p) { pausedAt = performance.now(); cancelAnimationFrame(raf); hint.classList.add('show'); }
  else { t0 += performance.now() - pausedAt; last = performance.now(); guard = last + 600; raf = requestAnimationFrame(loop); hint.classList.remove('show'); }
}
addEventListener('resize', () => { resize(); if (FIXED !== null || paused) frame(FIXED ?? ((pausedAt - t0) / 1000) % TL.LOOP); });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); pause(!paused); }
  if (e.key === 'f' || e.key === 'F') { showFps = !showFps; fpsEl.classList.toggle('on', showFps); }
});
document.addEventListener('click', () => pause(!paused));
window.__seek = (t) => { frame(t); return { t, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, px: [PW, PH] }; };
document.body.classList.add('live');
if (FIXED !== null) frame(FIXED); else { t0 = performance.now(); raf = requestAnimationFrame(loop); }
window.__ready = true;
