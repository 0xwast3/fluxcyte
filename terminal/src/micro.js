// the molecular layer: real 3D parts laid exactly where the picture draws them, so a close zoom finds
// molecules instead of pixels. Golden beads on their strings, raspberry clusters of atoms, chromatin in the
// nucleus, mRNA leaving through the pores, ribosomes on the ER and the flow inside it, molecules everywhere,
// cargo in the vesicles, ATP off the mitochondria, buds off the Golgi, microtubules with motors walking them,
// channels in the membrane. Everything moves, every motion closes on the 25 s loop, and all of it follows
// the same warp that moves the organelles of the picture.
import * as THREE from 'three';
import PTS from '../assets/cell/points.json';
import FEAT from '../assets/cell/features.json';
import { WARP, warpGLSL } from './warp.js';
import { glassMat } from './mats.js';

const TAU = Math.PI * 2;
const W = (k) => (TAU * k) / 25;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const col = new THREE.Color();
const lin = (hex) => { col.set(hex.startsWith('#') ? hex : '#' + hex); return [col.r, col.g, col.b]; };

// ---------- the motion of every kind of atom, on the GPU ----------
// type: 0 bead, 1 cluster atom, 2 chromatin, 3 ER ribosome, 4 ER flow, 5 molecule, 6 cargo, 7 ATP, 8 mRNA, 9 bud
const MOTION = `
#define TAU 6.2831853
float WL(float k){ return TAU * k / 25.; }
vec3 beadPos(vec3 b, float ph, float t){
  return b + vec3(sin(t * WL(30.) + ph * 6.28), cos(t * WL(26.) + ph * 4.1), 0.4 * sin(t * WL(22.) + ph * 2.)) * 0.0024; }
// a life that runs from 0 to 1 every p seconds, offset by ph
float life(float t, float p, float ph){ return fract(t / p + ph); }
`;
const VERT = `
uniform float uTime; uniform vec3 uNuc;
attribute vec4 aBase; attribute vec4 aInfo; attribute vec4 aAux; attribute vec3 aCol;
varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vA; varying float vG;
WARPGLSL
MOTION
vec2 fwd(vec2 q){ return q + (q - warp(q)); }
void main(){
  float type = aInfo.x, ph = aInfo.y, t = uTime;
  vec3 p = aBase.xyz; float sz = aBase.w; float a = 1.; float g = 0.;
  if(type < 0.5){
    p = beadPos(p, ph, t);
    float pulse = pow(0.5 + 0.5 * sin(t * WL(10.) - ph * 14.), 10.);
    sz *= 1. + 0.55 * pulse; g = pulse * 1.4;
  } else if(type < 1.5){
    vec3 c = aAux.xyz, o = p - c;
    float an = t * WL(aAux.w) + 0.25 * sin(t * WL(5.) + ph * 6.28), ca = cos(an), sa = sin(an);
    o.xy = mat2(ca, -sa, sa, ca) * o.xy;
    o *= 1. + 0.09 * sin(t * WL(10.) + ph * 3.);
    p = c + o + vec3(sin(t * WL(40.) + ph * 50.), cos(t * WL(36.) + ph * 31.), 0.) * 0.0016;
    g = 0.25 * pow(0.5 + 0.5 * sin(t * WL(20.) + ph * 40.), 6.);
  } else if(type < 2.5){
    p += vec3(sin(t * WL(35.) + ph * 40.), cos(t * WL(31.) + ph * 21.), sin(t * WL(27.) + ph * 9.)) * 0.0035;
    sz *= 0.85 + 0.3 * (0.5 + 0.5 * sin(t * WL(15.) + ph * 30.));
  } else if(type < 3.5){
    p += vec3(sin(t * WL(45.) + ph * 40.), cos(t * WL(41.) + ph * 21.), 0.) * 0.0018;
    g = 0.6 * pow(0.5 + 0.5 * sin(t * WL(15.) + ph * 60.), 8.);
  } else if(type < 4.5){
    // flow in the lumen of the ER: round the nucleus, each speck lives 2.5 s
    float l = life(t, 2.5, ph);
    vec2 r = p.xy - uNuc.xy; vec2 tg = normalize(vec2(-r.y, r.x) + 1e-5);
    p.xy += tg * (l - 0.5) * 0.085 + normalize(r + 1e-5) * 0.006 * sin(l * 12. + ph * 9.);
    a = smoothstep(0., 0.15, l) * (1. - smoothstep(0.75, 1., l)); g = 0.8;
  } else if(type < 5.5){
    p += vec3(sin(t * WL(60.) + ph * 40.) + 0.6 * sin(t * WL(23.) + ph * 7.), cos(t * WL(54.) + ph * 21.) + 0.6 * cos(t * WL(19.) + ph * 5.), 0.3 * sin(t * WL(33.) + ph * 11.)) * 0.0075;
    g = 0.35 * pow(0.5 + 0.5 * sin(t * WL(25.) + ph * 70.), 6.);
  } else if(type < 6.5){
    float an = t * WL(5. + floor(ph * 3.)) + ph * 6.28;
    p = aAux.xyz + vec3(cos(an) * aAux.w, sin(an * 1.3) * aAux.w * 0.8, 0.3 * aAux.w * sin(an * 0.7));
  } else if(type < 7.5){
    // ATP: thrown off the surface of a mitochondrion every 1.25 s
    float l = life(t, 1.25, ph);
    vec2 d = vec2(cos(aAux.w), sin(aAux.w));
    p.xy += d * l * 0.09; p.z += sin(l * 3.1416) * 0.03;
    sz *= 1. - 0.5 * l; a = smoothstep(0., 0.08, l) * (1. - smoothstep(0.6, 1., l)); g = 1.6;
  } else if(type < 8.5){
    // mRNA: a string of bases out of a pore, every 2.5 s; aAux.xy the way out
    float l = life(t, 2.5, ph);
    vec2 d = aAux.xy; vec2 n = vec2(-d.y, d.x);
    float s = l * 0.17;
    p.xy += d * s + n * 0.012 * sin(s * 70. + t * WL(25.));
    a = smoothstep(0., 0.1, l) * (1. - smoothstep(0.7, 1., l)); g = 0.5;
  } else {
    // a bud off the Golgi: swells at the rim, leaves and fades over 5 s
    float l = life(t, 5., ph);
    vec2 d = aAux.xy;
    p.xy += d * smoothstep(0.15, 1., l) * 0.16; p.z += 0.02 * sin(l * 3.1416);
    sz *= smoothstep(0., 0.2, l) * (1. - 0.3 * l); a = 1. - smoothstep(0.8, 1., l); g = 0.3;
  }
  p.xy = fwd(p.xy);
  vec3 wp = p + position * max(sz, 0.0001);
  vec4 w4 = modelMatrix * vec4(wp, 1.);
  vW = w4.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = aCol; vA = a; vG = g;
  gl_Position = projectionMatrix * viewMatrix * w4;
}`;
const FRAG = `
uniform vec3 uKey; uniform vec3 uRim; uniform float uTime; uniform sampler2D uRamp; uniform float uSweep;
varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vA; varying float vG;
float bayer4(vec2 p){ vec2 q = mod(floor(p), 4.); float i = q.x + q.y * 4.;
  float t = i < .5 ? 0. : i < 1.5 ? 8. : i < 2.5 ? 2. : i < 3.5 ? 10. : i < 4.5 ? 12. : i < 5.5 ? 4. : i < 6.5 ? 14. : i < 7.5 ? 6. :
            i < 8.5 ? 3. : i < 9.5 ? 11. : i < 10.5 ? 1. : i < 11.5 ? 9. : i < 12.5 ? 15. : i < 13.5 ? 7. : i < 14.5 ? 13. : 5.;
  return (t + .5) / 16.; }
void main(){
  if(vA < 0.999 && bayer4(gl_FragCoord.xy) >= vA) discard;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float ndv = clamp(dot(N, V), 0., 1.);
  float dk = max(dot(N, uKey), 0.), dr = max(dot(N, uRim), 0.);
  vec3 c = vC;
  vec3 col = c * (0.5 + 0.55 * dk) + c * dr * 0.18;
  col *= 0.82 + 0.18 * ndv;
  col += mix(c, vec3(1.), 0.55) * pow(max(dot(N, normalize(uKey + V)), 0.), 64.) * 0.7;
  col += texture2D(uRamp, vec2(fract((1. - ndv) * 0.6 + uTime * 0.04 + vW.x), .5)).rgb * pow(1. - ndv, 3.) * 0.3;
  col *= 1. + vG;
  col += (vec3(.75) + texture2D(uRamp, vec2(fract(vW.x * 0.35), .5)).rgb) * exp(-pow((vW.y - uSweep) / 0.1, 2.)) * 0.7;
  gl_FragColor = vec4(col, 1.);
}`;

// the depth of the relief, read once on the CPU, so lines and paths built here sit on it
export function depthReader(img, DEPTH) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, 256, 256);
  const d = x.getImageData(0, 0, 256, 256).data;
  return (px, py) => {
    const u = Math.min(255, Math.max(0, ((px + 1) / 2) * 255)), v = Math.min(255, Math.max(0, ((1 - py) / 2) * 255));
    const i0 = Math.floor(u), j0 = Math.floor(v), i1 = Math.min(255, i0 + 1), j1 = Math.min(255, j0 + 1), fu = u - i0, fv = v - j0;
    const g = (i, j) => d[(j * 256 + i) * 4] / 255;
    return ((g(i0, j0) * (1 - fu) + g(i1, j0) * fu) * (1 - fv) + (g(i0, j1) * (1 - fu) + g(i1, j1) * fu) * fv) * DEPTH;
  };
}

export function buildMicro(U, zAt, rimHue) {
  const r = rng(91);
  const group = new THREE.Group();
  const A = [];      // [x, y, z, size, type, phase, a0, a1, a2, a3, r, g, b]
  const push = (x, y, z, s, type, ph, aux, c) => A.push([x, y, z, s, type, ph, ...aux, ...c]);
  const [nx, ny, nr] = FEAT.nucleus;

  // golden beads; a pulse runs along them
  PTS.beads.forEach(([x, y, z, s, h]) => push(x, y, z + s * 0.7 + 0.004, s * 0.95, 0, x * 1.7 + y * 1.1, [0, 0, 0, 0], lin(h)));
  // raspberry clusters: a cap of atoms over each one, turning slowly and breathing
  PTS.clusters.forEach(([x, y, z, rad, h], k) => {
    const a = Math.min(0.0085, Math.max(0.0042, rad * 0.1));
    const n = Math.round(Math.min(320, Math.max(18, 2.4 * (rad / a) ** 2)));
    const b0 = lin(h), bm = Math.max(...b0), base = b0.map((v) => Math.min(1, v * Math.max(1.15, 0.6 / bm))), cz = z + rad * 0.12, spin = (k % 2 ? 1 : -1) * (1 + (k % 3));
    for (let i = 0; i < n; i++) {
      const fz = 1 - (i + 0.5) / n * 1.15, ra = Math.sqrt(Math.max(0, 1 - fz * fz)), th = i * 2.39996;
      const jitter = 0.85 + r() * 0.3, k2 = 0.7 + r() * 0.55;
      push(x + Math.cos(th) * ra * rad * 0.92 * jitter, y + Math.sin(th) * ra * rad * 0.92 * jitter, cz + Math.max(-0.2, fz) * rad * 0.55,
        a * (0.75 + r() * 0.5), 1, r(), [x, y, cz, spin], base.map((v) => v * k2));
    }
  });
  // membrane channels: small rings of atoms set into the rim, in the colours of the rim
  for (let i = 0; i < 40; i++) {
    const th = i / 40 * TAU + r() * 0.08, rr = 0.9 + r() * 0.03, x = Math.cos(th) * rr, y = Math.sin(th) * rr, z = zAt(x, y) + 0.012;
    col.setHSL(rimHue(th * 180 / Math.PI) / 360, 0.9, 0.58, THREE.SRGBColorSpace);
    const c = [col.r, col.g, col.b];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; push(x + Math.cos(a) * 0.011, y + Math.sin(a) * 0.011, z, 0.0065, 1, r(), [x, y, z, 6], c); }
    push(x, y, z + 0.004, 0.006, 1, r(), [x, y, z, 6], [1, 1, 1]);
  }
  // chromatin in the nucleus
  // chromatin: a network of granules joined by threads, like the mesh the picture draws in the nucleus;
  // the nucleolus is a dense ball of atoms at its heart
  const chroma = PTS.chroma.map(([x, y, z, h]) => [x, y, z + 0.007, 0.0034 + r() * 0.0026, x * 2.3 + y * 1.9, h]);
  chroma.forEach(([x, y, z, sz, ph, h]) => push(x, y, z, sz, 0, ph, [0, 0, 0, 0], lin(h)));
  const chromaLinks = [];
  chroma.forEach((a, i) => {
    const near = chroma.map((b, j) => [Math.hypot(b[0] - a[0], b[1] - a[1]), j]).filter(([d, j]) => j !== i && d < 0.036).sort((p, q) => p[0] - q[0]).slice(0, 2);
    near.forEach(([, j]) => { if (i < j) chromaLinks.push([a, chroma[j]]); });
  });
  {
    const cx = nx + 0.02, cy = ny - 0.01, z = zAt(cx, cy) + 0.022, rad = nr * 0.3;
    for (let i = 0; i < 300; i++) {
      const fz = 1 - (i + 0.5) / 300 * 1.1, ra = Math.sqrt(Math.max(0, 1 - fz * fz)), th = i * 2.39996, j = 0.8 + 0.3 * r();
      push(cx + Math.cos(th) * ra * rad * j, cy + Math.sin(th) * ra * rad * j, z + Math.max(-0.1, fz) * rad * 0.45, 0.0038 + r() * 0.0026, 1, r(), [cx, cy, z, 2],
        lin(['ff2f7a', 'ff5a3c', 'ff3fa8', 'ff8a2a'][i % 4]));
    }
  }
  // ribosomes on the ER and the flow inside it
  PTS.erdots.forEach(([x, y, z]) => push(x, y, z + 0.005, 0.0034 + r() * 0.0014, 3, r(), [0, 0, 0, 0], r() < 0.8 ? lin('eaf6ff') : lin('ffb347')));
  PTS.erflow.forEach(([x, y, z]) => push(x, y, z + 0.008, 0.0028, 4, r(), [0, 0, 0, 0], lin('8ff0ff')));
  // molecules everywhere
  PTS.mol.forEach(([x, y, z, h]) => push(x, y, z + 0.01, 0.0022 + r() * 0.0018, 5, r(), [0, 0, 0, 0], lin(h).map((v) => Math.min(1, v * 1.15))));
  // cargo inside the vesicles
  FEAT.vesicles.forEach(([x, y, rad, hue]) => {
    const z = zAt(x, y) + rad * 0.55;
    col.setHSL(hue / 360, 0.85, 0.62, THREE.SRGBColorSpace);
    for (let k = 0; k < 9; k++) push(x, y, z, rad * 0.13, 6, k / 9 + r() * 0.05, [x, y, z, rad * (0.25 + 0.35 * r())], [col.r, col.g, col.b]);
  });
  // ATP off the mitochondria, round their outline
  FEAT.mito.forEach(([x, y, L, w, ang]) => {
    const t0 = ang * Math.PI / 180;
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * TAU, ex = Math.cos(a) * L / 2, ey = Math.sin(a) * w / 2;
      const px = x + ex * Math.cos(t0) - ey * Math.sin(t0), py = y + ex * Math.sin(t0) + ey * Math.cos(t0);
      push(px, py, zAt(px, py) + 0.03, 0.0062, 7, k / 16 + r() * 0.03, [x, y, 0, Math.atan2(py - y, px - x)], lin('ffd84a'));
    }
  });
  // mRNA out of the pores of the nucleus: twenty pores, a string of eight bases from each
  const pores = [];
  for (let i = 0; i < 20; i++) {
    const th = i / 20 * TAU + 0.11, px = nx + Math.cos(th) * nr * 1.02, py = ny + Math.sin(th) * nr * 0.98;
    pores.push([px, py, th]);
    const z = zAt(px, py) + 0.012, ph0 = r();
    for (let k = 0; k < 8; k++) push(px, py, z, 0.0042, 8, ph0 - k * 0.022, [Math.cos(th), Math.sin(th), 0, 0], lin(k % 3 ? 'ff9a3c' : 'ffe066'));
  }
  // buds off the Golgi rim
  {
    const [gx, gy, gl, gw, ga] = FEAT.golgi, g0 = ga * Math.PI / 180;
    for (let k = 0; k < 14; k++) {
      const a = k / 14 * TAU + 0.3, ex = Math.cos(a) * gl, ey = Math.sin(a) * gw;
      const px = gx + ex * Math.cos(g0) - ey * Math.sin(g0), py = gy + ex * Math.sin(g0) + ey * Math.cos(g0);
      const d = Math.hypot(px - gx, py - gy);
      push(px, py, zAt(px, py) + 0.02, 0.012 + r() * 0.006, 9, k / 14 + r() * 0.04, [(px - gx) / d, (py - gy) / d, 0, 0], lin(k % 3 ? 'ffc23d' : 'ffe27a'));
    }
  }

  // two draws: the big atoms on a rounder sphere, the many small ones on a coarse one
  const warpU = { uMito: { value: WARP.mito }, uVes: { value: WARP.ves }, uGol: { value: WARP.gol }, uNuc4: { value: WARP.nuc } };
  const shared = { uTime: U.uTime, uRamp: U.uRamp, uSweep: U.uSweep, uKey: U.uKey, uRim: U.uRimL, uNuc: { value: new THREE.Vector3(nx, ny, 0) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, ...warpU, uNuc: shared.uNuc },
    vertexShader: VERT.replace('WARPGLSL', warpGLSL().replace(/uNuc/g, 'uNuc4')).replace('MOTION', MOTION),
    fragmentShader: FRAG
  });
  const instanced = (list, sphere) => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = sphere.index; geo.setAttribute('position', sphere.attributes.position); geo.setAttribute('normal', sphere.attributes.normal);
    const n = list.length, aBase = new Float32Array(n * 4), aInfo = new Float32Array(n * 4), aAux = new Float32Array(n * 4), aCol = new Float32Array(n * 3);
    list.forEach((v, i) => {
      aBase.set([v[0], v[1], v[2], v[3]], i * 4); aInfo.set([v[4], v[5], 0, 0], i * 4); aAux.set([v[6], v[7], v[8], v[9]], i * 4); aCol.set([v[10], v[11], v[12]], i * 3);
    });
    geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(aBase, 4));
    geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 4));
    geo.setAttribute('aAux', new THREE.InstancedBufferAttribute(aAux, 4));
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3));
    geo.instanceCount = n;
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 3; group.add(m);
    return m;
  };
  const small = (v) => v[4] >= 2.5 && v[4] <= 5.5;
  const atoms = instanced(A.filter((v) => !small(v)), new THREE.SphereGeometry(1, 11, 8));
  instanced(A.filter(small), new THREE.SphereGeometry(1, 7, 5));
  const n = A.length;

  // the strings between the beads: thin rods whose ends ride with the beads they join
  {
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); cyl.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = cyl.index; g.setAttribute('position', cyl.attributes.position); g.setAttribute('normal', cyl.attributes.normal);
    const L = [...PTS.links.map(([i, j]) => {
      const b0 = PTS.beads[i], b1 = PTS.beads[j];
      return [[b0[0], b0[1], b0[2] + b0[3] * 0.7 + 0.004, b0[0] * 1.7 + b0[1] * 1.1], [b1[0], b1[1], b1[2] + b1[3] * 0.7 + 0.004, b1[0] * 1.7 + b1[1] * 1.1], lin(b0[4]).map((v) => v * 0.85)];
    }), ...chromaLinks.map(([a, b]) => [[a[0], a[1], a[2], a[4]], [b[0], b[1], b[2], b[4]], lin(a[5]).map((v) => Math.min(1, v * 1.1))])];
    const aA = new Float32Array(L.length * 4), aB = new Float32Array(L.length * 4), aC = new Float32Array(L.length * 3);
    L.forEach(([a, b, c], k) => { aA.set(a, k * 4); aB.set(b, k * 4); aC.set(c, k * 3); });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(aC, 3));
    g.instanceCount = L.length;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...shared, ...warpU },
      vertexShader: `uniform float uTime; attribute vec4 aA; attribute vec4 aB; attribute vec3 aCol;
        varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vA; varying float vG;
        ${warpGLSL().replace(/uNuc/g, 'uNuc4')}
        ${MOTION}
        vec2 fwd(vec2 q){ return q + (q - warp(q)); }
        void main(){
          vec3 a = beadPos(aA.xyz, aA.w, uTime), b = beadPos(aB.xyz, aB.w, uTime);
          a.xy = fwd(a.xy); b.xy = fwd(b.xy);
          vec3 d = b - a; float l = length(d); vec3 y = d / max(l, 1e-5);
          vec3 x = normalize(cross(y, abs(y.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), z = cross(x, y);
          float sag = sin(position.y * 3.1416) * 0.004 * sin(uTime * WL(12.) + aA.w * 5.);
          vec3 p = a + y * position.y * l + (x * position.x + z * position.z) * 0.0011 + z * sag;
          vec4 w4 = modelMatrix * vec4(p, 1.);
          vW = w4.xyz; vN = normalize(mat3(modelMatrix) * (x * normal.x + z * normal.z)); vC = aCol; vA = 1.; vG = 0.2;
          gl_Position = projectionMatrix * viewMatrix * w4; }`,
      fragmentShader: FRAG
    });
    const links = new THREE.Mesh(g, m); links.frustumCulled = false; links.renderOrder = 3;
    group.add(links);
  }

  // microtubules from the centrosome by the nucleus out to the membrane, glowing, a pulse running out along each
  const tubes = [];
  {
    const cs = [nx + 0.26, ny - 0.17];
    const geos = [];
    for (let i = 0; i < 11; i++) {
      const th = i / 11 * TAU + 0.4, bend = (r() - 0.5) * 0.6, len = 0.62 + r() * 0.18;
      const pts = [];
      for (let k = 0; k <= 40; k++) {
        const s = k / 40, a = th + bend * s * s, rr = 0.03 + s * len;
        const x = cs[0] + Math.cos(a) * rr, y = cs[1] + Math.sin(a) * rr;
        if (Math.hypot(x, y) > 0.86) break;
        pts.push(new THREE.Vector3(x, y, zAt(x, y) + 0.022));
      }
      if (pts.length < 6) continue;
      const curve = new THREE.CatmullRomCurve3(pts);
      const tg = new THREE.TubeGeometry(curve, pts.length * 2, 0.0026, 6, false);
      geos.push(tg); tubes.push({ curve, ph: r(), dir: i % 3 === 0 ? -1 : 1 });
    }
    const mt = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime; varying vec2 vUv;
        void main(){ float p = fract(vUv.x * 2. - uTime * 0.4);
          float k = 0.28 + 1.4 * exp(-pow((p - 0.5) / 0.06, 2.));
          float edge = sin(vUv.y * 3.1416);
          gl_FragColor = vec4(vec3(0.35, 0.95, 1.) * k * (0.4 + 0.6 * edge) * 0.55, 1.); }`
    });
    geos.forEach((g) => { const m = new THREE.Mesh(g, mt); m.renderOrder = 4; group.add(m); });
  }
  // kinesin and its cargo walking each microtubule, out or in, once every 5 s
  const cargoN = tubes.length;
  const cargo = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 22, 16), glassMat({ base: 0.05, edge: 0.75, iri: 0.55, env: 1, tint: '#bff3ff' }), cargoN);
  cargo.renderOrder = 5; cargo.frustumCulled = false; group.add(cargo);
  const motors = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff5bd1', emissive: '#ff2fb8', emissiveIntensity: 0.8, roughness: 0.3 }), cargoN * 2);
  motors.frustumCulled = false; group.add(motors);

  // a glassy skin over each mitochondrion, as in the picture, that moves with it
  const shells = FEAT.mito.map(([x, y, L, w, ang]) => {
    const g = new THREE.CapsuleGeometry(w / 2 * 0.98, Math.max(0.01, L - w), 10, 32);
    g.rotateZ(Math.PI / 2); g.scale(1, 1, 0.55);
    const m = new THREE.Mesh(g, glassMat({ base: 0.03, edge: 0.7, iri: 0.25, env: 1, tint: '#ffb066', clamp: 0.9 }));
    m.renderOrder = 6; group.add(m);
    return { m, x, y, z: zAt(x, y) + 0.012, a: ang * Math.PI / 180 };
  });

  return { group, atoms, tubes, cargo, motors, shells, count: n };
}

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), e3 = new THREE.Euler();
export function updateMicro(M, t) {
  // cargo: out along the tube in the first part of 5 s, held, then the next one
  M.tubes.forEach((tb, i) => {
    let u = ((t / 5 + tb.ph) % 1 + 1) % 1;
    u = u < 0.85 ? u / 0.85 : 1;
    const s = tb.dir > 0 ? u : 1 - u;
    const p = tb.curve.getPointAt(Math.min(0.999, Math.max(0.001, s)));
    const fade = Math.sin(Math.min(1, u * 1.15) * Math.PI);
    const rr = 0.016 * Math.max(0.05, fade);
    m4.compose(v3.set(p.x, p.y, p.z + rr * 1.3), q4, s3.set(rr, rr, rr)); M.cargo.setMatrixAt(i, m4);
    // two heads under it, stepping
    const step = Math.sin(t * W(50) + i) * 0.004;
    for (let k = 0; k < 2; k++) {
      const pk = tb.curve.getPointAt(Math.min(0.999, Math.max(0.001, s + (k ? 1 : -1) * 0.006 + step * (k ? 1 : -1))));
      const hs = 0.0045 * Math.max(0.05, fade);
      m4.compose(v3.set(pk.x, pk.y, pk.z + 0.004), q4, s3.set(hs, hs, hs)); M.motors.setMatrixAt(i * 2 + k, m4);
    }
  });
  M.cargo.instanceMatrix.needsUpdate = true; M.motors.instanceMatrix.needsUpdate = true;
  // the mitochondria's glass rides with them
  M.shells.forEach((s, i) => {
    const w = WARP.mito[i];
    s.m.position.set(s.x + w.x, s.y + w.y, s.z);
    s.m.rotation.set(0, 0, s.a + w.z);
  });
}
