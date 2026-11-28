# fluxcyte soundtrack: 96 BPM, one bar = 2.5 s, so every bar is one camera station of the 25 s loop.
# loop: nitrogen boils, colour pours through the cell, six stations ride along beside the globe, the cup leans
# through the far bend, then home. D minor, a heavy 808 under it all, cold plucks and ice tines on top,
# magnet ticks for the track and a pass by whoosh each time the cup comes round.
#
#   python3 sound/synth.py          # writes sound/fluxcyte.wav, and sound/fluxcyte.mp3 if ffmpeg is there
#   python3 sound/synth.py 8        # the same with 8 dB of drive into the limiter (default 7)
#
# Every sound is made here from sines, saws and noise. Needs numpy and scipy.
import os, sys, wave, shutil, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))

SR = 44100
BPM = 96
BEAT = 60 / BPM          # 0.625 s
BAR = 4 * BEAT           # 2.5 s
STEP = BEAT / 4          # one 16th
LOOP = 25.0
N_LOOPS = 4              # render A B A B, keep the second half, so tails wrap round the seam
DUR = LOOP * N_LOOPS
N = int(DUR * SR)
rng = np.random.default_rng(42)

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def sec(t): return int(round(t * SR))

# ---------- buses (stereo) ----------
def bus(): return np.zeros((2, N))
DRY, VERB, DELAY, SUB, DUCK = bus(), bus(), bus(), np.zeros(N), bus()

def place(buf, sig, t, pan=0.0, gain=1.0):
    """add a mono signal at time t with equal power pan into a stereo bus"""
    i = sec(t)
    if i >= N or i + len(sig) <= 0: return
    a, b = max(0, i), min(N, i + len(sig))
    s = sig[a - i:b - i] * gain
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[0, a:b] += s * l * 1.4142
    buf[1, a:b] += s * r * 1.4142

def place_mono(buf, sig, t, gain=1.0):
    i = sec(t)
    a, b = max(0, i), min(N, i + len(sig))
    if a < b: buf[a:b] += sig[a - i:b - i] * gain

def tt(d): return np.arange(int(d * SR)) / SR

def sos(kind, f, order=2, fs=SR):
    return butter(order, f, btype=kind, fs=fs, output='sos')

def filt(x, kind, f, order=2): return sosfilt(sos(kind, f, order), x)

def sweep_filter(x, kind, f_of_t, block=128, order=2):
    """time varying butterworth, coefficients changed per block, state carried over"""
    y = np.zeros_like(x)
    zi = None
    for a in range(0, len(x), block):
        f = float(np.clip(f_of_t(a / SR), 20, SR * 0.45))
        s = sos(kind, f if kind in ('lowpass', 'highpass') else [f * 0.8, f * 1.25], order)
        if zi is None: zi = np.zeros((s.shape[0], 2))
        y[a:a + block], zi = sosfilt(s, x[a:a + block], zi=zi)
    return y

def polyblep_saw(freq, dur, phase0=0.0):
    n = int(dur * SR)
    f = np.full(n, freq) if np.isscalar(freq) else freq[:n]
    dt = f / SR
    ph = (phase0 + np.cumsum(dt)) % 1.0
    y = 2 * ph - 1
    m1 = ph < dt
    x = ph[m1] / dt[m1]; y[m1] -= x + x - x * x - 1
    m2 = ph > 1 - dt
    x = (ph[m2] - 1) / dt[m2]; y[m2] -= x * x + x + x + 1
    return y

def sat(x, d): return np.tanh(d * x) / np.tanh(d)

# ---------- harmony: D minor. roots in octave 1 and 2 for the 808 ----------
CH = {
    'Dm': (26, [57, 62, 65, 69]),
    'Bb': (34, [58, 62, 65, 70]),
    'F':  (29, [57, 60, 65, 69]),
    'C':  (36, [55, 60, 64, 67]),
    'Gm': (31, [55, 58, 62, 67]),
    'A':  (33, [57, 61, 64, 69]),
}
BARS = ['Dm', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Dm']   # 10 bars per loop

# ---------- drums ----------
def kick(vel=1.0):
    d = tt(0.6)
    f = 44 + 140 * np.exp(-d / 0.03) + 40 * np.exp(-d / 0.005)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-d / 0.24)
    click = filt(rng.standard_normal(len(d)), 'bandpass', [2200, 8000]) * np.exp(-d / 0.003) * 0.7
    return sat(body * 1.15 + click, 1.8) * vel

def snare(vel=1.0):
    d = tt(0.7)
    body = np.sin(2 * np.pi * 172 * d + 3.0 * np.exp(-d / 0.012)) * np.exp(-d / 0.1) * 0.6
    nz = filt(rng.standard_normal(len(d)), 'bandpass', [1500, 9000]) * np.exp(-d / 0.2)
    clap = np.zeros(len(d))
    for k, o in enumerate([0, 0.009, 0.019, 0.03]):
        i = sec(o); seg = filt(rng.standard_normal(len(d) - i), 'bandpass', [1000, 4200]) * np.exp(-d[:len(d) - i] / (0.01 if k < 3 else 0.09))
        clap[i:] += seg * 0.6
    return (body + nz * 0.7 + clap * 0.7) * vel

def hat(vel=1.0, open_=False):
    d = tt(0.4 if open_ else 0.07)
    x = filt(rng.standard_normal(len(d)), 'highpass', 8000, 4)
    ring = sum(np.sin(2 * np.pi * f * d) for f in (8120, 10340, 12870)) * 0.12
    return (x + ring) * np.exp(-d / (0.13 if open_ else 0.018)) * vel

def tick(vel=1.0, f=4200):
    """a magnet passing under the cup: a short metallic click"""
    d = tt(0.05)
    x = filt(rng.standard_normal(len(d)), 'bandpass', [f * 0.8, f * 1.3]) + 0.6 * np.sin(2 * np.pi * f * 1.51 * d)
    return x * np.exp(-d / 0.006) * vel

# ---------- 808: long, pitched, with a drive you hear on a phone ----------
def bass808(root, dur, slide_from=None):
    d = tt(dur + 0.03)
    f0 = mtof(root)
    f = f0 * (1 + 0.9 * np.exp(-d / 0.016))
    if slide_from is not None:
        f = f * (1 + (mtof(slide_from) / f0 - 1) * np.exp(-d / 0.06))
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(1, d / 0.003) * np.exp(-d / 1.9)
    env *= np.clip((dur + 0.03 - d) / 0.03, 0, 1)
    s = np.sin(ph) * env
    grit = filt(sat(s * 1.0, 4.2), 'lowpass', 1700)
    return s * 0.8 + grit * 0.6

# ---------- reese: two detuned saws over a sub saw, filter breathing ----------
def reese(root, dur, lfo_rate=0.8, bright=1.0, bend=0.0):
    f0 = mtof(root + 12)
    d = tt(dur)
    fb = f0 * 2 ** (bend * np.sin(np.pi * d / dur) / 12)
    x = (polyblep_saw(fb * 2 ** (0.16 / 12), dur, 0.1) + polyblep_saw(fb * 2 ** (-0.16 / 12), dur, 0.6)
         + 0.6 * polyblep_saw(fb / 2, dur, 0.3))
    x = sweep_filter(x, 'lowpass', lambda s: (240 + 800 * bright * (0.5 - 0.5 * np.cos(2 * np.pi * lfo_rate * s))), order=4)
    env = np.minimum(1, d / 0.02) * np.clip((dur - d) / 0.06, 0, 1)
    return sat(x * 0.6, 2.2) * env

# ---------- pad: cold, wide saws, slow filter ----------
def pad(notes, dur, cutoff=900):
    out = np.zeros(int(dur * SR))
    for m in notes:
        for det in (-0.12, 0.0, 0.13):
            out += polyblep_saw(mtof(m) * 2 ** (det / 12), dur, rng.random())
    out = sweep_filter(out, 'lowpass', lambda s: cutoff * (0.7 + 0.3 * np.sin(2 * np.pi * s / dur)), order=2)
    d = tt(dur)
    env = np.minimum(1, d / 0.4) * np.clip((dur - d) / 0.45, 0, 1)
    return out * env / (len(notes) * 3)

# ---------- the cold pluck: a hollow pulse through a closing filter ----------
def pluck(freq, dur=0.45, bright=1.0):
    a = polyblep_saw(freq, dur, 0.0); b = polyblep_saw(freq, dur, 0.32)
    x = a - b                                              # a pulse, about a third wide
    x = sweep_filter(x, 'lowpass', lambda s: 600 + 5200 * bright * np.exp(-s / 0.07), block=64, order=2)
    d = tt(dur)
    return x * np.exp(-d / 0.16) * np.minimum(1, d / 0.002) * 0.5

# ---------- ice tine: a high FM tine with a glassy ratio ----------
def tine(freq, dur=1.2, index=2.2):
    d = tt(dur)
    mod = np.sin(2 * np.pi * freq * 7.0 * d) * index * np.exp(-d / 0.05)
    return np.sin(2 * np.pi * freq * d + mod) * np.exp(-d / 0.5) * np.minimum(1, d / 0.002)

# ---------- effects ----------
def whoosh(dur, f0, f1, curve=2.0):
    x = rng.standard_normal(int(dur * SR))
    y = sweep_filter(x, 'bandpass', lambda s: f0 * (f1 / f0) ** ((s / dur) ** curve), block=256)
    d = tt(dur)
    return y * np.sin(np.pi * np.clip(d / dur, 0, 1)) ** 1.5

def riser(dur):
    x = rng.standard_normal(int(dur * SR))
    y = sweep_filter(x, 'bandpass', lambda s: 300 * (9000 / 300) ** ((s / dur) ** 1.6), block=256)
    d = tt(dur)
    tone = polyblep_saw(146.8 * 2 ** (np.linspace(0, 2, len(d))), dur) * 0.15
    tone = filt(tone, 'lowpass', 2500)
    return (y + tone) * (d / dur) ** 2.2

def passby(dur, f=180.0):
    """the cup going past: a hum that drops in pitch as it passes, noise riding on it"""
    d = tt(dur)
    x = (d / dur - 0.5) * 4
    ratio = 1 + 0.06 * (-np.tanh(x))                       # higher as it comes, lower as it goes
    hum = np.sin(2 * np.pi * np.cumsum(f * ratio) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(2 * f * ratio) / SR)
    nz = sweep_filter(rng.standard_normal(len(d)), 'bandpass', lambda s: 900 + 2600 * np.exp(-((s / dur - 0.5) * 4) ** 2), block=256)
    env = np.exp(-x ** 2 * 0.8)
    return (hum * 0.5 + nz * 0.8) * env

def boil(dur):
    """nitrogen boiling: a soft hiss and sparse crackle"""
    n = int(dur * SR)
    hiss = filt(rng.standard_normal(n), 'bandpass', [2500, 9000]) * 0.25
    cr = np.zeros(n)
    idx = rng.choice(n - 400, int(dur * 26), replace=False)
    for i in idx:
        k = rng.uniform(0.2, 1.0); L = int(rng.uniform(60, 260))
        cr[i:i + L] += rng.standard_normal(L) * np.exp(-np.arange(L) / (L / 5)) * k
    cr = filt(cr, 'highpass', 1800)
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * np.arange(n) / SR / 5.0)
    return (hiss + cr * 0.5) * lfo

def ping(f, dur=1.4):
    d = tt(dur)
    x = np.sin(2 * np.pi * f * d + 0.5 * np.sin(2 * np.pi * f * 3.01 * d) * np.exp(-d / 0.04)) * np.exp(-d / 0.4)
    return x * np.minimum(1, d / 0.003)

kicks = []
def build_loop(L, variant):
    global rng
    rng = np.random.default_rng(300 + variant)      # the same pass sounds the same every time, so the seam is exact
    T = L * LOOP
    # under the whole loop: the nitrogen boiling, a low maglev hum on D
    bo = boil(LOOP + 0.5); place(DRY, bo, T, -0.3, 0.05); place(DRY, bo[::-1].copy(), T, 0.3, 0.05)
    d = tt(LOOP + 0.3)
    hum = np.sin(2 * np.pi * mtof(50) * d) * 0.6 + np.sin(2 * np.pi * mtof(62) * 1.003 * d) * 0.25
    hum *= 0.8 + 0.2 * np.sin(2 * np.pi * d / 2.5)
    place(DUCK, hum * np.minimum(1, d / 0.3) * np.clip((LOOP + 0.3 - d) / 0.3, 0, 1), T, 0, 0.03)
    # bar 0: the cup glides off, colour pours through the cell, ice tines fall into 2.5 s
    root, notes = CH['Dm']
    p0 = pad([n - 12 for n in notes[:3]] + [notes[3]], 2.7, 650); place(DUCK, p0, T, 0, 0.55); place(VERB, p0, T, 0, 0.16)
    place_mono(SUB, bass808(root, 2.4), T + 0.05, 0.55)
    falls = [86, 81, 77, 74, 81, 77, 74, 69, 77, 74, 69, 65]
    for k, m in enumerate(falls):
        tb = T + 0.42 + k * 0.155
        tn = tine(mtof(m), 1.1, 1.8)
        pan = 0.7 - 1.4 * k / len(falls)
        place(DRY, tn, tb, pan, 0.09); place(VERB, tn, tb, pan, 0.1); place(DELAY, tn, tb, pan, 0.05)
    sw = whoosh(2.1, 7000, 400, 1.1); place(DRY, sw, T + 0.4, 0, 0.16); place(VERB, sw, T + 0.4, 0, 0.12)
    r = riser(1.2); place(DRY, r, T + 1.3, 0, 0.2)
    pb = passby(2.4, 170); place(DRY, pb, T - 0.4, -0.6, 0.08); place(DRY, pb, T - 0.37, 0.6, 0.08)

    for b in range(1, 10):
        t0 = T + b * BAR
        name = BARS[b]
        root, notes = CH[name]
        run = b in (7, 8)
        ret = b == 9
        pd = pad([n - 12 for n in notes[:3]] + [notes[3]], BAR + 0.25, 1600 if run else 1050)
        place(DUCK, pd, t0, 0, 0.6); place(VERB, pd, t0, 0, 0.16)
        # a cold ping on every station change
        if b <= 7:
            pg = ping(mtof(notes[3] + 12)); place(DRY, pg, t0, -0.5 if b % 2 else 0.5, 0.09); place(VERB, pg, t0, 0, 0.14)
        if ret:
            place_mono(SUB, bass808(root, BAR - 0.1), t0, 0.72)
            dl = whoosh(1.5, 6000, 200, 0.7); place(DRY, dl, t0, 0, 0.15); place(VERB, dl, t0, 0, 0.18)
            for k, m in enumerate([69, 74, 77, 81]):
                tn = tine(mtof(m), 1.6, 1.4); place(DRY, tn, t0 + 0.5 + k * 0.32, -0.3 + 0.2 * k, 0.07); place(VERB, tn, t0 + 0.5 + k * 0.32, 0, 0.1)
            continue
        # drums: kick on one and the and of two, snare on three; double time on the far bend
        kpat = [0, 7, 10] if not run else [0, 3, 7, 10, 14]
        spat = [8] if not run else [4, 12]
        for s_ in kpat:
            kicks.append(t0 + s_ * STEP)
            place(DRY, kick(1.0 if s_ == 0 else 0.8), t0 + s_ * STEP, 0, 0.9)
        for s_ in spat:
            sn = snare(1.0); place(DRY, sn, t0 + s_ * STEP, 0, 0.7); place(VERB, sn, t0 + s_ * STEP, 0, 0.3)
        if not run and b % 2 == 0: place(DRY, snare(0.28), t0 + 13 * STEP, 0.1, 0.4)
        for s_ in range(16):
            v = [0.5, 0.2, 0.36, 0.26][s_ % 4] * rng.uniform(0.85, 1.1)
            place(DRY, hat(v), t0 + s_ * STEP + rng.uniform(-0.003, 0.003), -0.3 * np.sin(s_ * 0.6), 0.45)
            if run and s_ % 2 == 1:
                place(DRY, hat(0.18), t0 + (s_ + 0.5) * STEP, 0.3, 0.35)
        if b in (3, 6) or run: place(DRY, hat(0.35, True), t0 + 14 * STEP, -0.35, 0.4)
        # magnet ticks: the blocks running under the cup, on the off sixteenths, panned as the track streams by
        for s_ in range(1, 16, 2):
            place(DRY, tick(rng.uniform(0.5, 0.9), 3600 + 900 * (s_ % 4 == 3)), t0 + s_ * STEP, 0.6 * np.cos(s_ * 0.4 + b), 0.12)
        # 808 on the kicks; a slide into the last hit of every other bar
        hits = [0, 7, 10]
        for k, s_ in enumerate(hits):
            nxt = hits[k + 1] if k + 1 < len(hits) else 16
            dur = (nxt - s_) * STEP
            note = root + 12 if (s_ == 10 and b % 2 == 1) else root
            place_mono(SUB, bass808(note, dur, root if note != root else None), t0 + s_ * STEP, 0.8)
        # the far bend: a reese that bends as the cup leans in, a pass by each bar
        if run or (variant == 1 and b == 5):
            rz = reese(root, BAR, 0.8 if run else 0.5, 1.0 if run else 0.6, 0.6 if run else 0.0)
            place(DUCK, rz, t0, -0.15, 0.24); place(DUCK, rz, t0 + 0.012, 0.15, 0.24)
        if run:
            pb = passby(2.0, 190 if b == 7 else 160); place(DRY, pb, t0 + 0.2, 0.7 if b == 7 else -0.7, 0.1); place(VERB, pb, t0 + 0.2, 0, 0.08)
        # the cold pluck: a three note figure on dotted eighths, an octave up on the far bend
        fig = [notes[0], notes[2], notes[3], notes[1] + 12, notes[2], notes[3] + 12]
        for k, s_ in enumerate([0, 3, 6, 8, 11, 14]):
            m = fig[k] + (12 if run and k % 2 else 0)
            pl = pluck(mtof(m), 0.42, 1.25 if run else 0.9)
            pan = 0.55 * np.sin(k * 1.3 + b)
            place(DUCK, pl, t0 + s_ * STEP, pan, 0.16); place(DELAY, pl, t0 + s_ * STEP, pan, 0.1)
        # ice tines on top, sparse on the stations, every eighth on the far bend
        tpat = [2, 10] if not run else list(range(0, 16, 2))
        if b >= 3 or variant == 1:
            for k, s_ in enumerate(tpat):
                m = notes[(k + b) % 4] + 24
                tn = tine(mtof(m), 0.9, 1.6 if not run else 2.4)
                place(DUCK, tn, t0 + s_ * STEP, -0.5 + (k % 3) * 0.5, 0.05); place(VERB, tn, t0 + s_ * STEP, 0, 0.06)
        # second pass: a slow lead over the middle stations
        if variant == 1 and b in (3, 4, 5, 6):
            mel = {3: [77, 76], 4: [79, 76], 5: [81, 77], 6: [82, 81]}[b]
            for k, mn in enumerate(mel):
                tn = tine(mtof(mn), 2.0, 1.0)
                place(DRY, tn, t0 + k * 2 * BEAT, 0.2 - 0.4 * k, 0.07); place(VERB, tn, t0 + k * 2 * BEAT, 0, 0.09)
        # readouts while the camera reads each part
        if not run:
            for s_ in range(16):
                if rng.random() < 0.08:
                    f = mtof(rng.choice([88, 91, 93, 96, 100])); d = tt(0.045)
                    place(DRY, np.sin(2 * np.pi * f * d) * np.exp(-d / 0.009), t0 + s_ * STEP, rng.uniform(-0.8, 0.8), 0.045)
    # a band of light again as the far bend begins
    sw2 = whoosh(1.5, 6000, 500, 1.1); place(DRY, sw2, T + 17.4, 0, 0.12)
    # the scan line crosses the panel every five seconds, left to right: a soft hiss that pans with it
    for k in range(5):
        ts = T + 1.1 + 5 * k
        d = tt(3.4)
        x = sweep_filter(rng.standard_normal(len(d)), 'bandpass', lambda s_: 2800 + 1600 * s_ / 3.4, block=512)
        env = np.sin(np.pi * np.clip(d / 3.4, 0, 1)) ** 2 * 0.035
        u = np.clip(-0.06 + 1.4 * d / 3.4, 0, 1)
        i = sec(ts); j = min(N, i + len(d))
        if i < N:
            seg = (x * env)[:j - i]
            DRY[0, i:j] += seg * np.cos(u[:j - i] * np.pi / 2) * 1.4
            DRY[1, i:j] += seg * np.sin(u[:j - i] * np.pi / 2) * 1.4

for L in range(N_LOOPS):
    build_loop(L, L % 2)

# ---------- sidechain: everything melodic breathes with the kick ----------
t = np.arange(N) / SR
gain = np.ones(N)
for k in kicks:
    i = sec(k); j = min(N, i + sec(0.5))
    d = t[i:j] - k
    g = 1 - 0.65 * np.exp(-d / 0.13) * np.minimum(1, d / 0.004 + 0.3)
    gain[i:j] = np.minimum(gain[i:j], g)

# ---------- space ----------
def ir(rt60, seed, pre=0.02):
    r = np.random.default_rng(seed)
    d = tt(rt60 * 1.2)
    n = r.standard_normal(len(d)) * np.exp(-d * 6.9 / rt60)
    n = filt(n, 'lowpass', 6500)
    n = filt(n, 'highpass', 180)
    out = np.zeros(sec(pre) + len(n)); out[sec(pre):] = n
    return out / np.sqrt(np.sum(out ** 2))

verb = np.stack([fftconvolve(VERB[0], ir(2.4, 1))[:N], fftconvolve(VERB[1], ir(2.4, 2))[:N]])
# ping pong dotted eighth for the arp
dly = np.zeros((2, N))
dt_ = sec(BEAT * 0.75)
src = filt(DELAY[0] + DELAY[1], 'lowpass', 4500) * 0.5
fb = 0.38
buf = src.copy()
for k in range(1, 7):
    sh = np.zeros(N); sh[dt_ * k:] = src[:N - dt_ * k] * fb ** (k - 1)
    dly[(k - 1) % 2] += sh
dly = filt(dly, 'highpass', 300)

sub = filt(SUB, 'highpass', 28, 2)
mix = DRY + DUCK * gain + verb * 0.55 + dly * 0.35 * gain
mix += np.stack([sub, sub]) * 0.62

# ---------- master: low cut, glue, soft clip, limiter ----------
mix = sosfilt(sos('highpass', 24, 2), mix, axis=1)
def env_follow(x, att, rel):
    # one pole on a decimated control signal, then upsampled
    dec = 32
    a = np.max(np.abs(x[:, :len(x[0]) // dec * dec]).reshape(2, -1, dec), axis=2).max(axis=0)
    ga, gr = np.exp(-1 / (att * SR / dec)), np.exp(-1 / (rel * SR / dec))
    e = np.zeros_like(a); s = 0.0
    for i, v in enumerate(a):
        s = ga * s + (1 - ga) * v if v > s else gr * s + (1 - gr) * v
        e[i] = s
    e = np.repeat(e, dec)
    return np.pad(e, (0, len(x[0]) - len(e)), mode='edge')

def compress(x, thr, ratio, att, rel):
    e = env_follow(x, att, rel)
    lvl = 20 * np.log10(e + 1e-9)
    over = np.maximum(0, lvl - thr)
    g = 10 ** (-(over * (1 - 1 / ratio)) / 20)
    return x * g

pk = np.max(np.abs(mix)); mix /= pk
mix = compress(mix, -10, 2.2, 0.012, 0.18)
DRIVE = float(sys.argv[1]) if len(sys.argv) > 1 else 7.0
mix *= 10 ** (DRIVE / 20)
ax = np.abs(mix)                                                      # soft knee clip above 0.7
mix = np.sign(mix) * np.where(ax < 0.7, ax, 0.7 + 0.3 * np.tanh((ax - 0.7) / 0.3))
# lookahead limiter, peaks read at 4x so the true peak stays under the ceiling
ceil = 10 ** (-1.2 / 20)
look = sec(0.005)
pk = np.zeros(N)
CH_ = SR * 5
for a0 in range(0, N, CH_):
    lo, hi = max(0, a0 - 64), min(N, a0 + CH_ + 64)
    up = np.abs(resample_poly(mix[:, lo:hi], 4, 1, axis=1)).max(axis=0)
    up = up[:(hi - lo) * 4].reshape(-1, 4).max(axis=1)
    pk[a0:min(N, a0 + CH_)] = up[a0 - lo:a0 - lo + min(CH_, N - a0)]
need = np.minimum(1, ceil / np.maximum(pk, 1e-9))
g = minimum_filter1d(need, 2 * look + 1)
rel = np.exp(-1 / (0.08 * SR))
gs = np.empty(N); v = 1.0
for i in range(N):                       # release: the gain comes back slowly
    v = g[i] if g[i] < v else 1 - (1 - v) * rel
    gs[i] = v
gs = uniform_filter1d(gs, look)
mix = mix * np.minimum(gs, need)

# keep the second half: loops 3 and 4, with the tails of loop 2 already sounding at the start
a, b = sec(2 * LOOP), sec(4 * LOOP)
out = mix[:, a:b]
pcm = (np.clip(out.T, -1, 1) * 32767).astype(np.int16)
wav = os.path.join(HERE, 'fluxcyte.wav')
with wave.open(wav, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', wav, f'{out.shape[1] / SR:.1f} s')
if shutil.which('ffmpeg'):
    mp3 = os.path.join(HERE, 'fluxcyte.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '320k', '-metadata', 'title=fluxcyte', mp3], check=True)
    print('wrote', mp3)
