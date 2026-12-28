"""Effets sonores et sons d’interface de Blink Party.

Chaque fonction reçoit un générateur aléatoire (graine fixe par son) et renvoie
un tableau stéréo (2, n). Motif signature de Mira et du jeu : sol – do – mi.
"""
from __future__ import annotations

import numpy as np

from synth import (SR, Mix, basse, bruit_balaye, cloche, cor_doux, exp_dec, filtre,
                   fr, glisse, marimba, nappe, siffle, tic_bois, tine, tt)

GAMME = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6"]  # les 8 astres


def _m(d, rng, boucle=False):
    return Mix(d, boucle, int(rng.integers(1 << 30)))


def clic(rng):
    m = _m(0.2, rng)
    m.add(marimba(fr("E6"), 0.12, bend=1.0, tau=0.05, rng=rng), 0, 0.9, envoi=0.12)
    return m.rendre(0.35)


def clic_retour(rng):
    m = _m(0.2, rng)
    m.add(marimba(fr("A5"), 0.14, bend=-1.0, tau=0.06, rng=rng), 0, 0.9, envoi=0.12)
    return m.rendre(0.35)


def rejoindre(rng):
    m = _m(0.7, rng)
    m.add(cloche(fr("G5"), 0.5, tau=0.25), 0, 0.8, -0.2, 0.3)
    m.add(cloche(fr("C6"), 0.5, tau=0.3), 0.11, 0.9, 0.2, 0.3)
    m.add(cloche(fr("E7"), 0.2, tau=0.06), 0.11, 0.18, 0.3, 0.3)
    return m.rendre(0.8)


def rejoindre_astre(i):
    def f(rng):
        h = fr(GAMME[i])
        m = _m(0.55, rng)
        m.add(marimba(h, 0.3, tau=0.12, rng=rng), 0, 0.9, envoi=0.25)
        m.add(cloche(h * 2, 0.4, tau=0.2), 0.06, 0.45, 0.25, 0.3)
        m.add(cloche(h * 4, 0.15, tau=0.05), 0.06, 0.15, -0.3, 0.3)
        return m.rendre(0.7)
    return f


def pret(rng):
    m = _m(1.0, rng)
    for k, (n, t) in enumerate((("C5", 0), ("E5", 0.09), ("G5", 0.18), ("C6", 0.27))):
        m.add(marimba(fr(n), 0.3, tau=0.15, rng=rng), t, 0.8, (k - 1.5) * 0.15, 0.25)
    m.add(tine(fr("C6"), 0.7, tau=0.25), 0.27, 0.35, 0, 0.3)
    m.add(cloche(fr("G6"), 0.5, tau=0.18), 0.3, 0.2, 0.3, 0.3)
    return m.rendre(0.9)


def de_roule(rng):
    m = _m(1.15, rng)
    t = 0.0
    k = 0
    pas = 0.05
    while t < 0.95:
        f = rng.choice([1500, 1800, 2100, 2500])
        m.add(tic_bois(rng, f, 0.07), t, 0.55 + 0.4 * rng.random(), rng.uniform(-0.5, 0.5), 0.08)
        if k % 3 == 0:
            m.add(marimba(fr("G3") * 2 ** (rng.integers(0, 3) / 6), 0.14, tau=0.04), t, 0.35, 0, 0.1)
        pas *= 1.07
        t += pas * rng.uniform(0.7, 1.3)
        k += 1
    return m.rendre(0.5)


def de_stop(rng):
    m = _m(0.5, rng)
    m.add(marimba(fr("G3"), 0.3, bend=-2, tau=0.09, rng=rng), 0, 1.0, 0, 0.12)
    m.add(tic_bois(rng, 1400, 0.09), 0, 0.8, 0, 0.1)
    m.add(cloche(fr("G5"), 0.3, tau=0.1), 0.04, 0.2, 0.2, 0.25)
    return m.rendre(0.5)


def saut_case_n(i):
    notes = ["C5", "D5", "E5", "G5"]

    def f(rng):
        m = _m(0.4, rng)
        h = fr(notes[(i - 1) % 4]) if i else fr("C5")
        m.add(marimba(h, 0.3, bend=1.8, tau=0.085, rng=rng), 0, 0.9, 0, 0.1)
        m.add(cloche(h * 2, 0.2, tau=0.04), 0.005, 0.12, 0.2, 0.1)
        return m.rendre(0.3)
    return f


def compteur_tic_n(i):
    freqs = [1700, 1900, 2150, 2400]

    def f(rng):
        m = _m(0.12, rng)
        m.add(tic_bois(rng, freqs[i % 4], 0.09), 0, 1.0, 0, 0.05)
        return m.rendre(0.2)
    return f


def case_bleue(rng):
    m = _m(0.9, rng)
    m.add(marimba(fr("E5"), 0.3, tau=0.13, rng=rng), 0, 0.8, -0.2, 0.25)
    m.add(marimba(fr("A5"), 0.4, tau=0.16, rng=rng), 0.12, 0.9, 0.1, 0.25)
    for k, n in enumerate(("E7", "A6", "C7")):
        m.add(cloche(fr(n), 0.3, tau=0.07), 0.3 + k * 0.05, 0.28, 0.3 - k * 0.3, 0.3)
    m.add(tine(fr("A4"), 0.5, tau=0.2), 0.12, 0.22, 0, 0.3)
    return m.rendre(0.8)


def case_rouge(rng):
    m = _m(0.9, rng)
    m.add(marimba(fr("G4"), 0.3, tau=0.13, rng=rng), 0, 0.8, 0.1, 0.2)
    m.add(marimba(fr("D4"), 0.4, tau=0.16, rng=rng), 0.14, 0.9, -0.1, 0.2)
    n = int(0.3 * SR)
    f = glisse(330, 95, 0.3, 0.7)
    ph = 2 * np.pi * np.cumsum(f) / SR
    m.add(np.sin(ph) * exp_dec(n, 0.09) * np.minimum(1, np.arange(n) / SR / 0.004), 0.28, 0.85, 0, 0.12, bas=True)
    return m.rendre(0.6, 3000)


def case_chaos(rng):
    m = _m(1.8, rng)
    t, pas, k = 0.0, 0.11, 0
    while t < 0.85:
        m.add(marimba(fr("D3") * 2 ** (k * 0.5 / 12), 0.12, tau=0.04), t, 0.5 + 0.5 * t, rng.uniform(-.4, .4), 0.1)
        m.add(tic_bois(rng, 1200, 0.05), t, 0.4, 0, 0.05)
        pas = max(0.04, pas * 0.88)
        t += pas
        k += 1
    # ressort : sinus à vibrato FM décroissant
    n = int(0.8 * SR)
    tm = np.arange(n) / SR
    f = glisse(180, 520, 0.8, 0.5) * (1 + 0.18 * np.sin(2 * np.pi * 14 * tm) * np.exp(-tm / 0.35))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.25 * np.sin(2 * ph)) * exp_dec(n, 0.35) * np.minimum(1, tm / 0.01)
    m.add(x, 0.9, 0.7, 0, 0.2)
    m.add(cloche(fr("A6"), 0.6, tau=0.2), 1.0, 0.18, 0.3, 0.3)
    return m.rendre(0.9)


def case_cadeau(rng):
    m = _m(1.5, rng)
    for k, n in enumerate(("C6", "E6", "G6", "A6", "C7", "E7")):
        m.add(cloche(fr(n), 0.7, tau=0.2), k * 0.07, 0.5, -0.5 + k * 0.2, 0.35)
    m.add(tine(fr("C5"), 1.0, tau=0.4), 0.0, 0.3, 0, 0.35)
    m.add(tine(fr("G5"), 1.0, tau=0.4), 0.1, 0.25, 0, 0.35)
    for k in range(6):
        m.add(cloche(fr("C7") * 2 ** (rng.integers(0, 3) / 6), 0.2, tau=0.04),
              0.5 + k * 0.08, 0.14, rng.uniform(-.6, .6), 0.4)
    return m.rendre(1.2)


def _tink(rng, m, t, g=1.0, f="C7"):
    m.add(cloche(fr(f), 0.25, tau=0.06), t, 0.4 * g, 0.3, 0.3)
    m.add(cloche(fr(f) * 1.5, 0.15, tau=0.03), t, 0.14 * g, 0.4, 0.3)


def _pop(m, t, g=1.0, bas=420, haut=140):
    n = int(0.12 * SR)
    ph = 2 * np.pi * np.cumsum(glisse(bas, haut, 0.12, 0.6)) / SR
    m.add(np.sin(ph) * exp_dec(n, 0.03) * np.minimum(1, np.arange(n) / SR / 0.002), t, 0.9 * g, 0, 0.1)


def blink_apparait(rng):
    m = _m(0.7, rng)
    _tink(rng, m, 0.0)
    _pop(m, 0.22)
    m.add(marimba(fr("G5"), 0.25, tau=0.07), 0.22, 0.18, 0, 0.25)
    return m.rendre(0.7)


def blink_achat(rng):
    m = _m(1.8, rng)
    for k, n in enumerate(("C5", "E5", "G5", "A5", "C6", "E6", "G6")):
        m.add(cloche(fr(n), 0.9, tau=0.28), k * 0.075, 0.55, -0.5 + k * 0.17, 0.35)
    m.add(tine(fr("C4"), 1.2, tau=0.5), 0, 0.3, 0, 0.3)
    _tink(rng, m, 0.7, 1.0, "E7")
    _pop(m, 0.9, 0.9)
    m.add(cloche(fr("C6"), 0.9, tau=0.4), 0.95, 0.4, 0, 0.4)
    return m.rendre(1.4)


def blink_vol(rng):
    m = _m(3.0, rng)
    m.add(siffle(np.concatenate([glisse(500, 1900, 0.35, 1.0), glisse(1900, 330, 0.35, 0.8)])),
          0, 0.5, 0, 0.2)
    t = 0.85
    pas = 0.22
    notes = ["G6", "B6", "E7", "A6", "D7"]
    for k in range(9):
        _tink(rng, m, t, 0.9, notes[k % 5])
        m.add(marimba(fr("G4") * 2 ** (k / 12), 0.1, tau=0.03), t, 0.18, 0, 0.1)
        pas *= 0.88
        t += pas
    m.add(cloche(fr("C6"), 1.0, tau=0.4), t, 0.4, 0, 0.35)
    return m.rendre(1.2)


def station_ouvre(rng):
    m = _m(1.8, rng)
    n = int(0.7 * SR)
    env = np.hanning(2 * n)[:n] ** 1.5
    m.add(bruit_balaye(rng, 0.7, 350, 2600, 0.7, env), 0, 0.35, 0, 0.3)
    for k, nn in enumerate(("C4", "G4", "E5")):
        m.add(nappe(fr(nn), 1.4, 0.35, 0.7), 0.35, 0.22, -0.3 + 0.3 * k, 0.3)
    for k, nn in enumerate(("E6", "G6", "C7")):
        m.add(cloche(fr(nn), 0.8, tau=0.22), 0.7 + k * 0.1, 0.35, -0.3 + 0.3 * k, 0.4)
    return m.rendre(1.2)


def achat_objet(rng):
    m = _m(1.0, rng)
    m.add(marimba(fr("G5"), 0.2, tau=0.07, rng=rng), 0, 0.7, -0.2, 0.2)
    m.add(marimba(fr("C6"), 0.25, tau=0.09, rng=rng), 0.08, 0.7, 0.2, 0.2)
    for k, n in enumerate(("E7", "G7")):
        m.add(cloche(fr(n), 0.5, tau=0.12), 0.2 + k * 0.07, 0.3, 0.3, 0.3)
    return m.rendre(0.7)


def objet_utilise(rng):
    m = _m(0.9, rng)
    n = int(0.45 * SR)
    f = glisse(380, 2100, 0.45, 1.6)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.2 * np.sin(3 * ph)) * np.hanning(2 * n)[:n] ** 0.7
    m.add(x * np.minimum(1, (n - np.arange(n)) / (0.02 * SR)), 0, 0.35, 0, 0.3)
    for k, nn in enumerate(("E6", "G6", "A6", "C7")):
        m.add(cloche(fr(nn), 0.5, tau=0.14), 0.3 + k * 0.05, 0.3, -0.4 + 0.27 * k, 0.4)
    return m.rendre(0.9)


def piege(rng):
    m = _m(1.1, rng)
    m.add(marimba(fr("F#4"), 0.25, tau=0.09, rng=rng), 0, 0.8, -0.2, 0.2)
    m.add(marimba(fr("C4"), 0.3, tau=0.1, rng=rng), 0.13, 0.8, 0.2, 0.2)
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    f = glisse(220, 70, 0.6, 0.6) * (1 + 0.04 * np.sin(2 * np.pi * 9 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tri = (2 / np.pi) * np.arcsin(np.sin(ph))
    m.add(tri * exp_dec(n, 0.28) * np.minimum(1, t / 0.01), 0.3, 0.7, 0, 0.1, bas=True)
    return m.rendre(0.6, 3000)


def tour_joueur(rng):
    m = _m(0.7, rng)
    m.add(marimba(fr("E5"), 0.4, tau=0.12, rng=rng), 0, 0.7, -0.15, 0.3)
    m.add(marimba(fr("G5"), 0.5, tau=0.16, rng=rng), 0.14, 0.7, 0.15, 0.3)
    return m.rendre(0.8)


def a_toi(rng):
    """Signature : sol – do – MI, cloches en escalier plus un accord qui s’ouvre."""
    m = _m(1.1, rng)
    m.add(cloche(fr("G5"), 0.6, tau=0.25), 0.0, 0.7, -0.3, 0.3)
    m.add(cloche(fr("C6"), 0.7, tau=0.3), 0.14, 0.8, 0.0, 0.3)
    m.add(cloche(fr("E6"), 1.0, tau=0.45), 0.28, 1.0, 0.3, 0.35)
    m.add(cloche(fr("E7"), 0.7, tau=0.2), 0.28, 0.22, 0.4, 0.35)
    m.add(tine(fr("C5"), 1.0, tau=0.5), 0.28, 0.4, -0.2, 0.3)
    m.add(tine(fr("G4"), 1.0, tau=0.5), 0.28, 0.3, 0.2, 0.3)
    m.add(marimba(fr("C4"), 0.6, tau=0.2, rng=rng), 0.28, 0.5, 0, 0.2)
    for k, nn in enumerate(("G6", "C7", "E7", "G7")):
        m.add(cloche(fr(nn), 0.3, tau=0.07), 0.5 + k * 0.045, 0.14, -0.4 + 0.27 * k, 0.4)
    return m.rendre(0.9)


def annonce_tour(rng):
    m = _m(2.0, rng)
    m.add(bruit_balaye(rng, 0.8, 300, 1800, 0.8, np.hanning(2 * int(.8 * SR))[:int(.8 * SR)] ** 2),
          0, 0.22, 0, 0.3)
    for k, nn in enumerate(("C3", "G3", "D4", "E4", "B4")):
        m.add(nappe(fr(nn), 1.7, 0.6, 0.8), 0.2, 0.2, -0.4 + 0.2 * k, 0.3)
    m.add(tine(fr("E5"), 1.2, tau=0.4), 0.8, 0.45, -0.2, 0.3)
    m.add(tine(fr("G5"), 1.2, tau=0.4), 0.9, 0.4, 0.2, 0.3)
    m.add(cloche(fr("C6"), 1.0, tau=0.4), 0.9, 0.4, 0.0, 0.4)
    m.add(basse(fr("C2"), 1.0, tau=0.5), 0.8, 0.7, 0, 0.1, bas=True)
    return m.rendre(1.4)


def transition(rng):
    """Paupières : souffle qui se ferme, clic doux dans le noir."""
    m = _m(0.9, rng)
    n = int(0.4 * SR)
    env = np.hanning(2 * n)[:n]
    m.add(bruit_balaye(rng, 0.4, 3200, 280, 0.8, env), 0, 0.55, 0, 0.15)
    m.add(marimba(fr("G2"), 0.2, tau=0.04, bend=-3), 0.45, 0.6, 0, 0.1, bas=True)
    m.add(tic_bois(rng, 900, 0.05), 0.45, 0.5, 0, 0.1)
    n2 = int(0.3 * SR)
    m.add(bruit_balaye(rng, 0.3, 400, 2800, 0.8, np.hanning(2 * n2)[:n2]), 0.55, 0.3, 0, 0.15)
    return m.rendre(0.5)


def mini_jeu_intro(rng):
    m = _m(2.3, rng)
    for k, nn in enumerate(("C5", "E5", "G5", "A5", "C6", "E6")):
        m.add(marimba(fr(nn), 0.3, tau=0.1, rng=rng), k * 0.1, 0.8, -0.5 + 0.2 * k, 0.2)
    t0 = 0.7
    for nn, g in (("C4", 0.35), ("E4", 0.3), ("G4", 0.3), ("C5", 0.3)):
        m.add(tine(fr(nn), 1.2, tau=0.4), t0, g, 0, 0.25)
    m.add(basse(fr("C2"), 1.0, tau=0.4), t0, 0.8, 0, 0.05, bas=True)
    m.add(cloche(fr("C7"), 0.9, tau=0.3), t0, 0.2, 0.3, 0.35)
    for k in range(6):
        m.add(tic_bois(rng, 2400, 0.04), 0.2 + k * 0.1, 0.25, rng.uniform(-.6, .6), 0.05)
    return m.rendre(1.1)


def mini_jeu_fin(rng):
    m = _m(2.0, rng)
    for nn, t in (("G5", 0), ("E5", 0.14), ("D5", 0.28)):
        m.add(marimba(fr(nn), 0.4, tau=0.14, rng=rng), t, 0.8, 0, 0.25)
    for nn, g in (("C4", 0.35), ("G4", 0.3), ("E5", 0.28), ("C6", 0.22)):
        m.add(tine(fr(nn), 1.4, tau=0.55), 0.45, g, 0, 0.3)
    m.add(basse(fr("C2"), 1.2, tau=0.5), 0.45, 0.8, 0, 0.05, bas=True)
    m.add(cloche(fr("G6"), 1.0, tau=0.4), 0.5, 0.25, 0.3, 0.4)
    return m.rendre(1.2)


def victoire_manche(rng):
    m = _m(3.0, rng)
    for k, nn in enumerate(("C5", "E5", "G5", "C6", "E6", "G6")):
        m.add(marimba(fr(nn), 0.5, tau=0.16, rng=rng), k * 0.09, 0.75, -0.5 + 0.2 * k, 0.25)
    t0 = 0.6
    for k, nn in enumerate(("C3", "G3", "E4", "G4", "C5")):
        m.add(cor_doux(fr(nn), 1.8, 0.5, att=0.05, rel=0.7), t0, 0.28, -0.4 + 0.2 * k, 0.3)
    m.add(cloche(fr("C6"), 1.5, tau=0.5), t0, 0.5, 0, 0.4)
    m.add(basse(fr("C2"), 1.4, tau=0.6), t0, 0.8, 0, 0.05, bas=True)
    for k in range(8):
        m.add(cloche(fr("C7") * 2 ** (rng.integers(0, 4) / 6), 0.3, tau=0.08),
              0.7 + k * 0.12, 0.13, rng.uniform(-.7, .7), 0.4)
    return m.rendre(1.4)


def podium_fanfare(rng):
    m = _m(5.0, rng)
    sb = 0.42
    accords = [(0, ("C3", "G3", "E4", "G4"), 0.9), (1.0, ("F3", "A3", "C4", "F4"), 0.9),
               (2.0, ("G3", "B3", "D4", "G4"), 0.9), (3.0, ("C3", "G3", "E4", "C5", "E5"), 2.0)]
    for b, ns, d in accords:
        t = b * sb * 1.6
        for k, nn in enumerate(ns):
            m.add(cor_doux(fr(nn), d * sb * 1.6 + (0.8 if d > 1 else 0.1), 0.6, att=0.05, rel=0.25 if d < 1 else 1.0),
                  t, 0.26, -0.5 + 0.25 * k, 0.3)
        m.add(basse(fr(ns[0].replace("3", "2")), 0.8, tau=0.4), t, 0.7, 0, 0.05, bas=True)
    mel = [(0.0, "G5", 0.5), (0.5, "G5", 0.25), (0.75, "A5", 0.25), (1.0, "C6", 0.9),
           (2.0, "B5", 0.4), (2.5, "A5", 0.4), (3.0, "E6", 1.8)]
    for b, nn, d in mel:
        m.add(cloche(fr(nn), d * sb * 1.6 + 0.6, tau=0.45), b * sb * 1.6, 0.8, 0.1, 0.35)
        m.add(marimba(fr(nn), 0.4, tau=0.12, rng=rng), b * sb * 1.6, 0.4, 0.1, 0.2)
    t0 = 3 * sb * 1.6
    for k, nn in enumerate(("C6", "E6", "G6", "A6", "C7", "E7", "G7", "C7")):
        m.add(cloche(fr(nn), 0.8, tau=0.25), t0 + 0.25 + k * 0.1, 0.22, -0.7 + 0.2 * k, 0.45)
    m.add(tine(fr("C5"), 2.5, tau=0.9), t0, 0.4, 0, 0.3)
    return m.rendre(2.0)


def erreur_douce(rng):
    m = _m(0.5, rng)
    m.add(marimba(fr("E4"), 0.25, tau=0.08, rng=rng), 0, 0.8, 0, 0.15)
    m.add(marimba(fr("C4"), 0.3, tau=0.1, rng=rng), 0.12, 0.8, 0, 0.15)
    return m.rendre(0.4, 3500)


def notification(rng):
    m = _m(0.7, rng)
    m.add(cloche(fr("A5"), 0.5, tau=0.2), 0, 0.8, -0.1, 0.3)
    m.add(cloche(fr("E6"), 0.5, tau=0.25), 0.1, 0.65, 0.1, 0.3)
    return m.rendre(0.8)


def minuteur_fin(rng):
    m = _m(3.2, rng)
    t, pas, k = 0.0, 0.5, 0
    while t < 2.85:
        haut = k % 2 == 0
        m.add(tic_bois(rng, 2300 if haut else 1500, 0.07), t, 0.4 + 0.6 * t / 3, 0.15 if haut else -0.15, 0.08)
        if haut:
            m.add(marimba(fr("C6") if t < 1.5 else fr("E6"), 0.1, tau=0.03), t, 0.1 + 0.15 * t / 3, 0, 0.1)
        t += pas
        pas = max(0.14, pas * 0.9)
        k += 1
    _pop(m, 2.95, 1.0, 600, 200)
    m.add(cloche(fr("C6"), 0.3, tau=0.1), 2.95, 0.3, 0, 0.3)
    return m.rendre(0.5)


def blink_filant(rng):
    m = _m(1.6, rng)
    n = int(1.1 * SR)
    m.add(filtre(bruit_balaye(rng, 1.1, 7000, 1800, 0.6, np.hanning(2 * n)[:n] ** 0.8), bas=1500),
          0, 0.22, 0, 0.3)
    pent = ["E7", "D7", "C7", "A6", "G6", "E6", "D6", "C6", "A5"]
    for k, nn in enumerate(pent):
        m.add(cloche(fr(nn), 0.45, tau=0.1), k * 0.1, 0.42 * (1 - k * 0.04), 0.7 - 0.15 * k, 0.4)
    _pop(m, 1.0, 0.8, 500, 160)
    m.add(cloche(fr("C6"), 0.5, tau=0.2), 1.0, 0.3, 0, 0.4)
    return m.rendre(1.0)


# ---------------------------------------------- mini-jeu « Ça va sauter » : la bombe et l’alerte nucléaire de dessin animé
def bombe_tic_n(haut):
    """Le réveil de la bombe : un « tic » clair ou un « tac » plus grave. La page télé règle la cadence."""
    def f(rng):
        m = _m(0.14, rng)
        m.add(tic_bois(rng, 2100 if haut else 1450, 0.09), 0, 1.0, 0, 0.04)
        m.add(marimba(fr("C6" if haut else "G5"), 0.09, tau=0.02), 0, 0.28, 0, 0.04)
        return m.rendre(0.15)
    return f


def bombe_coeur(rng):
    """Un battement : deux coups sourds, avec une octave de plus pour les enceintes de télé."""
    m = _m(0.62, rng)
    for t, g, h in ((0.0, 1.0, 74), (0.21, 0.72, 62)):
        n = int(0.24 * SR)
        ph = 2 * np.pi * np.cumsum(glisse(h * 1.9, h, 0.24, 0.4)) / SR
        env = exp_dec(n, 0.07) * np.minimum(1, np.arange(n) / SR / 0.004)
        m.add(np.sin(ph) * env, t, g, 0, 0, bas=True)
        m.add(np.sin(2 * ph) * env, t, 0.55 * g, 0, 0.05)
        m.add(np.sin(3 * ph) * env, t, 0.22 * g, 0, 0.05)
    return m.rendre(0.25)


def bombe_geiger(rng):
    """Une rafale de compteur Geiger : des craquements secs, jamais réguliers."""
    m = _m(1.1, rng)
    t = 0.0
    while t < 1.02:
        n = int(0.022 * SR)
        clic_ = filtre(rng.standard_normal(n), bas=1300, haut=5200) * exp_dec(n, 0.0045)
        clic_ += 0.6 * np.sin(2 * np.pi * 1750 * np.arange(n) / SR) * exp_dec(n, 0.006)
        m.add(clic_, t, rng.uniform(0.6, 1.0), 0, 0.03)
        t += 0.012 + rng.exponential(0.038)
    return m.rendre(0.12)


def bombe_sirene(rng):
    """Une sirène à manivelle, un peu fausse : elle monte, hésite, redescend. Rejouée à la suite, elle hurle sans raccord."""
    d = 4.4
    n = int(d * SR)
    u = np.arange(n) / n
    f = 235 + 330 * np.sin(np.pi * u) ** 0.75
    f *= 1 + 0.011 * np.sin(2 * np.pi * 5.3 * u * d) + 0.006 * np.sin(2 * np.pi * 1.7 * u * d)
    m = _m(d, rng)
    env = np.minimum(1, u / 0.12) * np.minimum(1, (1 - u) / 0.16)
    for ecart, pan in ((1.0, -0.35), (1.012, 0.35)):
        ph = 2 * np.pi * np.cumsum(f * ecart) / SR
        x = sum(np.sin(k * ph) / k ** 1.25 for k in range(1, 9))
        m.add(filtre(x, bas=220, haut=2400) * env, 0, 0.5, pan, 0.35)
    return m.rendre(1.3)


def bombe_alarme(rng):
    """Klaxon de sous-marin en caoutchouc : deux « mouaaap » qui glissent."""
    m = _m(1.15, rng)
    for t in (0.0, 0.56):
        n = int(0.42 * SR)
        s = np.arange(n) / SR
        ph = 2 * np.pi * np.cumsum(glisse(215, 330, 0.42, 0.35)) / SR
        x = np.tanh(2.2 * (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.33 * np.sin(3 * ph)))
        x *= np.minimum(1, s / 0.015) * np.minimum(1, (s[-1] - s) / 0.05)
        m.add(filtre(x, bas=180, haut=2600), t, 0.6, 0, 0.12)
    return m.rendre(0.35)


def bombe_explosion(rng):
    """L’explosion : un coup de tambour géant, un grondement qui roule longtemps, puis les gravats qui retombent."""
    d = 5.2
    m = _m(d, rng)
    n = int(2.6 * SR)
    ph = 2 * np.pi * np.cumsum(glisse(170, 31, 2.6, 0.32)) / SR
    m.add(np.tanh(2.4 * np.sin(ph)) * exp_dec(n, 0.75), 0, 1.0, 0, 0, bas=True)
    m.add(np.tanh(1.6 * np.sin(2 * ph)) * exp_dec(n, 0.5), 0, 0.42, 0, 0.1)
    s = np.arange(int(4.9 * SR)) / SR
    for pan in (-0.6, 0.6):
        r = filtre(rng.standard_normal(len(s)), bas=45, haut=620)
        r /= np.max(np.abs(r))
        roule = np.exp(-s / 1.45) * (1 + 0.35 * np.sin(2 * np.pi * 3.1 * s + pan * 3)) * np.minimum(1, s / 0.01)
        m.add(r * roule, 0, 0.85, pan, 0.15)
    coup = bruit_balaye(rng, 0.7, 2600, 240, 1.1, np.exp(-np.arange(int(0.7 * SR)) / SR / 0.16))
    m.add(coup, 0, 0.6, 0, 0.3)
    # Les gravats : de petits bois qui tombent de plus en plus rarement.
    t = 0.9
    while t < 4.4:
        m.add(tic_bois(rng, rng.choice([420, 560, 700, 900, 1200]), 0.08), t, 0.32 * (1 - t / 5.2), rng.uniform(-0.8, 0.8), 0.25)
        t += rng.exponential(0.11 + 0.05 * t)
    return m.rendre(1.8, 3000)


def bombe_souffle(rng):
    """Quelqu’un souffle sur la bombe : « pffff », des joues gonflées au dernier filet d’air."""
    d = 1.05
    n = int(d * SR)
    u = np.arange(n) / n
    env = np.minimum(1, u / 0.07) * (1 - u) ** 0.9 * (1 + 0.18 * np.sin(2 * np.pi * 21 * u * d))
    m = _m(d, rng)
    m.add(bruit_balaye(rng, d, 1500, 520, 0.75, env), 0, 0.9, -0.15, 0.12)
    m.add(bruit_balaye(rng, d, 3400, 1300, 0.6, env), 0, 0.35, 0.15, 0.12)
    return m.rendre(0.4)


# ---------------------------------------------- plateau : la case Chaos et les nouveautés
def _cuivre(f, d, tau, sombre=1500):
    """Cuivre grave et menaçant : une série d’harmoniques saturée, qui s’ouvre puis se referme."""
    n = int(d * SR)
    s = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(f * (1 - 0.012 * np.exp(-s / 0.05))) / SR
    x = sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 12))
    return filtre(np.tanh(0.8 * x), bas=70, haut=sombre) * exp_dec(n, tau) * np.minimum(1, s / 0.018)


def sirene_chaos(rng):
    """Alerte rouge : deux cris de sirène serrés sur un bourdon grave."""
    d = 2.2
    m = _m(d, rng)
    for k in range(2):
        n = int(0.92 * SR)
        u = np.arange(n) / n
        f = 330 + 390 * np.sin(np.pi * u) ** 0.6
        env = np.minimum(1, u / 0.06) * np.minimum(1, (1 - u) / 0.12)
        for ecart, pan in ((1.0, -0.3), (1.015, 0.3)):
            ph = 2 * np.pi * np.cumsum(f * ecart) / SR
            x = sum(np.sin(h * ph) / h ** 1.15 for h in range(1, 8))
            m.add(filtre(x, bas=250, haut=2600) * env, k * 0.95, 0.42, pan, 0.25)
    m.add(_cuivre(fr("D2"), 2.0, 1.1, 900), 0, 0.6, 0, 0.1)
    return m.rendre(0.9)


def roulette_tic(rng):
    """Le cliquet de la roulette des sorts : sec, un peu métallique, rejoué très vite."""
    m = _m(0.09, rng)
    m.add(tic_bois(rng, 2500, 0.06), 0, 1.0, 0, 0.03)
    m.add(cloche(fr("A6"), 0.05, tau=0.012), 0, 0.25, 0, 0.03)
    return m.rendre(0.12)


def crane_claque(rng):
    """Les dents du crâne : deux os creux qui se cognent."""
    m = _m(0.26, rng)
    for t, g in ((0.0, 1.0), (0.035, 0.55)):
        m.add(tic_bois(rng, 880, 0.12), t, g, 0, 0.08)
        m.add(marimba(fr("F4"), 0.12, bend=-3, tau=0.035, rng=rng), t, 0.6 * g, 0, 0.08)
    return m.rendre(0.3)


def verdict_mauvais(rng):
    """Mauvais sort : « pam, pam, PAAAM », le dernier coup un triton plus bas."""
    m = _m(2.3, rng)
    for t, notes, d, g in ((0.0, ("D3", "F3"), 0.2, 0.7), (0.19, ("D3", "F3"), 0.2, 0.75), (0.4, ("G#2", "D3", "G#3"), 1.8, 1.0)):
        for k, n in enumerate(notes):
            m.add(_cuivre(fr(n), d, 0.1 if d < 1 else 0.75), t, 0.5 * g, (k - 0.5) * 0.3, 0.2)
        n = int(0.4 * SR)
        ph = 2 * np.pi * np.cumsum(glisse(150, 48, 0.4, 0.4)) / SR
        m.add(np.tanh(2 * np.sin(ph)) * exp_dec(n, 0.13), t, 0.8 * g, 0, 0, bas=True)
    return m.rendre(1.1, 3000)


def verdict_bon(rng):
    """Soulagement : la tension retombe d’un coup sur un accord chaud, puis trois cloches."""
    m = _m(2.2, rng)
    for k, n in enumerate(("G4", "C5", "E5", "G5")):
        m.add(marimba(fr(n), 0.5, tau=0.2, rng=rng), 0.045 * k, 0.8, (k - 1.5) * 0.2, 0.25)
    for n, g in (("C4", 0.4), ("E4", 0.3), ("G4", 0.3), ("C3", 0.35)):
        m.add(cor_doux(fr(n), 1.5, att=0.05, rel=0.5), 0.13, g, 0, 0.3)
    for k, n in enumerate(("C6", "E6", "G6")):
        m.add(cloche(fr(n), 0.7, tau=0.25), 0.36 + 0.12 * k, 0.32, 0.3 - 0.3 * k, 0.35)
    return m.rendre(1.1)


def grondement(rng):
    """Le ciel gronde : un roulement grave qui enfle et s’éloigne, audible aussi sur les petites enceintes d’une télé."""
    d = 3.0
    s = np.arange(int(d * SR)) / SR
    env = np.minimum(1, s / 0.55) ** 1.4 * np.exp(-np.maximum(0, s - 0.8) / 0.8)
    m = _m(d, rng)
    for pan in (-0.55, 0.55):
        r = filtre(rng.standard_normal(len(s)), bas=55, haut=430)
        r /= np.max(np.abs(r))
        m.add(r * env * (1 + 0.4 * np.sin(2 * np.pi * 4.3 * s + 2 * pan)), 0, 0.9, pan, 0.2)
    m.add(_cuivre(fr("D2"), 2.4, 0.9, 700), 0.3, 0.35, 0, 0.2)
    return m.rendre(1.3, 2500)


def explosion_plateau(rng):
    """La bombe du Chaos : un coup de tambour géant et un souffle court. Plus brève que celle du mini-jeu."""
    d = 1.9
    m = _m(d, rng)
    n = int(1.2 * SR)
    ph = 2 * np.pi * np.cumsum(glisse(190, 36, 1.2, 0.32)) / SR
    m.add(np.tanh(2.4 * np.sin(ph)) * exp_dec(n, 0.36), 0, 1.0, 0, 0, bas=True)
    m.add(np.tanh(1.6 * np.sin(2 * ph)) * exp_dec(n, 0.26), 0, 0.45, 0, 0.1)
    s = np.arange(int(1.7 * SR)) / SR
    for pan in (-0.5, 0.5):
        r = filtre(rng.standard_normal(len(s)), bas=60, haut=900)
        m.add(r / np.max(np.abs(r)) * np.exp(-s / 0.42) * np.minimum(1, s / 0.006), 0, 0.75, pan, 0.15)
    m.add(bruit_balaye(rng, 0.5, 2800, 260, 1.1, np.exp(-np.arange(int(0.5 * SR)) / SR / 0.11)), 0, 0.55, 0, 0.25)
    return m.rendre(1.0, 3000)


def prison_barreau(rng):
    """Un barreau qui tombe : fer lourd, partiels faux, courte traînée."""
    m = _m(0.75, rng)
    for f, g, tau in ((207, 1.0, 0.16), (543, 0.55, 0.13), (871, 0.4, 0.1), (1390, 0.22, 0.07)):
        n = int(0.6 * SR)
        m.add(np.sin(2 * np.pi * f * np.arange(n) / SR) * exp_dec(n, tau) * np.minimum(1, np.arange(n) / SR / 0.001), 0, 0.5 * g, 0, 0.2)
    m.add(tic_bois(rng, 700, 0.08), 0, 0.7, 0, 0.1)
    return m.rendre(0.6)


def jackpot_pieces(rng):
    """Pluie de pièces : des tintements de plus en plus serrés, puis qui s’éparpillent."""
    m = _m(2.0, rng)
    t = 0.0
    while t < 1.6:
        n = ("C7", "D7", "E7", "G7", "A6", "E6")[int(rng.integers(6))]
        m.add(cloche(fr(n), 0.3, tau=0.06), t, rng.uniform(0.25, 0.5) * (1 - 0.35 * t), rng.uniform(-0.6, 0.6), 0.25)
        t += rng.uniform(0.02, 0.05) * (1 + 0.9 * t)
    for k, n in enumerate(("C5", "E5", "G5", "C6")):
        m.add(marimba(fr(n), 0.3, tau=0.13, rng=rng), 0.07 * k, 0.7, 0, 0.2)
    return m.rendre(0.8)


def fumee_pouf(rng):
    """Un objet part en fumée : un petit « pouf » d’air."""
    d = 0.55
    n = int(d * SR)
    u = np.arange(n) / n
    m = _m(d, rng)
    m.add(bruit_balaye(rng, d, 900, 240, 0.9, np.minimum(1, u / 0.03) * (1 - u) ** 2.2), 0, 0.9, 0, 0.15)
    m.add(marimba(fr("G3"), 0.25, bend=-4, tau=0.07, rng=rng), 0, 0.5, 0, 0.1)
    return m.rendre(0.4)


def catapulte(rng):
    """Le pion s’envole : ressort qui lâche, puis un sifflement qui s’éloigne."""
    m = _m(1.5, rng)
    n = int(0.5 * SR)
    tm = np.arange(n) / SR
    f = glisse(120, 300, 0.5, 0.5) * (1 + 0.2 * np.sin(2 * np.pi * 17 * tm) * np.exp(-tm / 0.2))
    ph = 2 * np.pi * np.cumsum(f) / SR
    m.add((np.sin(ph) + 0.4 * np.sin(2 * ph)) * exp_dec(n, 0.17) * np.minimum(1, tm / 0.004), 0, 0.9, 0, 0.1)
    n = int(1.1 * SR)
    u = np.arange(n) / n
    x = siffle(glisse(700, 1900, 1.1, 0.5), 0.01)[:n]
    m.add(x * np.minimum(1, u[:len(x)] / 0.05) * (1 - u[:len(x)]) ** 1.4, 0.12, 0.5, 0, 0.35)
    return m.rendre(0.9)
