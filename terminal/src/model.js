// the ride: an oval track of magnets on a graphite bed, raised on posts over a long plinth; a foam cup with a
// superconductor in it hovers over the magnets, locked to the field, and carries a glass globe with the cell.
// A dewar of liquid nitrogen stands at the back, the front panel reads the temperature. The track lies wide,
// so the whole model fills the panel.
import * as THREE from 'three';
import { Part, lathe, cyl, cylAlong, rbox, torus, sphere, route, polyTube, boltGeo, screwGeo, matAt, V3 } from './geo.js';

export const TABLE = { W: 7.8, D: 4.6 };   // the plinth
export const LS = 2.6;                 // length of each straight
export const RT = 1.3;                 // radius of the bends, on the centre line
export const LANE = 0.32;              // spacing of the three magnet lanes
export const BASE_TOP = 0.34;
export const BED_TOP = 0.62;
export const MAG_TOP = 0.7;
export const GAP = 0.12;               // the air under the cup
export const CUP = { r: 0.6, h: 0.38 };
export const SEAT = { r: 0.3, y: MAG_TOP + GAP + CUP.h + 0.1 };          // the collar the globe rests on
export const GLOBE = { r: 1.05, y: SEAT.y + Math.sqrt(1.05 * 1.05 - 0.09) };   // globe centre height
export const CRADLE = { r: 0.72, y: GLOBE.y - Math.sqrt(1.05 * 1.05 - 0.72 * 0.72) };
export const PERIM = 2 * LS + 2 * Math.PI * RT;

// a point on the centre line at fraction u of a lap: front straight left to right, right bend, back, left bend
export function pathAt(u, off = 0) {
  u = ((u % 1) + 1) % 1;
  let s = u * PERIM;
  const r = RT + off;
  if (s < LS / 2) return { x: s, z: r, a: 0 };
  s -= LS / 2;
  const arc = Math.PI * RT;
  if (s < arc) { const th = Math.PI / 2 - s / RT; return { x: LS / 2 + Math.cos(th) * r, z: Math.sin(th) * r, a: s / RT }; }
  s -= arc;
  if (s < LS) return { x: LS / 2 - s, z: -r, a: Math.PI };
  s -= LS;
  if (s < arc) { const th = -Math.PI / 2 - s / RT; return { x: -LS / 2 + Math.cos(th) * r, z: Math.sin(th) * r, a: Math.PI + s / RT }; }
  s -= arc;
  return { x: -LS / 2 + s, z: r, a: 2 * Math.PI };
}

// a point at fraction v of the length of a lane `off` from the centre line, spaced evenly along that lane,
// with u, the matching fraction of the centre line
export function laneAt(v, off) {
  const r = RT + off, arc = Math.PI * r, L = 2 * LS + 2 * arc;
  let s = (((v % 1) + 1) % 1) * L, c;
  if (s < LS / 2) c = s;
  else if (s < LS / 2 + arc) c = LS / 2 + (s - LS / 2) * RT / r;
  else if (s < LS * 1.5 + arc) c = LS / 2 + Math.PI * RT + (s - LS / 2 - arc);
  else if (s < LS * 1.5 + 2 * arc) c = LS * 1.5 + Math.PI * RT + (s - LS * 1.5 - arc) * RT / r;
  else c = LS * 1.5 + 2 * Math.PI * RT + (s - LS * 1.5 - 2 * arc);
  const u = c / PERIM;
  return { ...pathAt(u, off), u, L };
}

export function screenTexture(draw) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 96;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.userData.draw = (a, b) => {
    const x = c.getContext('2d');
    x.fillStyle = '#0b0e12'; x.fillRect(0, 0, 320, 96);
    x.fillStyle = 'rgba(120,200,255,.06)'; for (let i = 0; i < 96; i += 4) x.fillRect(0, i, 320, 1);
    draw(x, a, b);
    t.needsUpdate = true;
  };
  return t;
}
function knurl(r, h, n = 36) {
  const g = new THREE.CylinderGeometry(r, r, h, n * 2, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    if (Math.hypot(x, z) > r * 0.5 && Math.abs(Math.abs(y) - h / 2) > 1e-6) { const k = 1 + 0.045 * Math.cos(Math.atan2(z, x) * n); p.setX(i, x * k); p.setZ(i, z * k); }
  }
  g.computeVertexNormals(); g.translate(0, h / 2, 0);
  const cap = new THREE.CylinderGeometry(r * 0.86, r * 0.98, h * 0.18, 40, 1); cap.translate(0, h * 1.09, 0);
  return [g, cap];
}
// a stadium outline (straights along x), offset outward by `off`
function stadium(off, n = 48) {
  const s = new THREE.Shape(), r = RT + off;
  s.moveTo(-LS / 2, -r); s.lineTo(LS / 2, -r);
  s.absarc(LS / 2, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-LS / 2, r);
  s.absarc(-LS / 2, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  return s;
}
// a band of the stadium between two offsets, extruded up by h, lying flat at y
function band(o0, o1, h, y, bevel = 0.01) {
  const sh = stadium(o1); sh.holes.push(new THREE.Path(stadium(o0).getPoints(64).reverse()));
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 48 });
  g.rotateX(-Math.PI / 2).translate(0, y, 0);
  return g;
}

export function buildInstrument(mats) {
  const parts = [];
  const P = (name) => { const p = new Part(name, mats); parts.push(p); return p; };
  const live = {};

  // ---------- plinth: long, on feet, with a front panel: screen, knobs, toggle, LEDs, a label ----------
  {
    const p = P('base');
    const { W, D } = TABLE, H = 0.3, y0 = 0.04;
    p.add(rbox(W, H, D, 0.1, [0, y0, 0], 4), 'enamel');
    p.add(rbox(W + 0.012, 0.04, D + 0.012, 0.09, [0, y0 + 0.02, 0], 3), 'enamelDk');
    // a black epoxy work top set into the enamel, as on a lab bench
    p.add(rbox(W - 0.34, 0.014, D - 0.34, 0.006, [0, y0 + H - 0.004, 0]), 'epoxy');
    const gi = 0.12, gy = y0 + H - 0.001;
    for (const [w, d, x, z] of [[W - 2 * gi, 0.01, 0, D / 2 - gi], [W - 2 * gi, 0.01, 0, -D / 2 + gi], [0.01, D - 2 * gi, W / 2 - gi, 0], [0.01, D - 2 * gi, -W / 2 + gi, 0]])
      p.add(rbox(w, 0.005, d, 0.002, [x, gy, z]), 'paintDk');
    for (const [x, z] of [[W / 2 - 0.3, D / 2 - 0.25], [-W / 2 + 0.3, D / 2 - 0.25], [W / 2 - 0.3, -D / 2 + 0.25], [-W / 2 + 0.3, -D / 2 + 0.25]]) {
      p.add(lathe([[0.001, 0], [0.12, 0], [0.125, 0.006], [0.125, 0.028], [0.1, 0.032], [0.001, 0.032]], 40).translate(x, 0, z), 'rubber');
      p.add(lathe([[0.001, 0.03], [0.08, 0.03], [0.07, 0.045], [0.001, 0.045]], 32).translate(x, 0, z), 'steel');
    }
    const fz = D / 2 + 0.001;
    p.add(rbox(5.2, 0.2, 0.012, 0.02, [0, 0.1, fz]), 'paintDk');
    const scr = p.live(new THREE.PlaneGeometry(0.66, 0.17), 'screen'); scr.position.set(-1.9, 0.2, fz + 0.014); live.screen = scr;
    p.add(rbox(0.72, 0.21, 0.01, 0.015, [-1.9, 0.095, fz + 0.004]), 'chrome');
    for (const x of [-1.15, -0.83]) {
      p.add(cylAlong(0.068, [x, 0.2, fz], [x, 0.2, fz + 0.012], 40), 'steelDk');
      const [g, cap] = knurl(0.052, 0.06), m = matAt([x, 0.2, fz + 0.012], [0, 0, 1]);
      p.add(g, 'chrome', m); p.add(cap, 'paintDk', m);
    }
    p.add(cylAlong(0.04, [-0.45, 0.2, fz], [-0.45, 0.2, fz + 0.02], 24), 'chrome');
    live.toggle = p.live(cylAlong(0.011, [0, 0, 0], [0, 0.075, 0.03], 12), 'chrome'); live.toggle.position.set(-0.45, 0.2, fz + 0.02);
    live.leds = [];
    for (let i = 0; i < 10; i++) { const m = p.live(sphere(0.018, [0, 0, 0], 16, 10), 'led'); m.position.set(0.1 + i * 0.13, 0.2, fz + 0.012); live.leds.push(m); }
    p.add(rbox(0.9, 0.13, 0.01, 0.01, [2.05, 0.135, fz + 0.004]), 'label');
    for (const [w, y] of [[0.6, 0.235], [0.42, 0.2], [0.7, 0.165]]) p.add(rbox(w, 0.006, 0.003, 0.002, [1.69 + w / 2, y, fz + 0.012]), 'paintDk');
  }
  // ---------- the bed: a graphite stadium on chrome posts, with a lip each side; an alu island inside ----------
  {
    const p = P('bed');
    const o = LANE * 1.5 + 0.12;
    p.add(band(-o, o, BED_TOP - 0.5 - 0.02, 0.5, 0.02), 'graphite');
    p.add(band(o - 0.03, o + 0.02, 0.1, BED_TOP - 0.02, 0.008), 'chrome');
    p.add(band(-o - 0.02, -o + 0.03, 0.1, BED_TOP - 0.02, 0.008), 'chrome');
    for (const [x, z] of [[-LS / 2, RT], [LS / 2, RT], [-LS / 2, -RT], [LS / 2, -RT], [-LS / 2 - RT, 0], [LS / 2 + RT, 0]]) {
      p.add(cyl(0.06, 0.5 - BASE_TOP, 32, [x, BASE_TOP, z]), 'chrome');
      p.add(lathe([[0.001, BASE_TOP], [0.11, BASE_TOP], [0.11, BASE_TOP + 0.02], [0.07, BASE_TOP + 0.035], [0.001, BASE_TOP + 0.035]], 32).translate(x, 0, z), 'steel');
    }
    // the island: a brushed plate with a groove round it and four screws
    const isl = new THREE.ExtrudeGeometry(stadium(-0.8), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 48 });
    isl.rotateX(-Math.PI / 2).translate(0, BASE_TOP, 0);
    p.add(isl, 'alu');
    p.add(band(-0.84, -0.82, 0.004, BASE_TOP, 0), 'paintDk');
    for (const [x, z] of [[-1.1, 0.3], [1.1, 0.3], [-1.1, -0.3], [1.1, -0.3]]) p.add(screwGeo(0.016), 'steelDk', matAt([x, BASE_TOP + 0.018, z]));
    // the fill line: a fitting on the bed where the hose from the dewar comes in
    p.add(cylAlong(0.05, [LS / 2 + RT + o + 0.02, 0.56, -0.5], [LS / 2 + RT + o + 0.16, 0.56, -0.5], 24), 'brass');
    p.add(cylAlong(0.034, [LS / 2 + RT + o + 0.16, 0.56, -0.5], [LS / 2 + RT + o + 0.3, 0.56, -0.5], 20), 'chrome');
  }
  // ---------- the magnets: three lanes of nickel blocks, steel flux strips between them ----------
  {
    const p = P('magnets');
    const blk = rbox(0.15, MAG_TOP - BED_TOP, 0.25, 0.01, [0, BED_TOP, 0], 2);
    const ms = [], us = [];
    for (const off of [-LANE, 0, LANE]) {
      const n = Math.round(laneAt(0, off).L / 0.162);
      for (let i = 0; i < n; i++) {
        const q = laneAt((i + 0.5) / n, off);
        ms.push(new THREE.Matrix4().compose(V3(q.x, 0, q.z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), q.a), V3(1, 1, 1)));
        us.push(q.u);
      }
    }
    live.magnets = p.inst(blk, 'magnet', ms);
    live.magnetU = us;
    const c = new THREE.Color(1, 1, 1);
    for (let i = 0; i < ms.length; i++) live.magnets.setColorAt(i, c);
    for (const off of [-LANE / 2, LANE / 2]) p.add(band(off - 0.03, off + 0.03, MAG_TOP - BED_TOP + 0.01, BED_TOP, 0.004), 'steelDk');
  }
  // ---------- the dewar of liquid nitrogen at the back, its lid, a vent and a hose to the bed ----------
  {
    const p = P('dewar');
    const x = 3.0, z = -1.72, y = BASE_TOP;
    p.add(lathe([[0.001, y], [0.26, y], [0.3, y + 0.05], [0.3, y + 0.66], [0.27, y + 0.74], [0.14, y + 0.79], [0.14, y + 0.86], [0.001, y + 0.86]], 64).translate(x, 0, z), 'steel');
    for (const k of [0.2, 0.42, 0.6]) p.add(torus(0.302, 0.006, [x, y + k, z], 'y', 64, 8), 'steelDk');
    p.add(lathe([[0.001, y + 0.86], [0.17, y + 0.86], [0.17, y + 0.91], [0.12, y + 0.94], [0.001, y + 0.94]], 48).translate(x, 0, z), 'paintDk');
    p.add(cylAlong(0.022, [x + 0.06, y + 0.94, z], [x + 0.06, y + 1.03, z], 16), 'brass');
    p.add(rbox(0.26, 0.04, 0.06, 0.015, [x - 0.02, y + 0.46, z + 0.28]), 'label');
    const o = LANE * 1.5 + 0.12;
    const pts = route([[x - 0.08, y + 0.9, z + 0.08], [x - 0.2, y + 0.95, z + 0.5], [LS / 2 + RT + o + 0.55, 0.85, -0.5], [LS / 2 + RT + o + 0.3, 0.56, -0.5]], 0.22);
    p.add(polyTube(pts, 0.024, 12), 'rubber');
    live.vent = V3(x + 0.06, y + 1.04, z);
  }
  // ---------- the cup: a black superconductor disc in white foam, the nitrogen in it, a frosty rim,
  // a collar the globe sits on, a cradle ring and a cap on the neck; all of it rides as one ----------
  {
    const p = P('cup');
    const c = p.pivot([0, MAG_TOP + GAP, 0]);
    const inner = new THREE.Group(); inner.position.y = -(MAG_TOP + GAP); c.add(inner);
    const add = (geo, kind, cast = true) => { const m = new THREE.Mesh(geo, mats.get(p, kind)); m.castShadow = cast; m.receiveShadow = true; inner.add(m); p.meshes.push(m); return m; };
    const y0 = MAG_TOP + GAP, r = CUP.r, h = CUP.h, top = y0 + h;
    add(lathe([[0.001, y0], [r - 0.03, y0], [r - 0.012, y0 + 0.012], [r - 0.012, y0 + 0.07], [0.001, y0 + 0.07]], 64), 'chip');
    add(lathe([[r - 0.02, y0 + 0.07], [r, y0 + 0.09], [r, top - 0.04], [r - 0.03, top], [r - 0.09, top], [r - 0.09, y0 + 0.12], [0.001, y0 + 0.12], [0.001, y0 + 0.07]], 64), 'foam');
    add(torus(r - 0.045, 0.026, [0, top - 0.004, 0], 'y', 64, 12), 'frost');
    add(torus(r - 0.006, 0.012, [0, y0 + 0.08, 0], 'y', 64, 8), 'frost');
    add(lathe([[0.001, top - 0.1], [r - 0.09, top - 0.1], [r - 0.09, top - 0.085], [0.001, top - 0.085]], 48), 'ln2');
    add(lathe([[SEAT.r - 0.1, top - 0.1], [SEAT.r + 0.03, top - 0.1], [SEAT.r + 0.05, SEAT.y - 0.03], [SEAT.r + 0.02, SEAT.y + 0.01], [SEAT.r - 0.1, SEAT.y + 0.01]], 48), 'chrome');
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.5, ca = Math.cos(a), sa = Math.sin(a);
      add(cylAlong(0.016, [ca * (r - 0.06), top - 0.01, sa * (r - 0.06)], [ca * CRADLE.r, CRADLE.y, sa * CRADLE.r], 10), 'chrome', false);
      add(sphere(0.026, [ca * (r - 0.06), top, sa * (r - 0.06)], 14, 10), 'chrome');
    }
    add(torus(CRADLE.r + 0.012, 0.016, [0, CRADLE.y, 0], 'y', 96, 10), 'chrome', false);
    const ny = GLOBE.y + Math.sqrt(GLOBE.r * GLOBE.r - 0.16 * 0.16);
    add(lathe([[0.17, ny + 0.12], [0.2, ny + 0.12], [0.2, ny + 0.24], [0.17, ny + 0.27], [0.001, ny + 0.27]], 40), 'chrome', false);
    add(torus(0.2, 0.012, [0, ny + 0.14, 0], 'y', 40, 8), 'brass', false);
    const led = add(sphere(0.022, [0, y0 + h * 0.55, r - 0.003], 14, 10), 'led');
    live.cup = c; live.cupLed = led; live.neckY = ny;
  }
  parts.forEach((p) => p.finish());
  return { parts, live };
}
