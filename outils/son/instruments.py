"""Instruments des musiques de Blink Party (numpy seulement, aucun échantillon).

Chaque note est unique : la force du coup change le timbre (pas seulement le volume), l’accordage et l’endroit
de la frappe varient un peu, et chaque attaque a son bruit (maillet, doigt, archet, souffle).
Une fonction renvoie un signal mono `(n,)` ou stéréo `(2, n)` ; `vel` va de 0 à 1.
"""
from __future__ import annotations

import numpy as np

from synth import SR, filtre, relache

TAILLE = 4096
PLAFOND = 13500.0  # aucun partiel au-dessus : pas de repliement


# ------------------------------------------------------------------ outils
def _t(d: float) -> np.ndarray:
    return np.arange(max(1, int(d * SR))) / SR


def table(amplitudes, rng=None) -> np.ndarray:
    """Une période d’onde à partir de ses harmoniques. Avec `rng`, phases au hasard (son d’ensemble, moins pointu)."""
    X = np.zeros(TAILLE // 2 + 1, complex)
    k = np.arange(1, len(amplitudes) + 1)
    ph = rng.random(len(k)) * 2 * np.pi if rng is not None else np.zeros(len(k))
    X[k] = -0.5j * TAILLE * np.asarray(amplitudes) * np.exp(1j * ph)
    y = np.fft.irfft(X, TAILLE)
    return np.append(y, y[0])


def lire(tab: np.ndarray, tours: np.ndarray) -> np.ndarray:
    """Lit la table à la phase `tours` (en périodes), avec interpolation."""
    p = np.mod(tours, 1.0) * TAILLE
    i = p.astype(np.int64)
    r = p - i
    return tab[i] * (1 - r) + tab[np.minimum(i + 1, TAILLE)] * r


def longueur_fft(n: int) -> int:
    """Longueur juste au-dessus de n que la transformée rapide aime (2, 3 et 5 seulement)."""
    mieux = 1 << int(np.ceil(np.log2(max(n, 2))))
    for a in (3, 5, 9, 15, 25, 27, 45, 75, 81, 125):
        m = a << max(0, int(np.ceil(np.log2(n / a))))
        if n <= m < mieux:
            mieux = m
    return mieux


def eq(x, cloches=(), bas=None, haut=None):
    """Égaliseur à phase nulle : cloches (fréquence, gain en dB, largeur en octaves), coupe-bas et coupe-haut."""
    n0 = x.shape[-1]
    n = longueur_fft(n0 + 256)
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1.0)
    g = np.ones_like(f)
    for fc, db, larg in cloches:
        g *= 10 ** (db / 20 * np.exp(-0.5 * (np.log2(f / fc) / larg) ** 2))
    if bas:
        r = (f / bas) ** 4
        g *= np.sqrt(r / (1 + r))
    if haut:
        g *= 1 / np.sqrt(1 + (f / haut) ** 4)
    return np.fft.irfft(np.fft.rfft(x, n, axis=-1) * g, n, axis=-1)[..., :n0]


def bruit(rng, n: int, bas: float, haut: float) -> np.ndarray:
    x = filtre(rng.standard_normal(longueur_fft(n + 64)), bas=bas, haut=haut)[:n]
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def lent(rng, n: int, hz: float) -> np.ndarray:
    """Dérive lente aléatoire (moyenne nulle, écart type 1), pour que rien ne reste parfaitement stable."""
    k = max(4, int(n / SR * hz) + 4)
    return np.interp(np.linspace(0, k - 1, n), np.arange(k), rng.standard_normal(k))


def pan(x, p: float) -> np.ndarray:
    """Place un son mono : volume constant et minuscule retard sur l’oreille opposée."""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    g, d = np.cos(a) * x, np.sin(a) * x
    r = int(abs(p) * 0.00028 * SR)
    if r:
        if p > 0:
            g = np.concatenate([np.zeros(r), g[:-r]])
        else:
            d = np.concatenate([np.zeros(r), d[:-r]])
    return np.stack([g, d])


# ------------------------------------------------------------ lames et cloches
def _modes(f, d, modes, rng, desaccord=0.0006):
    """Somme de modes amortis (rapport, amplitude, amortissement) ; chaque mode est double, il bat doucement."""
    t = _t(d)
    x = np.zeros(len(t))
    for r, a, tau in modes:
        fr_ = f * r * (1 + rng.normal(0, 0.0004))
        if fr_ > PLAFOND or a < 1e-4:
            continue
        ec = fr_ * desaccord * rng.uniform(0.5, 1.4)
        p = rng.random() * 0.3
        x += a * np.exp(-t / tau) * (0.62 * np.sin(2 * np.pi * (fr_ * t + p)) + 0.38 * np.sin(2 * np.pi * ((fr_ + ec) * t + p)))
    return x


def marimba(f, d, vel, rng, dur=0.5):
    """Lames de bois et tubes : `dur` est la dureté du maillet. Plus on frappe fort, plus le bois sonne clair."""
    tau = float(np.clip(0.42 * (330 / f) ** 0.55, 0.10, 0.8))
    d = min(d + 0.35, tau * 6 + 0.1)
    br = (0.35 + 0.65 * vel) * (0.6 + 0.8 * dur)
    pos = rng.uniform(0.75, 1.25)
    x = _modes(f, d, [(1.0, 1.0, tau), (3.98, 0.26 * br * pos, tau * 0.30), (9.95, 0.13 * br ** 1.6 / pos, tau * 0.10),
                      (17.9, 0.05 * br ** 2, tau * 0.05)], rng)
    t = _t(d)[: len(x)]
    x *= (1 - 0.30 * np.exp(-t / 0.014)) * np.minimum(1, t / (0.0009 + 0.0016 * (1 - vel)))
    k = min(len(x), int(0.03 * SR))
    tk = np.arange(k) / SR
    x[:k] += 0.16 * br * bruit(rng, k, 500, 3200) * np.exp(-tk / 0.0035)
    x[:k] += 0.10 * bruit(rng, k, 110, 420) * np.exp(-tk / 0.009)
    return relache(x, 0.03) * vel ** 1.2


def vibraphone(f, d, vel, rng):
    """Lames de métal, moteur lent : pour doubler la mélodie et tenir les notes longues."""
    tau = float(np.clip(1.5 * (440 / f) ** 0.5, 0.35, 2.2))
    d = d + 0.7
    x = _modes(f, d, [(1.0, 1.0, tau), (4.0, 0.20 * (0.3 + vel), tau * 0.35), (10.0, 0.07 * vel ** 1.5, tau * 0.12)], rng, 0.0004)
    t = _t(d)[: len(x)]
    trem = 1 - 0.22 * (0.5 + 0.5 * np.sin(2 * np.pi * (4.7 * t + rng.random())))
    fin = np.minimum(1, np.maximum(0, (d - t) / 0.55)) ** 1.5
    return x * trem * fin * np.minimum(1, t / 0.0025) * vel ** 1.1


def celesta(f, d, vel, rng, tau=0.55):
    """Petites cloches douces et boîte à musique : les étoiles du ciel."""
    tau = tau * float(np.clip((1000 / f) ** 0.4, 0.5, 1.6))
    d = min(d + 0.4, tau * 6)
    x = _modes(f, d, [(1.0, 1.0, tau), (2.0, 0.22, tau * 0.7), (2.77, 0.13 * (0.4 + vel), tau * 0.35),
                      (5.42, 0.09 * vel, tau * 0.16), (8.9, 0.04 * vel, tau * 0.08)], rng, 0.0009)
    k = min(len(x), int(0.006 * SR))
    x[:k] += 0.05 * vel * bruit(rng, k, 3000, 9000) * np.hanning(2 * k)[k:]
    return relache(x * np.minimum(1, _t(d)[: len(x)] / 0.0012), 0.05) * vel


def kalimba(f, d, vel, rng):
    """Lamelle pincée au pouce sur une caisse de bois, avec un léger grésillement."""
    tau = float(np.clip(0.50 * (440 / f) ** 0.4, 0.15, 0.8))
    d = min(d + 0.4, tau * 6)
    x = _modes(f, d, [(1.0, 1.0, tau), (2.0, 0.10, tau * 0.6), (5.95, 0.22 * (0.3 + vel), tau * 0.16),
                      (13.2, 0.07 * vel, tau * 0.06)], rng, 0.0011)
    t = _t(d)[: len(x)]
    x += 0.05 * vel * np.tanh(6 * x) * np.exp(-t / 0.09)
    k = min(len(x), int(0.02 * SR))
    x[:k] += 0.22 * bruit(rng, k, 160, 900) * np.exp(-np.arange(k) / SR / 0.006)
    return relache(x * np.minimum(1, t / 0.0015), 0.03) * vel ** 1.1


# --------------------------------------------------------------- claviers
def piano_electrique(f, d, vel, rng, rel=0.18):
    """Lame et micro : le micro déforme l’onde d’autant plus que la note est forte, puis le son s’adoucit en s’éteignant."""
    dt = d + rel
    t = _t(dt)
    f = f * (1 + rng.normal(0, 0.0007))
    tau = float(np.clip(1.7 * (220 / f) ** 0.45, 0.5, 2.6))
    lame = np.exp(-t / tau) * np.sin(2 * np.pi * f * t) * (0.55 + 0.6 * vel)
    ecart = 0.28 + rng.normal(0, 0.03)
    g = 1.25
    x = (np.tanh(g * (lame + ecart)) - np.tanh(g * ecart)) / g
    x += 0.10 * vel ** 1.4 * np.exp(-t / 0.35) * np.sin(2 * np.pi * 2 * f * t + 0.4)
    for r, a, k in ((6.27, 0.16, 0.055), (17.5, 0.05, 0.018)):  # tintement de la lame
        if f * r < PLAFOND:
            x += a * vel ** 1.6 * np.exp(-t / k) * np.sin(2 * np.pi * f * r * t)
    k = min(len(x), int(0.02 * SR))
    x[:k] += 0.05 * (0.4 + vel) * bruit(rng, k, 200, 1800) * np.exp(-np.arange(k) / SR / 0.005)
    env = np.minimum(1, t / 0.0022) * np.where(t < d, 1.0, np.exp(-(t - d) / (rel / 4)))
    return relache(x * env, 0.02) * vel ** 0.9


def accordeon(f, d, vel, rng, att=0.05, rel=0.09):
    """Trois anches légèrement désaccordées (musette douce) et un soufflet qui respire."""
    t = _t(d + rel)
    amp = [1.0, .62, .55, .34, .30, .20, .17, .11, .09, .06, .05, .03]
    tab = table([a for k, a in enumerate(amp, 1) if k * f < 6500], rng)
    souffle = 1 + 0.07 * lent(rng, len(t), 1.5) + 0.06 * np.sin(2 * np.pi * 5.1 * t + rng.random() * 6)
    x = np.zeros((2, len(t)))
    for ec, p in ((-7.5, -0.7), (0.0, 0.0), (8.5, 0.7)):
        fq = f * 2 ** ((ec + rng.normal(0, 0.6)) / 1200)
        x += pan(lire(tab, fq * t + rng.random()), p) / 3
    env = np.minimum(1, t / att) ** 0.8 * np.minimum(1, np.maximum(0, (d + rel - t) / rel))
    return x * env * souffle * vel


# ----------------------------------------------------------------- cordes
_CAISSE_ARCHET = ((280, 3.5, 0.35), (460, 3.0, 0.3), (1100, 2.5, 0.5), (2700, 3.0, 0.6))


def cordes(f, d, vel, rng, att=0.35, rel=0.5, voix=4, clair=0.5):
    """Petit pupitre à l’archet : chaque musicien a son accordage, son vibrato, son retard et sa place."""
    dt = d + rel
    n = int(dt * SR)
    t = np.arange(n) / SR
    k = np.arange(1, 33)
    k = k[k * f < 9000]
    sourd, vif = 1 / k ** 1.9, 1 / k ** (1.35 - 0.25 * clair)
    env = np.sin(np.minimum(1, t / att) * np.pi / 2) ** 1.6
    env *= np.cos(np.clip((t - d) / rel, 0, 1) * np.pi / 2) ** 2
    x = np.zeros((2, n))
    for v in range(voix):
        a, b = table(sourd, rng), table(vif, rng)
        ec = rng.normal(0, 4.5) / 1200
        vib = rng.uniform(4.8, 6.0)
        prof = 7.0 / 1200 * np.minimum(1, t / 0.6)
        cents = ec + prof * np.sin(2 * np.pi * vib * t + rng.random() * 6) * (1 + 0.3 * lent(rng, n, 1.2)) + 1.5 / 1200 * lent(rng, n, 0.9)
        ph = np.cumsum(f * 2 ** cents) / SR + rng.random()
        br = np.clip(env * (0.25 + 0.75 * vel) * (0.85 + 0.15 * lent(rng, n, 0.8)), 0, 1)
        s = lire(a, ph) * (1 - br) + lire(b, ph) * br
        r = int(rng.uniform(0, 0.035) * SR)
        s = np.concatenate([np.zeros(r), s[: n - r]]) if r else s
        x += pan(s, -0.85 + 1.7 * v / max(voix - 1, 1)) / voix
    x += 0.012 * vel * np.stack([bruit(rng, n, 1500, 6000), bruit(rng, n, 1500, 6000)])
    return eq(x * env, _CAISSE_ARCHET, bas=90) * vel


def pizz(f, d, vel, rng):
    """Cordes pincées en petit pupitre, étouffées."""
    x = corde_pincee(f, 0.5, vel, rng, t60=0.45 * float(np.clip((220 / f) ** 0.4, 0.5, 1.6)), clair=0.30, position=0.28)
    y = corde_pincee(f * 2 ** (rng.normal(0, 5) / 1200), 0.5, vel, rng, t60=0.4, clair=0.25, position=0.22)
    r = int(rng.uniform(0.004, 0.012) * SR)
    x[r:] += 0.7 * y[: len(x) - r]
    return eq(x, ((300, 4, 0.5), (700, 2, 0.5)), bas=90, haut=4500)


def corde_pincee(f, d, vel, rng, t60=2.2, clair=0.5, position=0.18):
    """Corde vibrante (Karplus et Strong) : un bruit de doigt qui tourne dans la corde et perd ses aigus à chaque tour."""
    s = 0.5 * (1 - 0.75 * clair)
    n_ = max(8, int(SR / f - s))
    exc = rng.standard_normal(n_)
    coupe = 1200 + 5200 * clair * (0.35 + 0.65 * vel)
    X = np.fft.rfft(exc)
    fq = np.fft.rfftfreq(n_, 1 / SR)
    X *= 1 / np.sqrt(1 + (fq / coupe) ** 4)
    X *= np.abs(np.sin(np.pi * np.maximum(fq / f, 1e-3) * position)) + 0.08
    X[0] = 0
    exc = np.fft.irfft(X, n_)
    exc /= np.abs(exc).max() + 1e-9
    nb = int(d * f) + 3
    g = 10 ** (-3 / (t60 * f))
    y = np.empty((nb, n_))
    y[0] = exc
    avant = 0.0
    for k in range(1, nb):
        p = y[k - 1]
        q = np.empty(n_)
        q[1:] = p[:-1]
        q[0] = avant
        avant = p[-1]
        y[k] = g * ((1 - s) * p + s * q)
    y = y.ravel()
    ratio = f * (n_ + s) / SR
    m = min(int(d * SR), int((len(y) - 2) / ratio))
    x = np.interp(np.arange(m) * ratio, np.arange(len(y)), y)
    return relache(x * np.minimum(1, np.arange(m) / (0.0012 * SR)), 0.04) * vel


_CAISSE_GUITARE = ((105, 4.0, 0.25), (210, 4.5, 0.3), (430, 2.0, 0.35), (2400, 2.0, 0.7))


def guitare(f, d, vel, rng):
    """Guitare à cordes nylon, jouée aux doigts."""
    x = corde_pincee(f, d + 0.12, vel, rng, t60=2.6 * float(np.clip((200 / f) ** 0.4, 0.4, 1.4)), clair=0.52, position=0.2)
    k = min(len(x), int(0.012 * SR))
    x[:k] += 0.05 * vel * bruit(rng, k, 800, 5000) * np.exp(-np.arange(k) / SR / 0.003)
    return eq(relache(x, 0.10), _CAISSE_GUITARE, bas=80, haut=7500)


def ukulele(f, d, vel, rng):
    x = corde_pincee(f, d + 0.06, vel, rng, t60=0.9 * float(np.clip((400 / f) ** 0.4, 0.4, 1.4)), clair=0.62, position=0.24)
    return eq(relache(x, 0.05), ((330, 4.5, 0.35), (700, 2.5, 0.4), (2600, 2.0, 0.6)), bas=170, haut=8000)


# ------------------------------------------------------------------ basse
def basse(f, d, vel, rng, clair=0.45):
    """Basse électrique au doigt. Ses harmoniques (130 à 600 Hz) la font entendre sur des petits haut-parleurs de télé."""
    rel = 0.07
    t = _t(d + rel)
    fq = f * (1 + rng.normal(0, 0.0005)) * 2 ** (18 / 1200 * np.exp(-t / 0.022))
    ph = np.cumsum(fq) / SR
    x = np.zeros(len(t))
    pos = 0.21 + rng.normal(0, 0.012)
    for k in range(1, 15):
        a = np.abs(np.sin(np.pi * k * pos)) / k ** (1.35 - 0.35 * clair * vel) * np.exp(-(k - 1) * 0.10 * (1.4 - vel))
        x += a * np.sin(2 * np.pi * k * ph * (1 + 0.00006 * k * k)) * np.exp(-t / (1.25 / (1 + 0.42 * (k - 1))))
    x = np.tanh(1.7 * x) / 1.25 + 0.15 * x
    k = min(len(x), int(0.02 * SR))
    x[:k] += 0.06 * vel * bruit(rng, k, 300, 2500) * np.exp(-np.arange(k) / SR / 0.004)
    env = np.minimum(1, t / 0.004) * np.where(t < d, 1.0, np.exp(-(t - d) / 0.018))
    return relache(x * env, 0.01) * vel ** 0.8


# ------------------------------------------------------- vents et voix liées
def _phrase(notes, att, rel, glisse, rng, vib_hz, vib_cents, retard_vib):
    """Courbes de hauteur et de volume d’une phrase jouée d’un seul souffle : notes = [(t, f, durée, force)]."""
    fin = max(t + d for t, _, d, _ in notes) + rel
    n = int(fin * SR)
    t = np.arange(n) / SR
    pt, ph, at, av, vt, vv = [0.0], [np.log2(notes[0][1])], [0.0], [0.0], [0.0], [0.0]
    for i, (t0, f, d, v) in enumerate(notes):
        lf = np.log2(f)
        lie = i > 0 and t0 - (notes[i - 1][0] + notes[i - 1][2]) < 0.06
        for u in np.linspace(0, 1, 6):
            pt.append(t0 + (u * glisse if lie else (u - 1) * 0.001))
            dep = np.log2(notes[i - 1][1]) if lie else lf - 0.35 / 12
            ph.append(dep + (lf - dep) * (3 * u * u - 2 * u ** 3))
        if not lie:
            pt.append(t0 + 0.05)
            ph.append(lf)
            at += [t0, t0 + att]
            av += [0.0, v]
        else:
            at += [t0 + 0.004, t0 + 0.05]
            av += [0.62 * v, v]
        pt.append(t0 + d)
        ph.append(lf)
        suite = i + 1 < len(notes) and notes[i + 1][0] - (t0 + d) < 0.06
        at += [t0 + d * 0.6, t0 + d - 0.01]
        av += [v * 0.92, v * 0.80]
        if not suite:
            at.append(t0 + d + rel * 0.9)
            av.append(0.0)
        vt += [t0 + 0.02, t0 + retard_vib, t0 + max(retard_vib + 0.25, d)]
        vv += [0.0, 0.05, 1.0]

    def courbe(xs, ys):
        o = np.argsort(xs, kind="stable")
        return np.interp(t, np.array(xs)[o], np.array(ys)[o])
    h = courbe(pt, ph)
    vib = courbe(vt, vv)
    h += vib_cents / 1200 * vib * np.sin(2 * np.pi * vib_hz * t * (1 + 0.02 * lent(rng, n, 0.7)) + rng.random()) + 2.0 / 1200 * lent(rng, n, 2.0)
    env = courbe(at, av)
    env *= 1 + 0.06 * vib * np.sin(2 * np.pi * vib_hz * t + 0.8) + 0.03 * lent(rng, n, 5)
    return t, np.cumsum(2 ** h) / SR, np.maximum(env, 0)


def flute(notes, rng):
    """Flûte en bois : phrase liée, vibrato qui s’installe, souffle accordé à la note et petit « tch » d’attaque."""
    t, ph, env = _phrase(notes, 0.055, 0.12, 0.045, rng, 5.1, 14, 0.24)
    fm = max(f for _, f, _, _ in notes)
    lim = lambda a: [v for k, v in enumerate(a, 1) if k * fm < 9000]
    doux, vif = table(lim([1, .16, .10, .02, .01])), table(lim([1, .46, .30, .12, .08, .04, .02]))
    br = np.clip(env, 0, 1) ** 1.3
    x = (lire(doux, ph) * (1 - br) + lire(vif, ph) * br) * env
    b = bruit(rng, len(t), 30, 160)  # souffle étroit autour de la note
    x += 0.055 * env * b * np.sin(2 * np.pi * ph) + 0.030 * env * b[::-1] * np.sin(4 * np.pi * ph)
    x += 0.013 * env * bruit(rng, len(t), 1800, 7000)
    for t0, _, _, v in notes:
        i, k = int(t0 * SR), int(0.045 * SR)
        k = min(k, len(x) - i)
        x[i:i + k] += 0.045 * v * bruit(rng, k, 1500, 6000) * np.hanning(k)
    return x


def siffleur(notes, rng):
    """Quelqu’un qui sifflote : presque un sinus, avec glissades, vibrato et air."""
    t, ph, env = _phrase(notes, 0.045, 0.10, 0.07, rng, 5.6, 20, 0.20)
    x = env * (np.sin(2 * np.pi * ph) + 0.05 * np.sin(4 * np.pi * ph) + 0.02 * np.sin(6 * np.pi * ph))
    b = bruit(rng, len(t), 20, 220)
    return x + 0.10 * env * b * np.sin(2 * np.pi * ph) + 0.012 * env * bruit(rng, len(t), 2500, 7000)


def violons(notes, rng, voix=4):
    """Ligne de violons à l’unisson, liée : pour les contrechants."""
    n = None
    for v in range(voix):
        t, ph, env = _phrase([(a + (rng.uniform(0, 0.02) if a > 0 else 0), f, d, w) for a, f, d, w in notes],
                             0.13, 0.28, 0.06, rng, rng.uniform(4.9, 5.9), 12, 0.18)
        if n is None:
            n = len(t) + 2000
            x = np.zeros((2, n))
        fm = max(f for _, f, _, _ in notes)
        k = np.arange(1, 28)
        k = k[k * fm < 9000]
        a, b = table(1 / k ** 1.8, rng), table(1 / k ** 1.15, rng)
        br = np.clip(env * 1.1, 0, 1)
        ph = ph * 2 ** (rng.normal(0, 4) / 1200) + rng.random()
        s = (lire(a, ph) * (1 - br) + lire(b, ph) * br) * env
        x[:, : len(s)] += pan(s, -0.6 + 1.2 * v / max(voix - 1, 1)) / voix
    return eq(x, _CAISSE_ARCHET, bas=150)


def cor(f, d, vel, rng, att=0.07, rel=0.25, voix=3):
    """Cors et trombones doux en petit groupe : le son s’ouvre avec la force, sans jamais claironner."""
    dt = d + rel
    t = _t(dt)
    n = len(t)
    k = np.arange(1, 17)
    k = k[k * f < 5500]
    forme = np.exp(-((np.log2(k * f / 480)) ** 2) / 3.2)
    a, b = table(forme / k ** 1.4), table(forme / k ** 0.55)
    env = np.minimum(1, t / att) ** 1.5 * (0.86 + 0.14 * np.exp(-t / 0.18)) * np.minimum(1, np.maximum(0, (dt - t) / rel)) ** 1.3
    x = np.zeros((2, n))
    for v in range(voix):
        c = rng.normal(0, 4) / 1200 - 25 / 1200 * np.exp(-t / 0.03) + 3 / 1200 * np.sin(2 * np.pi * rng.uniform(4.6, 5.4) * t + v) * np.minimum(1, t / 0.7)
        ph = np.cumsum(f * 2 ** c) / SR + rng.random()
        br = np.clip(env * (0.15 + 0.75 * vel), 0, 1)
        x += pan(lire(a, ph) * (1 - br) + lire(b, ph) * br, (-0.5, 0.5, 0.0)[v % 3]) / voix
    return x * env * vel


def verre(f, d, vel, rng, att=0.5, rel=1.0):
    """Nappe de verre frotté : presque pure, qui tourne lentement de gauche à droite."""
    t = _t(d + rel)
    x = np.zeros((2, len(t)))
    for h, a in ((1, 1.0), (2, 0.16), (3, 0.10), (5, 0.03)):
        if f * h > 9000:
            continue
        for ec in (-3.0, 3.5):
            s = a * np.sin(2 * np.pi * (f * h * 2 ** (ec / 1200)) * t + rng.random() * 6)
            x += pan(s * (1 + 0.25 * lent(rng, len(t), 0.8)), np.sign(ec) * 0.8) / 2
    env = np.sin(np.minimum(1, t / att) * np.pi / 2) ** 2 * np.cos(np.clip((t - d) / rel, 0, 1) * np.pi / 2) ** 2
    return x * env * vel
