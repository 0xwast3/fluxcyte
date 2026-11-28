// four textbook drawings under the model, clean line art on white cards with a dot grid, each moving with the loop:
// flux pinned in the disc, the track from above, a nuclear pore, ATP synthase turning
import { pathAt, CUP, GLOBE } from './model.js';
const NS = 'http://www.w3.org/2000/svg';
// clean ink on white, Primer greys and the teal of the mark; the page and the repo pictures use the same set
export const CLEAN = { INK: '#1F2328', MUTED: '#656D76', SUBTLE: '#A0A8B2', LINE: '#D0D7DE', FILL: '#F6F8FA', FILL2: '#E4F5F9', LIGHT: '#FFFFFF', HOT: '#0EA5C6' };
let INK, MUTED, SUBTLE, LINE, FILL, FILL2, LIGHT, HOT;
export function useTheme(t) { ({ INK, MUTED, SUBTLE, LINE, FILL, FILL2, LIGHT, HOT } = t); }
useTheme(CLEAN);
const f1 = (v) => +v.toFixed(2);
const TAU = Math.PI * 2, W25 = TAU / 25;
function smoothPath(pts, close) {
  // a Catmull Rom spline through the points, written as cubic beziers
  const n = pts.length, P = (i) => pts[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f1(P(0)[0])} ${f1(P(0)[1])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + (close ? ' Z' : '');
}
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const txt = (g, s, x, y, o = {}) => { const t = el('text', { x, y, 'text-anchor': o.anchor || 'middle', 'font-size': o.size || 5.6, 'font-family': 'Inter, sans-serif', 'font-weight': 600, fill: o.fill || MUTED }, g); t.textContent = s; return t; };
// a numbered leader: the number, a hairline to the part, a dot where it lands
function leader(g, n, nx, ny, tx, ty, side) {
  const grp = el('g', { class: 'ld' }, g);
  const ex = side < 0 ? nx + 6 : nx - 6;
  el('line', { x1: ex, y1: ny, x2: tx, y2: ty, stroke: INK, 'stroke-width': 0.55 }, grp);
  el('circle', { cx: tx, cy: ty, r: 0.9, fill: INK }, grp);
  const t = el('text', { x: nx, y: ny + 2.6, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'Inter, sans-serif', 'font-weight': 600, fill: INK }, grp);
  t.textContent = n;
  return grp;
}

// ---------- Fig 1: a superconductor over a row of magnets; the field gets through only in pinned vortices ----------
const VX = [52, 68, 84, 100, 116, 132, 148];
function figPin(svg) {
  const g = el('g', {}, svg);
  const defs = el('defs', {}, svg);
  const id = 'hatch' + Math.round(Math.random() * 1e6);
  const pat = el('pattern', { id, width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('line', { x1: 0, y1: 0, x2: 0, y2: 4, stroke: SUBTLE, 'stroke-width': 0.5 }, pat);
  // the magnets: six blocks, poles in turn
  for (let i = 0; i < 6; i++) {
    const x = 12 + i * 29.3;
    el('rect', { x, y: 114, width: 27.3, height: 18, fill: i % 2 ? FILL2 : LIGHT, stroke: INK, 'stroke-width': 0.8 }, g);
    txt(g, i % 2 ? 'S' : 'N', x + 13.6, 125.6, { size: 6.4, fill: INK });
  }
  // field lines: low arches between the poles, kept out of the disc
  const arches = [];
  for (let i = 0; i < 5; i++) for (const h of [9, 17]) {
    const x1 = 25.6 + i * 29.3, x2 = x1 + 29.3;
    arches.push(el('path', { d: `M${f1(x1)} 114 C${f1(x1)} ${114 - h * 1.35} ${f1(x2)} ${114 - h * 1.35} ${f1(x2)} 114`, fill: 'none', stroke: MUTED, 'stroke-width': 0.55, 'stroke-dasharray': '2.4 1.6' }, g));
  }
  // vortices: field tubes that thread the disc where it is pinned, then spread above it
  const tubes = [], swirls = [];
  VX.forEach((x, i) => {
    tubes.push(el('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 0.6, 'stroke-dasharray': '2.4 1.6' }, g));
  });
  const disc = el('g', {}, g);
  el('rect', { x: 40, y: 60, width: 120, height: 20, rx: 2, fill: FILL2, stroke: INK, 'stroke-width': 1 }, disc);
  el('rect', { x: 40, y: 60, width: 120, height: 20, rx: 2, fill: `url(#${id})`, stroke: 'none' }, disc);
  VX.forEach((x) => {
    el('line', { x1: x, y1: 60, x2: x, y2: 80, stroke: INK, 'stroke-width': 0.7 }, disc);
    const sw = el('g', {}, disc);
    el('ellipse', { cx: 0, cy: 0, rx: 3.6, ry: 1.5, fill: LIGHT, stroke: INK, 'stroke-width': 0.55, 'stroke-dasharray': '4 2' }, sw);
    el('circle', { cx: 0, cy: 0, r: 0.9, fill: INK }, sw);
    swirls.push({ e: sw, x });
  });
  // the gap under the disc
  const gap = el('g', {}, g);
  el('path', { d: 'M166 81 L172 81 M169 81 L169 113 M166 113 L172 113', fill: 'none', stroke: HOT, 'stroke-width': 0.6 }, gap);
  txt(gap, '12 mm', 174, 99, { anchor: 'start', size: 5.4, fill: HOT });
  const L = {};
  L.disc = leader(g, 1, 14, 14, 44, 63, -1);
  L.vortex = leader(g, 2, 186, 14, 148, 48, 1);
  L.pin = leader(g, 3, 14, 96, 52, 70, -1);
  L.magnet = leader(g, 4, 100, 144, 100, 132, 1);
  L.field = leader(g, 5, 186, 140, 160, 101, 1);
  return { tubes, swirls, arches, disc, gap, L };
}

// ---------- Fig 2: the track from above, the cup where it is now, vapour behind it ----------
const K2 = 25, C2 = [100, 74];
const top2 = (x, z) => [C2[0] + x * K2, C2[1] + z * K2];
function figTrack(svg) {
  const g = el('g', {}, svg);
  const stad = (off) => { const o = []; for (let i = 0; i < 160; i++) { const q = pathAt(i / 160, off); o.push(top2(q.x, q.z)); } return o; };
  const lin = (pts) => 'M' + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join(' L') + ' Z';
  el('path', { d: lin(stad(0.6)) + ' ' + lin(stad(-0.6).reverse()), fill: FILL2, 'fill-rule': 'evenodd', stroke: INK, 'stroke-width': 0.9 }, g);
  for (const off of [-0.32, 0, 0.32]) el('path', { d: lin(stad(off)), fill: 'none', stroke: LIGHT, 'stroke-width': 5.6, 'stroke-dasharray': '3.4 0.7' }, g);
  for (const off of [-0.32, 0, 0.32]) el('path', { d: lin(stad(off)), fill: 'none', stroke: SUBTLE, 'stroke-width': 0.3 }, g);
  for (const off of [-0.16, 0.16]) el('path', { d: lin(stad(off)), fill: 'none', stroke: INK, 'stroke-width': 0.8 }, g);
  for (const [s, off] of [['N', 0.32], ['S', 0], ['N', -0.32]]) { const p = top2(-1.3 - 1.3 - off, 0); txt(g, s, p[0], p[1] + 2, { size: 4.6, fill: INK }); }
  // the dewar and its hose
  const dw = top2(3.0, -1.72);
  el('circle', { cx: f1(dw[0]), cy: f1(dw[1]), r: 7.4, fill: LIGHT, stroke: INK, 'stroke-width': 0.8 }, g);
  el('circle', { cx: f1(dw[0]), cy: f1(dw[1]), r: 3.6, fill: FILL2, stroke: INK, 'stroke-width': 0.5 }, g);
  const hz = top2(3.2, -0.5);
  el('path', { d: `M${f1(dw[0] - 4)} ${f1(dw[1] + 6)} Q${f1(dw[0] - 10)} ${f1(dw[1] + 20)} ${f1(hz[0])} ${f1(hz[1])}`, fill: 'none', stroke: INK, 'stroke-width': 0.9 }, g);
  // direction marks that run round with the cup
  const marks = []; for (let i = 0; i < 6; i++) marks.push(el('path', { d: 'M-2 -2.4 L1.6 0 L-2 2.4', fill: 'none', stroke: MUTED, 'stroke-width': 0.7 }, g));
  const puffs = []; for (let i = 0; i < 14; i++) puffs.push(el('circle', { r: 3, fill: LIGHT, stroke: SUBTLE, 'stroke-width': 0.4, 'stroke-dasharray': '1.2 0.8' }, g));
  const cup = el('g', {}, g);
  el('circle', { cx: 0, cy: 0, r: f1(GLOBE.r * K2), fill: 'none', stroke: MUTED, 'stroke-width': 0.6, 'stroke-dasharray': '2 1.4' }, cup);
  el('circle', { cx: 0, cy: 0, r: f1(CUP.r * K2), fill: LIGHT, stroke: INK, 'stroke-width': 1 }, cup);
  el('circle', { cx: 0, cy: 0, r: f1(CUP.r * K2 - 3), fill: 'none', stroke: INK, 'stroke-width': 0.4 }, cup);
  el('circle', { cx: 0, cy: 0, r: 4.4, fill: FILL2, stroke: INK, 'stroke-width': 0.5 }, cup);
  const lap = el('g', {}, g);
  txt(lap, '1.34 m a lap', 100, 76, { size: 5.6, fill: HOT });
  const L = {};
  L.lane = leader(g, 1, 14, 14, top2(-1.6, -1.3)[0], top2(-1.6, -1.3)[1] - 8, -1);
  L.strip = leader(g, 2, 14, 140, top2(-0.6, 1.14)[0], top2(-0.6, 1.14)[1], -1);
  L.cup = leader(g, 3, 0, 0, 0, 0, 1);
  L.fog = leader(g, 4, 0, 0, 0, 0, 1);
  L.dewar = leader(g, 5, 186, 14, dw[0] - 2, dw[1] - 6, 1);
  return { cup, puffs, marks, lap, L };
}

// ---------- Fig 3: a nuclear pore in the double membrane, one mRNA threading out to a ribosome ----------
function figPore(svg) {
  const g = el('g', {}, svg);
  txt(g, 'CYTOPLASM', 30, 26, { size: 5, fill: SUBTLE });
  txt(g, 'NUCLEUS', 26, 128, { size: 5, fill: SUBTLE });
  // two membranes, the space between, joined round the pore
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? 4 : 196, x1 = 100 + s * 16;
    el('path', { d: `M${x0} 64 L${x1 + s * 4} 64 Q${x1} 64 ${x1} 72 Q${x1} 80 ${x1 + s * 4} 80 L${x0} 80`, fill: FILL2, stroke: INK, 'stroke-width': 0.9 }, g);
    for (let i = 0; i < 11; i++) { const x = s < 0 ? 10 + i * 7 : 126 + i * 7; el('circle', { cx: x, cy: 64, r: 1, fill: LIGHT, stroke: INK, 'stroke-width': 0.35 }, g); el('circle', { cx: x, cy: 80, r: 1, fill: LIGHT, stroke: INK, 'stroke-width': 0.35 }, g); }
  }
  // the pore complex: two rings either side, filaments up, a basket down
  for (const s of [-1, 1]) {
    el('rect', { x: 100 + s * 16 - (s < 0 ? 8 : 0), y: 60, width: 8, height: 24, rx: 3, fill: LIGHT, stroke: INK, 'stroke-width': 0.8 }, g);
    el('rect', { x: 100 + s * 11 - (s < 0 ? 5 : 0), y: 66, width: 5, height: 12, rx: 2, fill: FILL, stroke: INK, 'stroke-width': 0.5 }, g);
  }
  const fil = [];
  for (const x of [86, 92, 108, 114]) fil.push({ e: el('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 0.6 }, g), x });
  for (const s of [-1, 1]) el('path', { d: `M${100 + s * 18} 84 Q${100 + s * 16} 102 ${100 + s * 7} 112`, fill: 'none', stroke: INK, 'stroke-width': 0.7 }, g);
  el('path', { d: 'M93 112 L107 112', stroke: INK, 'stroke-width': 1.1 }, g);
  for (const s of [-1, 1]) el('path', { d: `M${100 + s * 10} 84 Q${100 + s * 9} 100 ${100 + s * 4} 112`, fill: 'none', stroke: INK, 'stroke-width': 0.45 }, g);
  // the mRNA and the ribosome that meets it
  const rna = el('path', { d: '', fill: 'none', stroke: HOT, 'stroke-width': 1.1, 'stroke-linecap': 'round' }, g);
  const ribo = el('g', {}, g);
  el('ellipse', { cx: 0, cy: -4, rx: 7.6, ry: 5, fill: LIGHT, stroke: INK, 'stroke-width': 0.8 }, ribo);
  el('ellipse', { cx: 0, cy: 4, rx: 5.6, ry: 3.6, fill: FILL2, stroke: INK, 'stroke-width': 0.7 }, ribo);
  const L = {};
  L.env = leader(g, 1, 14, 98, 30, 80, -1);
  L.ring = leader(g, 2, 14, 46, 79, 61, -1);
  L.basket = leader(g, 3, 186, 128, 112, 100, 1);
  L.rna = leader(g, 4, 186, 92, 102, 92, 1);
  L.ribo = leader(g, 5, 186, 14, 107, 26, 1);
  return { rna, ribo, fil, L };
}

// ---------- Fig 4: ATP synthase: protons turn the ring in the membrane, the stalk turns, the head makes ATP ----------
function figSynth(svg) {
  const g = el('g', {}, svg);
  txt(g, 'MATRIX', 46, 16, { size: 5, fill: SUBTLE });
  txt(g, 'BETWEEN MEMBRANES', 168, 141, { size: 5, fill: SUBTLE });
  // the membrane: two rows of heads and their tails
  el('rect', { x: 4, y: 96, width: 192, height: 22, fill: FILL, stroke: 'none' }, g);
  for (const y of [96, 118]) for (let i = 0; i < 28; i++) {
    const x = 6 + i * 7;
    if (x > 66 && x < 142) continue;
    el('circle', { cx: x, cy: y, r: 2, fill: LIGHT, stroke: INK, 'stroke-width': 0.4 }, g);
    el('path', { d: `M${x - 0.6} ${y + (y < 100 ? 2 : -2)} l0 ${y < 100 ? 7 : -7} M${x + 0.6} ${y + (y < 100 ? 2 : -2)} l0 ${y < 100 ? 7 : -7}`, stroke: SUBTLE, 'stroke-width': 0.35 }, g);
  }
  // the ring of c units in the membrane, drawn as a drum whose stripes run round
  el('rect', { x: 70, y: 94, width: 50, height: 26, rx: 8, fill: FILL2, stroke: INK, 'stroke-width': 0.9 }, g);
  const stripes = []; for (let i = 0; i < 10; i++) stripes.push(el('line', { x1: 0, y1: 96, x2: 0, y2: 118, stroke: INK, 'stroke-width': 0.5 }, g));
  // the stator: the a unit beside the ring and the arm up to the head
  el('rect', { x: 121, y: 94, width: 14, height: 26, rx: 4, fill: LIGHT, stroke: INK, 'stroke-width': 0.8 }, g);
  el('path', { d: 'M130 94 L130 46 Q130 38 122 36', fill: 'none', stroke: INK, 'stroke-width': 1.6 }, g);
  el('path', { d: 'M130 94 L130 46 Q130 38 122 36', fill: 'none', stroke: LIGHT, 'stroke-width': 0.6 }, g);
  // the central stalk, and the head of three pairs, one of them working
  const stalk = el('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
  const lobes = [];
  [[80, 44], [95, 36], [110, 44], [88, 56], [102, 56]].forEach(([x, y], i) => lobes.push(el('ellipse', { cx: x, cy: y, rx: 10, ry: 9, fill: i % 2 ? FILL2 : LIGHT, stroke: INK, 'stroke-width': 0.8 }, g)));
  const prot = []; for (let i = 0; i < 4; i++) { const p = el('g', {}, g); el('circle', { cx: 0, cy: 0, r: 2.4, fill: LIGHT, stroke: INK, 'stroke-width': 0.5 }, p); txt(p, '+', 0, 1.9, { size: 5, fill: INK }); prot.push(p); }
  const atp = []; for (let i = 0; i < 3; i++) { const a = el('g', {}, g); el('circle', { cx: 0, cy: 0, r: 1.6, fill: HOT }, a); txt(a, 'ATP', 0, -3.4, { size: 4.6, fill: HOT }); atp.push(a); }
  const L = {};
  L.mem = leader(g, 1, 14, 126, 30, 108, -1);
  L.ring = leader(g, 2, 64, 140, 80, 118, -1);
  L.stalk = leader(g, 3, 14, 76, 94, 78, -1);
  L.head = leader(g, 4, 14, 26, 74, 36, -1);
  L.atp = leader(g, 5, 186, 26, 150, 34, 1);
  return { stripes, stalk, lobes, prot, atp, L };
}

export function buildFigures(root) {
  const cards = [...root.querySelectorAll('.figc svg')];
  return [figPin(cards[0]), figTrack(cards[1]), figPore(cards[2]), figSynth(cards[3])];
}

const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function hotLabel(g, on) {
  if (g._on === on) return;
  g._on = on;
  g.querySelectorAll('line,circle').forEach((e) => { e.setAttribute('stroke', on ? HOT : INK); if (e.tagName === 'circle') e.setAttribute('fill', on ? HOT : INK); });
  g.querySelector('text').setAttribute('fill', on ? HOT : INK);
}
function setAttr(e, k, v) { const key = '_' + k; if (e[key] !== v) { e[key] = v; e.setAttribute(k, v); } }

// one frame: t the loop clock, st the camera station (-1 none), lap where the cup is on the track (0..1)
export function updateFigures(F, t, st, lap, scan = 9) {
  const free = st < 0;
  // ---- Fig 1: the disc bobs on its pins, the vortices spin, the field runs along its lines
  const A = F[0];
  const bob = 0.9 * Math.sin(W25 * 10 * t);
  A.disc.setAttribute('transform', `translate(0 ${f1(bob)})`);
  A.tubes.forEach((e, i) => {
    const x = VX[i], sp = (i - 3) * 6;
    e.setAttribute('d', `M${x} 114 L${x} ${f1(80 + bob)} L${x} ${f1(60 + bob)} C${x} ${f1(44 + bob)} ${f1(x + sp * 0.5)} 36 ${f1(x + sp)} 22`);
    setAttr(e, 'stroke-dashoffset', f1(-(t * 8) % 4));
  });
  A.arches.forEach((e) => setAttr(e, 'stroke-dashoffset', f1(-(t * 8) % 4)));
  A.swirls.forEach((s, i) => s.e.setAttribute('transform', `translate(${s.x} 70) rotate(${f1((t * 144 + i * 40) % 360)} 0 0) scale(1 ${f1(0.9 + 0.1 * Math.sin(W25 * 25 * t + i))})`));
  hotLabel(A.L.vortex, free); hotLabel(A.L.disc, free && t < 2.5);
  // ---- Fig 2: the cup where it is on the lap, vapour puffs left behind, marks running round
  const B = F[1];
  const q = pathAt(lap), c = top2(q.x, q.z);
  B.cup.setAttribute('transform', `translate(${f1(c[0])} ${f1(c[1])})`);
  B.puffs.forEach((p, i) => {
    const k = (i + 1) / B.puffs.length, qq = pathAt(lap - k * 0.09), pp = top2(qq.x, qq.z);
    const wob = Math.sin(W25 * 25 * t + i * 1.9);
    setAttr(p, 'cx', f1(pp[0] + wob * 1.2)); setAttr(p, 'cy', f1(pp[1] + Math.cos(W25 * 25 * t + i) * 1.2));
    setAttr(p, 'r', f1(3 + 6 * k)); setAttr(p, 'opacity', f1((1 - k) * 0.9));
  });
  B.marks.forEach((m, i) => {
    const u = lap + 0.12 + i * 0.13, a = pathAt(u), p = top2(a.x, a.z);
    m.setAttribute('transform', `translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(-a.a * 57.2958)})`);
    m.setAttribute('opacity', f1(0.25 + 0.75 * Math.max(0, Math.sin(W25 * 50 * t - i * 0.9))));
  });
  B.lap.setAttribute('opacity', f1(0.55 + 0.45 * Math.sin(W25 * 5 * t)));
  // the cup and the vapour carry their numbers with them, set off outward from the track
  const ride = (Lg, u, near, far) => {
    const a = pathAt(u), p = top2(a.x, a.z), nx = Math.sin(a.a), ny = Math.cos(a.a);
    const [ln, dot, tx] = [Lg.querySelector('line'), Lg.querySelector('circle'), Lg.querySelector('text')];
    setAttr(ln, 'x1', f1(p[0] + nx * (far - 5))); setAttr(ln, 'y1', f1(p[1] + ny * (far - 5)));
    setAttr(ln, 'x2', f1(p[0] + nx * near)); setAttr(ln, 'y2', f1(p[1] + ny * near));
    setAttr(dot, 'cx', f1(p[0] + nx * near)); setAttr(dot, 'cy', f1(p[1] + ny * near));
    const lx = Math.min(193, Math.max(7, p[0] + nx * far)), ly = Math.min(146, Math.max(9, p[1] + ny * far));
    setAttr(ln, 'x1', f1(lx - nx * 5)); setAttr(ln, 'y1', f1(ly - ny * 5));
    setAttr(tx, 'x', f1(lx)); setAttr(tx, 'y', f1(ly + 2.6));
  };
  ride(B.L.cup, lap, CUP.r * K2, GLOBE.r * K2 + 9);
  ride(B.L.fog, lap - 0.075, 6, 22);
  hotLabel(B.L.cup, free); hotLabel(B.L.fog, st === 5 || (t > 17.5 && t < 22.5));
  // ---- Fig 3: the mRNA leaves through the pore every 5 s, the filaments sway, the ribosome takes it
  const C = F[2];
  const u3 = ((t / 5) % 1 + 1) % 1, head = 118 - 96 * sm(u3 / 0.8);
  const pts = [];
  for (let k = 0; k <= 24; k++) {
    const y = head + k * 3.4; if (y > 124) break;
    const inPore = y > 60 && y < 86 ? 0.35 : 1;
    pts.push([100 + 2.6 * inPore * Math.sin(k * 1.1 + W25 * 24 * t), y]);
  }
  C.rna.setAttribute('d', pts.length > 1 ? smoothPath(pts) : '');
  C.rna.setAttribute('opacity', f1(1 - sm((u3 - 0.86) / 0.14)));
  const rx = 100 + 2 * Math.sin(W25 * 5 * t), ry = Math.max(head, 26) - 4;
  C.ribo.setAttribute('transform', `translate(${f1(rx)} ${f1(Math.min(30, ry + (u3 < 0.6 ? 18 * (1 - sm(u3 / 0.6)) : 0)))})`);
  C.ribo.setAttribute('opacity', f1(sm(u3 / 0.4) * (1 - sm((u3 - 0.86) / 0.14))));
  C.fil.forEach((f, i) => { const s = 3 * Math.sin(W25 * 10 * t + i * 1.3); f.e.setAttribute('d', `M${f.x} 60 Q${f1(f.x + s)} 50 ${f1(f.x + s * 1.6 + (f.x < 100 ? -4 : 4))} 42`); });
  hotLabel(C.L.rna, st === 0); hotLabel(C.L.ribo, st === 1); hotLabel(C.L.ring, st === 0);
  // ---- Fig 4: protons drop through, the ring and the stalk turn, the lobes work in turn, ATP leaves
  const D = F[3];
  const turn = (t / 2.5) % 1;                       // one turn every 2.5 s, three ATP each turn
  D.stripes.forEach((s, i) => {
    const a = (i / D.stripes.length + turn) * TAU, x = 95 + 23 * Math.cos(a);
    setAttr(s, 'x1', f1(x)); setAttr(s, 'x2', f1(x));
    setAttr(s, 'opacity', Math.sin(a) > 0 ? '1' : '0.25');
  });
  const bend = 4 * Math.sin(turn * TAU);
  D.stalk.setAttribute('d', `M95 106 Q${f1(95 + bend)} 80 95 52`);
  const work = Math.floor(turn * 3);
  D.lobes.forEach((l, i) => setAttr(l, 'fill', i === [0, 2, 1][work] ? HOT : i % 2 ? FILL2 : LIGHT));
  D.lobes.forEach((l, i) => setAttr(l, 'fill-opacity', i === [0, 2, 1][work] ? '0.35' : '1'));
  D.prot.forEach((p, i) => {
    const u = ((t / 1.25 + i / D.prot.length) % 1);
    const y = 140 - 46 * sm(u / 0.7), x = 128 - 8 * sm((u - 0.6) / 0.4);
    p.setAttribute('transform', `translate(${f1(x)} ${f1(y)})`);
    p.setAttribute('opacity', f1(Math.min(1, u * 6) * (1 - sm((u - 0.82) / 0.18))));
  });
  D.atp.forEach((a, i) => {
    const u = ((turn * 3 - i) % 3 + 3) % 3 / 3;
    a.setAttribute('transform', `translate(${f1(120 + 40 * u)} ${f1(40 - 12 * u)})`);
    a.setAttribute('opacity', f1(Math.sin(Math.min(1, u * 1.25) * Math.PI)));
  });
  hotLabel(D.L.head, st === 4); hotLabel(D.L.atp, st === 4 && work !== 1); hotLabel(D.L.ring, st === 4 && work === 1);
  void scan;
}
