"""Tactile sounds for the filmed interactions, synthesized from scratch."""

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt


def mixdown(folder, search_keys):
    rate, score = wavfile.read(folder / "score.wav")
    assert score.shape == (32 * rate, 2) and rate == 48000
    rng = np.random.default_rng(629)
    fx = np.zeros_like(score, dtype=float)
    tau = 2 * np.pi

    def seconds(length):
        return np.arange(round(rate * length)) / rate

    def noise(t, lo, hi):
        filt = butter(2, (lo, hi), fs=rate, output="sos", btype="bandpass")
        v = sosfilt(filt, rng.standard_normal(len(t)))
        return v / np.std(v)

    def place(start, wave, pan=0.0):
        i = round(start * rate)
        phase = (np.asarray(pan) + 1) * np.pi / 4
        stereo = wave[:, None] * np.column_stack((np.cos(phase), np.sin(phase)))
        fx[i : i + len(stereo)] += stereo

    def key(start, pan, level=1, pitch=1, mouse=True):
        # Paired mechanical attacks, short high click and lower key return.
        t = seconds(0.092)
        for i, offset in enumerate((0, 0.045 if mouse else 0.033)):
            p = pitch * (1.25 if i else 1) * rng.uniform(0.94, 1.06)
            hit = noise(t, 1700 * p, 5500 * p) * np.exp(-t / 0.0028)
            body = np.sin(tau * (640 * p * t + 0.14 * (1 - np.exp(-t / 0.003)))) * np.exp(-t / 0.009)
            wood = np.sin(tau * 228 * p * t) * np.exp(-t / 0.013)
            click = (hit + 0.64 * body + (0.4 if mouse else 0.75) * wood) * (1 - np.exp(-t / 0.00022))
            place(start + offset, click * level * (0.103 if not i else 0.041), pan)

    def air(at, length, level, direction):
        # Stereo air rush. Narrow-band paper texture follows the camera.
        t = seconds(length)
        z = t / length
        envelope = np.sin(np.pi * z) ** 2.45
        bass = noise(t, 145, 370) * 0.45
        breath = noise(t, 310, 1250) * 0.49
        fine = noise(t, 1680, 4900) * 0.14 * (1 - z)
        wave = (bass + breath + fine) * envelope * level
        place(at - length * 0.5, wave, direction * (z - 0.5) * 1.18)

    def soft_note(at, midi, pan, level):
        t = seconds(0.43)
        f = 440 * 2 ** ((midi - 69) / 12)
        phase = tau * f * (t - 0.0006 * (1 - np.exp(-t / 0.004)))
        wave = np.sin(phase) + 0.26 * np.sin(phase * 2.003) + 0.12 * np.sin(phase * 3.85)
        wave *= np.exp(-t / 0.053) * (1 - np.exp(-t / 0.0009))
        place(at, wave * level, pan)

    for at, pan in [
        (1.52, 0.4),
        (3.46, 0.37),
        (5.3, -0.12),
        (7.44, 0.06),
        (9.39, 0.29),
        (10.65, 0.32),
        (15.18, 0.17),
        (17.8, 0.29),
        (21.04, -0.1),
        (22.32, 0.14),
        (24.35, 0.35),
        (25.28, 0.28),
    ]:
        key(at, pan)
    for at in search_keys:
        key(at, -0.25, 0.64, rng.uniform(0.72, 1.16), False)
    for at in (11.02, 11.17, 11.32, 11.68):
        key(at, 0.31, 0.83 if at < 11.68 else 1.2, rng.uniform(0.63, 0.85), False)
    for at, note, pan in [
        (1.52, 81, 0.35),
        (11.75, 76, 0.13),
        (15.94, 74, 0.19),
        (16.42, 79, 0.27),
        (17.06, 83, 0.37),
        (17.81, 78, 0.28),
        (22.32, 81, 0.15),
        (25.31, 83, 0.19),
    ]:
        soft_note(at, note, pan, 0.07)
    for cue in [
        (0.38, 0.63, 0.019, 1),
        (3.83, 0.78, 0.035, -1),
        (5.53, 0.58, 0.015, 1),
        (7.88, 0.65, 0.025, -1),
        (10.02, 0.71, 0.022, -1),
        (12.98, 0.58, 0.021, 1),
        (13.94, 0.57, 0.044, -1),
        (15.32, 0.31, 0.017, -1),
        (18.85, 0.92, 0.022, -1),
        (19.91, 0.48, 0.019, 1),
        (21.64, 0.93, 0.013, 1),
        (23.84, 0.72, 0.022, -1),
        (25.67, 0.71, 0.028, -1),
        (26.32, 0.51, 0.014, 1),
        (27.84, 0.57, 0.026, 1),
        (28.90, 0.72, 0.017, -1),
    ]:
        air(*cue)
    y = score.astype(float) / 32768 + fx
    y *= min(1.048, 0.84 / np.max(np.abs(y)))
    wavfile.write(folder / "mix.wav", rate, np.rint(y * 32767).astype("<i2"))
    print(f"Stereo mix, {len(y) / rate:.3f}s, peak {20 * np.log10(abs(y).max()):.1f} dBFS")
