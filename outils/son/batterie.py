"""Batterie et petites percussions synthétisées : chaque coup est différent (accord, bruit, force)."""
from __future__ import annotations

import numpy as np

from instruments import bruit, pan
from synth import SR, filtre, relache


def _t(d):
    return np.arange(int(d * SR)) / SR


def grosse_caisse(rng, vel=1.0, feutre=True):
    """Grosse caisse à batte de feutre : ronde, avec un coup vers 100 Hz que les télés savent rendre."""
    t = _t(0.42)
    f = 53 * (1 + rng.normal(0, 0.01)) + (95 if feutre else 130) * np.exp(-t / 0.022) + 18 * np.exp(-t / 0.09)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.13 + 0.05 * vel))
    x = np.tanh(1.8 * x) / 1.5
    k = int(0.02 * SR)
    x[:k] += (0.10 if feutre else 0.22) * vel * bruit(rng, k, 900, 4200) * np.exp(-_t(0.02) / 0.0028)
    return relache(x * np.minimum(1, t / 0.0012), 0.05) * vel ** 1.1


def balais(rng, vel=1.0):
    """Caisse claire aux balais : la peau, puis le frottement."""
    t = _t(0.26)
    peau = sum(a * np.sin(2 * np.pi * f * (1 + rng.normal(0, 0.008)) * t + rng.random()) * np.exp(-t / k)
               for f, a, k in ((187, 0.5, 0.055), (331, 0.32, 0.035), (512, 0.16, 0.022)))
    b = bruit(rng, len(t), 1500, 8500) * (0.75 * np.exp(-t / 0.028) + 0.28 * np.exp(-t / 0.085))
    return relache((peau + 0.42 * b) * np.minimum(1, t / 0.0018), 0.03) * vel ** 1.3 * 0.8


def caisse_claire(rng, vel=1.0):
    t = _t(0.24)
    peau = sum(a * np.sin(2 * np.pi * f * (1 + 0.12 * np.exp(-t / 0.012)) * t + rng.random()) * np.exp(-t / k)
               for f, a, k in ((192, 0.8, 0.060), (338, 0.45, 0.038), (610, 0.18, 0.018)))
    b = bruit(rng, len(t), 1100, 9500) * (0.6 * np.exp(-t / 0.020) + 0.45 * np.exp(-t / 0.070))
    return relache((peau + 0.5 * b * (0.5 + 0.5 * vel)) * np.minimum(1, t / 0.0007), 0.03) * vel ** 1.2 * 0.75


def baguette(rng, vel=1.0):
    """Coup de baguette sur le cercle : clair et sec, sans agressivité."""
    t = _t(0.09)
    x = sum(a * np.sin(2 * np.pi * f * (1 + rng.normal(0, 0.012)) * t + rng.random()) * np.exp(-t / k)
            for f, a, k in ((468, 0.55, 0.014), (1120, 0.6, 0.011), (1730, 0.5, 0.008), (2650, 0.22, 0.005)))
    x += 0.25 * bruit(rng, len(t), 1200, 6500) * np.exp(-t / 0.0022)
    return relache(x * np.minimum(1, t / 0.0004), 0.01) * vel ** 1.2 * 0.6


_METAL = np.array([3187.0, 4231.0, 5317.0, 6353.0, 7517.0, 8821.0, 10133.0, 11680.0])


def charleston(rng, vel=1.0, ouvert=False):
    t = _t(0.34 if ouvert else 0.09)
    tau = 0.10 if ouvert else 0.011 + 0.012 * vel
    m = sum(np.sin(2 * np.pi * f * (1 + rng.normal(0, 0.004)) * t + rng.random() * 6) for f in _METAL) / 4
    x = (0.45 * m + 0.75 * bruit(rng, len(t), 6200, 13500)) * np.exp(-t / tau)
    return relache(filtre(x, bas=4800) * np.minimum(1, t / 0.0008), 0.01) * vel ** 1.3 * 0.4


def ride(rng, vel=1.0):
    """Cymbale ride effleurée : un petit « ting » et un long voile."""
    t = _t(1.1)
    fq = rng.uniform(2600, 11500, 26)
    m = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t / rng.uniform(0.12, 0.5)) for f in fq) / 6
    x = 0.55 * m + 0.20 * np.sin(2 * np.pi * 3340 * t) * np.exp(-t / 0.05) + 0.16 * bruit(rng, len(t), 5000, 12000) * np.exp(-t / 0.22)
    return relache(filtre(x, bas=2200) * np.minimum(1, t / 0.001), 0.2) * vel ** 1.2 * 0.35


def crash(rng, vel=1.0, d=2.4):
    """Cymbale crash, stéréo : les aigus s’éteignent les premiers."""
    t = _t(d)
    out = []
    for _ in range(2):
        x = sum(a * bruit(rng, len(t), b, h) * np.exp(-t / k)
                for b, h, a, k in ((900, 2600, 0.25, 0.8), (2600, 6000, 0.55, 0.6), (6000, 13500, 0.7, 0.34)))
        out.append(x)
    return np.stack([relache(c * np.minimum(1, t / 0.0015), 0.6) for c in out]) * vel ** 1.2 * 0.28


def montee_cymbale(rng, d, vel=1.0):
    """Roulement de cymbale à la mailloche, qui monte vers la mesure suivante (stéréo)."""
    t = _t(d)
    env = (t / d) ** 2.6
    c = [sum(a * bruit(rng, len(t), b, h) * (t / d) ** p for b, h, a, p in
             ((700, 2200, 0.5, 0.0), (2200, 6000, 0.6, 0.6), (6000, 13000, 0.5, 1.6))) * env for _ in range(2)]
    return np.stack([relache(x, 0.03) for x in c]) * vel * 0.22


def oeuf(rng, vel=1.0, long=False):
    """Petit shaker en œuf : les grains partent, puis se tassent."""
    d = 0.11 if long else 0.075
    t = _t(d)
    m = d * (0.42 if long else 0.32)
    env = np.exp(-0.5 * ((t - m) / (d * 0.13)) ** 2) + 0.28 * np.exp(-0.5 * ((t - m * 0.35) / (d * 0.10)) ** 2)
    grain = 0.55 + 0.45 * np.abs(filtre(rng.standard_normal(len(t)), haut=900) * 6).clip(0, 1.4)
    return bruit(rng, len(t), 4300, 11500) * env * grain * np.minimum(1, (t[-1] - t) / 0.006) * vel ** 1.3 * 0.28


def tambourin(rng, vel=1.0):
    t = _t(0.22)
    x = np.zeros(len(t))
    for _ in range(5):  # cinq paires de cymbalettes, jamais tout à fait ensemble
        r = rng.uniform(0, 0.014)
        tt_ = np.maximum(t - r, 0)
        fq = rng.uniform(5200, 11800, 5)
        x += (t >= r) * sum(np.sin(2 * np.pi * f * tt_ + rng.random() * 6) for f in fq) / 5 * np.exp(-tt_ / rng.uniform(0.025, 0.075))
    x += 0.35 * bruit(rng, len(t), 5500, 12500) * np.exp(-t / 0.03)
    return relache(filtre(x, bas=3800) * np.minimum(1, t / 0.0015), 0.03) * vel ** 1.2 * 0.25


def claquement(rng, vel=1.0):
    """Claquement de doigts."""
    t = _t(0.12)
    x = bruit(rng, len(t), 1500, 5200) * np.exp(-t / 0.007) + 0.5 * np.sin(2 * np.pi * rng.uniform(2150, 2450) * t) * np.exp(-t / 0.009)
    k = int(0.011 * SR)
    pre = 0.25 * bruit(rng, k, 1200, 4000) * np.hanning(k)
    return relache(np.concatenate([pre, x * np.minimum(1, t / 0.0006)]), 0.02) * vel * 0.4


def mains(rng, vel=1.0, gens=5):
    """Quelques personnes qui tapent dans leurs mains, pas parfaitement ensemble (stéréo)."""
    t = _t(0.24)
    x = np.zeros((2, len(t)))
    for _ in range(gens):
        r = max(0.0, rng.normal(0.010, 0.006))
        tt_ = np.maximum(t - r, 0)
        fc = rng.uniform(950, 1750)
        s = (t >= r) * bruit(rng, len(t), fc * 0.7, fc * 3.0) * (np.exp(-tt_ / 0.006) + 0.16 * np.exp(-tt_ / 0.045)) * rng.uniform(0.6, 1)
        x += pan(s, rng.uniform(-0.8, 0.8))
    return np.stack([relache(c, 0.03) for c in x]) * vel ** 1.1 * 0.30


def bongo(rng, vel=1.0, aigu=False):
    t = _t(0.30)
    f0 = (392 if aigu else 262) * (1 + rng.normal(0, 0.006))
    f = f0 * (1 + 0.10 * vel * np.exp(-t / 0.018))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / (0.055 if aigu else 0.080)) + 0.35 * np.sin(1.59 * ph) * np.exp(-t / 0.03) + 0.18 * np.sin(2.3 * ph) * np.exp(-t / 0.018)
    k = int(0.015 * SR)
    x[:k] += 0.3 * vel * bruit(rng, k, 700, 4500) * np.exp(-_t(0.015) / 0.0025)
    return relache(x * np.minimum(1, t / 0.0008), 0.03) * vel ** 1.2 * 0.6


def tom(rng, vel=1.0, f0=110.0):
    t = _t(0.55)
    f = f0 * (1 + 0.35 * np.exp(-t / 0.03))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / 0.16) + 0.30 * np.sin(1.6 * ph) * np.exp(-t / 0.06)
    k = int(0.03 * SR)
    x[:k] += 0.22 * bruit(rng, k, 500, 3500) * np.exp(-_t(0.03) / 0.005)
    return relache(np.tanh(1.3 * x) * np.minimum(1, t / 0.001), 0.06) * vel ** 1.1 * 0.7


def timbale(rng, f0, vel=1.0, d=1.6):
    t = _t(d)
    x = sum(a * np.sin(2 * np.pi * f0 * r * t * (1 + rng.normal(0, 0.001)) + rng.random()) * np.exp(-t / k)
            for r, a, k in ((1.0, 1.0, 0.75), (1.5, 0.6, 0.55), (1.99, 0.35, 0.35), (2.44, 0.2, 0.25), (2.9, 0.12, 0.18)))
    k = int(0.05 * SR)
    x[:k] += 0.35 * bruit(rng, k, 150, 1300) * np.exp(-_t(0.05) / 0.010)
    return relache(x * np.minimum(1, t / 0.002), 0.2) * vel ** 1.1 * 0.6


def triangle(rng, vel=1.0, d=1.3):
    t = _t(d)
    x = sum(a * np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t / k)
            for f, a, k in ((2510, 0.25, 0.4), (4870, 0.6, 0.55), (4884, 0.4, 0.5), (7930, 0.35, 0.3), (11240, 0.2, 0.18)))
    return relache(x * np.minimum(1, t / 0.0008), 0.2) * vel * 0.28


def bois(rng, vel=1.0, f=1450.0):
    """Petit bloc de bois creux."""
    t = _t(0.11)
    f *= 1 + rng.normal(0, 0.008)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.016) + 0.35 * np.sin(2 * np.pi * f * 2.42 * t) * np.exp(-t / 0.007)
    x += 0.22 * bruit(rng, len(t), 900, 5000) * np.exp(-t / 0.002)
    return relache(x * np.minimum(1, t / 0.0004), 0.015) * vel * 0.6


def horloge(rng, haut=True, vel=1.0):
    """Tic, tac : un mécanisme de bois et de laiton."""
    x = bois(rng, vel, 2050 if haut else 1540)
    t = np.arange(len(x)) / SR
    return x + 0.10 * vel * np.sin(2 * np.pi * (6150 if haut else 5230) * t) * np.exp(-t / 0.010)
