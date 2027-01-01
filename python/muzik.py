"""Videoya özel müzik ve ses efektleri üretir. Bütün sesler hesaplanır, hazır örnek kullanılmaz: telif doğmaz.

Girdi (stdin): {"total": sn, "cuts": [sn], "hits": [sn], "mood": "epik", "seed": 7, "music": "yol.wav" | null, "effects": "yol.wav" | null}
"""
import json
import sys
import wave

import numpy as np

SR = 48000
req = json.load(sys.stdin)
total, rng = float(req["total"]), np.random.default_rng(int(req["seed"]))
N = int(SR * total)
T = lambda d: np.arange(int(d * SR)) / SR
pitch = lambda n: 440 * 2 ** ((n - 69) / 12)

# tempo (baş, artış), akorlar, davul ve arpej gücü
MOODS = {
    "epik": (92, 30, [[38, 50, 57, 62, 65], [34, 46, 53, 58, 62], [41, 53, 60, 65, 69], [36, 48, 55, 60, 64]], 1.0, 1.0),
    "enerjik": (112, 24, [[40, 52, 59, 64, 67], [36, 48, 55, 60, 64], [43, 55, 62, 67, 71], [38, 50, 57, 62, 66]], 0.9, 1.25),
    "merak": (84, 20, [[36, 48, 55, 60, 63], [32, 44, 51, 56, 60], [41, 53, 60, 65, 68], [31, 43, 50, 55, 59]], 0.55, 1.1),
    "sakin": (72, 8, [[41, 53, 60, 64, 69], [38, 50, 57, 62, 65], [34, 46, 53, 57, 62], [36, 48, 55, 60, 64]], 0.0, 0.8),
}


def add(buf, at, x, pan=0.0, gain=1.0):
    i = int(at * SR)
    if i < 0:
        x, i = x[-i:], 0
    x = x[: max(0, N - i)]
    buf[i : i + len(x), 0] += x * gain * (1 - max(0, pan))
    buf[i : i + len(x), 1] += x * gain * (1 + min(0, pan))


def shape(x, gain):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) * gain(f), len(x))


low = lambda x, fc: shape(x, lambda f: 1 / (1 + (f / fc) ** 4))
band = lambda x, a, b: shape(x, lambda f: f**4 / (f**4 + a**4) / (1 + (f / b) ** 6))
noise = lambda t: rng.normal(size=len(t))


def drum(f=62, d=0.9):
    t = T(d)
    return np.sin(2 * np.pi * (f * t + 26 * (1 - np.exp(-t * 24)) / 24)) * np.exp(-t * 6) + low(noise(t), 900) * np.exp(-t * 38) * 0.7


def hat():
    t = T(0.06)
    x = noise(t)
    return (x - low(x, 6000)) * np.exp(-t * 80)


def pad(notes, d):
    t = T(d + 0.6)
    x = np.zeros(len(t))
    for n in notes:
        for detune in (-0.12, 0, 0.11):
            for k in range(1, 9):
                x += np.sin(2 * np.pi * pitch(n + detune) * k * t + rng.uniform(0, 6)) / k**1.4
    return low(x, 1500) * np.minimum(1, t / 0.35) * np.minimum(1, (t[-1] - t) / 0.6) / len(notes) / 3


def pluck(n, d=0.24):
    t = T(d)
    return low(sum(np.sin(2 * np.pi * pitch(n) * k * t) / k for k in range(1, 7)), 2400) * np.exp(-t * 13)


def hit():
    t = T(1.8)
    return np.sin(2 * np.pi * (38 * t + 40 * (1 - np.exp(-t * 9)) / 9)) * np.exp(-t * 2.4) + low(noise(t), 500) * np.exp(-t * 9) * 1.2


def whoosh(d=0.55):
    t = T(d)
    x = noise(t)
    return (band(x, 300, 1200) * (1 - t / d) + band(x, 1200, 6000) * (t / d)) * np.sin(np.pi * (t / d) ** 1.7) ** 2


def riser(d):
    t = T(d)
    return band(noise(t), 500, 5000) * (t / d) ** 3


def music():
    out = np.zeros((N, 2))
    bpm0, more, chords, beat, lead = MOODS[req["mood"]]
    shift = int(req["seed"]) % 5 - 2  # her video kendi tonunda
    t, bar = 0.0, 0
    while t < total - 0.2:
        p = t / total
        q = 60 / (bpm0 + more * p)
        c = [n + shift for n in chords[bar % len(chords)]]
        add(out, t, pad(c, 4 * q), 0, 0.26 + 0.16 * p)
        if beat:
            add(out, t, drum(), 0, 0.75 * beat)
            if p > 0.12:
                add(out, t + 2.5 * q, drum(74, 0.6), 0.2, 0.5 * beat)
            if p > 0.35:
                add(out, t + 1.5 * q, drum(82, 0.5), -0.25, 0.42 * beat)
                add(out, t + 3.5 * q, drum(82, 0.5), 0.25, 0.42 * beat)
        steps = 16 if beat and p >= 0.5 else 8
        for k in range(steps):
            at = t + k * 4 * q / steps
            add(out, at, pluck(c[1 + (k * 2) % 4] + 12), 0.4 if k % 2 else -0.4, (0.10 + 0.12 * p) * lead)
            if beat and p > 0.25:
                add(out, at, hat(), 0.1, (0.05 + 0.07 * p) * beat)
        t, bar = t + 4 * q, bar + 1
    wet = out.copy()
    for d, g in ((0.031, 0.35), (0.067, 0.25), (0.113, 0.18), (0.191, 0.12)):
        i = int(d * SR)
        wet[i:] += out[:-i, ::-1] * g
    at = np.arange(N) / SR
    return wet * (np.minimum(1, at / 0.05) * np.clip((total - at) / 1.2, 0, 1))[:, None]


def effects():
    out = np.zeros((N, 2))
    add(out, 0, hit())
    for k, c in enumerate(req["cuts"]):
        add(out, c - 0.33, whoosh(), -0.3 if k % 2 else 0.3, 1.3)
    for c in req["hits"]:
        add(out, c, hit(), 0, 0.8)
    if len(req["cuts"]) > 1:
        add(out, req["cuts"][-1] - 1.2, riser(1.2), 0, 0.35)
    return out


for make, file, level in ((music, req["music"], 0.5), (effects, req["effects"], 0.7)):
    if not file:
        continue
    x = make()
    x = np.tanh(x / max(1e-6, np.percentile(np.abs(x), 99.7)) * 0.8) * level
    with wave.open(file, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
