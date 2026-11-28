// one 25 s loop, no bursts: the cup rides one lap of the oval at a constant speed (nothing slows it, the field
// holds it). The whole track in view with the globe at the front, colour flows under a band of light, then six
// stations of 2.5 s ride along beside the globe, a wide run while it rounds the far bend, home to the first frame
export const LOOP = 25;
export const STATIONS = [[2.5, 5], [5, 7.5], [7.5, 10], [10, 12.5], [12.5, 15], [15, 17.5]];
export const RUN = [17.5, 22.5];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const jr = (t, a, b) => clamp((t - a) / (b - a));
export const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export function stationAt(t) {
  for (let i = 0; i < STATIONS.length; i++) if (t >= STATIONS[i][0] && t < STATIONS[i][1]) return i;
  return -1;
}
// where the cup is on the lap: one even lap per loop
export const lapAt = (t) => t / LOOP;
// the band of light, in world y: down the model at the start of the loop and once more as the run begins
export function sweepY(t) {
  if (t > 0.4 && t < 2.45) return 3.9 - 4.0 * sm(jr(t, 0.4, 2.45));
  if (t > 17.4 && t < 18.9) return 3.9 - 4.0 * sm(jr(t, 17.4, 18.9));
  return -99;
}
// how far the colours of the rim have slid: a step on with each band of light, all the way back before the seam
export function flowAt(t) {
  return 0.1 * sm(jr(t, 0.5, 2.4)) + 0.06 * sm(jr(t, 17.5, 18.9)) - 0.16 * sm(jr(t, 22.6, 24.8));
}
// callouts go out just before the seam and come back one by one with the band of light
export function calloutVis(t, i) {
  return t > 24 ? 1 - sm(jr(t, 24.35, 24.85)) : sm(jr(t, 0.9 + i * 0.09, 1.25 + i * 0.09));
}

// ----- the camera: [target x, y, z, azimuth°, elevation°, distance, offset right, offset up, follow, lens°, roll°]
// follow 1: the target is an offset from the globe and rides with it; follow 0: a fixed point in the room.
// lens: the vertical field of view, so a zoom can be a zoom and not only a move; roll tilts the frame
const P = (t, az, el, d, ox = 0, oy = 0, f = 0, fov = 18, roll = 0) => [t[0], t[1], t[2], az, el, d, ox, oy, f, fov, roll];
export const HERO = P([0, 1.75, -0.3], 90, 15, 20.2);
const HERO_IN = P([0, 1.75, -0.3], 88.8, 14.7, 19.9);
const HERO_OUT = P([0, 1.75, -0.3], 91.2, 15.3, 20.4);
const WIDE = P([-0.7, 1.55, 0.1], 120, 19, 17.6);
const WIDE2 = P([-0.4, 1.65, -0.1], 104, 17, 18.8);
// on the far bend the camera dives onto the cup: the disc, the frost, the vapour, the colour on the magnets
const CUP_IN = P([0, -1.2, 0], 128, 13, 8.6, 0, 0, 1, 15, -2);
export const P9 = P;
// each station: in beside the globe, a punch onto its organelle, a settle, an orbit and a roll while it
// creeps closer, then out on the bar
export function makeCamera(stations) {
  const K = [[0, HERO], [0.4, HERO_IN]];
  STATIONS.forEach(([a, b], i) => {
    const s = stations[i];
    K.push([a + 0.1, s.wide], [a + 0.66, s.punch], [a + 1.08, s.settle], [b - 0.34, s.creep]);
  });
  K.push([18.9, WIDE], [20.35, CUP_IN], [21.7, WIDE2], [23.9, HERO_OUT], [25, HERO]);
  // one turn of the loop either side, so the spline runs through the seam without a kink
  const ext = [...K.slice(-3, -1).map(([t, p]) => [t - LOOP, p]), ...K, ...K.slice(1, 3).map(([t, p]) => [t + LOOP, p])];
  return monotone(ext);
}
// monotone cubic through the keys, per channel (Fritsch and Carlson), so no channel overshoots
export function monotone(keys) {
  const n = keys.length, dim = keys[0][1].length, m = keys.map(() => new Float64Array(dim));
  for (let s = 0; s < dim; s++) {
    const d = [];
    for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1][s] - keys[i][1][s]) / (keys[i + 1][0] - keys[i][0]));
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { m[i][s] = 0; continue; }
      const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      m[i][s] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (t) => {
    let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i][0], b = keys[i + 1][0], h = b - a, x = clamp((t - a) / h);
    const h00 = (1 + 2 * x) * (1 - x) * (1 - x), h10 = x * (1 - x) * (1 - x), h01 = x * x * (3 - 2 * x), h11 = x * x * (x - 1);
    const o = new Array(dim);
    for (let s = 0; s < dim; s++) o[s] = h00 * keys[i][1][s] + h10 * h * m[i][s] + h01 * keys[i + 1][1][s] + h11 * h * m[i + 1][s];
    return o;
  };
}
