"""Musiques en boucle et ambiance de Blink Party (do majeur, couleur lydienne).

Les notes qui dépassent la fin de la boucle reviennent au début et la
réverbération est circulaire : le bouclage est continu par construction.
"""
from __future__ import annotations

import numpy as np

from synth import (Mix, SR, basse, cloche, cor_doux, filtre, fr, marimba, nappe,
                   tic_bois, tine)

# (basse, voicing)
CMAJ9 = ("C2", ["C3", "G3", "B3", "D4", "E4"])
AM9 = ("A1", ["A2", "E3", "G3", "B3", "C4"])
FMAJ7 = ("F2", ["F3", "C4", "E4", "A4", "B3"])
G69 = ("G2", ["B2", "D3", "E3", "A3", "D4"])
EM7 = ("E2", ["E3", "G3", "B3", "D4", "G4"])
GSUS = ("G2", ["D3", "G3", "C4", "D4", "F4"])
DM7 = ("D2", ["D3", "F3", "A3", "C4", "E4"])

ETOILES = ["G6", "A6", "C7", "E6", "D7", "E7"]


def _mix(duree, boucle, rng):
    return Mix(duree, boucle, int(rng.integers(1 << 30)))


def _pose_accords(m, accords, sb, g_nappe, rng, motif_ep, g_ep, g_basse, motif_basse):
    for b, (racine, vo) in enumerate(accords):
        t0 = b * 4 * sb
        for k, nn in enumerate(vo):
            m.add(nappe(fr(nn), 4 * sb + 1.2, 1.0, 1.0), t0, g_nappe, -0.5 + 0.25 * k, 0.3)
        for beat, idx, v in motif_ep:
            m.add(tine(fr(vo[idx % len(vo)]), 1.6, v, tau=0.55), t0 + beat * sb, g_ep,
                  -0.4 + 0.2 * (idx % 5), 0.3)
        for beat, quinte, v in motif_basse:
            nn = racine if not quinte else racine[0] + str(int(racine[1]) + 1)
            m.add(basse(fr(nn), 1.3 * sb, v, tau=0.4), t0 + beat * sb, g_basse, 0, 0.05)


def _etoiles(m, nb_mesures, sb, rng, proba, g):
    for b in range(nb_mesures):
        if rng.random() < proba:
            t = b * 4 * sb + rng.choice([0.5, 1.5, 2.5, 3.5]) * sb
            m.add(cloche(fr(rng.choice(ETOILES)), 0.9, tau=0.2), t, g, rng.uniform(-.7, .7), 0.5)


def _melodie(m, phrases, sb, g, instr="marimba", rng=None):
    for b, notes in phrases.items():
        for beat, nn, d in notes:
            t = (b * 4 + beat) * sb
            if instr == "marimba":
                m.add(marimba(fr(nn), d * sb + 0.4, tau=0.22, rng=rng), t, g, 0.15, 0.3)
                m.add(cloche(fr(nn) * 2, 0.5, tau=0.1), t, g * 0.18, 0.3, 0.4)
            else:
                m.add(cloche(fr(nn), d * sb + 0.6, tau=0.4), t, g, 0.15, 0.35)


def musique_plateau(rng):
    bpm = 92
    sb = 60 / bpm
    prog = [CMAJ9, AM9, FMAJ7, G69, CMAJ9, EM7, FMAJ7, GSUS] * 2
    bars = len(prog)
    m = _mix(bars * 4 * sb, True, rng)
    _pose_accords(m, prog, sb, 0.10, rng,
                  [(0, 0, 0.7), (1, 2, 0.5), (1.5, 3, 0.5), (2.5, 4, 0.55), (3.5, 2, 0.4)], 0.22,
                  0.9, [(0, False, 0.9), (2.5, True, 0.6)])
    A = {0: [(0, "E5", 1.5), (2, "G5", .5), (2.5, "A5", 1.5)],
         1: [(0, "G5", 1), (1.5, "E5", 1), (2.5, "C5", 1.5)],
         2: [(0, "A5", 1.5), (2, "C6", 2)],
         3: [(0, "D6", 1), (1.5, "C6", .5), (2, "A5", .5), (3, "G5", 1)],
         4: [(0, "E5", 1), (1, "G5", 1), (2, "C6", 2)],
         5: [(0.5, "A5", 1), (1.5, "G5", 1), (2.5, "E5", 1), (3.5, "D5", .5)],
         6: [(0, "A5", 1), (1, "C6", 1), (2, "D6", 2)],
         7: [(0, "E6", 1), (1.5, "D6", 1), (2.5, "C6", 1.5)]}
    B = {8: [(0, "G5", 1.5), (2, "C6", 2)],
         9: [(0, "E6", 1.5), (2, "D6", .5), (2.5, "C6", 1.5)],
         10: [(0, "C6", 1), (1.5, "A5", 1), (2.5, "B5", 1.5)],
         11: [(0, "D6", 2), (2, "G5", 2)],
         12: [(0.5, "E5", 1), (1.5, "G5", 1), (2.5, "A5", 1.5)],
         13: [(0, "B5", 1.5), (2, "G5", 1), (3, "E5", 1)],
         14: [(0, "F5", 1), (1, "A5", 1), (2, "C6", 1), (3, "E6", 1)],
         15: [(0, "D6", 1.5), (2, "G5", 1), (3, "G5", .5), (3.5, "B5", .5)]}
    A.update(B)
    _melodie(m, A, sb, 0.5, rng=rng)
    _etoiles(m, bars, sb, rng, 0.5, 0.07)
    for b in range(bars):  # shaker très discret
        for k in range(8):
            if k % 2:
                n = int(0.05 * SR)
                s = filtre(rng.standard_normal(n), bas=5000) * np.exp(-np.arange(n) / SR / 0.012)
                m.add(s, (b * 4 + k / 2) * sb, 0.035, 0.3 if k % 4 == 1 else -0.3, 0.1)
    return m.rendre(1.8)


def musique_lobby(rng):
    bpm = 108
    sb = 60 / bpm
    prog = [CMAJ9, AM9, FMAJ7, G69] * 4
    bars = len(prog)
    m = _mix(bars * 4 * sb, True, rng)
    _pose_accords(m, prog, sb, 0.07, rng,
                  [(0, 0, 0.5), (0.5, 2, 0.4), (1, 4, 0.4), (2, 1, 0.5), (2.5, 3, 0.4), (3.5, 4, 0.4)], 0.18,
                  1.0, [(0, False, 0.9), (1.5, False, 0.5), (2, True, 0.7), (3.5, True, 0.5)])
    # arpège de marimba en croches, pentatonique, un chiffre par accord
    arp = {0: ["C5", "E5", "G5", "E5", "A5", "G5", "E5", "G5"],
           1: ["C5", "E5", "A5", "E5", "G5", "E5", "C5", "E5"],
           2: ["C5", "F#5", "A5", "C6", "A5", "F#5", "E5", "A5"],
           3: ["D5", "G5", "A5", "D6", "A5", "G5", "E5", "G5"]}
    for b in range(bars):
        notes = arp[b % 4]
        for k, nn in enumerate(notes):
            acc = 1.0 if k % 2 == 0 else 0.6
            m.add(marimba(fr(nn), 0.35, tau=0.12, rng=rng), (b * 4 + k / 2) * sb, 0.45 * acc, -0.4 + 0.1 * (k % 8), 0.25)
    # motif signature sol – do – mi au début de chaque groupe de quatre mesures
    for b in (0, 8):
        for k, nn in enumerate(("G5", "C6", "E6")):
            m.add(cloche(fr(nn), 1.0 if k == 2 else 0.5, tau=0.4), (b * 4 + 2 + k * 0.5) * sb, 0.25, 0.3, 0.4)
    for b in range(bars):  # petit bois sur les contretemps
        for k in (1, 3):
            m.add(tic_bois(rng, 1700, 0.06), (b * 4 + k) * sb, 0.16, 0.35 if k == 1 else -0.35, 0.05)
    _etoiles(m, bars, sb, rng, 0.45, 0.06)
    return m.rendre(1.5)


def musique_podium(rng):
    bpm = 100
    sb = 60 / bpm
    prog = [CMAJ9, FMAJ7, G69, CMAJ9, AM9, FMAJ7, GSUS, ("C2", ["C3", "G3", "E4", "G4", "C5"])]
    bars = len(prog)
    d = bars * 4 * sb + 2.5
    m = _mix(d, False, rng)
    for b, (racine, vo) in enumerate(prog):
        t0 = b * 4 * sb
        fin = b == bars - 1
        for k, nn in enumerate(vo):
            m.add(cor_doux(fr(nn), 4 * sb + (2.2 if fin else 0.5), 0.6, att=0.1, rel=1.5 if fin else 0.4),
                  t0, 0.17, -0.5 + 0.25 * k, 0.3)
        for beat, idx in ((0, 0), (1, 2), (1.5, 3), (2.5, 4), (3, 2)):
            if not fin or beat == 0:
                m.add(tine(fr(vo[idx]), 1.6, 0.6, tau=0.7), t0 + beat * sb, 0.22, -0.4 + 0.2 * idx, 0.3)
        m.add(basse(fr(racine), 1.6 * sb, 0.9, tau=0.5), t0, 0.9, 0, 0.05)
        if not fin:
            m.add(basse(fr(racine[0] + str(int(racine[1]) + 1)), sb, 0.6, tau=0.4), t0 + 2.5 * sb, 0.5, 0, 0.05)
    mel = {0: [(0, "E6", 1), (1.5, "G6", .5), (2, "C7", 2)],
           1: [(0, "A6", 1.5), (2, "G6", 1), (3, "E6", 1)],
           2: [(0, "D6", 1), (1, "G6", 1), (2, "B6", 2)],
           3: [(0, "C7", 3)],
           4: [(0, "E6", 1), (1, "A6", 1), (2, "C7", 2)],
           5: [(0, "A6", 1), (1, "C7", 1), (2, "E7", 2)],
           6: [(0, "D7", 1.5), (2, "C7", 1), (3, "B6", 1)],
           7: [(0, "C7", 3)]}
    for b, notes in mel.items():
        for beat, nn, dd in notes:
            m.add(cloche(fr(nn), dd * sb + 0.8, tau=0.45), (b * 4 + beat) * sb, 0.45, 0.2, 0.35)
            m.add(marimba(fr(nn), 0.4, tau=0.12, rng=rng), (b * 4 + beat) * sb, 0.28, 0.2, 0.2)
    tf = (bars - 1) * 4 * sb + 0.5 * sb
    for k, nn in enumerate(("C6", "E6", "G6", "A6", "C7", "E7", "G7", "C7")):
        m.add(cloche(fr(nn), 0.9, tau=0.25), tf + k * 0.11, 0.14, -0.7 + 0.2 * k, 0.45)
    return m.rendre(2.0)


def ambiance_plateau(rng):
    """Nappe lente de nuit d’été : un seul accord qui respire, quelques étoiles."""
    T = 32.0
    m = _mix(T, True, rng)
    snap = lambda f: round(f * T) / T  # fréquences à nombre entier de périodes
    n = int(T * SR)
    t = np.arange(n) / SR
    base = [("C2", 1), ("G2", 2), ("C3", 3), ("E3", 2), ("G3", 3), ("B3", 2), ("D4", 1)]
    for k, (nn, cyc) in enumerate(base):
        for det in (-0.2, 0.0, 0.25):
            f = snap(fr(nn) + det)
            lfo = 0.55 + 0.45 * np.sin(2 * np.pi * (cyc / T) * t + k)
            x = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)) * lfo
            m.add(x, 0, 0.05, -0.6 + 0.2 * k, 0.4)
    air = filtre(rng.standard_normal(n), bas=2500, haut=7000)
    air *= 0.5 + 0.5 * np.sin(2 * np.pi * (2 / T) * t)
    m.add(air, 0, 0.012, 0, 0.1)
    for k in range(7):
        m.add(cloche(fr(rng.choice(ETOILES)), 1.4, tau=0.35), rng.uniform(0, T), 0.05, rng.uniform(-.8, .8), 0.7)
    for k in range(3):
        m.add(marimba(fr(rng.choice(["C4", "E4", "G4"])), 1.0, tau=0.4), rng.uniform(0, T), 0.05, rng.uniform(-.5, .5), 0.6)
    return m.rendre(2.5)
