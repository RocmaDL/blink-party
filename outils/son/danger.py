"""Les bruits de danger de la bombe (mini-jeu « Ça va sauter »), sans aucune voix : ni parole, ni cri, ni souffle humain.

Trois ressorts : la rugosité (un son haché entre 30 et 150 fois par seconde, comme une alarme), ce qui approche (tout monte, rien
ne se résout) et la matière qui cède (métal, verre, courant). Les vrais bruits viennent d’`echantillons/`, tous en CC0.
Ce qui dure et suit la tension en continu (montée, bourdon, sifflement) est joué en direct par la page : peur.ts.
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import numpy as np

from mesurer import decoder
from synth import SR, Mix, bruit_balaye, exp_dec, filtre, glisse, tic_bois

ECHANTILLONS = Path(__file__).resolve().parent / "echantillons"


def _m(d, rng):
    return Mix(d, False, int(rng.integers(1 << 30)))


@lru_cache(maxsize=None)
def _lire(nom: str) -> np.ndarray:
    x = decoder(ECHANTILLONS / f"{nom}.ogg").mean(axis=0)
    return x / np.max(np.abs(x))


def pris(nom: str, vitesse=1.0, haut=9000.0) -> np.ndarray:
    """Un vrai bruit, rejoué plus lentement (`vitesse` sous 1 : plus grave, plus gros) et sans ses aigus sifflants."""
    x = _lire(nom)
    y = np.interp(np.arange(0, len(x) - 1, vitesse), np.arange(len(x)), x)
    y = filtre(y, haut=haut)
    return y / np.max(np.abs(y))


def rugueux(x: np.ndarray, hz: float, dose=0.85) -> np.ndarray:
    """Hache le son `hz` fois par seconde : entre 30 et 150, l’oreille y entend une alarme."""
    t = np.arange(len(x)) / SR
    return x * (1 - dose * 0.5 * (1 + np.cos(2 * np.pi * hz * t)))


def _bords(n: int, entree: float, sortie: float) -> np.ndarray:
    s = np.arange(n) / SR
    return np.minimum(1, s / entree) * np.minimum(1, (s[-1] - s) / sortie)


def bombe_bip(rng):
    """Le bip du détonateur : court, sec, haché. La page le rapproche jusqu’à en faire un seul cri."""
    n = int(0.085 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 1975 * t) + 0.45 * np.sin(2 * np.pi * 2793 * t) + 0.3 * np.sin(2 * np.pi * 3950 * t)
    m = _m(0.11, rng)
    m.add(rugueux(np.tanh(1.5 * x), 118, 0.6) * _bords(n, 0.002, 0.012), 0, 0.8, 0, 0.03)
    return m.rendre(0.15)


def bombe_coup(rng):
    """Le choc : une porte de coffre et trois quarts de tonne de tôle. À chaque passage de la bombe, quand ça tourne mal."""
    m = _m(1.5, rng)
    n = int(0.9 * SR)
    ph = 2 * np.pi * np.cumsum(glisse(118, 38, 0.9, 0.35)) / SR
    m.add(np.tanh(2.6 * np.sin(ph)) * exp_dec(n, 0.22), 0, 0.85, 0, 0, bas=True)
    m.add(np.tanh(1.8 * np.sin(2 * ph)) * exp_dec(n, 0.2), 0, 0.5, 0, 0.1)
    m.add(pris("porte", 0.62), 0, 0.95, 0, 0.35)
    m.add(pris("choc_metal", 0.55), 0.012, 0.6, -0.3, 0.4)
    m.add(pris("tole", 0.5, 5000) * 0.8, 0.03, 0.35, 0.35, 0.4)
    return m.rendre(1.1)


def bombe_cordes_n(k):
    """Un coup d’archet strident : un paquet de demi-tons qui grince vers le haut. Trois hauteurs, de plus en plus aiguës."""
    def f(rng):
        d = 0.34
        n = int(d * SR)
        s = np.arange(n) / SR
        m = _m(0.62, rng)
        for i in range(9):
            f0 = 880 * 2 ** ((k * 3 + i * 1.03 + rng.normal(0, 0.06)) / 12)
            f1 = f0 * (0.88 + 0.12 * np.minimum(1, s / 0.05)) * (1 + 0.006 * np.sin(2 * np.pi * rng.uniform(5.5, 7.5) * s + rng.uniform(0, 6)))
            ph = 2 * np.pi * np.cumsum(f1) / SR
            x = sum(np.sin(h * ph) / h for h in range(1, 6))
            x += 0.5 * filtre(rng.standard_normal(n), bas=2200, haut=6500)
            m.add(filtre(rugueux(x, 67 + 4 * i, 0.45), bas=600, haut=7200) * _bords(n, 0.006, 0.09), rng.uniform(0, 0.006), 0.2, rng.uniform(-0.8, 0.8), 0.3)
        return m.rendre(0.8, 6000)
    return f


def bombe_corne(rng):
    """La corne de brume de la fin du monde : cuivres graves saturés, un triton dedans, qui penchent vers le bas."""
    d = 3.4
    n = int(d * SR)
    s = np.arange(n) / SR
    m = _m(d + 0.5, rng)
    env = np.minimum(1, s / 0.05) * np.exp(-s / 1.7) * np.minimum(1, (d - s) / 0.5)
    for f0, g, pan in ((49.0, 1.0, 0), (49.4, 0.8, -0.4), (69.3, 0.75, 0.4), (98.4, 0.7, -0.2), (138.9, 0.45, 0.25)):
        ph = 2 * np.pi * np.cumsum(f0 * (1.05 - 0.05 * np.minimum(1, s / 0.12)) * (1 - 0.03 * (s / d) ** 2)) / SR
        x = np.tanh(1.7 * sum(np.sin(h * ph) / h ** 0.75 for h in range(1, 14)))
        ouvre = filtre(x, bas=45, haut=2600) * np.exp(-s / 0.7) + filtre(x, bas=45, haut=800)
        m.add(rugueux(ouvre, 34, 0.5) * env, 0, 0.3 * g, pan, 0.3)
        m.add(filtre(ouvre, haut=160) * env, 0, 0.18 * g, 0, 0, bas=True)
    return m.rendre(1.8, 3500)


def bombe_metal_n(k):
    """Une plaque qui plie : un gong et une tôle très ralentis, dont la hauteur dérive comme si ça allait lâcher."""
    def f(rng):
        d = 1.8
        m = _m(d + 0.3, rng)
        n = int(d * SR)
        s = np.arange(n) / SR
        base = pris("gong" if k % 2 else "tole", 0.2 + 0.05 * k, 6000)
        base = np.pad(base, (0, max(0, 2 * n - len(base))))
        allure = 1 + (0.45 if k % 2 else -0.3) * (s / d) ** 1.6 + 0.05 * np.sin(2 * np.pi * (2.1 + k) * s)
        x = np.interp(np.cumsum(allure), np.arange(len(base)), base)
        x /= np.max(np.abs(x))
        m.add(rugueux(x, 38 + 9 * k, 0.6) * _bords(n, 0.05, 0.6), 0, 0.9, -0.3 + 0.3 * k, 0.45)
        # Le frottement : un grincement étroit qui saute d’une fréquence à l’autre.
        pas = np.repeat(rng.uniform(420, 1250, 40), int(np.ceil(n / 40)))[:n] * allure
        ph = 2 * np.pi * np.cumsum(filtre(pas, haut=18)) / SR
        cri = np.tanh(3 * (np.sin(ph) + 0.5 * np.sin(2.02 * ph) + 0.4 * np.sin(3.05 * ph)))
        grain = np.clip(filtre(rng.standard_normal(n), haut=24) * 9, 0, 1)
        m.add(rugueux(filtre(cri, bas=350, haut=4200), 58, 0.7) * grain * _bords(n, 0.1, 0.5), 0, 0.3, 0.3 - 0.3 * k, 0.4)
        return m.rendre(1.6)
    return f


def bombe_fissure_n(k):
    """La bombe se fend : un éclat de verre et de roche, sec, avec un petit grave dessous."""
    def f(rng):
        m = _m(1.0, rng)
        m.add(pris(f"verre_{k + 1}", 0.72 - 0.08 * k, 8500), 0, 0.8, -0.25 + 0.25 * k, 0.25)
        m.add(pris("roche", 0.7 - 0.06 * k, 7000), 0.004, 0.75, 0.2 - 0.2 * k, 0.2)
        n = int(0.3 * SR)
        m.add(np.sin(2 * np.pi * np.cumsum(glisse(190, 70, 0.3, 0.4)) / SR) * exp_dec(n, 0.07), 0, 0.6, 0, 0, bas=True)
        return m.rendre(0.6)
    return f


def bombe_arc_n(k):
    """Un arc électrique : du 100 Hz écorché, coupé au hasard. Joué avec chaque panne d’image."""
    def f(rng):
        d = (0.3, 0.5, 0.22)[k]
        n = int(d * SR)
        t = np.arange(n) / SR
        dents = 2 * ((t * 100) % 1) - 1
        x = np.tanh(3.5 * (dents + 0.6 * np.sin(2 * np.pi * 300 * t)))
        x = 1.1 * filtre(x, bas=90, haut=4200) + 0.8 * filtre(rng.standard_normal(n), bas=1800, haut=6200)
        coupures = np.repeat(rng.random(int(np.ceil(d / 0.008))) > 0.42, int(0.008 * SR) + 1)[:n].astype(float)
        m = _m(d + 0.12, rng)
        m.add(rugueux(x, 100, 0.7) * filtre(coupures, haut=900) * _bords(n, 0.004, 0.03), 0, 0.7, 0, 0.12)
        return m.rendre(0.35)
    return f


def bombe_coupure(rng):
    """Le courant lâche : le disjoncteur claque, tout ce qui tournait s’affaisse, une ampoule éclate."""
    d = 2.3
    m = _m(d, rng)
    m.add(pris("porte", 0.8), 0, 0.9, 0, 0.35)
    m.add(pris("choc_metal", 0.7), 0.02, 0.6, 0.2, 0.3)
    n = int(1.7 * SR)
    ph = 2 * np.pi * np.cumsum(glisse(330, 32, 1.7, 0.75)) / SR
    x = np.tanh(2 * sum(np.sin(h * ph) / h for h in range(1, 9)))
    m.add(filtre(x, bas=60, haut=2200) * _bords(n, 0.01, 0.9), 0.06, 0.55, 0, 0.25)
    m.add(pris("verre_2", 0.95, 8500), 0.1, 0.4, -0.5, 0.35)
    return m.rendre(1.3)


def bombe_sirene(rng):
    """La sirène à manivelle, hachée comme une alarme : elle monte, hésite, redescend. Rejouée à la suite, sans raccord."""
    d = 4.4
    n = int(d * SR)
    u = np.arange(n) / n
    f = 270 + 420 * np.sin(np.pi * u) ** 0.75
    f *= 1 + 0.011 * np.sin(2 * np.pi * 5.3 * u * d) + 0.006 * np.sin(2 * np.pi * 1.7 * u * d)
    m = _m(d, rng)
    env = np.minimum(1, u / 0.12) * np.minimum(1, (1 - u) / 0.16)
    for ecart, pan in ((1.0, -0.35), (1.012, 0.35), (1.414, 0)):
        ph = 2 * np.pi * np.cumsum(f * ecart) / SR
        x = sum(np.sin(k * ph) / k ** 1.1 for k in range(1, 11))
        m.add(rugueux(filtre(x, bas=220, haut=3400), 62, 0.6) * env, 0, 0.4 if ecart < 1.4 else 0.22, pan, 0.35)
    return m.rendre(1.3)


def bombe_alarme(rng):
    """L’alarme d’évacuation, à partir de la panique : trois coups qui montent, hachés à 75 Hz. Impossible à ignorer."""
    m = _m(1.05, rng)
    for i, f in enumerate((740, 880, 1047)):
        n = int(0.25 * SR)
        t = np.arange(n) / SR
        ph = 2 * np.pi * f * (t + 0.03 * t ** 2)
        x = np.tanh(2.4 * (np.sin(ph) + 0.6 * np.sin(1.414 * ph) + 0.35 * np.sin(3 * ph)))
        m.add(filtre(rugueux(x, 75, 0.9), bas=320, haut=5200) * _bords(n, 0.004, 0.02), i * 0.31, 0.6, (-0.4, 0, 0.4)[i], 0.15)
    return m.rendre(0.4)


def bombe_explosion(rng):
    """L’explosion : la déflagration, un coup de tambour géant, un vrai tonnerre, la ferraille, puis les gravats et le verre."""
    d = 6.4
    m = _m(d, rng)
    n = int(3.2 * SR)
    ph = 2 * np.pi * np.cumsum(glisse(185, 27, 3.2, 0.3)) / SR
    m.add(np.tanh(3.4 * np.sin(ph)) * exp_dec(n, 0.95), 0, 1.0, 0, 0, bas=True)
    m.add(np.tanh(2.2 * np.sin(2 * ph)) * exp_dec(n, 0.6), 0, 0.5, 0, 0.1)
    m.add(np.tanh(3 * pris("ferraille", 0.6)), 0, 0.95, -0.15, 0.3)
    m.add(np.tanh(2 * pris("ferraille", 0.42)), 0.05, 0.6, 0.35, 0.3)
    m.add(np.tanh(2.2 * pris("tonnerre", 0.8)), 0.02, 0.75, 0.2, 0.25)
    m.add(bruit_balaye(rng, 0.8, 4200, 260, 1.2, np.exp(-np.arange(int(0.8 * SR)) / SR / 0.2)), 0, 0.85, 0, 0.35)
    s = np.arange(int(5.9 * SR)) / SR
    for pan in (-0.6, 0.6):
        r = filtre(rng.standard_normal(len(s)), bas=45, haut=700)
        r /= np.max(np.abs(r))
        m.add(r * np.exp(-s / 1.7) * (1 + 0.35 * np.sin(2 * np.pi * 3.1 * s + pan * 3)) * np.minimum(1, s / 0.01), 0, 0.85, pan, 0.15)
    for t, nom, v, g, pan in ((0.55, "verre_1", 0.8, 0.45, -0.7), (0.9, "verre_3", 0.7, 0.4, 0.6), (1.3, "tole", 0.6, 0.35, -0.5), (1.9, "roche", 0.6, 0.3, 0.4), (2.7, "verre_2", 0.75, 0.22, 0.75)):
        m.add(pris(nom, v, 7500), t, g, pan, 0.4)
    t = 0.9
    while t < 5.4:
        m.add(tic_bois(rng, rng.choice([420, 560, 700, 900, 1200]), 0.08), t, 0.32 * (1 - t / 6.4), rng.uniform(-0.8, 0.8), 0.25)
        t += rng.exponential(0.1 + 0.05 * t)
    return m.rendre(2.0, 3000)


def bombe_acouphene(rng):
    """Après l’explosion : les oreilles sifflent, et le monde revient de loin, étouffé."""
    d = 3.0
    n = int(d * SR)
    s = np.arange(n) / SR
    m = _m(d, rng)
    env = np.minimum(1, s / 0.25) * (1 - s / d) ** 1.3
    for f, g, pan in ((3520, 1.0, -0.3), (3533, 0.8, 0.3), (5280, 0.25, 0)):
        m.add(np.sin(2 * np.pi * f * s) * env, 0, 0.22 * g, pan, 0.05)
    m.add(filtre(rng.standard_normal(n), bas=45, haut=180) * env, 0, 5.0, 0, 0.1)
    return m.rendre(0.8)
