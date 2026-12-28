"""Mastering et mesures : égalisation, compression de bus, limiteur doux, loudness (ffmpeg ebur128)."""
from __future__ import annotations

import re
import subprocess

import numpy as np

from synth import SR

# cible de loudness (LUFS) par catégorie : mesure sur le son répété bout à bout (≥ 3 s)
CIBLES = {"interface": -18.0, "effet": -18.0, "musique": -16.0, "ambiance": -24.0}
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


# ------------------------------------------------------- musiques, version 3
TIERS = 63.0 * 2 ** (np.arange(0, 24) / 3)          # centres des tiers d’octave, 63 Hz à 12,8 kHz
PENTE_VISEE = -2.6                                  # dB par octave, énergie par tiers d’octave, au-dessus de 125 Hz


def profil(x) -> np.ndarray:
    """Énergie par tiers d’octave (dB, relative au total)."""
    P = (np.abs(np.fft.rfft(x, axis=1)) ** 2).sum(axis=0)
    f = np.fft.rfftfreq(x.shape[1], 1 / SR)
    tot = P[(f > 30) & (f < 16000)].sum()
    return np.array([10 * np.log10(P[(f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))].sum() / tot + 1e-12) for c in TIERS])


def equilibrer(x, force=0.55, limite=4.0):
    """Rapproche doucement le spectre d’une pente naturelle : ni bosse de grave, ni trou de médium, ni aigus éteints.
    La correction est lissée sur une octave, dosée à `force` et bornée à ± `limite` dB."""
    p = profil(x)
    o = np.log2(TIERS / 125)
    vise = np.where(o >= 0, PENTE_VISEE * o, 1.5 * o)
    ecart = vise - p
    ecart -= np.average(ecart, weights=10 ** (p / 20))
    lisse = np.convolve(np.pad(ecart, 2, mode="edge"), [0.1, 0.22, 0.36, 0.22, 0.1], "valid")
    c = np.clip(lisse * force, -limite, limite)
    f = np.maximum(np.fft.rfftfreq(x.shape[1], 1 / SR), 1.0)
    g = 10 ** (np.interp(np.log2(f), np.log2(TIERS), c) / 20)
    g *= np.sqrt((f / 32) ** 4 / (1 + (f / 32) ** 4))
    m = (f > 14500) & (f < 17500)
    g[m] *= 0.5 * (1 + np.cos(np.pi * (f[m] - 14500) / 3000))
    g[f >= 17500] = 0
    return np.fft.irfft(np.fft.rfft(x, axis=1) * g, x.shape[1], axis=1)


def tenir_mono(x, mini=0.5):
    """Resserre les côtés si la corrélation gauche-droite descend sous `mini` : une télé ou un téléphone mono n’y perd rien."""
    mi, co = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    r = np.mean(co ** 2) / (np.mean(mi ** 2) + 1e-20)
    vise = (1 - mini) / (1 + mini)
    if r > vise:
        co = co * np.sqrt(vise / r)
    return np.stack([mi + co, mi - co])


def masteriser_musique(x, cible, boucle, equilibre=0.55):
    """Équilibre des timbres, colle de bus légère, chaleur, puis sonie visée sous le plafond de crête réelle.
    Une boucle n’a aucun fondu : tout est circulaire, le raccord est continu par construction."""
    from mixage import chauffer, compresser as colle
    x = tenir_mono(equilibrer(x - x.mean(axis=1, keepdims=True), equilibre))
    x = colle(x, 1.45, seuil_sous_rms=-1.0, att=0.030, rel=0.22, boucle=boucle)
    x = chauffer(x, 0.12)
    f = np.fft.rfftfreq(x.shape[1], 1 / SR)
    X = np.fft.rfft(x, axis=1)
    X[:, f >= 17500] = 0
    x = np.fft.irfft(X, x.shape[1], axis=1)
    if not boucle:
        a, s = int(0.002 * SR), int(0.9 * SR)
        x[:, :a] *= np.linspace(0, 1, a)
        x[:, -s:] *= np.cos(np.linspace(0, np.pi / 2, s)) ** 2
    # la sonie d’une boucle se mesure sur deux tours, comme elle s’entend
    mesure = (lambda y: ebur(np.tile(y, (1, 2)) if boucle else y))
    g, plaf, z = cible - mesure(x)[0], -2.0, x
    for _ in range(6):
        z = limiter(x * 10 ** (g / 20), plaf, boucle)
        i, tp = mesure(z)
        if tp > PLAFOND_TP:
            plaf -= (tp - PLAFOND_TP) + 0.1
        elif abs(i - cible) > 0.25:
            g += cible - i
        else:
            break
    return z
