import * as THREE from 'three';
import { Pipeline } from './post.js';
import { studio } from './env.js';
import { Mats, U, glassMat } from './mats.js';
import { buildInstrument, screenTexture, pathAt, PERIM, GLOBE, MAG_TOP, GAP, LS, RT } from './model.js';
import { buildCell, updateCell, loadCellMaps, CU, rimHue } from './cell.js';
import { buildFog, updateFog } from './fog.js';
import { buildRig, ARM } from './rig.js';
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
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShadowMaterial({ opacity: 0.1, depthWrite: false }));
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
// the station round the track: console, scan arm, media, cryo, stands, cables
const rig = buildRig(mats);
for (const p of rig.parts) { scene.add(p.node); G[p.name] = p; }
scene.add(rig.extra);
const R = rig.live;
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
if (qs.has('hide')) { const H = { fog: fog.pts, halo, shadow: cupShadow, globe, blob, ground, extra: rig.extra, ...Object.fromEntries([...parts, ...rig.parts].map((p) => [p.name, p.node])) }; qs.get('hide').split(',').forEach((k) => H[k] && (H[k].visible = false)); }

// ---------- the cell, in the globe ----------
const maps = await loadCellMaps();
const cell = buildCell(maps);
const CELL_SCALE = 0.95;
cell.group.scale.setScalar(CELL_SCALE);
cell.group.rotation.order = 'YXZ';
scene.add(cell.group);
if (qs.has('hide')) { const h = qs.get('hide').split(','); if (h.includes('cell')) cell.group.visible = false; if (h.includes('atoms')) cell.live.micro.group.visible = false; }

// ---------- camera ----------
const camera = new THREE.PerspectiveCamera(18, FIG_W / FIG_H, 0.4, 80);
const pipe = new Pipeline(renderer, CU.uRamp.value);
// each station rides beside the globe and leans toward its organelle, the whole cell and the track round it in frame
const lean = (k, w = 0.34) => { const a = cell.anchors[k]; return [-w * a.x * CELL_SCALE, -w * a.y * CELL_SCALE]; };
// each station: wide beside the globe, then right in on the organelle, like a microscope racking in
const S = (k, az, el, sg, w = 1) => ({
  wide: TL.P9([0, -0.1, 0], az, el, 4.7, ...lean(k, 0.45 * w), 1, 18, 0),
  punch: TL.P9([0, 0, 0], az - 6, el - 3, 2.2, ...lean(k, 1.0 * w), 1, 16.5, 3.5 * sg),
  settle: TL.P9([0, 0, 0], az - 9, el - 3.5, 2.45, ...lean(k, 1.0 * w), 1, 17.2, 2 * sg),
  creep: TL.P9([0, 0, 0], az - 18, el - 1, 2.2, ...lean(k, 1.05 * w), 1, 16.6, -2 * sg)
});
const camAt = TL.makeCamera([
  S('nucleus', 70, 16, 1),
  S('ribosomes', 40, 18, -1, 0.78),
  S('er', 30, 14, 1),
  S('golgi', 78, 20, -1),
  S('mito', 108, 16, 1),
  S('membrane', 136, 12, -1)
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

// ---------- the station at work: the arm follows the globe, the gauges read, the lamps run ----------
const tip = new THREE.Vector3(), spot = new THREE.Vector3(), dirV = new THREE.Vector3(), UPN = new THREE.Vector3(0, -1, 0), lc = new THREE.Color();
const field = (t) => 410 + 55 * Math.sin(W(5) * t) + 18 * Math.sin(W(23) * t + 1);
const temp = (t) => 77.36 + 0.05 * Math.sin(W(5) * t) + 0.03 * Math.sin(W(13) * t);
const lap = new THREE.Vector3(), cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), cs = new THREE.Vector3(1, 1, 1), cX = new THREE.Vector3(1, 0, 0);
let hmiStep = -1;
function updateRig(t, rd) {
  // the carriage runs along the rail over the globe; the ram reaches out to it; the screw turns
  const cx = clamp(globeC.x, ARM.rail[0], ARM.rail[1]);
  R.carriage.position.x = cx;
  const zs = -2.25, e = globeC.z + 0.06 - zs;
  R.ram2.position.z = globeC.z + 0.06;
  R.ram.position.z = zs + e * 0.5 + 0.35;
  R.thread.offset.y = -cx / 5.9; R.screw.rotation.x = cx / 0.05 * Math.PI * 2;
  // the head scans: the mirrors twitch, the beam draws a small figure on the top of the globe
  R.mirrors.forEach(({ m, i }) => { m.rotation.set(i ? 0.25 * Math.sin(W(37) * t) : 0, i ? 0 : 0.25 * Math.sin(W(29) * t + 1), 0); });
  R.head.updateWorldMatrix(true, false);
  tip.set(0, ARM.y - 0.075 - 0.705, -0.06).applyMatrix4(R.head.matrixWorld);
  spot.set(0.22 * Math.sin(W(37) * t), 1, 0.22 * Math.sin(W(29) * t + 1)).normalize().multiplyScalar(1.05).add(globeC);
  dirV.copy(spot).sub(tip); const L = dirV.length();
  R.beam.position.copy(tip); R.beam.quaternion.setFromUnitVectors(UPN, dirV.normalize()); R.beam.scale.set(1, L, 1);
  R.beam.material.uniforms.uT.value = t;
  R.spot.position.copy(spot); R.spot.scale.setScalar(0.8 + 0.4 * Math.sin(W(50) * t));
  R.ring.material.emissiveIntensity = 1 + 0.5 * Math.sin(W(10) * t);
  // drag chain: fixed at the left, along the bottom of the tray, round a bend, back on top to the carriage
  {
    const y0 = 3.42, rB = 0.1, x0 = -2.95, z = -2.92, Lc = 6.16;
    const xb = (Lc - Math.PI * rB + x0 + cx) / 2;
    const n = R.chain.count, step = Lc / n;
    for (let i = 0; i < n; i++) {
      const sd = (i + 0.5) * step, b1 = xb - x0, b2 = b1 + Math.PI * rB;
      let x, y, a;
      if (sd < b1) { x = x0 + sd; y = y0; a = 0; }
      else if (sd < b2) { const th = (sd - b1) / rB; x = xb + Math.sin(th) * rB; y = y0 + rB - Math.cos(th) * rB; a = th; }
      else { x = xb - (sd - b2); y = y0 + 2 * rB; a = Math.PI; }
      cq.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
      cm.compose(lap.set(x, y + 0.035, z), cq, cs); R.chain.setMatrixAt(i, cm);
    }
    R.chain.instanceMatrix.needsUpdate = true;
  }
  // gauges and readouts
  R.needles.forEach((nd, i) => { const v = i === 2 ? field(t) : nd.f(t); nd.g.rotation.z = nd.dial.ang(Math.min(nd.hi, Math.max(nd.lo, v))); });
  R.readouts[0].draw(R.needles[0].f(t).toFixed(2));
  R.readouts[1].draw((R.needles[1].f(t)).toFixed(1));
  R.readouts[2].draw(field(t).toFixed(0));
  // lamps: a slow chase, one blinking amber, red only on the far bend
  live.lampsC = live.lampsC || ['#2fe06a', '#2fe06a', '#ffb21c', '#2f8fff', '#2fd4f0', '#ff5cc8', '#f4f6f8', '#ff2d2d'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 8; i++) {
    const on = i < 2 ? 1 : i === 2 ? (Math.floor(t * 2) % 2) : i === 7 ? (t > 17.5 && t < 22.5 ? Math.floor(t * 4) % 2 : 0) : 0.5 + 0.5 * Math.sin(W(25) * t - i);
    R.lampIM.setColorAt(i, lc.copy(live.lampsC[i]).multiplyScalar(0.12 + 2.2 * on));
  }
  R.lampIM.instanceColor.needsUpdate = true;
  // the bar graph: the field on each lane, peaking where the cup is
  const u = TL.lapAt(t);
  R.bars.forEach(([, , , l, i], k) => {
    const lv = 0.45 + 0.4 * Math.abs(Math.sin(W(10) * t + l * 1.3)) + 0.15 * Math.sin(W(45) * t + l);
    const on = i / 22 < lv;
    R.barIM.setColorAt(k, lc.setHSL(i < 14 ? 0.36 : i < 18 ? 0.12 : 0.0, 1, 0.5, THREE.SRGBColorSpace).multiplyScalar(on ? 1.6 : 0.07));
  });
  R.barIM.instanceColor.needsUpdate = true;
  R.rackLeds.forEach(([, , , m, k], j) => {
    const v = 0.5 + 0.5 * Math.sin(W(25) * t * (1 + (m % 3)) - k * 0.6 + m);
    R.rackIM.setColorAt(j, lc.setHSL(k < 10 ? 0.52 : 0.9, 1, 0.55, THREE.SRGBColorSpace).multiplyScalar(v > 0.6 ? 1.5 : 0.06));
  });
  R.rackIM.instanceColor.needsUpdate = true;
  // stack light: green on, blue at the stations, amber on the far bend, white once a lap at the seam
  const st = TL.stationAt(t);
  const lv = [0, t > 17.5 && t < 22.5 ? (Math.floor(t * 4) % 2) : 0, 1, st >= 0 ? 0.6 + 0.4 * Math.sin(W(50) * t) : 0, t < 0.6 || t > 24.4 ? 1 : 0];
  R.stack.forEach((s, i) => { s.m.material.emissiveIntensity = 0.06 + 2.6 * lv[i]; });
  R.buttons.forEach((b, i) => b.m.material.color.copy(b.c).multiplyScalar(i === 0 ? 1.4 : i === 1 ? 0.25 : 0.4 + 0.8 * (Math.floor(t * 2 + i) % 2)));
  R.spins.forEach(({ m, axis, f }) => { m.rotation[axis] = f(t); });
  R.float.position.y = 0.34 + 0.4 + 0.07 * Math.sin(W(5) * t) + 0.012 * Math.sin(W(40) * t);
  R.rec.visible = (t % 1) < 0.55;
  // gap sensor: the red line reaches the cup when it passes, the bed otherwise
  {
    const s0 = R.sensor.tip, d = R.sensor.dir;
    const cxz = rd.q, ox = cxz.x - s0.x, oz = cxz.z - s0.z;
    const along = ox * d.x + oz * d.z, perp2 = ox * ox + oz * oz - along * along;
    let len = 2.3;
    if (along > 0 && perp2 < 0.36) len = Math.max(0.05, (along - Math.sqrt(0.36 - perp2)) / Math.hypot(d.x, d.z));
    R.laser.position.copy(s0); R.laser.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); R.laser.scale.set(1, len, 1);
  }
  // the touch screen, twenty times a second
  const hs = Math.floor(t * 20);
  if (hs !== hmiStep) {
    hmiStep = hs;
    const back = 1 - sm(jr(t, 22.6, 24.6));
    const nt = Math.round(1140 * sm(jr(t, 2.6, 9.8)) * back), atp = Math.round(36 * sm(jr(t, 10.2, 14.8)) * back);
    const evs = TXT.events.filter((e) => e[0] <= t).slice(-3).map((e) => `${String(e[0].toFixed(1)).padStart(5, ' ')}s  ${e[1]}`);
    while (evs.length < 3) evs.unshift('');
    R.hmi.draw(t, {
      clock: `00:${String(Math.floor(t)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`, lap: (u * 1.34).toFixed(2) + ' m', u, path: (v) => pathAt(v),
      temp, field, gap: (12 + 0.04 * Math.sin(W(10) * t)).toFixed(2), nt: [nt.toLocaleString('en-US') + ' nt', nt / 1140], atp: [atp + ' ATP', atp / 36],
      ves: [String(Math.round(6 * sm(jr(t, 15, 17.4)) * back)) + ' / 6', sm(jr(t, 15, 17.4)) * back], ribo: [String(Math.round(40 + 8 * Math.sin(W(5) * t))), 0.8 + 0.15 * Math.sin(W(5) * t)],
      lane: (l, f) => { let d = f - u; d -= Math.round(d); return Math.exp(-Math.pow(d * 6, 2)) * 0.9 + 0.3 * (0.5 + 0.5 * Math.sin(W(25) * t + f * 30 + l)); },
      log: evs
    });
  }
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
  updateRig(t, rd);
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
  camera.rotateZ((z[10] || 0) * DEG);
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
  updateFog(fog, t, TL.lapAt, R.relief, pxU);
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
