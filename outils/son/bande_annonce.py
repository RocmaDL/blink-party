"""Musique de la vidéo de présentation (do majeur, 100 BPM, même palette que le jeu).

Structure en mesures de 2,4 s, calée sur le montage :
  intro (ciel étoilé, logo) -> A (rejoindre, plateau) -> B (tour, Blinks, Station)
  -> C (mini-jeu, la suite, plein régime) -> fin (podium, logo, accord final).

Usage : python bande_annonce.py <sortie.wav> [mesures intro A B C fin]
"""
from __future__ import annotations

import sys

import wave

import numpy as np

from musiques import AM9, CMAJ9, EM7, ETOILES, FMAJ7, G69, GSUS, _melodie
from synth import (Mix, SR, basse, cloche, cor_doux, filtre, finaliser, fr, nappe,
                   tic_bois, tine)

BPM = 100
SB = 60 / BPM          # durée d’un temps
MESURE = 4 * SB        # 2,4 s

PROG = [CMAJ9, AM9, FMAJ7, G69, CMAJ9, EM7, FMAJ7, GSUS]


def grosse_caisse(vel=1.0):
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 46 + 90 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.16) * np.minimum(1, t / 0.002) * vel


def claque(rng, vel=1.0):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    b = filtre(rng.standard_normal(n), bas=900, haut=6000)
    env = np.zeros(n)
    for k, dt in enumerate((0, 0.009, 0.018)):  # trois mains presque ensemble
        i = int(dt * SR)
        env[i:] += np.exp(-(t[: n - i]) / (0.012 if k < 2 else 0.07))
    return b * env * vel * 0.5


def charleston(rng, vel=1.0, ouvert=False):
    n = int((0.18 if ouvert else 0.05) * SR)
    t = np.arange(n) / SR
    return filtre(rng.standard_normal(n), bas=7000) * np.exp(-t / (0.06 if ouvert else 0.012)) * vel


def montee(rng, d):
    """Souffle qui monte, avant un changement de section."""
    n = int(d * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    out = np.zeros(n)
    nb = 8
    for k in range(nb):  # filtre passe-bande qui glisse, par tranches
        a, b = k * n // nb, (k + 1) * n // nb
        f0 = 400 * (12 ** (k / nb))
        out[a:b] = filtre(x[a:b], bas=f0, haut=f0 * 3)
    return out * (t / d) ** 2 * 0.6


MELODIE = {0: [(0, "E5", 1.5), (2, "G5", .5), (2.5, "A5", 1.5)],
           1: [(0, "G5", 1), (1.5, "E5", 1), (2.5, "C5", 1.5)],
           2: [(0, "A5", 1.5), (2, "C6", 2)],
           3: [(0, "D6", 1), (1.5, "C6", .5), (2, "A5", .5), (3, "G5", 1)],
           4: [(0, "E5", 1), (1, "G5", 1), (2, "C6", 2)],
           5: [(0.5, "A5", 1), (1.5, "G5", 1), (2.5, "E5", 1), (3.5, "D5", .5)],
           6: [(0, "A5", 1), (1, "C6", 1), (2, "D6", 2)],
           7: [(0, "E6", 1), (1.5, "D6", 1), (2.5, "C6", 1.5)]}


def composer(intro=4, a=12, b=12, c=12, fin=3, graine=31):
    rng = np.random.default_rng(graine)
    total = intro + a + b + c + fin
    m = Mix(total * MESURE + 4.0, False, graine)
    debut = {"A": intro, "B": intro + a, "C": intro + a + b, "fin": intro + a + b + c}

    def section(mesure):
        if mesure < debut["A"]:
            return "intro"
        if mesure < debut["B"]:
            return "A"
        if mesure < debut["C"]:
            return "B"
        if mesure < debut["fin"]:
            return "C"
        return "fin"

    for mes in range(total):
        s = section(mes)
        t0 = mes * MESURE
        racine, vo = PROG[mes % len(PROG)] if s != "fin" else CMAJ9
        # nappe : partout, plus présente dans l’intro et la fin
        g_n = {"intro": 0.10, "A": 0.06, "B": 0.06, "C": 0.07, "fin": 0.09}[s]
        if s != "fin" or mes == debut["fin"]:
            d = MESURE + 1.2 if s != "fin" else fin * MESURE + 2.5
            for k, nn in enumerate((vo[0], vo[2], vo[4])):
                m.add(nappe(fr(nn), d, 0.9 if s == "intro" else 0.4, 1.2), t0, g_n, -0.5 + 0.5 * k, 0.3)
        # étoiles (cloches aiguës)
        if s in ("intro", "fin") or rng.random() < 0.35:
            for _ in range(2 if s == "intro" else 1):
                t = t0 + rng.choice([0.5, 1.5, 2.5, 3.5]) * SB
                m.add(cloche(fr(rng.choice(ETOILES)), 1.0, tau=0.25), t, 0.06, rng.uniform(-.7, .7), 0.55)
        if s == "intro":
            continue
        if s == "fin":
            if mes == debut["fin"]:  # accord final de fanfare douce
                for k, nn in enumerate(["C4", "E4", "G4", "C5"]):
                    m.add(cor_doux(fr(nn), 3.6, 0.9, att=0.03, rel=1.2), t0, 0.12, -0.3 + 0.2 * k, 0.35)
                m.add(grosse_caisse(1.0), t0, 0.5, 0, 0.05, bas=True)
                m.add(basse(fr("C2"), 3.0, 1.0, tau=1.2), t0, 0.8, 0, 0.05, bas=True)
                m.add(cloche(fr("C6"), 3.0, tau=1.0), t0 + 0.05, 0.12, 0.2, 0.6)
            continue
        # piano à dents (accords rythmés)
        motif = [(0, 0, 0.7), (1.5, 3, 0.5), (2.5, 4, 0.5)] if s == "A" else \
                [(0, 0, 0.7), (0.75, 2, 0.4), (1.5, 3, 0.55), (2.5, 4, 0.55), (3.25, 1, 0.4)]
        for beat, idx, v in motif:
            m.add(tine(fr(vo[idx % len(vo)]), 1.4, v, tau=0.5), t0 + beat * SB, 0.14, -0.4 + 0.2 * (idx % 5), 0.3)
        # basse
        mb = [(0, False, 0.9), (2.5, True, 0.6)] if s == "A" else \
             [(0, False, 1.0), (1.5, True, 0.55), (2, False, 0.8), (3.5, True, 0.6)]
        for beat, quinte, v in mb:
            nn = racine if not quinte else racine[0] + str(int(racine[1]) + 1)
            m.add(basse(fr(nn), 1.2 * SB, v, tau=0.35), t0 + beat * SB, 0.85, 0, 0.05, bas=True)
        # batterie : légère en A, franche en B, pleine en C
        for k in range(8):
            t = t0 + k * SB / 2
            if k % 2 == 1 or s != "A":
                m.add(charleston(rng, 0.8 if k % 2 else 0.5, ouvert=(s == "C" and k == 7)), t, 0.05, 0.3, 0.1)
        if s in ("B", "C"):
            for beat in ((0, 2) if s == "B" else (0, 1, 2, 3)):
                m.add(grosse_caisse(0.9), t0 + beat * SB, 0.42, 0, 0.03, bas=True)
            for beat in (1, 3):
                m.add(claque(rng, 0.9), t0 + beat * SB, 0.22, 0.1, 0.25)
        else:
            m.add(tic_bois(rng, 1500, vel=0.8), t0 + 1 * SB, 0.10, -0.3, 0.2)
            m.add(tic_bois(rng, 1900, vel=0.7), t0 + 3 * SB, 0.10, 0.3, 0.2)
        # montée de souffle avant B, C et la fin
        if mes + 1 in (debut["B"], debut["C"], debut["fin"]):
            m.add(montee(rng, MESURE), t0, 0.12, 0, 0.3)

    # mélodie : à partir de la 5e mesure de A, puis B et C (une octave de cloche en C)
    mel = {}
    for mes in range(debut["A"] + 4, debut["fin"]):
        phrase = MELODIE[(mes - debut["A"]) % 8]
        mel[mes] = phrase
    _melodie(m, mel, SB, 0.6, rng=rng)
    for mes in range(debut["C"], debut["fin"]):
        for beat, nn, d in MELODIE[(mes - debut["A"]) % 8]:
            m.add(cloche(fr(nn), d * SB + 0.5, tau=0.35), (mes * 4 + beat) * SB, 0.10, -0.2, 0.4)
    return m.rendre(1.6), debut


if __name__ == "__main__":
    sortie = sys.argv[1]
    mesures = [int(x) for x in sys.argv[2:7]] if len(sys.argv) >= 7 else [4, 12, 12, 12, 3]
    audio, debut = composer(*mesures)
    audio = finaliser(audio, rms_cible_db=-17.0, crete_max_db=-1.5)
    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2")
    if pcm.ndim == 2 and pcm.shape[0] == 2:  # (canaux, échantillons) -> entrelacé
        pcm = pcm.T.copy()
    with wave.open(sortie, "wb") as w:
        w.setnchannels(pcm.shape[1] if pcm.ndim == 2 else 1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f"{sortie} : {audio.shape[-1] / SR:.1f} s ; sections (s) :",
          {k: round(v * MESURE, 2) for k, v in debut.items()})
