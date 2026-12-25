"""Briques de synthèse de Blink Party (numpy seulement).

Identité sonore « Ciel de poche » : tonalité de do majeur (couleur lydienne,
avec un fa dièse rare), timbres de marimba, de cloches douces, de piano
électrique à dents (FM), de nappes chaudes et de basse ronde.
"""
from __future__ import annotations

import numpy as np

SR = 48000

# réglage de réverbération par catégorie (posé par generer.rendre)
REV = {"t60": 1.0, "wet": 1.0}
_NOMS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def note(nom: str) -> int:
    """« C#5 » -> numéro MIDI."""
    alt, i = 0, 1
    if nom[1] in "#b":
        alt = 1 if nom[1] == "#" else -1
        i = 2
    return 12 * (int(nom[i:]) + 1) + _NOMS[nom[0]] + alt


def fr(nom: str) -> float:
    return 440.0 * 2 ** ((note(nom) - 69) / 12)


def demi_tons(f: float, n: float) -> float:
    return f * 2 ** (n / 12)


def tt(d: float) -> np.ndarray:
    return np.arange(int(round(d * SR))) / SR


# ---------------------------------------------------------------- filtres
def filtre(x, bas=None, haut=None):
    """Filtre FFT à phase nulle (pentes de 12 dB par octave).
    `bas` coupe sous la fréquence (passe-haut), `haut` coupe au-dessus."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if haut:
        g *= 1 / np.sqrt(1 + (f / haut) ** 4)
    if bas:
        r = (f / bas) ** 4
        g *= np.sqrt(r / (1 + r))
    return np.fft.irfft(X * g, n)


def bruit_balaye(rng, d, f0, f1, largeur=0.5, env=None):
    """Bruit dont la bande (en log-fréquence) glisse de f0 à f1."""
    n = int(d * SR)
    bloc, hop = 2048, 1024
    out = np.zeros(n + bloc)
    fq = np.fft.rfftfreq(bloc, 1 / SR)[1:]
    fen = np.hanning(bloc)
    for s in range(0, n, hop):
        c = f0 * (f1 / f0) ** (s / max(n, 1))
        g = np.exp(-0.5 * (np.log2(fq / c) / largeur) ** 2)
        sp = np.zeros(bloc // 2 + 1, complex)
        sp[1:] = g * np.exp(2j * np.pi * rng.random(len(g)))
        out[s:s + bloc] += np.fft.irfft(sp, bloc) * fen
    out = out[:n]
    out /= np.max(np.abs(out)) + 1e-9
    return out * (env if env is not None else 1.0)


# ------------------------------------------------------------- enveloppes
def attaque(n, a):
    t = np.arange(n) / SR
    return np.minimum(1.0, t / max(a, 1e-4))


def exp_dec(n, tau):
    return np.exp(-np.arange(n) / SR / tau)


def relache(x, r=0.03):
    k = min(len(x), int(r * SR))
    if k:
        x = x.copy()
        x[-k:] *= np.linspace(1, 0, k) ** 2
    return x


def phase(freq, n, bend=0.0, tau_bend=0.03):
    """Phase d’un oscillateur de fréquence `freq`, avec glissé initial (demi-tons)."""
    t = np.arange(n) / SR
    f = freq * 2 ** (bend / 12 * np.exp(-t / tau_bend)) if bend else np.full(n, freq)
    return 2 * np.pi * np.cumsum(f) / SR


# --------------------------------------------------------------- voix
def _hasard(rng, f):
    """Générateur du son en cours, ou un générateur fixe par hauteur (deux rendus restent identiques)."""
    return rng if rng is not None else np.random.default_rng(int(f * 100))


def _modes(ph, f, n, modes, tau, h, battement=0.0009):
    """Partiels amortis (rapport, amplitude, part de `tau`). Chacun est double et bat doucement, comme un vrai corps sonore."""
    t = np.arange(n) / SR
    x = np.zeros(n)
    for r, a, k in modes:
        if f * r > 15000:
            continue
        e = np.exp(-t / (tau * k))
        ec = 2 * np.pi * f * r * battement * h.uniform(0.6, 1.4)
        x += a * e * (0.64 * np.sin(ph * r) + 0.36 * np.sin(ph * r + ec * t + 0.5))
    return x


def marimba(f, d=0.5, vel=1.0, bend=0.0, tau=0.22, rng=None):
    n = int(d * SR)
    h = _hasard(rng, f)
    pos = h.uniform(0.8, 1.2)  # endroit de la frappe sur la lame
    x = _modes(phase(f, n, bend), f, n, ((1.0, 1.0, 1.0), (3.98, 0.30 * pos, 0.30), (9.9, 0.12 / pos, 0.10), (17.8, 0.04, 0.05)), tau, h)
    t = np.arange(n) / SR
    x *= attaque(n, 0.0014) * (1 - 0.25 * np.exp(-t / 0.012))
    for bas, haut, duree, g in ((1500, 5200, 0.004, 0.22), (130, 480, 0.012, 0.16)):  # maillet : le bois, puis le creux du tube
        c = filtre(h.standard_normal(max(64, int(duree * 2 * SR))), bas=bas, haut=haut)
        k = min(len(c), n)
        x[:k] += g * c[:k] / (np.abs(c).max() + 1e-9) * np.exp(-np.arange(k) / SR / (duree / 2))
    return relache(x * vel, 0.02)


def cloche(f, d=1.0, vel=1.0, tau=0.5, rng=None):
    n = int(d * SR)
    h = _hasard(rng, f)
    x = _modes(phase(f, n), f, n, ((1.0, 1.0, 1.0), (2.0, 0.40, 0.6), (2.76, 0.24, 0.4), (5.4, 0.11, 0.18), (8.93, 0.05, 0.08)), tau, h, 0.0013)
    k = min(n, int(0.005 * SR))
    x[:k] += 0.06 * filtre(h.standard_normal(k), bas=3500, haut=9000) * np.exp(-np.arange(k) / SR / 0.0015)
    return relache(x * attaque(n, 0.001) * vel, 0.03)


def tine(f, d=1.0, vel=1.0, tau=0.7, indice=1.6):
    """Piano électrique à dents : FM douce, calculée à 2 × SR puis filtrée et décimée
    (les bandes latérales de la FM ne se replient plus). Deux lames à peine désaccordées."""
    n = int(d * SR)
    t = np.arange(2 * n) / (2 * SR)
    x = np.zeros(2 * n)
    for ec, g in ((-0.0011, 0.55), (0.0012, 0.45)):
        ph = 2 * np.pi * f * (1 + ec) * t
        mod = indice * np.exp(-t / 0.28) * np.sin(ph)
        x += g * (np.sin(ph + mod) + 0.18 * np.sin(ph * 2) * np.exp(-t / 0.2))
    if f * 14 < 15000:
        x += 0.12 * np.exp(-t / 0.025) * np.sin(2 * np.pi * f * 14 * t)
    X = np.fft.rfft(x)
    fq = np.fft.rfftfreq(2 * n, 1 / (2 * SR))
    X[fq > 15000] = 0
    x = np.fft.irfft(X, 2 * n)[::2]
    t = np.arange(n) / SR
    return relache(x * attaque(n, 0.003) * np.exp(-t / tau) * vel, 0.04)


def basse(f, d=0.8, vel=1.0, tau=0.45):
    """Basse ronde. Les harmoniques 2 à 6 la font exister sur les petits haut-parleurs d’une télé."""
    n = int(d * SR)
    ph = phase(f, n, 0.25, 0.02)
    t = np.arange(n) / SR
    x = sum(a * np.sin(k * ph) * np.exp(-t * (k - 1) / (tau * 3)) for k, a in ((1, 1.0), (2, 0.42), (3, 0.26), (4, 0.14), (5, 0.07), (6, 0.04)))
    x = np.tanh(1.3 * x) / 1.1
    return relache(x * attaque(n, 0.006) * exp_dec(n, tau) * vel, 0.05)


def nappe(f, d=4.0, att=0.8, rel=0.8, vel=1.0):
    """Nappe chaude : cinq couches désaccordées, dont les hauteurs dérivent, et des aigus qui s’ouvrent avec le volume."""
    n = int(d * SR)
    h = _hasard(None, f)
    t = np.arange(n) / SR
    env = np.sin(np.minimum(attaque(n, att), 1) * np.pi / 2) ** 2
    r = int(rel * SR)
    if r and r < n:
        env[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    x = np.zeros(n)
    for c in (-11, -5, 0, 6, 12):
        ph = phase(demi_tons(f, c / 100), n) + 0.25 * np.sin(2 * np.pi * h.uniform(0.3, 0.9) * t + h.random() * 6)
        x += sum(a * env ** (0.35 * (k - 1)) * np.sin(k * ph + h.random() * 6)
                 for k, a in ((1, 1.0), (2, 0.42), (3, 0.24), (4, 0.13), (5, 0.08), (6, 0.05)) if f * k < 9000)
    return filtre(x, bas=170) * env * vel / 4.2


def cor_doux(f, d=1.0, vel=1.0, att=0.07, rel=0.2):
    """Timbre rond de fanfare, à trois musiciens : le son s’ouvre avec la force, jamais de trompette."""
    n = int(d * SR)
    t = np.arange(n) / SR
    h = _hasard(None, f)
    env = np.minimum(1, t / att) * np.minimum(1, (d - t) / rel).clip(0)
    x = np.zeros(n)
    for c in (-6, 0, 5):
        ph = phase(demi_tons(f, c / 100), n) + 0.02 * np.sin(2 * np.pi * h.uniform(4.5, 5.5) * t + h.random()) * np.minimum(1, t / 0.4)
        x += sum(a * env ** (0.30 * (k - 1)) * np.sin(ph * k + 0.3 * k) for k, a in enumerate((1, .60, .38, .22, .12, .07, .04), 1) if f * k < 9000)
    return x * env * vel * 0.21


def tic_bois(rng, f=1800.0, d=0.08, vel=1.0):
    n = int(d * SR)
    t = np.arange(n) / SR
    f = f * (1 + rng.normal(0, 0.006))
    b = filtre(rng.standard_normal(n), bas=900, haut=f * 2.2) * np.exp(-t / 0.005)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.014) + 0.32 * np.sin(2 * np.pi * f * 2.43 * t) * np.exp(-t / 0.006)
    return (0.55 * b + 0.75 * s) * attaque(n, 0.0004) * vel


def siffle(freqs, vib=0.012, vel=1.0, harm=0.12):
    """Sifflet à coulisse : contour de fréquence libre."""
    n = len(freqs)
    t = np.arange(n) / SR
    f = freqs * (1 + vib * np.sin(2 * np.pi * 6.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + harm * np.sin(2 * ph)
    return x * np.minimum(1, t / 0.02) * np.minimum(1, (t[-1] - t) / 0.05).clip(0) * vel


def glisse(f0, f1, d, courbe=1.0):
    u = np.linspace(0, 1, int(d * SR)) ** courbe
    return f0 * (f1 / f0) ** u


# --------------------------------------------------------------- mixage
class Mix:
    """Table de mixage : sources mono placées dans le temps, envoi de réverbération.
    Largeur stéréo modérée, basses (`bas=True`) au centre, tout le reste passe-haut à 110 Hz."""

    LARGEUR = 0.7

    def __init__(self, duree, boucle=False, graine=1):
        self.n = int(round(duree * SR))
        self.boucle = boucle
        self.g = np.zeros((2, self.n))
        self.b = np.zeros(self.n)
        self.env = np.zeros(self.n)
        self.rng = np.random.default_rng(graine)

    def add(self, x, t=0.0, g=1.0, pan=0.0, envoi=0.2, bas=False):
        i = int(round(t * SR)) % self.n if self.boucle else int(round(t * SR))
        x = np.asarray(x, float)
        pan = pan * self.LARGEUR
        gl = np.cos((pan + 1) * np.pi / 4)
        gr = np.sin((pan + 1) * np.pi / 4)
        pos = 0
        while pos < len(x):
            if i >= self.n:
                break
            k = min(len(x) - pos, self.n - i)
            seg = x[pos:pos + k] * g
            if bas:
                self.b[i:i + k] += seg
            else:
                self.g[0, i:i + k] += seg * gl
                self.g[1, i:i + k] += seg * gr
                self.env[i:i + k] += seg * envoi
            pos += k
            i = 0
            if not self.boucle:
                break

    def rendre(self, t60=1.4, sombre=4500.0):
        t60 = max(0.15, t60 * REV["t60"])
        pre = int(0.012 * SR)  # pré-délai
        out = np.stack([filtre(self.g[0], bas=110), filtre(self.g[1], bas=110)])
        out += self.b * 0.9
        if np.max(np.abs(self.env)) > 0:
            from mixage import reverberation  # ici, pour éviter un import en rond
            wet = []
            irs = reverberation(np.random.default_rng(7), t60, 0.0, 12, 1.0 if sombre > 4000 else 0.7)
            n_ir = irs.shape[1]
            for c in (0, 1):
                ir = irs[c]
                if self.boucle:
                    rep = np.zeros(self.n)
                    for s in range(0, n_ir, self.n):
                        seg = ir[s:s + self.n]
                        rep[:len(seg)] += seg
                    w = np.fft.irfft(np.fft.rfft(self.env) * np.fft.rfft(rep), self.n)
                    w = np.roll(w, pre)
                else:
                    m = self.n + n_ir
                    w = np.fft.irfft(np.fft.rfft(self.env, m) * np.fft.rfft(ir, m), m)[: self.n]
                    w = np.concatenate([np.zeros(pre), w[:-pre]])
                wet.append(filtre(w, bas=450))  # retour sans graves : pas de boue
            mid = (wet[0] + wet[1]) / 2
            cote = (wet[0] - wet[1]) / 2 * 0.6  # largeur du retour limitée, compatible mono
            out[0] += (mid + cote) * REV["wet"]
            out[1] += (mid - cote) * REV["wet"]
        return out


# ------------------------------------------------------- finition / mesure
def rms_actif(x) -> float:
    """RMS (linéaire) sur les trames à moins de 30 dB de la plus forte."""
    m = x.mean(axis=0) if x.ndim == 2 else x
    k = 512
    nb = max(1, len(m) // k)
    p = (m[: nb * k].reshape(nb, k) ** 2).mean(axis=1)
    return float(np.sqrt(p[p > p.max() * 1e-3].mean())) if p.max() > 0 else 0.0


def db(v: float) -> float:
    return 20 * np.log10(max(v, 1e-12))


def finaliser(x, rms_cible_db=-20.0, crete_max_db=-2.0, boucle=False, fondu_ms=6, sortie_ms=25):
    """Retire le continu, fixe la loudness, limite la crête, adoucit les bords."""
    x = x - x.mean(axis=1, keepdims=True)
    for c in range(x.shape[0]):
        x[c] = filtre(x[c], bas=28)
    k = int(fondu_ms / 1000 * SR)
    if boucle:
        w = np.linspace(0, 1, k)
        x[:, :k] *= w
        x[:, -k:] *= w[::-1]
    else:
        x[:, :int(0.0008 * SR)] *= np.linspace(0, 1, int(0.0008 * SR))
        s = int(sortie_ms / 1000 * SR)
        x[:, -s:] *= np.linspace(1, 0, s) ** 2
    g = 10 ** (rms_cible_db / 20) / max(rms_actif(x), 1e-9)
    x = x * g
    cr = np.max(np.abs(x))
    lim = 10 ** (crete_max_db / 20)
    if cr > lim:
        x = x * (lim / cr)
    return x
