"""Mastering et mesures : égalisation, compression de bus, limiteur doux, loudness (ffmpeg ebur128)."""
from __future__ import annotations

import re
import subprocess

import numpy as np

from synth import SR

# cible de loudness (LUFS) par catégorie : mesure sur le son répété bout à bout (≥ 3 s)
CIBLES = {"interface": -18.0, "effet": -18.0, "musique": -16.0, "ambiance": -22.0}
PLAFOND_TP = -1.5  # dBTP visé avant encodage (marge pour Vorbis)


def ebur(x, sr=SR, reps_min=3.0):
    """(LUFS intégrés, crête réelle en dBTP) mesurés par ffmpeg ebur128.
    Les sons courts sont répétés bout à bout jusqu’à 3 s (sinon la fenêtre de 400 ms les dilue)."""
    d = x.shape[1] / sr
    if d < reps_min:
        x = np.tile(x, (1, int(np.ceil(reps_min / d))))
    brut = np.ascontiguousarray(x.T.astype("<f4")).tobytes()
    r = subprocess.run(["ffmpeg", "-nostats", "-hide_banner", "-f", "f32le", "-ar", str(sr), "-ac", "2",
                        "-i", "-", "-af", "ebur128=peak=true", "-f", "null", "-"],
                       input=brut, capture_output=True, check=True)
    txt = r.stderr.decode("utf-8", "replace")
    txt = txt[txt.rindex("Summary"):]
    i = float(re.search(r"I:\s+(-?[\d.]+) LUFS", txt).group(1))
    tp = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", txt).group(1))
    return i, tp


def energie_hf(x, sr=SR, fc=16000.0):
    """Part de l’énergie au-dessus de fc, en dB par rapport au total."""
    m = x.mean(axis=0) if x.ndim == 2 else x
    X = np.abs(np.fft.rfft(m)) ** 2
    f = np.fft.rfftfreq(len(m), 1 / sr)
    return 10 * np.log10(max(X[f >= fc].sum(), 1e-20) / max(X.sum(), 1e-20))


def egaliser(x):
    """Une seule passe FFT à phase nulle : passe-haut 30 Hz, creux de bas-médiums,
    coupure nette au-dessus de 14 kHz (plus rien après 17,5 kHz)."""
    n = x.shape[1]
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    g *= np.sqrt((f / 30) ** 4 / (1 + (f / 30) ** 4))
    fl = np.maximum(f, 1.0)
    g *= 1 + (10 ** (-2.5 / 20) - 1) * np.exp(-0.5 * (np.log2(fl / 320) / 0.7) ** 2)
    g *= 1 + (10 ** (0.8 / 20) - 1) * np.exp(-0.5 * (np.log2(fl / 3500) / 0.9) ** 2)  # un peu de présence
    m = (f > 14000) & (f < 17500)
    g[m] *= 0.5 * (1 + np.cos(np.pi * (f[m] - 14000) / 3500))
    g[f >= 17500] = 0
    return np.fft.irfft(np.fft.rfft(x, axis=1) * g, n, axis=1)


def compresser(x, boucle, seuil_db=-20.0, ratio=2.0, att=0.010, rel=0.15):
    k = SR // 200
    n = x.shape[1]
    nb = -(-n // k)
    pic = np.pad(np.abs(x).max(0), (0, nb * k - n)).reshape(nb, k).max(1)
    niv = 20 * np.log10(np.maximum(pic, 1e-9))
    gr = -np.maximum(niv - seuil_db, 0) * (1 - 1 / ratio)
    seq = np.concatenate([gr, gr]) if boucle else gr
    aa, ar = np.exp(-k / SR / att), np.exp(-k / SR / rel)
    s, out = 0.0, np.empty(len(seq))
    for i, v in enumerate(seq):
        c = aa if v < s else ar
        s = c * s + (1 - c) * v
        out[i] = s
    if boucle:
        out = out[nb:]
    g = 10 ** (out / 20)
    return x * np.interp(np.arange(n), (np.arange(nb) + 0.5) * k, g)


def limiter(x, plafond_db, boucle):
    """Limiteur doux : gain minimal sur ±4 ms puis lissage (jamais au-dessus du plafond d’échantillon)."""
    k = SR // 1000
    n = x.shape[1]
    nb = -(-n // k)
    pic = np.pad(np.abs(x).max(0), (0, nb * k - n)).reshape(nb, k).max(1)
    need = np.minimum(1.0, 10 ** (plafond_db / 20) / np.maximum(pic, 1e-9))
    w = 4
    pad = np.concatenate([need[-w:], need, need[:w]]) if boucle else np.pad(need, w, constant_values=1.0)
    gm = np.min([pad[i:i + nb] for i in range(2 * w + 1)], axis=0)
    g = np.repeat(gm, k)[:n] if nb * k >= n else gm
    ker = np.hanning(2 * w * k // 2 * 2 + 1)[1:-1]
    ker /= ker.sum()
    L = len(ker)
    gp = np.concatenate([g[-L:], g, g[:L]]) if boucle else np.pad(g, L, mode="edge")
    gs = np.convolve(gp, ker, mode="same")[L:L + n]
    return x * gs


def masteriser(x, cat, boucle):
    x = egaliser(x - x.mean(axis=1, keepdims=True))
    x = compresser(x, boucle, ratio=2.2 if cat in ("musique", "ambiance") else 1.6)
    if boucle:
        a = int(0.004 * SR)
        x[:, :a] *= np.linspace(0, 1, a)
        x[:, -a:] *= np.linspace(1, 0, a)
    else:
        a = int(0.001 * SR)
        s = int(0.045 * SR)
        x[:, :a] *= np.linspace(0, 1, a)
        x[:, -s:] *= np.linspace(1, 0, s) ** 2
    cible = CIBLES[cat]
    y = x * 10 ** ((cible - ebur(x)[0]) / 20)
    plaf = -2.0
    z, (i, tp) = None, (0, 0)
    for passe in range(5):
        z = limiter(y, plaf, boucle)
        i, tp = ebur(z)
        if passe == 0 and i < cible - 0.3 and tp < PLAFOND_TP:
            y = y * 10 ** ((cible - i) / 20)
            continue
        if tp <= PLAFOND_TP:
            break
        plaf -= (tp - PLAFOND_TP) + 0.3
    return z
