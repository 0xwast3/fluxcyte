// the rest of the station round the track, built like a machine tool: a tall control console behind it with
// a touch screen, gauges, readouts, lamps, switches, a rack of drivers, a stack light and a filter unit; an
// overhead scan arm that runs on a rail along the console top, driven by a lead screw, its cables in a drag
// chain, a ram that reaches out over the globe and a scan head with galvo mirrors and a laser; a media pump
// with its bottles and a flow meter; a cryo manifold off the dewar with valves, a gauge and frosted pipe;
// a gap sensor and a camera on stands at the front; cables between it all.
import * as THREE from 'three';
import { Part, lathe, cyl, cylAlong, rbox, torus, sphere, route, polyTube, screwGeo, boltGeo, matAt, V3 } from './geo.js';
import { glassMat } from './mats.js';
import { dialFace, readout, plate, hazard, hmi } from './ui.js';
import { TABLE, BASE_TOP, LS, RT, LANE } from './model.js';

export const CON = { z1: -2.5, z0: -3.0, top: 3.3, w: 7.9 };      // the console: front face, back, top, width
export const ARM = { y: 4.2, rail: [-2.75, 2.75] };                // the ram's height and the carriage's travel
const FZ = CON.z1;                                                  // the console's front face
const ZC = (CON.z0 + CON.z1) / 2;

// a flat textured panel facing +z (or along a normal), for screens, faces and labels
function face(w, h, mat, at, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(...at); m.rotation.y = rotY;
  return m;
}
const unlit = (t, k = 1) => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: k, roughness: 0.25, metalness: 0 });
const printed = (t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.1 });
// a turned part laid along +z, from the console face outward
const latheZ = (pts, x, y, z, segs = 40) => lathe(pts, segs).rotateX(Math.PI / 2).translate(x, y, z);

export function buildRig(mats) {
  const parts = [];
  const P = (name) => { const p = new Part(name, mats); parts.push(p); return p; };
  const live = { needles: [], readouts: [], spins: [] };
  const extra = new THREE.Group();          // textured faces that are not merged
  const screwM = [];

  // ==================== the console ====================
  {
    const p = P('console');
    const W = CON.w, H = CON.top, D = CON.z1 - CON.z0;
    p.add(rbox(W, H - 0.12, D, 0.05, [0, 0.12, ZC], 4), 'enamel');
    p.add(rbox(W - 0.2, 0.12, D - 0.08, 0.01, [0, 0, ZC - 0.02]), 'enamelDk');
    p.add(rbox(W + 0.1, 0.08, D + 0.1, 0.03, [0, H, ZC], 3), 'enamelDk');
    // three doors, each a raised panel with a seam round it, hinges, a handle
    const doors = [[-2.8, 2.1], [0, 3.3], [2.8, 2.1]];
    for (const [x, w] of doors) {
      p.add(rbox(w, H - 0.36, 0.03, 0.02, [x, 0.22, FZ + 0.005], 3), 'enamel');
      p.add(rbox(w + 0.04, H - 0.32, 0.012, 0.006, [x, 0.2, FZ - 0.002]), 'enamelDk');
      for (const y of [0.5, H - 0.6]) p.add(cyl(0.022, 0.2, 16, [x - w / 2 + 0.02, y, FZ + 0.03]), 'stainless');
      screwM.push(...[[x - w / 2 + 0.07, 0.3], [x + w / 2 - 0.07, 0.3], [x - w / 2 + 0.07, H - 0.2], [x + w / 2 - 0.07, H - 0.2]].map(([sx, sy]) => [sx, sy, FZ + 0.036]));
    }
    // handles on the side doors
    for (const x of [-1.86, 1.86]) {
      p.add(rbox(0.05, 0.5, 0.03, 0.012, [x, 1.0, FZ + 0.035]), 'blackAnod');
      p.add(cylAlong(0.018, [x, 1.05, FZ + 0.05], [x, 1.45, FZ + 0.05], 14), 'stainless');
      for (const y of [1.05, 1.45]) p.add(cylAlong(0.014, [x, y, FZ + 0.035], [x, y, FZ + 0.05], 10), 'stainless');
    }
    // louvres low on every door
    for (const [x, w] of doors) for (let i = 0; i < 7; i++) {
      const y = 0.38 + i * 0.075;
      p.add(rbox(w * 0.62, 0.028, 0.02, 0.01, [x, y, FZ + 0.03]), 'enamelDk');
      p.add(rbox(w * 0.62, 0.012, 0.024, 0.005, [x, y + 0.03, FZ + 0.03]), 'enamel');
    }
    // vents along both sides
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) p.add(rbox(0.02, 0.03, 0.34, 0.008, [s * (W / 2 + 0.005), 1.6 + i * 0.12, ZC]), 'enamelDk');

    // ---- left: the touch screen in its bezel, the control strip under it ----
    p.add(rbox(1.62, 1.04, 0.05, 0.03, [-2.75, 2.12, FZ + 0.03], 3), 'blackAnod');
    p.add(rbox(1.66, 1.08, 0.02, 0.03, [-2.75, 2.1, FZ + 0.028], 3), 'stainless');
    live.hmi = hmi();
    extra.add(face(1.5, 0.94, unlit(live.hmi.t, 1.05), [-2.75, 2.64, FZ + 0.082]));
    // e stop on a yellow plate, a key switch, two selectors with scales, four lit buttons
    p.add(rbox(0.3, 0.3, 0.012, 0.01, [-3.48, 1.38, FZ + 0.03]), 'safety');
    p.add(latheZ([[0.001, 0], [0.085, 0], [0.085, 0.03], [0.07, 0.05], [0.001, 0.05]], -3.48, 1.53, FZ + 0.04), 'blackAnod');
    p.add(latheZ([[0.001, 0], [0.04, 0], [0.05, 0.04], [0.11, 0.07], [0.115, 0.1], [0.09, 0.125], [0.001, 0.13]], -3.48, 1.53, FZ + 0.09), 'redPaint');
    p.add(latheZ([[0.001, 0], [0.05, 0], [0.05, 0.035], [0.001, 0.035]], -3.12, 1.53, FZ + 0.04), 'chrome');
    p.add(rbox(0.012, 0.06, 0.03, 0.004, [-3.12, 1.5, FZ + 0.075]), 'brass');
    for (const [i, x] of [-2.8, -2.45].entries()) {
      p.add(latheZ([[0.001, 0], [0.075, 0], [0.075, 0.02], [0.001, 0.02]], x, 1.53, FZ + 0.035), 'blackAnod');
      const knob = p.live(latheZ([[0.001, 0], [0.055, 0], [0.05, 0.05], [0.04, 0.07], [0.001, 0.07]], 0, 0, 0, 24), 'blackAnod');
      knob.position.set(x, 1.53, FZ + 0.055);
      const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.045, 0.004), new THREE.MeshBasicMaterial({ color: '#ffffff' })); ptr.position.set(0, 0.022, 0.071); knob.add(ptr);
      live.spins.push({ m: knob, axis: 'z', f: (t) => 0.6 * Math.sin(t * (Math.PI * 2 / 25) * (i + 1) + i) });
      for (let k = 0; k <= 8; k++) { const a = -2.2 + k * 0.55; p.add(rbox(0.006, 0.02, 0.004, 0.002, [x + Math.sin(a) * 0.1, 1.52 + Math.cos(a) * 0.1, FZ + 0.034]), 'enamelDk'); }
    }
    const btn = ['#2fdc6a', '#ff3b3b', '#f2f4f6', '#2f8fff'];
    live.buttons = btn.map((c, i) => {
      const x = -2.12 + i * 0.13;
      p.add(latheZ([[0.001, 0], [0.045, 0], [0.045, 0.025], [0.001, 0.025]], x, 1.53, FZ + 0.035), 'chrome');
      const m = new THREE.Mesh(lathe([[0.001, 0], [0.035, 0], [0.035, 0.02], [0.028, 0.032], [0.001, 0.034]], 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c }));
      m.position.set(x, 1.53, FZ + 0.058); extra.add(m);
      return { m, c: new THREE.Color(c) };
    });
    extra.add(face(1.4, 0.1, printed(plate([['STOP        KEY        MODE       FIELD        RUN  ·  HALT  ·  RESET  ·  CAM', 22, 600]], { w: 1400, h: 100, bg: '#e3e6e9', flat: true })), [-2.79, 1.33, FZ + 0.034]));

    // ---- centre: a rack of six magnet drivers, the nameplate above, a perforated intake below ----
    p.add(rbox(3.24, 1.36, 0.03, 0.01, [0, 0.92, FZ + 0.03]), 'enamelDk');
    live.rackLeds = [];
    for (let i = 0; i < 6; i++) {
      const x = -1.35 + i * 0.54;
      p.add(rbox(0.5, 1.26, 0.05, 0.012, [x, 0.97, FZ + 0.05]), 'blackAnod');
      for (const y of [1.0, 2.16]) { p.add(cylAlong(0.014, [x - 0.17, y, FZ + 0.1], [x + 0.17, y, FZ + 0.1], 10), 'stainless'); for (const s of [-1, 1]) p.add(cylAlong(0.01, [x + s * 0.17, y, FZ + 0.075], [x + s * 0.17, y, FZ + 0.1], 8), 'stainless'); }
      screwM.push(...[[x - 0.21, 1.02], [x + 0.21, 1.02], [x - 0.21, 2.18], [x + 0.21, 2.18]].map(([sx, sy]) => [sx, sy, FZ + 0.1]));
      for (let k = 0; k < 10; k++) live.rackLeds.push([x - 0.12, 1.2 + k * 0.075, FZ + 0.105, i, k]);
      for (let k = 0; k < 10; k++) live.rackLeds.push([x - 0.06, 1.2 + k * 0.075, FZ + 0.105, i, k + 10]);
      p.add(rbox(0.2, 0.42, 0.012, 0.006, [x + 0.08, 1.55, FZ + 0.075]), 'enamelDk');
      for (let k = 0; k < 6; k++) p.add(rbox(0.14, 0.012, 0.01, 0.003, [x + 0.08, 1.6 + k * 0.055, FZ + 0.082]), 'stainless');
    }
    p.add(rbox(3.0, 0.5, 0.02, 0.02, [0, 2.42, FZ + 0.03]), 'stainless');
    extra.add(face(2.9, 0.46, printed(plate([['FLUXCYTE  CM-01', 74, 700, 'Inter, sans-serif'], ['CRYOGENIC MAGLEV BIOREACTOR  ·  ONE CELL  ·  77 K', 30, 600, '"JetBrains Mono", monospace', '#0b7f99']], { w: 1450, h: 230, bg: '#cfd4d9' })), [0, 2.65, FZ + 0.042]));
    p.add(rbox(3.0, 0.05, 0.022, 0.01, [0, 2.36, FZ + 0.04]), 'accent');
    p.add(rbox(3.1, 0.56, 0.02, 0.01, [0, 0.28, FZ + 0.03]), 'perf');

    // ---- right: three gauges, three readouts, a row of lamps, guarded toggles, a bar graph per lane ----
    const dials = [['LN2', 'bar', 0, 4, [3.2, 4], 1, (t) => 1.6 + 0.08 * Math.sin(t * 0.7539) + 0.04 * Math.sin(t * 3.77)],
      ['VACUUM', 'mbar', 0, 10, [8, 10], 2, (t) => 2.2 + 0.3 * Math.sin(t * 0.2513)],
      ['FIELD', 'mT', 0, 600, [500, 600], 100, (t) => t]];
    dials.forEach(([name, unit, lo, hi, red, step, f], i) => {
      const x = 2.15 + i * 0.6, y = 2.72, R = 0.24;
      p.add(latheZ([[0.001, 0], [R + 0.03, 0], [R + 0.035, 0.03], [R + 0.02, 0.06], [R, 0.065], [0.001, 0.065]], x, y, FZ + 0.03, 64), 'chrome');
      const df = dialFace(name, unit, lo, hi, red, step);
      extra.add(face(R * 2, R * 2, new THREE.MeshStandardMaterial({ map: df.t, roughness: 0.5 }), [x, y, FZ + 0.096]));
      const nd = new THREE.Group(); nd.position.set(x, y, FZ + 0.1);
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.012, R * 0.86, 0.004).translate(0, R * 0.3, 0), new THREE.MeshStandardMaterial({ color: '#d71e28', roughness: 0.4 }));
      nd.add(needle); nd.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 20).rotateX(Math.PI / 2), mats.get(p, 'chrome')));
      extra.add(nd);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.3), glassMat({ base: 0.02, edge: 0.4, env: 1.1 }));
      gl.position.set(x, y, FZ + 0.098); gl.renderOrder = 6; extra.add(gl);
      live.needles.push({ g: nd, dial: df, f, lo, hi });
      // a readout under each gauge
      const ro = readout(['#ff5a2e', '#36f08a', '#2fd4f0'][i]);
      p.add(rbox(0.5, 0.19, 0.04, 0.012, [x, 2.16, FZ + 0.03]), 'blackAnod');
      extra.add(face(0.44, 0.15, unlit(ro.t, 1.2), [x, 2.255, FZ + 0.072]));
      live.readouts.push(ro);
    });
    live.lamps = [];
    for (let i = 0; i < 8; i++) {
      const x = 1.98 + i * 0.25;
      p.add(latheZ([[0.001, 0], [0.055, 0], [0.058, 0.02], [0.045, 0.04], [0.001, 0.04]], x, 1.9, FZ + 0.03, 32), 'chrome');
      live.lamps.push([x, 1.9, FZ + 0.085]);
    }
    for (let i = 0; i < 6; i++) {
      const x = 2.05 + i * 0.33;
      p.add(rbox(0.12, 0.16, 0.02, 0.01, [x, 1.5, FZ + 0.03]), 'stainless');
      p.add(latheZ([[0.001, 0], [0.026, 0], [0.026, 0.03], [0.001, 0.03]], x, 1.58, FZ + 0.045), 'chrome');
      const lever = p.live(cylAlong(0.008, [0, 0, 0], [0, 0.07, 0.03], 10), 'chrome'); lever.position.set(x, 1.58, FZ + 0.075);
      live.spins.push({ m: lever, axis: 'x', f: (t) => ((Math.floor(t / 2.5) + i * 2) % 5 === 0 ? -0.7 : 0) });
      if (i < 2) { const g = p.live(rbox(0.1, 0.14, 0.06, 0.02, [0, 0, 0]), 'redPaint'); g.position.set(x, 1.52, FZ + 0.06); g.rotation.x = -1.1; }
    }
    live.bars = [];
    p.add(rbox(1.9, 0.42, 0.03, 0.02, [2.85, 0.98, FZ + 0.03]), 'blackAnod');
    for (let l = 0; l < 3; l++) for (let i = 0; i < 22; i++) live.bars.push([1.97 + i * 0.08, 1.06 + l * 0.12, FZ + 0.05, l, i]);
    extra.add(face(1.5, 0.08, printed(plate([['LN2            VACUUM            FIELD', 26, 700]], { w: 1500, h: 80, bg: '#e3e6e9', flat: true })), [2.75, 3.05, FZ + 0.034]));
    extra.add(face(0.5, 0.18, printed(hazard(256, 96)), [3.55, 0.65, FZ + 0.034]));
    extra.add(face(0.5, 0.12, printed(plate([['CRYOGENIC', 30, 800], ['77 K  ·  GLOVES', 20, 600]], { w: 400, h: 100, bg: '#f2c018', flat: true })), [2.95, 0.65, FZ + 0.034]));

    // ---- on top: the stack light, the filter unit with its fan, the rail and lead screw of the scan arm ----
    const sx = 3.55, sz = -2.8, sy = CON.top + 0.08;
    p.add(lathe([[0.001, 0], [0.1, 0], [0.1, 0.06], [0.06, 0.08], [0.001, 0.08]], 32).translate(sx, sy, sz), 'blackAnod');
    p.add(cyl(0.025, 0.25, 16, [sx, sy + 0.08, sz]), 'stainless');
    live.stack = ['#ff2d2d', '#ffb21c', '#2fe06a', '#2f8fff', '#f4f6f8'].map((c, i) => {
      const m = new THREE.Mesh(lathe([[0.001, 0], [0.075, 0], [0.078, 0.01], [0.078, 0.11], [0.075, 0.12], [0.001, 0.12]], 32), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.1, roughness: 0.25, transparent: false }));
      m.position.set(sx, sy + 0.33 + i * 0.125, sz); extra.add(m);
      p.add(lathe([[0.076, 0], [0.08, 0], [0.08, 0.006], [0.076, 0.006]], 32).translate(sx, sy + 0.33 + i * 0.125, sz), 'blackAnod');
      return { m, c: new THREE.Color(c) };
    });
    p.add(lathe([[0.001, 0], [0.08, 0], [0.06, 0.04], [0.001, 0.05]], 32).translate(sx, sy + 0.955, sz), 'blackAnod');
    // filter unit: a box with a perforated face and a fan behind a guard
    const fx = -3.15, fzz = -2.78;
    p.add(rbox(1.1, 0.46, 0.46, 0.03, [fx, sy, fzz], 3), 'enamel');
    p.add(rbox(0.66, 0.36, 0.02, 0.01, [fx + 0.2, sy + 0.05, fzz + 0.235]), 'perf');
    p.add(torus(0.15, 0.014, [fx - 0.33, sy + 0.23, fzz + 0.24], 'z', 48, 10), 'chrome');
    for (const rr of [0.05, 0.1]) p.add(torus(rr, 0.004, [fx - 0.33, sy + 0.23, fzz + 0.245], 'z', 40, 6), 'chrome');
    const fan = p.live(new THREE.BufferGeometry(), 'blackAnod');
    { const bl = []; for (let k = 0; k < 7; k++) { const g = new THREE.BoxGeometry(0.11, 0.035, 0.008); g.translate(0.07, 0, 0); g.rotateX(0.35); g.rotateZ(k / 7 * Math.PI * 2); bl.push(g); } bl.push(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20).rotateX(Math.PI / 2)); fan.geometry = mergeGeos(bl); }
    fan.position.set(fx - 0.33, sy + 0.23, fzz + 0.2);
    live.spins.push({ m: fan, axis: 'z', f: (t) => t * (Math.PI * 2 / 25) * 60 });
    extra.add(face(0.6, 0.09, printed(plate([['HEPA  H14  ·  0.3 µm', 30, 700]], { w: 600, h: 90, bg: '#e3e6e9', flat: true })), [fx + 0.2, sy + 0.42, fzz + 0.24]));
    // the rail of the arm along the top front edge, with end stops, and the lead screw beside it
    const ry = CON.top + 0.08, rz = -2.58;
    p.add(rbox(6.0, 0.06, 0.08, 0.01, [0, ry, rz]), 'stainless');
    p.add(rbox(6.0, 0.02, 0.04, 0.004, [0, ry + 0.06, rz]), 'chrome');
    for (const s of [-1, 1]) { p.add(rbox(0.1, 0.16, 0.14, 0.02, [s * 3.05, ry, rz]), 'blackAnod'); p.add(rbox(0.04, 0.05, 0.05, 0.01, [s * 2.98, ry + 0.06, rz]), 'rubber'); }
    const lz = -2.75, ly = ry + 0.1;
    for (const s of [-1, 1]) p.add(rbox(0.12, 0.18, 0.16, 0.02, [s * 3.0, ry, lz]), 'blackAnod');
    const thread = threadTexture();
    live.screw = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 5.9, 20, 1).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c8cdd2', metalness: 1, roughness: 0.3, map: thread, bumpMap: thread, bumpScale: 2 }));
    live.screw.position.set(0, ly, lz); extra.add(live.screw); live.thread = thread;
    // stepper motor at the right end
    p.add(rbox(0.22, 0.22, 0.22, 0.02, [3.2, ly - 0.11, lz], 3), 'blackAnod');
    for (let k = 0; k < 5; k++) p.add(rbox(0.012, 0.23, 0.23, 0.004, [3.12 + k * 0.04, ly - 0.115, lz]), 'steelDk');
    p.add(cylAlong(0.03, [3.32, ly, lz], [3.36, ly, lz], 16), 'chrome');
    // the tray the drag chain lies in
    p.add(rbox(6.2, 0.02, 0.17, 0.005, [0, ry, -2.92]), 'enamelDk');
    for (const s of [-1, 1]) p.add(rbox(6.2, 0.07, 0.012, 0.004, [0, ry, -2.92 + s * 0.085]), 'stainless');
    if (screwM.length) p.inst(screwGeo(0.012).rotateX(Math.PI / 2), 'chrome', screwM.map((q) => new THREE.Matrix4().makeTranslation(...q)));
  }

  // ==================== the scan arm: carriage, riser, sleeve, ram, head ====================
  {
    const p = P('gantry');
    const carriage = p.pivot([0, 0, 0]); live.carriage = carriage;
    const add = (geo, kind, parent = carriage) => { const m = new THREE.Mesh(geo, mats.get(p, kind)); m.castShadow = true; m.receiveShadow = true; parent.add(m); p.meshes.push(m); return m; };
    const ry = CON.top + 0.08, rz = -2.58;
    add(rbox(0.44, 0.12, 0.2, 0.02, [0, ry + 0.06, rz]), 'blackAnod');
    add(rbox(0.36, 0.05, 0.46, 0.015, [0, ry + 0.18, rz - 0.17]), 'accent');
    add(rbox(0.12, 0.1, 0.1, 0.02, [0, ry + 0.06, -2.75]), 'brass');           // the nut on the lead screw
    add(rbox(0.1, 0.24, 0.06, 0.01, [0, ry + 0.02, -2.9]), 'blackAnod');         // the bracket the drag chain ends on
    add(rbox(0.18, ARM.y - ry - 0.3, 0.16, 0.02, [0, ry + 0.23, rz]), 'accent');  // riser
    for (const s of [-1, 1]) add(rbox(0.012, ARM.y - ry - 0.36, 0.12, 0.004, [s * 0.095, ry + 0.26, rz]), 'stainless');
    add(rbox(0.3, 0.26, 0.6, 0.03, [0, ARM.y - 0.14, rz + 0.05], 3), 'enamel');          // sleeve
    add(rbox(0.31, 0.04, 0.61, 0.01, [0, ARM.y + 0.1, rz + 0.05]), 'accent');
    for (const sz of [-0.2, 0.3]) for (const s of [-1, 1]) add(screwGeo(0.014).rotateZ(s * Math.PI / 2).translate(s * 0.151, ARM.y, rz + sz), 'chrome');
    // the ram: two extrusions with T slots, one inside the other, sliding out through the sleeve
    const tslot = (hw, hh, sl) => {
      const s2 = new THREE.Shape(); const d = sl * 0.55;
      s2.moveTo(-hw, -hh); s2.lineTo(hw, -hh); s2.lineTo(hw, -sl); s2.lineTo(hw - d, -sl); s2.lineTo(hw - d, sl); s2.lineTo(hw, sl); s2.lineTo(hw, hh);
      s2.lineTo(sl, hh); s2.lineTo(sl, hh - d); s2.lineTo(-sl, hh - d); s2.lineTo(-sl, hh); s2.lineTo(-hw, hh); s2.lineTo(-hw, sl); s2.lineTo(-hw + d, sl); s2.lineTo(-hw + d, -sl); s2.lineTo(-hw, -sl); s2.lineTo(-hw, -hh);
      return s2;
    };
    const ram = new THREE.Group(); carriage.add(ram); live.ram = ram;
    const ram2 = new THREE.Group(); carriage.add(ram2); live.ram2 = ram2;
    const L1 = 2.4, L2 = 2.3;
    const e1 = new THREE.ExtrudeGeometry(tslot(0.08, 0.065, 0.016), { depth: L1, bevelEnabled: false }); e1.translate(0, ARM.y - 0.01, -L1);
    add(e1, 'stainless', ram);
    add(rbox(0.17, 0.14, 0.02, 0.01, [0, ARM.y - 0.08, -0.01]), 'blackAnod', ram);
    const e2 = new THREE.ExtrudeGeometry(tslot(0.058, 0.047, 0.012), { depth: L2, bevelEnabled: false }); e2.translate(0, ARM.y - 0.01, -L2);
    add(e2, 'chrome', ram2);
    // the head hangs from the front end of the ram: a housing, the galvo window, the objective, a ring light
    const head = new THREE.Group(); ram2.add(head); live.head = head;
    const hy = ARM.y - 0.075;
    add(rbox(0.22, 0.05, 0.22, 0.015, [0, hy - 0.04, -0.06]), 'blackAnod', head);
    add(rbox(0.42, 0.3, 0.34, 0.04, [0, hy - 0.34, -0.06], 4), 'enamel', head);
    add(rbox(0.43, 0.04, 0.35, 0.01, [0, hy - 0.1, -0.06]), 'accent', head);
    add(rbox(0.3, 0.16, 0.012, 0.01, [0, hy - 0.3, 0.115]), 'blackAnod', head);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.13), glassMat({ base: 0.05, edge: 0.4, env: 1.2, tint: '#cfefff' }));
    win.position.set(0, hy - 0.222, 0.122); win.renderOrder = 6; head.add(win);
    live.mirrors = [];
    for (const [i, x] of [-0.07, 0.07].entries()) {
      add(cyl(0.028, 0.09, 20, [x, hy - 0.3, 0.06]), 'blackAnod', head);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.004), new THREE.MeshStandardMaterial({ color: '#e8f4ff', metalness: 1, roughness: 0.03 }));
      mir.position.set(x, hy - 0.19, 0.06); head.add(mir); live.mirrors.push({ m: mir, i });
    }
    // the objective: knurled rings, a black barrel, the front glass, a ring light round it
    const ob = [[0.001, 0], [0.075, 0], [0.075, 0.06], [0.07, 0.065], [0.07, 0.1], [0.062, 0.105], [0.062, 0.16], [0.05, 0.17], [0.05, 0.2], [0.001, 0.2]];
    add(lathe(ob.map(([r, y]) => [r, -y]), 40).translate(0, hy - 0.49, -0.06), 'blackAnod', head);
    add(torus(0.074, 0.006, [0, hy - 0.53, -0.06], 'y', 48, 8), 'chrome', head);
    add(torus(0.064, 0.005, [0, hy - 0.6, -0.06], 'y', 48, 8), 'brass', head);
    const lens = add(lathe([[0.001, 0], [0.045, 0], [0.04, -0.012], [0.001, -0.016]], 32).translate(0, hy - 0.69, -0.06), 'lensGlass', head);
    lens.castShadow = false;
    live.ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 10, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#bff6ff', emissiveIntensity: 1.2, roughness: 0.3 }));
    live.ring.position.set(0, hy - 0.5, -0.06); head.add(live.ring);
    add(rbox(0.06, 0.05, 0.06, 0.01, [0.2, hy - 0.46, -0.06]), 'blackAnod', head);
    // a coiled cable from the head back along the ram
    { const pts = []; for (let k = 0; k <= 160; k++) { const s = k / 160, a = s * 26 * Math.PI; pts.push(V3(0.11 + 0.018 * Math.cos(a), hy - 0.08 + 0.018 * Math.sin(a), -0.15 - s * 1.0)); } add(polyTube(pts, 0.006, 6), 'cableBlue', head); }
    // the beam and its spot on the globe
    live.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.018, 1, 12, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uT; varying vec2 vUv; void main(){ float k = 0.55 + 0.45 * sin(vUv.y * 60. + uT * 30.159); gl_FragColor = vec4(vec3(0.3, 0.95, 1.) * k * 1.2, 1.); }'
    }));
    live.beam.renderOrder = 7; extra.add(live.beam);
    live.spot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshBasicMaterial({ color: '#c8fbff' }));
    extra.add(live.spot);
    // drag chain: links laid along a path every frame
    const link = mergeGeos([new THREE.BoxGeometry(0.075, 0.07, 0.012).translate(0, 0, 0.05), new THREE.BoxGeometry(0.075, 0.07, 0.012).translate(0, 0, -0.05), new THREE.BoxGeometry(0.06, 0.012, 0.1).translate(0, 0.03, 0), new THREE.BoxGeometry(0.06, 0.012, 0.1).translate(0, -0.03, 0)]);
    live.chain = p.inst(link, 'blackAnod', Array.from({ length: 84 }, () => new THREE.Matrix4()));
  }

  // ==================== media: peristaltic pump, two bottles, a flow meter ====================
  {
    const p = P('media');
    const y0 = BASE_TOP, px = -3.25, pz = -1.86;
    p.add(rbox(0.74, 0.52, 0.52, 0.04, [px, y0, pz], 3), 'enamel');
    p.add(rbox(0.75, 0.05, 0.53, 0.01, [px, y0 + 0.5, pz]), 'accent');
    for (let k = 0; k < 6; k++) p.add(rbox(0.01, 0.03, 0.3, 0.005, [px + 0.375, y0 + 0.12 + k * 0.05, pz]), 'enamelDk');
    const fz = pz + 0.26;
    p.add(latheZ([[0.001, 0], [0.19, 0], [0.19, 0.04], [0.001, 0.04]], px - 0.1, y0 + 0.27, fz, 48), 'blackAnod');
    const rotor = p.live(new THREE.BufferGeometry(), 'chrome');
    { const g = [new THREE.CylinderGeometry(0.035, 0.035, 0.06, 20).rotateX(Math.PI / 2)];
      for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; g.push(new THREE.BoxGeometry(0.03, 0.12, 0.02).translate(0, 0.06, 0).rotateZ(a)); g.push(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 20).rotateX(Math.PI / 2).translate(Math.sin(-a) * -0.12, Math.cos(a) * 0.12, 0)); }
      rotor.geometry = mergeGeos(g); }
    rotor.position.set(px - 0.1, y0 + 0.27, fz + 0.07);
    live.spins.push({ m: rotor, axis: 'z', f: (t) => -t * (Math.PI * 2 / 25) * 30 });
    p.add(torus(0.155, 0.022, [px - 0.1, y0 + 0.27, fz + 0.07], 'z', 48, 12, Math.PI * 1.4).rotateZ(0), 'silicone');
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 40, 1).rotateX(Math.PI / 2), glassMat({ base: 0.03, edge: 0.5, env: 1, tint: '#e6f6ff' }));
    cover.position.set(px - 0.1, y0 + 0.27, fz + 0.09); cover.renderOrder = 6; extra.add(cover);
    const pr = readout('#36f08a', 192, 80); pr.draw('120');
    p.add(rbox(0.2, 0.1, 0.02, 0.01, [px + 0.22, y0 + 0.36, fz + 0.005]), 'blackAnod');
    extra.add(face(0.17, 0.07, unlit(pr.t, 1.2), [px + 0.22, y0 + 0.41, fz + 0.017]));
    for (const [i, c] of ['#2fdc6a', '#ff3b3b'].entries()) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c })); b.position.set(px + 0.16 + i * 0.12, y0 + 0.2, fz + 0.012); extra.add(b); }
    // two bottles of medium, magenta and cyan, with caps and lines into the pump
    const bott = [[-3.62, -1.2, 'liquidMag', 'cableBlue'], [-3.62, -0.85, 'liquidCy', 'safety']];
    live.liquids = [];
    for (const [bx, bz, liq, cap] of bott) {
      const prof = [[0.001, 0], [0.12, 0], [0.125, 0.01], [0.125, 0.32], [0.11, 0.38], [0.05, 0.43], [0.045, 0.48], [0.001, 0.48]];
      const gb = new THREE.Mesh(lathe(prof, 48).translate(bx, y0, bz), glassMat({ base: 0.03, edge: 0.55, env: 1.1, tint: '#eaf6ff' })); gb.renderOrder = 6; extra.add(gb);
      p.add(lathe([[0.001, 0.008], [0.115, 0.008], [0.118, 0.2], [0.001, 0.2]], 40).translate(bx, y0, bz), liq);
      p.add(lathe([[0.001, 0.46], [0.055, 0.46], [0.058, 0.55], [0.05, 0.56], [0.001, 0.56]], 32).translate(bx, y0, bz), cap);
      p.add(cyl(0.012, 0.08, 12, [bx + 0.02, y0 + 0.56, bz]), 'chrome');
      const pts = route([[bx + 0.02, y0 + 0.63, bz], [bx + 0.02, y0 + 0.75, bz], [px - 0.1, y0 + 0.75, pz + 0.33], [px - 0.1, y0 + 0.44, pz + 0.33]], 0.08);
      p.add(polyTube(pts, 0.011, 10), 'silicone');
      extra.add(face(0.16, 0.12, printed(plate([[liq === 'liquidMag' ? 'DMEM' : 'PBS', 40, 800], ['500 ml', 24, 600]], { w: 200, h: 150, bg: '#f7f7f4', flat: true })), [bx, y0 + 0.13, bz + 0.128]));
    }
    // the line out of the pump runs to the bed
    p.add(polyTube(route([[px - 0.1, y0 + 0.1, pz + 0.33], [px - 0.1, y0 + 0.05, pz + 0.6], [-2.9, 0.62, -0.95]], 0.12), 0.011, 10), 'silicone');
    // flow meter: a glass tube with a scale and a float that rides on the flow
    const mx = -3.6, mz = -0.45;
    p.add(lathe([[0.001, 0], [0.09, 0], [0.09, 0.03], [0.03, 0.04], [0.001, 0.04]], 32).translate(mx, y0, mz), 'castPaint');
    p.add(rbox(0.04, 0.7, 0.03, 0.01, [mx - 0.05, y0 + 0.04, mz]), 'stainless');
    for (const yy of [0.1, 0.66]) p.add(cyl(0.035, 0.05, 20, [mx, y0 + yy, mz]), 'brass');
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.5, 24, 1, true).translate(mx, y0 + 0.4, mz), glassMat({ base: 0.03, edge: 0.6, env: 1.1 })); tube.renderOrder = 6; extra.add(tube);
    for (let k = 0; k < 10; k++) p.add(rbox(k % 5 ? 0.012 : 0.024, 0.003, 0.004, 0.001, [mx + 0.03, y0 + 0.18 + k * 0.045, mz + 0.015]), 'enamelDk');
    live.float = p.live(lathe([[0.001, 0], [0.02, 0.012], [0.018, 0.03], [0.001, 0.035]], 20), 'redPaint'); live.float.position.set(mx, y0 + 0.4, mz);
  }

  // ==================== cryo: a manifold off the dewar, valves, a gauge, frosted pipe ====================
  {
    const p = P('cryo');
    const y0 = BASE_TOP, x = 3.55;
    for (const z of [-1.25, -0.25]) { p.add(lathe([[0.001, 0], [0.07, 0], [0.07, 0.02], [0.03, 0.03], [0.001, 0.03]], 24).translate(x, y0, z), 'castPaint'); p.add(cyl(0.018, 0.72, 14, [x, y0 + 0.02, z]), 'stainless'); p.add(rbox(0.07, 0.05, 0.07, 0.01, [x, y0 + 0.69, z]), 'blackAnod'); }
    const hdr = [[3.06, 1.38, -1.72], [3.06, 1.5, -1.72], [x, 1.5, -1.72], [x, 1.08, -1.25], [x, 1.08, -0.25], [x, 1.08, -0.05], [3.5, 0.56, -0.5]];
    p.add(polyTube(route([[3.06, 1.38, -1.72], [3.06, 1.52, -1.72], [x, 1.52, -1.6], [x, 1.08, -1.3], [x, 1.08, -0.32], [x, 0.6, -0.32], [3.5, 0.56, -0.5]], 0.1), 0.026, 14), 'stainless');
    void hdr;
    // frost sleeves where the cold runs
    for (const [z0, z1] of [[-1.25, -1.0], [-0.75, -0.45]]) p.add(cylAlong(0.034, [x, 1.08, z0], [x, 1.08, z1], 18), 'frost');
    // two hand valves with red wheels
    live.wheels = [];
    for (const [i, z] of [-1.12, -0.6].entries()) {
      p.add(rbox(0.09, 0.09, 0.11, 0.015, [x, 1.035, z]), 'brass');
      p.add(cyl(0.012, 0.12, 12, [x, 1.12, z]), 'chrome');
      const w = p.live(new THREE.BufferGeometry(), 'redPaint');
      const g = [new THREE.TorusGeometry(0.07, 0.011, 10, 32).rotateX(Math.PI / 2), new THREE.CylinderGeometry(0.018, 0.018, 0.02, 16)];
      for (let k = 0; k < 4; k++) g.push(new THREE.BoxGeometry(0.13, 0.01, 0.012).rotateY(k * Math.PI / 4));
      w.geometry = mergeGeos(g); w.position.set(x, 1.24, z);
      live.wheels.push(w);
      live.spins.push({ m: w, axis: 'y', f: (t) => (i ? -1 : 1) * 0.5 * Math.sin(t * (Math.PI * 2 / 25) * 2 + i) });
    }
    // a pressure gauge on a short stem, facing out
    const gx = x, gy = 1.38, gz = -0.86;
    p.add(cyl(0.012, 0.25, 12, [gx, 1.1, gz]), 'brass');
    p.add(latheZ([[0.001, 0], [0.12, 0], [0.125, 0.025], [0.11, 0.04], [0.001, 0.04]], 0, 0, 0, 48).rotateY(Math.PI / 4).translate(gx, gy, gz), 'chrome');
    const df = dialFace('LN2 LINE', 'bar', 0, 4, [3, 4], 1);
    const fc = face(0.2, 0.2, new THREE.MeshStandardMaterial({ map: df.t, roughness: 0.5 }), [gx + 0.03, gy, gz + 0.03], Math.PI / 4); extra.add(fc);
    const nd = new THREE.Group(); nd.position.set(gx + 0.034, gy, gz + 0.034); nd.rotation.y = Math.PI / 4;
    nd.add(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.08, 0.003).translate(0, 0.028, 0), new THREE.MeshStandardMaterial({ color: '#d71e28' }))); extra.add(nd);
    live.needles.push({ g: nd, dial: df, f: (t) => 1.55 + 0.06 * Math.sin(t * 1.2566) + 0.03 * Math.sin(t * 5.0265), lo: 0, hi: 4 });
    // relief valve with a little vent
    p.add(cyl(0.02, 0.1, 14, [x, 1.52, -1.45]), 'brass'); p.add(lathe([[0.001, 0], [0.03, 0], [0.026, 0.05], [0.001, 0.06]], 16).translate(x, 1.62, -1.45), 'brass');
    live.relief = V3(x, 1.7, -1.45);
    extra.add(face(0.32, 0.08, printed(plate([['LN2  ·  77 K', 34, 800]], { w: 320, h: 80, bg: '#f2c018', flat: true })), [x - 0.03, 1.24, -0.32], 0));
  }

  // ==================== stands at the front: a gap sensor and a camera ====================
  {
    const p = P('stands');
    const y0 = BASE_TOP;
    // gap sensor on a clamp stand, aimed at the front straight
    const sx = -3.45, sz = 1.92;
    p.add(lathe([[0.001, 0], [0.18, 0], [0.18, 0.04], [0.15, 0.06], [0.001, 0.06]], 40).translate(sx, y0, sz), 'castPaint');
    p.add(cyl(0.02, 1.05, 16, [sx, y0 + 0.06, sz]), 'stainless');
    p.add(rbox(0.07, 0.07, 0.07, 0.01, [sx, y0 + 0.82, sz]), 'blackAnod');
    p.add(latheZ([[0.001, 0], [0.03, 0], [0.03, 0.04], [0.02, 0.05], [0.001, 0.05]], sx, y0 + 0.855, sz + 0.035, 20), 'brass');
    const aim = V3(-1.4, 0.95, 1.3), base = V3(sx, y0 + 0.855, sz), dir = aim.clone().sub(base).normalize();
    const tip = base.clone().addScaledVector(dir, 0.55);
    p.add(cylAlong(0.014, base.toArray(), tip.toArray(), 12), 'stainless');
    const box = p.add(rbox(0.12, 0.08, 0.1, 0.012, [0, -0.04, 0]), 'blackAnod', matAt(tip.toArray(), [0, 1, 0], 1, Math.atan2(dir.x, dir.z)));
    void box;
    live.sensor = { tip: tip.clone().addScaledVector(dir, 0.05), dir };
    live.laser = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.9, depthWrite: false }));
    extra.add(live.laser);
    p.add(polyTube(route([[sx, y0 + 0.8, sz], [sx - 0.05, y0 + 0.4, sz + 0.1], [sx - 0.25, y0 + 0.02, sz + 0.05]], 0.1), 0.01, 8), 'cableYel');
    // a camera on a short tripod, looking at the globe
    const cx = 3.45, cz = 1.85, ch = y0 + 0.95;
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.4; p.add(cylAlong(0.016, [cx, ch - 0.08, cz], [cx + Math.cos(a) * 0.32, y0 + 0.01, cz + Math.sin(a) * 0.32], 10, 0.012), 'blackAnod'); p.add(sphere(0.02, [cx + Math.cos(a) * 0.32, y0 + 0.015, cz + Math.sin(a) * 0.32], 12, 8), 'rubber'); }
    p.add(cyl(0.022, 0.25, 14, [cx, ch - 0.3, cz]), 'stainless');
    p.add(sphere(0.04, [cx, ch - 0.02, cz], 16, 12), 'chrome');
    const cam = new THREE.Group(); cam.position.set(cx, ch + 0.04, cz); cam.lookAt(0, 2.3, 0.6); extra.add(cam);
    const cm = (g, k) => { const m = new THREE.Mesh(g, mats.get(p, k)); m.castShadow = true; cam.add(m); return m; };
    cm(rbox(0.24, 0.17, 0.14, 0.02, [0, -0.085, -0.06]), 'blackAnod');
    cm(lathe([[0.06, 0], [0.065, 0.02], [0.065, 0.1], [0.06, 0.12], [0.055, 0.12], [0.055, 0.16], [0.05, 0.17]], 32).rotateX(Math.PI / 2).translate(0, 0, 0.01), 'blackAnod');
    cm(lathe([[0.001, 0], [0.05, 0], [0.045, 0.012], [0.001, 0.015]], 24).rotateX(Math.PI / 2).translate(0, 0, 0.175), 'lensGlass');
    cm(rbox(0.06, 0.05, 0.05, 0.01, [0.0, 0.0, -0.08]), 'enamelDk');
    live.rec = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff2a2a' })); live.rec.position.set(0.09, 0.06, 0.012); cam.add(live.rec);
  }

  // ==================== cables from the console to the table ====================
  {
    const p = P('cables');
    const runs = [
      [[[-2.3, 0.1, FZ], [-2.3, 0.08, -2.3], [-2.9, 0.4, -2.2], [-3.0, 0.5, -2.12]], 'cableGrey'],
      [[[-0.6, 0.1, FZ], [-0.6, 0.12, -2.35], [-0.3, 0.42, -2.2], [-0.1, 0.56, -1.95]], 'cableBlue'],
      [[[0.4, 0.1, FZ], [0.4, 0.06, -2.32], [0.5, 0.4, -2.2], [0.6, 0.56, -1.95]], 'cableRed'],
      [[[2.2, 0.1, FZ], [2.2, 0.06, -2.32], [2.6, 0.45, -2.2], [2.75, 0.5, -2.05]], 'cableYel'],
      [[[3.6, 0.1, FZ], [3.6, 0.06, -2.34], [3.55, 0.3, -2.1], [3.55, 0.35, -1.3]], 'cableGrey']
    ];
    for (const [pts, k] of runs) p.add(polyTube(route(pts, 0.12), k === 'cableGrey' ? 0.02 : 0.014, 10), k);
  }

  // lit things that change every frame: lamp lenses, the bar graph, the LEDs of the rack
  const lit = (geo, list) => {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), list.length);
    list.forEach((q, i) => { im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(q[0], q[1], q[2])); im.setColorAt(i, new THREE.Color(0, 0, 0)); });
    extra.add(im); return im;
  };
  live.lampIM = lit(new THREE.SphereGeometry(0.042, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6), live.lamps);
  live.barIM = lit(new THREE.BoxGeometry(0.06, 0.08, 0.012), live.bars);
  live.rackIM = lit(new THREE.BoxGeometry(0.04, 0.05, 0.01), live.rackLeds);
  parts.forEach((p) => p.finish());
  return { parts, live, extra };
}

// helpers: merge plain geometries, a thread texture that scrolls as the screw turns
function mergeGeos(list) {
  const geos = list.map((g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; });
  const out = new THREE.BufferGeometry();
  const cat = (k, n) => { const arr = new Float32Array(geos.reduce((s, g) => s + g.attributes[k].count * n, 0)); let o = 0; for (const g of geos) { arr.set(g.attributes[k].array, o); o += g.attributes[k].count * n; } return new THREE.BufferAttribute(arr, n); };
  out.setAttribute('position', cat('position', 3)); out.setAttribute('normal', cat('normal', 3)); out.setAttribute('uv', cat('uv', 2));
  return out;
}
function threadTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#5a6168'); g.addColorStop(0.5, '#f2f4f6'); g.addColorStop(1, '#5a6168');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 140); t.needsUpdate = true;
  return t;
}
