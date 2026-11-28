// the cell, taken from the reference picture one to one: the picture is laid on a relief that has the
// cell's real shape (a dome, the raised rim, the nucleus as a sphere, the mitochondria, the vesicles), so the
// front reads exactly as drawn and still turns in light like an object. Behind it, the back half of the
// sphere; in front, glass vesicles and surface bubbles in 3D. Colour flows round the rim, specks twinkle,
// the nucleus breathes. Built in units of the cell radius; the group is scaled to its size in the drop.
import * as THREE from 'three';
import cellMap from '../assets/cell/cell.webp';
import maskMap from '../assets/cell/mask.png';
import depthMap from '../assets/cell/depth.png';
import normalMap from '../assets/cell/normal.jpg';
import FEAT from '../assets/cell/features.json';

const TAU = Math.PI * 2;
const W = (k) => (TAU * k) / 25;          // angular speed that closes on the 25 s loop after k turns
const DEPTH = 0.3605;                     // relief height, printed by tools/cellmaps.py
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// ---------- the rainbow of the rim, read off the picture: degrees counter clockwise from the right -> hue ----------
const RIM = [[0, 184], [20, 172], [40, 232], [60, 186], [80, 205], [100, 143], [120, 143], [140, 203], [160, 197], [180, 245], [200, 228], [220, 175], [240, 196], [260, 199], [280, 213], [300, 215], [320, 163], [340, 176], [360, 184]];
export function rimHue(deg) {
  deg = ((deg % 360) + 360) % 360;
  let i = 0; while (RIM[i + 1][0] < deg) i++;
  const [a0, h0] = RIM[i], [a1, h1] = RIM[i + 1];
  let d = h1 - h0; if (d > 180) d -= 360; if (d < -180) d += 360;
  return (((h0 + d * (deg - a0) / (a1 - a0)) % 360) + 360) % 360;
}
function rampTexture() {
  const n = 512, d = new Uint8Array(n * 4), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.setHSL(rimHue(i / n * 360) / 360, 1, 0.46, THREE.SRGBColorSpace);
    d.set([Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), 255], i * 4);
  }
  const t = new THREE.DataTexture(d, n, 1); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;   // linear values, sampled as they are
}

// ---------- shared motion: time, the colour flow, the sweep of light ----------
export const CU = { uTime: { value: 0 }, uFlow: { value: 0 }, uSweep: { value: -99 }, uRamp: { value: rampTexture() } };
const HEAD = `
  varying vec3 vLP; varying vec3 vWP;
  uniform float uTime; uniform float uFlow; uniform float uSweep; uniform sampler2D uRamp;
  float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  vec3 ramp(float u){ return texture2D(uRamp, vec2(fract(u), .5)).rgb; }
  vec3 rgb2hsv(vec3 c){ vec4 K = vec4(0., -1./3., 2./3., -1.);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.*d + 1e-10)), d / (q.x + 1e-10), q.x); }
  vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1., 2./3., 1./3.))*6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
  float sweep(){ return exp(-pow((vWP.y - uSweep) / 0.1, 2.)); }`;
const VERT_WORLD = `#include <worldpos_vertex>
  { vec4 wp = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    #endif
    vWP = (modelMatrix * wp).xyz; }`;

// glassy 3D pieces: colour by angle if asked, a soft inner glow, a bright rim, the sweep
function living(mat, o = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: CU.uTime, uFlow: CU.uFlow, uSweep: CU.uSweep, uRamp: CU.uRamp });
    const breathe = o.breathe ? `transformed *= 1. + ${o.breathe.toFixed(3)} * sin(uTime * ${W(15).toFixed(5)} + float(gl_InstanceID) * 0.73);` : '';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vWP; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 lp = position;
        #ifdef USE_INSTANCING
        lp = (instanceMatrix * vec4(position, 1.)).xyz;
        #endif
        ${breathe}
        vLP = lp;`)
      .replace('#include <worldpos_vertex>', VERT_WORLD);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.ramp ? 'diffuseColor.rgb = ramp(atan(vLP.y, vLP.x) / 6.2831853 + uFlow);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float fr = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.);
          totalEmissiveRadiance += diffuseColor.rgb * (${(o.glow ?? 0.2).toFixed(3)} + ${(o.rim ?? 0.6).toFixed(3)} * fr);
          ${o.speck ? `totalEmissiveRadiance += vec3(1., .95, .82) * step(0.983, h3(floor(vLP * ${o.speck.toFixed(1)}))) * 0.5;` : ''}
          totalEmissiveRadiance += (vec3(.7) + ramp(vWP.x * 0.35 + uFlow * 3.)) * sweep() * 0.8; }`);
  };
  mat.customProgramCacheKey = () => 'cell-' + JSON.stringify(o);
  return mat;
}
const phys = (p, o) => living(new THREE.MeshPhysicalMaterial({ roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, ...p }), o);

// the organelles move against each other: each one slides, turns or swells a little on its own, the
// nucleus swirls, a wave runs along the ER, the cytoplasm shivers. The picture is pulled along with them
// (the maps are read through a warp), so it stays the picture. Every motion is zero at t = 0, so the first
// frame is the picture exactly, and every period divides 25 s.
const f4 = (v) => v.toFixed(4);
export const WARP = {
  mito: FEAT.mito.map(() => new THREE.Vector4(0, 0, 0, 0)),
  ves: FEAT.vesicles.map(() => new THREE.Vector2()),
  gol: new THREE.Vector4(0, 0, 0, 1),
  nuc: new THREE.Vector4(0, 0, 0, 0)
};
function warpGLSL() {
  let g = `uniform vec4 uMito[${FEAT.mito.length}]; uniform vec2 uVes[${FEAT.vesicles.length}]; uniform vec4 uGol; uniform vec4 uNuc;
  vec2 rot2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
  float ellW(vec2 p, vec2 c, vec2 ab, float th, float a, float b){ vec2 d = rot2(p - c, -th) / ab; return 1. - smoothstep(a, b, length(d)); }
  vec2 warp(vec2 p){ vec2 s = p; float w; vec2 c;\n`;
  FEAT.mito.forEach(([x, y, L, wd, ang], i) => {
    g += `  c = vec2(${f4(x)}, ${f4(y)}); w = ellW(p, c, vec2(${f4(L / 2)}, ${f4(wd / 2)}), ${f4(ang * Math.PI / 180)}, 0.8, 1.75);
    s += w * (c + rot2(p - c - uMito[${i}].xy, -uMito[${i}].z) - p);\n`;
  });
  FEAT.vesicles.forEach(([x, y, r], i) => {
    g += `  w = 1. - smoothstep(${f4(r * 1.05)}, ${f4(r * 2.1)}, length(p - vec2(${f4(x)}, ${f4(y)}))); s -= w * uVes[${i}];\n`;
  });
  const [gx, gy, gl, gw, ga] = FEAT.golgi, [nx, ny, nr] = FEAT.nucleus;
  g += `  c = vec2(${f4(gx)}, ${f4(gy)}); w = ellW(p, c, vec2(${f4(gl)}, ${f4(gw)}), ${f4(ga * Math.PI / 180)}, 0.8, 1.6);
    s += w * (c + rot2(p - c - uGol.xy, -uGol.z) / uGol.w - p);
  c = vec2(${f4(nx)}, ${f4(ny)});
  { float dn = length(p - c);
    w = 1. - smoothstep(${f4(nr * 0.85)}, ${f4(nr * 1.35)}, dn);
    float tw = uNuc.z * pow(max(0., 1. - dn / ${f4(nr)}), 2.);
    s += w * (c + rot2(p - c - uNuc.xy, -tw) - p);
    vec2 rr = p - c; float a = atan(rr.y, rr.x);
    float wr = smoothstep(${f4(nr)}, ${f4(nr * 1.35)}, dn) * (1. - smoothstep(0.58, 0.74, length(p)));
    float ph = a * 5. + dn * 18.;
    s += wr * normalize(vec2(-rr.y, rr.x) + 1e-5) * 0.013 * (sin(ph - uTime * ${W(5).toFixed(5)}) - sin(ph));
    s += wr * normalize(rr + 1e-5) * 0.006 * (sin(a * 3. - uTime * ${W(4).toFixed(5)}) - sin(a * 3.)); }
  { float k = 1. - smoothstep(0.62, 0.8, length(p));
    s += k * 0.0028 * vec2(sin(p.y * 37. + uTime * ${W(15).toFixed(5)}) - sin(p.y * 37.), cos(p.x * 41. - uTime * ${W(13).toFixed(5)}) - cos(p.x * 41.)); }
  return s; }\n`;
  return g;
}
const sn = Math.sin;
// where every organelle is at time t: offsets in the cell's own units, the same ones the glass follows
function moveOrganelles(t) {
  FEAT.mito.forEach(([, , , , ang], i) => {
    const th = ang * Math.PI / 180, sg = i % 2 ? 1 : -1;
    const along = 0.045 * sg * sn(W(2 + (i % 2)) * t), side = 0.018 * sn(W(4 + i) * t);
    WARP.mito[i].set(Math.cos(th) * along - Math.sin(th) * side, Math.sin(th) * along + Math.cos(th) * side, 0.13 * sg * sn(W(3) * t), 0);
  });
  FEAT.vesicles.forEach(([, , r], j) => {
    const a = 0.03 - r * 0.15;
    WARP.ves[j].set(a * sn(W(3 + (j % 3)) * t + 0) * (j % 2 ? 1 : -1), a * sn(W(2 + (j % 4)) * t));
  });
  WARP.gol.set(0.018 * sn(W(2) * t), 0.016 * sn(W(3) * t), 0.09 * sn(W(2) * t), 1 + 0.06 * sn(W(5) * t));
  WARP.nuc.set(0.012 * sn(W(1) * t), 0.01 * sn(W(2) * t), 0.42 * sn(W(2) * t), 0);
}

// the relief: the picture as light, real normals for the gloss, colour flowing round the rim
function reliefMaterial(T) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0.22, 0.22, 0.22), map: T.color, emissiveMap: T.color, emissive: '#ffffff', emissiveIntensity: 0.86,
    roughness: 0.34, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.14, normalMap: T.normal,
    displacementMap: T.depth, displacementScale: DEPTH, alphaMap: T.mask, alphaTest: 0.5, alphaToCoverage: true
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: CU.uTime, uFlow: CU.uFlow, uSweep: CU.uSweep, uRamp: CU.uRamp,
      uMito: { value: WARP.mito }, uVes: { value: WARP.ves }, uGol: { value: WARP.gol }, uNuc: { value: WARP.nuc } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vWP; uniform float uTime;\n' + warpGLSL())
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        { vec2 wuv = 0.5 + 0.5 * warp(uv * 2. - 1.);
          vMapUv = wuv; vEmissiveMapUv = wuv; vNormalMapUv = wuv; vDisplacementMapUv = wuv; }`)
      .replace('#include <displacementmap_vertex>', `#include <displacementmap_vertex>
        { vec2 p = position.xy;
          // the nucleus breathes, a slow swell runs round the rim, the inside quivers a little
          float dn = length(p - vec2(${FEAT.nucleus[0].toFixed(3)}, ${FEAT.nucleus[1].toFixed(3)}));
          transformed.z += 0.022 * sin(uTime * ${W(8).toFixed(5)}) * smoothstep(${FEAT.nucleus[2].toFixed(3)}, 0.1, dn);
          float r = length(p), a = atan(p.y, p.x);
          transformed.z += 0.012 * sin(a * 3. - uTime * ${W(4).toFixed(5)}) * smoothstep(0.7, 0.9, r);
          transformed.z += 0.004 * sin(p.x * 31. + uTime * ${W(12).toFixed(5)}) * sin(p.y * 27. - uTime * ${W(9).toFixed(5)}) * smoothstep(0.82, 0.5, r); }
        vLP = vec3(position.xy, transformed.z);`)
      .replace('#include <worldpos_vertex>', VERT_WORLD);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD + `
        // colour flows round the rim: the hues of the picture slide a little along the membrane and back
        vec3 flowCol(vec3 c){
          vec2 p = vLP.xy; float r = length(p), a = atan(p.y, p.x);
          float k = smoothstep(0.7, 0.86, r);
          vec3 h = rgb2hsv(max(c, 0.));
          float q = dot(p, vec2(2.1, 1.3)) * 2.5;
          h.x = fract(h.x + k * (0.055 * sin(a * 2. - uTime * ${W(2).toFixed(5)}) + uFlow)
            + (1. - k) * 0.02 * (sin(q - uTime * ${W(3).toFixed(5)}) - sin(q)));
          return hsv2rgb(h);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = flowCol(diffuseColor.rgb);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { totalEmissiveRadiance = flowCol(totalEmissiveRadiance);
          // the bright specks of the picture twinkle
          float L = dot(totalEmissiveRadiance, vec3(0.3, 0.59, 0.11));
          float tw = sin(uTime * ${W(20).toFixed(5)} + h3(floor(vLP * 140.)) * 6.2831);
          totalEmissiveRadiance *= 1. + 0.35 * smoothstep(0.55, 0.9, L) * tw;
          // a glint crosses the cell every 5 s and lifts the colour under it
          float gl = exp(-pow((dot(vLP.xy, vec2(0.83, 0.55)) - (-1.5 + 3. * fract(uTime / 5.))) / 0.16, 2.));
          totalEmissiveRadiance += totalEmissiveRadiance * gl * 0.32 + ramp(dot(vLP.xy, vec2(0.5)) + uTime * 0.04) * gl * 0.05;
          totalEmissiveRadiance += (vec3(.75) + ramp(vWP.x * 0.35 + uFlow * 3.)) * sweep() * 0.75; }`);
  };
  m.customProgramCacheKey = () => 'cell-relief-warp';
  return m;
}

// the back of the sphere wears the rim of the picture: each point samples the membrane band at its own
// angle, and the band repeats as it goes deeper, so the glassy layers carry on round the back
function backMaterial(T) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.22, 0.22, 0.22), map: T.color, emissive: '#ffffff', emissiveIntensity: 0.86, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: CU.uTime, uFlow: CU.uFlow, uSweep: CU.uSweep, uRamp: CU.uRamp });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;')
      .replace('#include <worldpos_vertex>', VERT_WORLD);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD + '\nvec3 backTex;')
      .replace('#include <map_fragment>', `
        { vec2 dir = normalize(vLP.xy + vec2(1e-5));
          float dn = clamp(-vLP.z / 0.84, 0., 1.);
          float rs = 0.83 + 0.14 * abs(fract(dn * 2.2 + 0.1) * 2. - 1.);
          vec3 band = texture2D(map, 0.5 + 0.5 * dir * rs).rgb;
          // toward the pole the angles crowd together, so a patch of the lower rim is laid on instead, mirrored
          vec2 tile = abs(fract(vLP.xy * 1.6 + 0.5) * 2. - 1.);
          vec3 patchC = texture2D(map, vec2(0.045, 0.36) + tile * vec2(0.11, 0.28)).rgb;
          backTex = mix(band, patchC, smoothstep(0.35, 0.75, dn));
          diffuseColor.rgb *= backTex; }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= backTex;
        totalEmissiveRadiance += (vec3(.75) + ramp(vWP.x * 0.35 + uFlow * 3.)) * sweep() * 0.75;`);
  };
  m.customProgramCacheKey = () => 'cell-back';
  return m;
}

// the back half of the sphere, for when the drop turns
function bowlGeo(R, depth, rings = 40, segs = 96) {
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const rr = i / rings;
    for (let j = 0; j <= segs; j++) { const a = j / segs * TAU; pos.push(R * rr * Math.cos(a), R * rr * Math.sin(a), -depth * Math.sqrt(Math.max(0, 1 - rr * rr))); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}

export async function loadCellMaps() {
  const L = new THREE.TextureLoader();
  const [color, mask, depth, normal] = await Promise.all([cellMap, maskMap, depthMap, normalMap].map((u) => L.loadAsync(u)));
  color.colorSpace = THREE.SRGBColorSpace;
  for (const t of [color, mask, depth, normal]) t.anisotropy = 8;
  return { color, mask, depth, normal };
}

export function buildCell(T) {
  const group = new THREE.Group();          // moves with the drop
  const inner = new THREE.Group(); group.add(inner);
  const live = {};
  const r = rng(77);

  // the face: the picture on its relief
  live.face = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 400, 400), reliefMaterial(T));
  inner.add(live.face);
  // the back half: the membrane of the picture wraps on round the back, band after band
  inner.add(new THREE.Mesh(bowlGeo(0.925, 0.84), backMaterial(T)));

  // small bubbles on the surface, coloured like the rim under them
  {
    const n = 26, im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 16), phys({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.62, depthWrite: false, iridescence: 1 }, { glow: 0.1, rim: 0.7, breathe: 0.1 }), n);
    im.renderOrder = 4;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, rr = 0.985 + r() * 0.05, s = 0.016 + r() * r() * 0.028;
      m.compose(V(Math.cos(a) * rr, Math.sin(a) * rr, 0.02 + r() * 0.08), new THREE.Quaternion(), V(s, s, s));
      im.setMatrixAt(i, m);
      c.setHSL((rimHue(a * 180 / Math.PI) + (r() - 0.5) * 50) / 360, 1, 0.4, THREE.SRGBColorSpace); im.setColorAt(i, c);
    }
    inner.add(im); live.bubbles = im;
  }
  // glass over the vesicles of the picture: the picture shows through, the glass adds the gloss and the bob
  {
    const VS = FEAT.vesicles;
    const shells = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20),
      phys({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.22, depthWrite: false, iridescence: 0.9, iridescenceIOR: 1.6 }, { glow: 0.05, rim: 1.1 }), VS.length);
    shells.renderOrder = 4;
    const c = new THREE.Color();
    VS.forEach(([, , , h], i) => { c.setHSL(h / 360, 1, 0.55, THREE.SRGBColorSpace); shells.setColorAt(i, c); });
    inner.add(shells);
    live.ves = { VS, shells };
  }
  // the medium in the drop: fine specks drifting round the cell
  {
    const n = 140, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let v; do { v = V(r() * 2.2 - 1.1, r() * 2.2 - 1.1, r() * 1.6 - 0.6); } while (v.length() > 1.08 || (Math.hypot(v.x, v.y) < 0.98 && v.z < 0.45));
      p.set([v.x, v.y, v.z], i * 3); s[i] = r();
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: CU.uTime, uPx: { value: 300 } }, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime; uniform float uPx; attribute float aSeed; varying float vA;
        void main(){ vec3 q = position; float a = uTime * ${W(1).toFixed(5)} + aSeed * 6.2831;
          q += vec3(sin(a * 2.), cos(a * 3.), sin(a)) * 0.03;
          vec4 mv = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv;
          vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * ${W(10).toFixed(5)} + aSeed * 40.));
          gl_PointSize = uPx * (0.004 + 0.006 * aSeed) / -mv.z; }`,
      fragmentShader: 'varying float vA; void main(){ vec2 d = gl_PointCoord - .5; float k = smoothstep(.5, .1, length(d)); gl_FragColor = vec4(vec3(1.) * k * vA * 0.9, k * vA * 0.6); }'
    });
    mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    const pts = new THREE.Points(g, mat); pts.renderOrder = 5; inner.add(pts); live.specks = pts;
  }

  // anchors for the camera and the callouts, in the cell's own units, on the front of the relief
  const anchors = Object.fromEntries(Object.entries(FEAT.anchors).map(([k, v]) => [k, V(...v)]));
  return { group, inner, live, anchors };
}

// one frame of the cell's own life
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
export function updateCell(cell, t, flow, pxPerUnit) {
  const L = cell.live;
  CU.uTime.value = t;
  CU.uFlow.value = flow;
  // the cell turns a little inside the drop
  cell.inner.rotation.z = 0.05 * Math.sin(W(1) * t);
  cell.inner.rotation.x = 0.035 * Math.sin(W(2) * t + 1);
  cell.inner.rotation.y = 0.045 * Math.sin(W(1) * t + 2);
  L.specks.material.uniforms.uPx.value = pxPerUnit;
  // the glass over each vesicle bobs on its own small orbit
  moveOrganelles(t);
  const VS = L.ves;
  VS.VS.forEach(([x, y, rad], j) => {
    const a = W(2 + (j % 3)) * t + j * 1.7, o = WARP.ves[j];
    const base = 0.1 * Math.sqrt(Math.max(0, 1 - x * x - y * y)) + 0.02;
    p3.set(x + o.x, y + o.y, base + rad * 0.15 + 0.008 * Math.sin(a + j));
    const s = rad * 1.08;
    m4.compose(p3, q4, s3.set(s, s, s)); VS.shells.setMatrixAt(j, m4);
  });
  VS.shells.instanceMatrix.needsUpdate = true;
}
