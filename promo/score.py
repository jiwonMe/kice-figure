# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=1.26", "scipy>=1.12"]
# ///
"""Original instrumental for Figure Studio. Rebuild with uv run promo/score.py."""

from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 48_000
BEAT = 60 / 120
FRAMES = round(32 * RATE)
OUT = Path(__file__).resolve().parents[1] / "test-results/promo/score.wav"
rng = np.random.default_rng(120413)
sin, exp, tau = np.sin, np.exp, np.pi * 2
music, drums, space, delay = [np.zeros((FRAMES, 2)) for _ in range(4)]
duck = np.ones(FRAMES)


def seconds(length):
    return np.arange(round(length * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def filt(y, cutoff, kind="lowpass", order=2):
    return sosfilt(butter(order, cutoff, btype=kind, fs=RATE, output="sos"), y, axis=0)


def noise(t, low, high):
    y = filt(rng.standard_normal(len(t)), [low, high], "bandpass")
    return y / max(1e-6, np.std(y))


def put(beat, y, level, pan=0.0, room=0.0, echo=0.0, bus=music):
    start = round(beat * BEAT * RATE)
    end = min(FRAMES, start + len(y))
    if end <= 0 or start >= FRAMES:
        return
    clip = slice(max(0, start), end)
    wave = y[max(0, -start) : end - start] * level
    if wave.ndim == 1:
        angle = (pan + 1) * np.pi / 4
        wave = wave[:, None] * [np.cos(angle), sin(angle)]
    bus[clip] += wave
    if room:
        space[clip] += room * wave
    if echo:
        delay[clip] += echo * wave


def envelope(t, attack, release, hold=0):
    return (1 - exp(-t / attack)) * exp(-np.maximum(0, t - hold) / release)


def key(beat, note, level, pan=0, sustain=0.44, echo=0.15, glass=1):
    """A felt hammer, resonating wooden body and a short, bright tine."""
    t = seconds(6 * sustain + 0.04)
    phase = tau * hz(note + rng.normal(0, 0.018)) * (t + 0.000077 * (1 - exp(-t / 0.014)))
    phase += 0.013 * sin(tau * 3.2 * t)
    attack = 0.003 + rng.uniform(-0.0006, 0.0006)
    body = sin(phase + 0.26 * exp(-t / 0.13) * sin(phase * 2.0007))
    body += 0.34 * sin(2.001 * phase + 0.49) * exp(-t / 0.36)
    body += 0.12 * sin(2.9993 * phase + 0.3) * exp(-t / 0.12)
    y = envelope(t, attack, sustain) * body
    y += 0.17 * envelope(t, 0.009, sustain * 0.89) * sin(1.003 * phase)
    tine = 0.19 * sin(4.038 * phase) + 0.07 * sin(6.23 * phase) + 0.048 * sin(8.94 * phase)
    y += glass * envelope(t, 0.0008, 0.038) * tine
    y += 0.082 * noise(t, 740, 5000) * envelope(t, 0.0004, 0.008)
    y[-800:] *= np.linspace(1, 0, 800)
    put(beat, y, 0.205 * level, pan, 0.34, echo)


def pad(bar, notes, gain, attack):
    """Soft, detuned string voices. Each chord and its release overlap slightly."""
    t = seconds(3.1)
    for k, n in enumerate(notes):
        y = np.zeros((len(t), 2))
        for channel in range(2):
            ph = rng.uniform(0, tau)
            detune = (-1 if channel else 1) * rng.uniform(0.0019, 0.0048)
            p = tau * hz(n) * (1 + detune) * t + 0.19 * sin(3.4 * t + ph) + ph
            y[:, channel] = sin(p) + 0.31 * sin(2 * p) + 0.145 * sin(3 * p) + 0.074 * sin(4 * p)
            y[:, channel] *= 1 + 0.12 * sin(6 * t + ph)
        y *= envelope(t, attack, 0.26, 1.79)[:, None]
        y[-4800:] *= np.linspace(1, 0, 4800)[:, None]
        put(4 * bar + k * 0.015, y, 0.028 * gain, room=0.4)


def bass(beat, note, length, gain):
    t = seconds(length * BEAT + 0.28)
    f = hz(note)
    p = tau * f * (t + 0.0006 * (1 - exp(-t / 0.017)))
    y = sin(p) + 0.33 * sin(2 * p + 0.2) + 0.17 * sin(3 * p) + 0.065 * sin(5 * p) * exp(-t / 0.12)
    y *= envelope(t, 0.009, 0.052, length * BEAT) * (0.55 + 0.45 * exp(-t / 0.37))
    y[-1200:] *= np.linspace(1, 0, 1200)
    put(beat, np.tanh(1.27 * y), gain * 0.319)


def kick(beat, gain=1):
    t = seconds(0.44)
    p = tau * (49 * t + 2.65 * (1 - exp(-t / 0.038)) + 0.52 * (1 - exp(-t / 0.003)))
    y = sin(p) * envelope(t, 0.00068, 0.09) + 0.08 * noise(t, 920, 4200) * envelope(t, 0.0003, 0.006)
    y = np.tanh(1.54 * y) * np.clip((0.44 - t) * 20, 0, 1)
    put(beat, y, 0.52 * gain, bus=drums)
    start = round(beat * BEAT * RATE)
    duck[start : start + len(t)] *= 1 - 0.50 * gain * envelope(t, 0.002, 0.102)


def clap(beat, gain=1):
    t = seconds(0.29)
    y = sin(tau * (218 * t + 0.40 * (1 - exp(-t / 0.009)))) * envelope(t, 0.0007, 0.03)
    y += 0.34 * sin(tau * 391 * t) * envelope(t, 0.0003, 0.026)
    put(beat, y, 0.194 * gain, room=0.19, bus=drums)
    for offset, pan in [(-0.018, 0.46), (-0.008, -0.38), (0, 0)]:
        dry = noise(t, 1000, 9000) * envelope(t, 0.0004, 0.042 if offset == 0 else 0.008)
        dry += noise(t, 640, 3100) * envelope(t, 0.002, 0.056) * 0.44
        put(beat + offset, dry, 0.082 * gain, pan, 0.33, bus=drums)


def tick(beat, gain, pan, length=0.018):
    t = seconds(length * 7)
    y = noise(t, 5800, 12700) + 0.33 * noise(t, 3800, 6700)
    y *= envelope(t, 0.001, length)
    put(beat, y, 0.046 * gain, pan, 0.13, bus=drums)


def knock(beat, note, gain, pan):
    t = seconds(0.16)
    p = tau * hz(note) * (t + 0.00027 * (1 - exp(-t / 0.0015)))
    y = sin(p) + 0.45 * sin(2.68 * p) + 0.29 * sin(4.32 * p)
    y *= envelope(t, 0.00043, 0.019)
    y += 0.39 * noise(t, 1200, 5600) * envelope(t, 0.0002, 0.004)
    put(beat, y, 0.088 * gain, pan, 0.31, 0.185, drums)


# 4/4. Gmaj9, A6/9, Dmaj9/F#, Bm11. The bridge turns through Em9 and A13.
chords = [
    [50, 54, 57, 59],
    [52, 54, 59, 61],
    [50, 57, 61, 64],
    [50, 52, 54, 57],
    [50, 54, 57, 59],
    [52, 54, 59, 61],
    [50, 57, 61, 64],
    [50, 54, 57, 61],
    [50, 54, 55, 59],
    [49, 52, 55, 66],
    [50, 54, 59, 69],
    [52, 57, 59, 64],
    [50, 54, 57, 64],
    [50, 52, 55, 59],
    [50, 54, 57, 64],
]
roots = [31, 33, 30, 35, 31, 33, 30, 35, 28, 33, 31, 37, 35, 33, 38]
for bar, (notes, root) in enumerate(zip(chords, roots)):
    at = 4 * bar
    pad(
        bar,
        notes,
        [1, 0.92, 0.8, 0.79, 0.83, 0.75, 0.72, 0.57, 0.6, 0.71, 1.14, 1, 0.8, 0.67, 1][bar],
        0.045 if bar in (0, 10, 14) else 0.13,
    )
    # Play the body of the chord with a light roll.
    for j, note in enumerate(notes[:3]):
        key(at + j * 0.023, note, 0.41 if bar in (0, 10, 14) else 0.32, (j - 1) * 0.39, 0.49, 0.06, 0.3)
    if bar < 2 or bar >= 12:
        length = {0: 2.9, 1: 2.2, 12: 2.6, 13: 1.45, 14: 2.96}[bar]
        bass(at, root, length, 0.67 if bar < 2 else 0.85)
    else:
        bass(at, root, 1.16, 0.94)
        bass(at + 1.5, root + 12, 0.49, 0.64)
        bass(at + 2.49, root, 0.89 if bar % 2 else 0.52, 0.85)
        if bar in (2, 4, 7, 8, 10):
            bass(at + 3.27, root + 7, 0.34, 0.56)

# Brand figure. Each phrase leaves space for the response in the opposite channel.
lead = [
    [(0, 71), (0.75, 74), (1.5, 81), (2.75, 78)],
    [(0.5, 76), (1.25, 71), (2.5, 73)],
    [(0, 69), (0.75, 74), (1.5, 78), (3.25, 76)],
    [(0.5, 74), (1.25, 69), (2.5, 71)],
    [(0, 71), (0.75, 74), (1.5, 81), (2.75, 78), (3.5, 76)],
    [(0.5, 73), (1.25, 71), (2.5, 69), (3.25, 73)],
    [(0, 74), (1.5, 69), (2.25, 66)],
    [(0, 71), (1.5, 73), (2.75, 74)],
    [(0.5, 71), (1.25, 66), (2.5, 67)],
    [(0, 69), (0.75, 73), (1.5, 76), (3, 78)],
    [(0, 81), (1.5, 78), (2.75, 74)],
    [(0.5, 76), (1.25, 71), (2.5, 73), (3.25, 76)],
    [(0, 78), (1.5, 74), (2.25, 71)],
    [(0, 69), (0.75, 71), (1.5, 73)],
    [(0, 71), (0.75, 74), (1.5, 81), (2.75, 78)],
]
for bar, notes in enumerate(lead):
    for i, (offset, note) in enumerate(notes):
        strength = [1.0, 0.79, 0.91, 0.76, 0.64][i]
        if 6 <= bar <= 9:
            strength *= 0.81
        if note >= 78:
            strength *= 0.85
        hold = 0.52 if bar in (0, 10, 14) else 0.33
        key(bar * 4 + offset, note, strength, [-0.075, 0.11, -0.02, 0.15, -0.07][i], hold, 0.26)
        if bar in (0, 4, 10, 14) and i in (0, 2):
            key(bar * 4 + offset + 0.016, note - 12, 0.33, 0.23, 0.4, 0.12, 0.65)

# A repeated pulse opens into a wider stereo field for the map.
for bar in range(2, 13):
    for j in range(8):
        if bar not in (7, 8, 9) and j in (0, 4, 7):
            continue
        n = chords[bar][[1, 3, 2, 0, 2, 3, 1, 0][j]] + 12
        key(
            bar * 4 + j / 2 + (0.026 if j % 2 else 0),
            n,
            (0.27 if 7 <= bar <= 9 else 0.17) * rng.uniform(0.74, 1.1),
            (-1 if j % 2 else 1) * 0.6,
            0.088,
            0.24,
            1.25,
        )

for bar in range(2, 13):
    at = bar * 4
    kick(at, 0.84 if bar in (2, 3) else 1)
    if bar in (2, 3, 6, 10):
        kick(at + 2.5, 0.76)
    if bar in (4, 5, 7, 8, 9, 11):
        kick(at + 1.5, 0.82)
        kick(at + 2.5, 0.92)
    if bar in (3, 5, 8):
        kick(at + 3.75, 0.54)
    if bar != 12:
        for j in (1, 3):
            clap(at + j + 0.013, 0.71 if bar < 4 else 0.97)
        for j in range(4):
            tick(at + j + 0.51, rng.uniform(0.68, 0.92), (-1) ** j * 0.29, 0.042 if j == 2 else 0.023)
            if bar >= 4:
                tick(at + j + 0.269, 0.33, 0.49, 0.012)
                tick(at + j + 0.779, 0.43, -0.52, 0.014)
        knock(at + 0.77, 77, 0.75, 0.52)
        knock(at + 2.26, 71, 0.69, -0.37)
        if bar in (3, 6, 7, 8, 9, 11):
            knock(at + 3.53, 81, 0.57, 0.38)
            knock(at + 3.78, 83, 0.33, -0.36)

kick(0, 0.45)
kick(56, 0.72)
for at in (3, 7, 27, 39, 51):
    for i, level in enumerate((0.34, 0.54, 0.78)):
        tick(at + 0.25 * i, level, -0.58 + i * 0.43, 0.018)
for at in (8, 16, 28, 40, 48, 56):
    # A reversed dyad breathes in before the change of scene.
    for pan, note in ((-0.51, 69), (0.51, 76)):
        t = seconds(0.68)
        p = tau * hz(note) * t
        y = (sin(p) + 0.32 * sin(2 * p) + 0.067 * noise(t, 1200, 3900)) * envelope(t, 0.033, 0.134)
        put(at - 1.36, y[::-1], 0.072, pan, 0.5)


def ambience():
    # Damped cross echoes and a stereo diffusion tail with a shorter treble decay.
    filtered = filt(filt(delay, 340, "highpass"), 3600)
    for n in range(1, 4):
        shift = round(RATE * 0.375 * n)
        music[shift:] += 0.51 ** (n - 1) * filtered[:-shift, :: -1 if n % 2 else 1]
    t = seconds(2.68)
    source = filt(space, 185, "highpass")
    for channel in range(2):
        early = np.zeros_like(t)
        for ms in (19, 27, 38, 53, 74, 85):
            early[round(RATE * (ms + rng.uniform(-2, 2)) / 1000)] = rng.uniform(0.1, 0.26)
        diffuse = noise(t, 220, 5600) * exp(-t / 0.257) + 1.05 * noise(t, 200, 1800) * exp(-t / 0.39)
        diffuse *= np.clip((t - 0.022) * 22, 0, 1)
        ir = 0.66 * diffuse / np.linalg.norm(diffuse) + early
        send = 0.69 * source[:, channel] + 0.31 * source[:, 1 - channel]
        music[:, channel] += fftconvolve(send, ir, mode="full")[:FRAMES]


ambience()
mix = filt(music * duck[:, None] + drums, 29, "highpass")
# Smooth transient saturation with room for interface sounds.
mix += 0.27 * filt(mix, 1700, "highpass", order=1)
mix = np.tanh(mix * 1.23)
mix *= 0.63 / np.max(np.abs(mix))
mix[-RATE:] *= np.cos(np.linspace(0, np.pi / 2, RATE))[:, None] ** 2
mix += rng.triangular(-1, 0, 1, mix.shape) / 32768
OUT.parent.mkdir(exist_ok=True, parents=True)
wavfile.write(OUT, RATE, np.round(mix * 32767).astype("<i2"))
print(f"{OUT}    {len(mix) / RATE:.3f} s    peak {20 * np.log10(np.max(np.abs(mix))):.1f} dBFS")
