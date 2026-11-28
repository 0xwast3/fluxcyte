// everything printed or lit on the instrument: the touch screen with its live charts, the faces of the
// gauges, the LED readouts, engraved labels and hazard tape. All drawn on canvases, from the loop clock.
import * as THREE from 'three';

const MONO = '"JetBrains Mono", ui-monospace, monospace', SANS = 'Inter, system-ui, sans-serif';
function canvasTex(w, h, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, x: c.getContext('2d'), t };
}

// a gauge face: white enamel, ticks, numbers, a red zone, the name and unit
export function dialFace(name, unit, lo, hi, red, step) {
  const { c, x, t } = canvasTex(512, 512);
  const R = 256;
  x.fillStyle = '#f7f7f4'; x.fillRect(0, 0, 512, 512);
  const g = x.createRadialGradient(R, R * 0.8, 40, R, R, 260); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.10)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, ang = (v) => a0 + (v - lo) / (hi - lo) * (a1 - a0);
  if (red) { x.strokeStyle = '#d6262e'; x.lineWidth = 22; x.beginPath(); x.arc(R, R, 196, ang(red[0]), ang(red[1])); x.stroke(); }
  x.strokeStyle = '#11161b'; x.fillStyle = '#11161b';
  const n = Math.round((hi - lo) / step);
  for (let i = 0; i <= n * 5; i++) {
    const a = ang(lo + i * step / 5), big = i % 5 === 0;
    x.lineWidth = big ? 5 : 2.2;
    x.beginPath(); x.moveTo(R + Math.cos(a) * (big ? 170 : 186), R + Math.sin(a) * (big ? 170 : 186)); x.lineTo(R + Math.cos(a) * 208, R + Math.sin(a) * 208); x.stroke();
    if (big) { x.font = `600 34px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(+(lo + i * step / 5).toFixed(2)), R + Math.cos(a) * 132, R + Math.sin(a) * 132); }
  }
  x.font = `600 30px ${SANS}`; x.fillText(name, R, R + 92); x.font = `500 26px ${MONO}`; x.fillStyle = '#5b6670'; x.fillText(unit, R, R + 130);
  x.strokeStyle = '#2a3037'; x.lineWidth = 6; x.beginPath(); x.arc(R, R, 250, 0, 7); x.stroke();
  t.needsUpdate = true;
  return { t, ang: (v) => -(ang(v) - Math.PI * 1.5) };      // needle angle about the dial axis
}

// an LED readout: dark glass, the digits in a glowing colour, the unlit segments faint behind them
export function readout(color = '#ff4a2a', w = 256, h = 96) {
  const { c, x, t } = canvasTex(w, h);
  let last = '';
  return {
    t,
    draw(s) {
      if (s === last) return; last = s;
      x.fillStyle = '#0b0d10'; x.fillRect(0, 0, w, h);
      x.font = `700 ${Math.round(h * 0.62)}px ${MONO}`; x.textAlign = 'right'; x.textBaseline = 'middle';
      x.fillStyle = 'rgba(255,255,255,.05)'; x.fillText('8'.repeat(s.length), w - 14, h * 0.54);
      x.shadowColor = color; x.shadowBlur = 14; x.fillStyle = color; x.fillText(s, w - 14, h * 0.54); x.shadowBlur = 0;
      t.needsUpdate = true;
    }
  };
}

// an engraved plate: lines of text, centred, on brushed metal or on a coloured ground
export function plate(lines, o = {}) {
  const w = o.w || 512, h = o.h || 128;
  const { x, t } = canvasTex(w, h);
  const bg = o.bg || '#c9ced3';
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (!o.flat) for (let i = 0; i < h; i += 2) { x.fillStyle = `rgba(255,255,255,${0.03 + 0.05 * Math.random()})`; x.fillRect(0, i, w, 1); }
  x.fillStyle = o.ink || '#1c2228'; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    const [txt, size = 30, weight = 600, font = SANS, color] = Array.isArray(ln) ? ln : [ln];
    x.font = `${weight} ${size}px ${font}`; if (color) x.fillStyle = color;
    x.fillText(txt, w / 2, h * (i + 0.5) / lines.length);
    x.fillStyle = o.ink || '#1c2228';
  });
  if (o.border) { x.strokeStyle = o.border; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10); }
  t.needsUpdate = true;
  return t;
}

export function hazard(w = 256, h = 64) {
  const { x, t } = canvasTex(w, h);
  x.fillStyle = '#f2c018'; x.fillRect(0, 0, w, h); x.fillStyle = '#16181b';
  for (let i = -h; i < w + h; i += 40) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + 20, h); x.lineTo(i + 20 + h, 0); x.lineTo(i + h, 0); x.fill(); }
  t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}

// the touch screen: a header, the oval with the cup on it, the temperature and the field over time,
// the gap, the cell's own counters and the last lines of the log. Redrawn from the loop clock alone.
export function hmi() {
  const W = 1024, H = 640;
  const { x, t } = canvasTex(W, H);
  const TAU = Math.PI * 2;
  const teal = '#2fd4f0', pink = '#ff5cc8', amber = '#ffb347', green = '#5cf28a', ink = '#dfe8f1', dim = '#7b8a99';
  const panel = (px, py, pw, ph, title) => {
    x.fillStyle = '#121a24'; x.fillRect(px, py, pw, ph);
    x.strokeStyle = '#223142'; x.lineWidth = 2; x.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    x.fillStyle = dim; x.font = `600 17px ${MONO}`; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(title, px + 14, py + 10);
  };
  return {
    t,
    draw(tm, d) {
      x.fillStyle = '#0a0f15'; x.fillRect(0, 0, W, H);
      // header
      x.fillStyle = '#0e1620'; x.fillRect(0, 0, W, 54);
      x.fillStyle = teal; x.fillRect(0, 52, W, 2);
      x.font = `700 24px ${SANS}`; x.fillStyle = ink; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('FLUXCYTE  CM-01', 22, 27);
      x.font = `500 18px ${MONO}`; x.fillStyle = dim; x.fillText('CRYO MAGLEV BIOREACTOR', 250, 28);
      x.textAlign = 'right'; x.fillStyle = green; x.fillText(`● RUN  ${d.clock}`, W - 22, 28);
      // the track, from above, with the cup and its trail
      panel(16, 70, 330, 250, 'TRACK  ·  LAP ' + d.lap);
      const ox = 181, oy = 200, s = 46;
      x.strokeStyle = '#3a4e63'; x.lineWidth = 22; x.lineCap = 'round';
      const oval = (rr) => { x.beginPath(); x.moveTo(ox - 1.3 * s, oy + rr * s); x.lineTo(ox + 1.3 * s, oy + rr * s); x.arc(ox + 1.3 * s, oy, rr * s, Math.PI / 2, -Math.PI / 2, true); x.lineTo(ox - 1.3 * s, oy - rr * s); x.arc(ox - 1.3 * s, oy, rr * s, -Math.PI / 2, Math.PI / 2, true); };
      oval(1.3); x.stroke();
      x.lineWidth = 2; x.strokeStyle = '#5a7590'; oval(1.3); x.stroke();
      for (let k = 0; k < 24; k++) { const p = d.path(d.u - k * 0.008); x.fillStyle = `rgba(47,212,240,${0.5 * (1 - k / 24)})`; x.beginPath(); x.arc(ox + p.x * s, oy + p.z * s, 9 - k * 0.25, 0, TAU); x.fill(); }
      const p = d.path(d.u); x.fillStyle = pink; x.beginPath(); x.arc(ox + p.x * s, oy + p.z * s, 10, 0, TAU); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
      // temperature, the last 10 s
      panel(362, 70, 646, 120, 'DISC TEMPERATURE  K');
      const tr = (px, py, pw, ph, f, lo, hi, c) => {
        x.strokeStyle = '#1e2c3b'; x.lineWidth = 1;
        for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(px, py + ph * i / 4); x.lineTo(px + pw, py + ph * i / 4); x.stroke(); }
        x.strokeStyle = c; x.lineWidth = 3; x.beginPath();
        for (let i = 0; i <= 120; i++) { const v = f(tm - 10 + i / 12); const yy = py + ph - (v - lo) / (hi - lo) * ph; i ? x.lineTo(px + pw * i / 120, yy) : x.moveTo(px, yy); }
        x.stroke();
      };
      tr(380, 104, 480, 76, d.temp, 77.2, 77.55, teal);
      x.font = `700 40px ${MONO}`; x.fillStyle = ink; x.textAlign = 'right'; x.fillText(d.temp(tm).toFixed(2), 990, 140);
      // field under the cup and the gap
      panel(362, 200, 646, 120, 'FIELD UNDER CUP  mT   ·   GAP  mm');
      tr(380, 234, 480, 76, d.field, 300, 520, amber);
      x.font = `700 32px ${MONO}`; x.fillStyle = amber; x.fillText(d.field(tm).toFixed(0), 990, 250); x.fillStyle = ink; x.fillText(d.gap, 990, 292);
      // the cell's counters
      panel(16, 336, 500, 160, 'CELL  ·  LIVE');
      const rows = [['mRNA read', d.nt, pink], ['ATP made', d.atp, amber], ['vesicles out', d.ves, teal], ['ribosomes busy', d.ribo, green]];
      rows.forEach(([k, v, c], i) => {
        const yy = 378 + i * 28;
        x.font = `500 18px ${MONO}`; x.textAlign = 'left'; x.fillStyle = dim; x.fillText(k, 34, yy);
        x.fillStyle = '#1c2836'; x.fillRect(210, yy - 8, 210, 16);
        x.fillStyle = c; x.fillRect(210, yy - 8, 210 * v[1], 16);
        x.textAlign = 'right'; x.fillStyle = ink; x.fillText(v[0], 500, yy);
      });
      // lanes of the track, live field per lane
      panel(530, 336, 478, 160, 'MAGNET LANES');
      for (let l = 0; l < 3; l++) for (let i = 0; i < 26; i++) {
        const v = d.lane(l, i / 26); x.fillStyle = v > 0.82 ? pink : v > 0.5 ? teal : '#1c3446';
        x.fillRect(552 + i * 17, 376 + l * 38, 13, 26);
      }
      // the log
      panel(16, 510, 992, 114, 'LOG');
      x.font = `500 18px ${MONO}`; x.textAlign = 'left';
      d.log.forEach((ln, i) => { x.fillStyle = i === d.log.length - 1 ? ink : dim; x.fillText(ln, 34, 548 + i * 24); });
      if (Math.floor(tm * 2) % 2) { x.fillStyle = teal; x.fillRect(34 + x.measureText(d.log[d.log.length - 1]).width + 6, 590, 12, 20); }
      t.needsUpdate = true;
    }
  };
}
