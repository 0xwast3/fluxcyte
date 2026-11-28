import * as THREE from 'three';
import FEAT from '../assets/cell/features.json';
const W = (k) => (Math.PI * 2 * k) / 25;      // angular speed that closes on the 25 s loop after k turns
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
export function warpGLSL() {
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
    s += wr * normalize(vec2(-rr.y, rr.x) + 1e-5) * 0.014 * (sin(ph - uTime * ${W(10).toFixed(5)}) - sin(ph));
    s += wr * normalize(rr + 1e-5) * 0.01 * (sin(a * 3. - uTime * ${W(8).toFixed(5)}) - sin(a * 3.)); }
  { float k = 1. - smoothstep(0.62, 0.8, length(p));
    s += k * 0.0035 * vec2(sin(p.y * 37. + uTime * ${W(30).toFixed(5)}) - sin(p.y * 37.), cos(p.x * 41. - uTime * ${W(26).toFixed(5)}) - cos(p.x * 41.)); }
  return s; }\n`;
  return g;
}
const sn = Math.sin;
// where every organelle is at time t: offsets in the cell's own units, the same ones the glass follows
export function moveOrganelles(t) {
  FEAT.mito.forEach(([, , , , ang], i) => {
    const th = ang * Math.PI / 180, sg = i % 2 ? 1 : -1;
    const along = 0.05 * sg * sn(W(4 + (i % 3)) * t), side = 0.02 * sn(W(7 + i) * t);
    WARP.mito[i].set(Math.cos(th) * along - Math.sin(th) * side, Math.sin(th) * along + Math.cos(th) * side, 0.15 * sg * sn(W(5 + (i % 2)) * t), 0);
  });
  FEAT.vesicles.forEach(([, , r], j) => {
    const a = 0.036 - r * 0.15;
    WARP.ves[j].set(a * sn(W(5 + (j % 4)) * t) * (j % 2 ? 1 : -1), a * sn(W(4 + (j % 5)) * t));
  });
  WARP.gol.set(0.022 * sn(W(4) * t), 0.02 * sn(W(6) * t), 0.1 * sn(W(4) * t), 1 + 0.07 * sn(W(10) * t));
  WARP.nuc.set(0.015 * sn(W(3) * t), 0.012 * sn(W(4) * t), 0.35 * sn(W(4) * t), 0);
}
