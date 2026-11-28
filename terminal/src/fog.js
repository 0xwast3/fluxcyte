// nitrogen vapour: it spills over the rim of the cup, sinks onto the magnets, spreads and fades, and since every
// puff is born where the cup was, the cup leaves a trail of it round the track. A few wisps rise from the dewar.
// Each puff lives 2.5 s, so the whole cloud repeats exactly on the 25 s loop.
import * as THREE from 'three';
import { pathAt, CUP, MAG_TOP, BASE_TOP, GAP } from './model.js';

const LIFE = 2.5;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const px = 64 + (r() - 0.5) * 40, py = 64 + (r() - 0.5) * 40, rr = 18 + r() * 26;
    const g = x.createRadialGradient(px, py, 0, px, py, rr);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.55, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true;
  return t;
}

export function buildFog(nCup = 420, nVent = 48) {
  const n = nCup + nVent, r = rng(17);
  const pos = new Float32Array(n * 3), a = new Float32Array(n), s = new Float32Array(n), rot = new Float32Array(n);
  const P = [];
  for (let i = 0; i < n; i++) P.push({ ph: (i + r() * 0.7) / (i < nCup ? nCup : nVent), th: r() * Math.PI * 2, sp: 0.6 + r() * 0.8, sw: r() * 6.28, rs: r() < 0.5 ? -1 : 1, k: r() });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aA', new THREE.BufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aR', new THREE.BufferAttribute(rot, 1).setUsage(THREE.DynamicDrawUsage));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 8);
  const m = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 }, uTex: { value: puffTexture() } },
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aA; attribute float aS; attribute float aR; uniform float uScale;
      varying float vA; varying float vR; varying float vY;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = aS * uScale / max(0.5, -mv.z); vA = aA; vR = aR; vY = position.y; }`,
    fragmentShader: `uniform sampler2D uTex; varying float vA; varying float vR; varying float vY;
      void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); p = mat2(c, -s, s, c) * p;
        float k = texture2D(uTex, p + 0.5).a * smoothstep(0.5, 0.3, length(p)) * vA;
        if(k < 0.004) discard;
        vec3 col = mix(vec3(0.80, 0.86, 0.93), vec3(0.98, 0.99, 1.0), clamp((vY - 0.3) * 0.9, 0., 1.));
        gl_FragColor = vec4(col * k, k); }`
  });
  const pts = new THREE.Points(g, m);
  pts.renderOrder = 4; pts.frustumCulled = false;
  return { pts, P, nCup, nVent, pos, a, s, rot, g, m };
}

const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// t the loop clock, lapAt(t) where the cup is, vent the dewar's vent in world space
export function updateFog(F, t, lapAt, vent, scale) {
  F.m.uniforms.uScale.value = scale;
  const top = MAG_TOP + GAP + CUP.h;
  for (let i = 0; i < F.P.length; i++) {
    const p = F.P[i], f = (((t / LIFE + p.ph) % 1) + 1) % 1, age = f * LIFE;
    let x, y, z, al, sz;
    if (i < F.nCup) {
      const q = pathAt(lapAt(t - age));
      // heading and outward normal of the track where the puff was born
      const hx = Math.cos(q.a), hz = -Math.sin(q.a), nx = Math.sin(q.a), nz = Math.cos(q.a);
      const cr = Math.cos(p.th), sr = Math.sin(p.th);
      const rr = CUP.r * 0.96 + (0.16 + 0.12 * p.sp) * age + 0.05 * age * age;
      const lat = cr * rr * 1.0;                       // across the track
      const fwd = sr * rr + 0.1 * (1 - Math.exp(-age * 1.4));
      const floor = MAG_TOP + 0.03 + (BASE_TOP + 0.03 - MAG_TOP) * sm((Math.abs(lat) - 0.6) / 0.35);
      y = floor + (top + 0.02 - floor) * Math.exp(-age * (1.8 + p.sp)) + 0.05 * age * p.k;
      x = q.x + hx * fwd + nx * lat + 0.04 * Math.sin(p.sw + age * 2.1);
      z = q.z + hz * fwd + nz * lat + 0.04 * Math.cos(p.sw + age * 1.7);
      al = 0.34 * sm(f / 0.08) * Math.pow(1 - f, 1.5);
      sz = 0.14 + 0.36 * Math.pow(age / LIFE, 0.7) * (0.8 + 0.4 * p.k);
    } else {
      x = vent.x + 0.05 * Math.sin(p.sw + age * 1.3) + 0.12 * age * (p.k - 0.5);
      y = vent.y + 0.32 * age;
      z = vent.z + 0.05 * Math.cos(p.sw + age) + 0.08 * age;
      al = 0.22 * sm(f / 0.12) * Math.pow(1 - f, 2);
      sz = 0.08 + 0.22 * (age / LIFE);
    }
    F.pos[i * 3] = x; F.pos[i * 3 + 1] = y; F.pos[i * 3 + 2] = z;
    F.a[i] = al; F.s[i] = sz; F.rot[i] = p.sw + p.rs * age * 0.6;
  }
  for (const k of ['position', 'aA', 'aS', 'aR']) F.g.attributes[k].needsUpdate = true;
}
