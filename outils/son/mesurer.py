#!/usr/bin/env python3
"""Mesures objectives d’un son ou d’une musique : les mêmes avant et après une retouche.

    python3 outils/son/mesurer.py assets-son/v2/musique_plateau.ogg assets-son/musique_plateau.ogg --bpm 92
    python3 outils/son/mesurer.py a.ogg b.ogg --json mesures.json

Rien n’est joué : tout est décodé par ffmpeg puis calculé avec numpy.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path

import numpy as np

SR = 48000
BANDES = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000),
          (2000, 4000), (4000, 8000), (8000, 16000)]


def canaux(chemin: Path) -> int:
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels",
                        "-of", "csv=p=0", str(chemin)], check=True, capture_output=True, text=True)
    return int(r.stdout.strip().split(",")[0])


def decoder(chemin: Path, sr: int = SR) -> np.ndarray:
    """Son décodé en (2, n). Un fichier mono donne deux canaux identiques au même niveau, comme dans un navigateur
    (`ffmpeg -ac 2` l’aurait baissé de 3 dB)."""
    c = canaux(chemin)
    brut = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(chemin), "-f", "f32le", "-ar", str(sr), "-"],
                          check=True, capture_output=True).stdout
    x = np.frombuffer(brut, dtype="<f4").reshape(-1, c).T.astype(float)
    return np.repeat(x, 2, axis=0) if c == 1 else x[:2]


def _db(v) -> float:
    return float(10 * np.log10(max(float(v), 1e-20)))


def sonie(x) -> dict:
    """Sonie intégrée (LUFS), étendue de sonie (LU) et crête réelle (dBTP), par ffmpeg ebur128."""
    brut = np.ascontiguousarray(x.T.astype("<f4")).tobytes()
    t = subprocess.run(["ffmpeg", "-nostats", "-hide_banner", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                        "-af", "ebur128=peak=true", "-f", "null", "-"], input=brut, capture_output=True,
                       check=True).stderr.decode("utf-8", "replace")
    t = t[t.rindex("Summary"):]

    def lire(motif):
        m = re.search(motif, t)
        return float(m.group(1)) if m else float("nan")
    return {"lufs": lire(r"I:\s+(-?[\d.]+) LUFS"), "lra": lire(r"LRA:\s+(-?[\d.]+) LU"),
            "dbtp": lire(r"Peak:\s+(-?[\d.]+) dBFS")}


def stft(x, bloc=2048, pas=512):
    n = max(1, 1 + (len(x) - bloc) // pas)
    idx = np.arange(bloc)[None, :] + pas * np.arange(n)[:, None]
    return np.abs(np.fft.rfft(x[idx] * np.hanning(bloc), axis=1))


def spectre(x) -> dict:
    m = x.mean(axis=0)
    P = np.abs(np.fft.rfft(m)) ** 2
    f = np.fft.rfftfreq(len(m), 1 / SR)
    tot = P.sum()
    b = {f"{a}-{z}": round(_db(P[(f >= a) & (f < z)].sum() / tot), 1) for a, z in BANDES}
    # pente du spectre (dB par octave, densité par bande de tiers d’octave, 100 Hz à 10 kHz)
    c = 100 * 2 ** (np.arange(0, 20) / 3)
    niv = np.array([_db(P[(f >= k * 2 ** (-1 / 6)) & (f < k * 2 ** (1 / 6))].sum() / tot) for k in c])
    pente = float(np.polyfit(np.log2(c), niv, 1)[0])
    return {"bandes_db": b, "pente_db_oct": round(pente, 1),
            "centroide_hz": round(float((f * P).sum() / tot)),
            "creux_max_db": round(float(np.max(np.abs(np.diff(niv)))), 1)}


def matiere(x) -> dict:
    """Platitude spectrale moyenne (part de souffle et de bruit d’attaque) et flux : un son de sinus purs est très bas."""
    S = stft(x.mean(axis=0))
    f = np.fft.rfftfreq(2048, 1 / SR)
    z = S[:, (f > 500) & (f < 10000)] ** 2 + 1e-12
    niv = z.mean(axis=1)
    act = niv > niv.max() * 1e-4
    plat = np.exp(np.log(z[act]).mean(axis=1)) / z[act].mean(axis=1)
    return {"platitude_db": round(_db(plat.mean()), 1)}


def attaques(x):
    """Instants des attaques (s) : flux spectral, maximum local, interpolation parabolique."""
    m = x.mean(axis=0)
    pas = 128
    S = np.log1p(50 * stft(m, 1024, pas))
    flux = np.maximum(np.diff(S, axis=0), 0).sum(axis=1)
    k = 40
    fond = np.convolve(np.pad(flux, k, mode="edge"), np.ones(2 * k + 1) / (2 * k + 1), "valid")
    o = flux - 1.5 * fond
    i = np.arange(2, len(o) - 2)
    ok = (o[i] > 0) & (o[i] >= o[i - 1]) & (o[i] > o[i + 1]) & (o[i] > np.percentile(o, 90) * 0.5)
    return (i[ok] * pas + 512) / SR, o[i[ok]]


def humain(x, bpm) -> dict:
    """Dispersion des attaques autour de la grille de doubles croches (ms) : zéro = machine."""
    t, _ = attaques(x)
    if len(t) < 8 or not bpm:
        return {"attaques_par_s": round(len(t) / (x.shape[1] / SR), 2)}
    g = 60 / bpm / 4
    e = (t / g - np.round(t / g)) * g * 1000
    e = e - np.median(e)
    return {"attaques_par_s": round(len(t) / (x.shape[1] / SR), 2),
            "ecart_grille_ms": round(float(np.percentile(np.abs(e), 68)), 1)}


def repetition(x, bpm) -> dict:
    """Ressemblance entre mesures (corrélation de profils temps-fréquence) : 1 = même mesure rejouée."""
    if not bpm:
        return {}
    m = x.mean(axis=0)
    lm = int(round(4 * 60 / bpm * SR))
    nb = len(m) // lm
    if nb < 4:
        return {}
    f = np.fft.rfftfreq(2048, 1 / SR)
    lim = 80 * 2 ** (np.arange(0, 7 * 6 + 1) / 6)
    v = []
    for b in range(nb):
        S = stft(m[b * lm:(b + 1) * lm], 2048, 1024) ** 2
        M = np.stack([S[:, (f >= a) & (f < z)].sum(axis=1) for a, z in zip(lim[:-1], lim[1:])], axis=1)
        M = np.log(M + 1e-6 * M.max())
        v.append((M - M.mean()).ravel())
    v = np.array(v)
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    C = v @ v.T
    hors = C[~np.eye(nb, dtype=bool)].reshape(nb, nb - 1)
    niv = [_db(np.mean(m[b * lm:(b + 1) * lm] ** 2)) for b in range(nb)]
    return {"mesures": nb, "ressemblance_moyenne": round(float(hors.mean()), 3),
            "ressemblance_max": round(float(hors.max(axis=1).mean()), 3),
            "relief_mesures_db": round(float(np.percentile(niv, 95) - np.percentile(niv, 5)), 1)}


def stereo(x) -> dict:
    m, c = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    f = np.fft.rfftfreq(len(m), 1 / SR)
    M, C = np.abs(np.fft.rfft(m)) ** 2, np.abs(np.fft.rfft(c)) ** 2

    def r(a, z):
        k = (f >= a) & (f < z)
        return round(_db(C[k].sum() / max(M[k].sum(), 1e-20)), 1)
    cor = float(np.sum(x[0] * x[1]) / np.sqrt(np.sum(x[0] ** 2) * np.sum(x[1] ** 2) + 1e-20))
    return {"correlation": round(cor, 3), "cotes_sur_centre_db": {"graves": r(20, 150), "mediums": r(150, 2000),
                                                                "aigus": r(2000, 14000)}}


def raccord(x) -> dict:
    """Bouclage : saut d’échantillon au raccord et bruit d’aigus autour, comparés au reste du morceau."""
    saut = float(np.max(np.abs(x[:, 0] - x[:, -1])))
    pas = np.abs(np.diff(x, axis=1)).max(axis=0)
    # énergie au-dessus de 6 kHz par trame de 256, le morceau étant déroulé autour du raccord
    m = np.roll(x.mean(axis=0), x.shape[1] // 2)
    d = np.diff(m, n=4)
    nb = len(d) // 256
    e = (d[: nb * 256].reshape(nb, 256) ** 2).mean(axis=1)
    c = (x.shape[1] // 2) // 256
    pic = e[c - 2:c + 3].max()
    q = 1024
    niv = lambda y: _db(np.mean(y ** 2))
    trou = min(niv(x[:, :96]), niv(x[:, -96:])) - (niv(x[:, :q * 8]) + niv(x[:, -q * 8:])) / 2
    # un clic est une rupture isolée : dérivée quatrième au raccord, rapportée à la plus forte des 20 ms voisines
    v = np.abs(np.diff(np.concatenate([x[:, -2400:], x[:, :2400]], axis=1), n=4)).max(axis=0)
    ici, k = v[2400 - 5:2400 + 2].max(), int(0.020 * SR)
    voisin = max(v[2390 - k:2390].max(), v[2410:2410 + k].max())
    return {"clic_sur_voisins": round(float(ici / (voisin + 1e-12)), 2), "saut": round(saut, 5), "saut_centile": round(float((pas < saut).mean() * 100), 1),
            "aigus_centile": round(float((e < pic).mean() * 100), 1), "trou_db": round(float(trou), 1)}


def mesurer(chemin: Path, bpm: float = 0, boucle=True) -> dict:
    x = decoder(chemin)
    s = sonie(x)
    rms = _db(np.mean(x ** 2))
    r = {"duree_s": round(x.shape[1] / SR, 2), "ko": round(chemin.stat().st_size / 1000),
         "kbit_s": round(chemin.stat().st_size * 8 / 1000 / (x.shape[1] / SR)), **s,
         "crete_sur_rms_db": round(s["dbtp"] - rms, 1), **spectre(x), **matiere(x), **humain(x, bpm),
         **repetition(x, bpm), **stereo(x)}
    if boucle:
        r["raccord"] = raccord(x)
    return r


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("fichiers", nargs="+", type=Path)
    ap.add_argument("--bpm", type=float, default=0)
    ap.add_argument("--json", type=Path)
    a = ap.parse_args()
    tout = {str(f): mesurer(f, a.bpm) for f in a.fichiers}
    if a.json:
        a.json.write_text(json.dumps(tout, ensure_ascii=False, indent=1), encoding="utf-8")
    for f, r in tout.items():
        print(f"== {f}")
        for k, v in r.items():
            print(f"   {k:<22} {v}")
