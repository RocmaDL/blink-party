"""Table de mixage des musiques : une piste par instrument, réglée en sonie, deux réverbérations, un écho calé sur le tempo.

Pour une boucle, tout est circulaire : notes, filtres, réverbérations, écho et compression passent par-dessus le raccord.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from instruments import pan as placer
from synth import SR


def _k(f):
    """Pondération K (UIT-R BS.1770) : la sensibilité de l’oreille, en gain linéaire."""
    w = np.maximum(f, 1.0)
    haut = 1 + (10 ** (4 / 20) - 1) / (1 + (1500 / w) ** 2.6)
    bas = 1 / np.sqrt(1 + (38.0 / w) ** 4)
    return haut * bas


def sonie_active(X, n, f) -> float:
    """Sonie (LUFS approchés) d’une piste, mesurée seulement quand elle joue."""
    y = np.fft.irfft(X * _k(f), n, axis=1)
    b = int(0.4 * SR)
    m = n // b
    p = (y[:, : m * b].reshape(2, m, b) ** 2).mean(axis=2).sum(axis=0)
    if p.max() <= 0:
        return -120.0
    actif = p > p.max() * 0.03
    return float(-0.691 + 10 * np.log10(p[actif].mean()))


@dataclass
class Piste:
    nom: str
    lufs: float
    bas: float | None = 110
    haut: float | None = None
    cloches: tuple = ()
    piece: float = 0.0
    salle: float = 0.0
    echo: float = 0.0
    largeur: float = 1.0
    chaleur: float = 0.0
    comp: float = 0.0        # rapport − 1 ; 0 = pas de compression
    pompe: float = 0.0       # creux en dB sous chaque grosse caisse
    son: np.ndarray = field(default=None, repr=False)


def compresser(x, rapport, seuil_sous_rms=2.0, att=0.012, rel=0.14, boucle=True):
    """Compression de piste : le seuil suit le niveau moyen de la piste."""
    k = SR // 200
    n = x.shape[1]
    nb = -(-n // k)
    niv = 10 * np.log10(np.pad((x ** 2).mean(axis=0), (0, nb * k - n)).reshape(nb, k).mean(axis=1) + 1e-12)
    act = niv > niv.max() - 35
    seuil = 10 * np.log10(np.mean(10 ** (niv[act] / 10))) - seuil_sous_rms
    gr = -np.maximum(niv - seuil, 0) * (1 - 1 / rapport)
    seq = np.concatenate([gr[-200:], gr]) if boucle else gr
    aa, ar = np.exp(-k / SR / att), np.exp(-k / SR / rel)
    s, out = 0.0, np.empty(len(seq))
    for i, v in enumerate(seq):
        c = aa if v < s else ar
        s = c * s + (1 - c) * v
        out[i] = s
    out = out[-nb:]
    return x * np.interp(np.arange(n), (np.arange(nb) + 0.5) * k, 10 ** (out / 20))


def chauffer(x, dose):
    """Saturation douce de bande, calculée au double de la fréquence pour ne rien replier."""
    n = x.shape[1]
    pic = np.sqrt(np.mean(x ** 2)) * 4 + 1e-9
    X = np.fft.rfft(x, axis=1)
    y = np.fft.irfft(np.pad(X, ((0, 0), (0, n - X.shape[1] + 1))), 2 * n, axis=1) * 2 / pic
    y = np.tanh(y * (0.4 + dose) + 0.06 * dose) / (0.4 + dose)
    Y = np.fft.rfft(y, axis=1)[:, : X.shape[1]] / 2
    Y[:, 0] = 0
    return np.fft.irfft(Y, n, axis=1) * pic


def reverberation(rng, t60, retard, premieres, clair=1.0):
    """Réponse d’une pièce : premières réflexions éparpillées, puis une queue dont les aigus s’éteignent plus vite."""
    n = int(min(t60 * 1.5 + 0.1, 4.0) * SR)
    t = np.arange(n) / SR
    f = np.fft.rfftfreq(n, 1 / SR)
    ir = np.zeros((2, n))
    bandes = ((150, 500, 1.10, 0.8), (500, 1500, 1.0, 1.0), (1500, 4000, 0.72, 0.85 * clair), (4000, 11000, 0.42, 0.55 * clair))
    for c in (0, 1):
        for a, z, k, g in bandes:
            m = np.exp(-0.5 * (np.maximum(np.abs(np.log2(np.maximum(f, 1) / np.sqrt(a * z))) - np.log2(z / a) / 2, 0) / 0.25) ** 2)
            b = np.fft.irfft(np.fft.rfft(rng.standard_normal(n)) * m, n)
            b /= np.sqrt(np.mean(b ** 2)) + 1e-12
            ir[c] += g * b * np.exp(-6.9 * t / (t60 * k))
        ir[c] *= np.clip((t - 0.004) / 0.030, 0, 1)
        ir[c] /= np.sqrt(np.sum(ir[c] ** 2))
        for _ in range(premieres):
            i = int(rng.uniform(0.006, 0.055) * SR)
            ir[c, i:i + 3] += rng.choice((-1, 1)) * rng.uniform(0.10, 0.28) * np.exp(-i / SR / 0.04) * np.array([0.25, 0.5, 0.25])
    r = int(retard * SR)
    return np.concatenate([np.zeros((2, r)), ir], axis=1)


class Console:
    """Pistes stéréo d’une durée fixe en échantillons. `poser` ajoute un son ; `mixer` rend le morceau."""

    def __init__(self, n: int, boucle: bool, graine: int, tempo_s: float):
        self.n, self.boucle, self.tempo_s = int(n), boucle, tempo_s
        self.rng = np.random.default_rng(graine)
        self.pistes: dict[str, Piste] = {}
        self.caisses: list[tuple[float, float]] = []
        self.sonies: dict[str, float] = {}

    def piste(self, nom, lufs, **r) -> Piste:
        p = Piste(nom, lufs, **r)
        p.son = np.zeros((2, self.n), dtype=np.float32)
        self.pistes[nom] = p
        return p

    def poser(self, nom, x, t, g=1.0, pan=0.0):
        son = self.pistes[nom].son
        if x.ndim == 1:
            x = placer(x, pan)
        elif pan:
            a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
            x = x * (np.array([np.cos(a), np.sin(a)]) * np.sqrt(2))[:, None]
        i = int(round(t * SR))
        if self.boucle:
            i %= self.n
        elif i < 0:
            x, i = x[:, -i:], 0
        pos, m = 0, x.shape[1]
        while pos < m and i < self.n:
            k = min(m - pos, self.n - i)
            son[:, i:i + k] += (x[:, pos:pos + k] * g).astype(np.float32)
            pos += k
            if not self.boucle:
                break
            i = 0

    def grosse_caisse(self, nom, x, t, vel):
        self.poser(nom, x, t)
        self.caisses.append((t, vel))

    def _creux(self, db):
        """Le reste respire sous la grosse caisse (compression par la voisine, en version légère)."""
        g = np.zeros(self.n)
        k = int(0.32 * SR)
        t = np.arange(k) / SR
        forme = np.minimum(1, t / 0.006) * np.exp(-t / 0.085)
        for t0, v in self.caisses:
            i = int(t0 * SR) % self.n
            a = min(k, self.n - i)
            g[i:i + a] = np.maximum(g[i:i + a], forme[:a] * v)
            if self.boucle and a < k:
                g[: k - a] = np.maximum(g[: k - a], forme[a:] * v)
        return 10 ** (-db * g / 20)

    def _conv(self, S, irs, n_fft):
        return np.stack([np.fft.irfft((S[c] * 0.8 + S[1 - c] * 0.2) * irs[c], n_fft)[: self.n] for c in (0, 1)])

    def mixer(self, piece=(0.45, 0.006), salle=(1.7, 0.022), echo=(0.75, 0.38), retour_piece=1.0, retour_salle=1.0,
              verbeux=False) -> np.ndarray:
        n = self.n
        m = n if self.boucle else n + 4 * SR  # marge pour les queues quand le morceau ne boucle pas
        f = np.maximum(np.fft.rfftfreq(m, 1 / SR), 1.0)
        out = np.zeros((2, n))
        env = {k: np.zeros((2, len(f)), complex) for k in ("piece", "salle", "echo")}
        for p in self.pistes.values():
            if not np.any(p.son):
                p.son = None
                continue
            g = np.ones_like(f)
            if p.bas:
                r = (f / p.bas) ** 4
                g *= np.sqrt(r / (1 + r))
            if p.haut:
                g *= 1 / np.sqrt(1 + (f / p.haut) ** 4)
            for fc, db, larg in p.cloches:
                g *= 10 ** (db / 20 * np.exp(-0.5 * (np.log2(f / fc) / larg) ** 2))
            X = np.fft.rfft(p.son.astype(float), m, axis=1) * g
            p.son = None
            if p.comp or p.chaleur or p.pompe:
                x = np.fft.irfft(X, m, axis=1)
                if p.comp:
                    x = compresser(x, 1 + p.comp, boucle=self.boucle)
                if p.chaleur:
                    x = chauffer(x, p.chaleur)
                if p.pompe:
                    c = self._creux(p.pompe)
                    x[:, :n] *= c
                X = np.fft.rfft(x, axis=1)
            if p.largeur != 1.0:
                mi, co = (X[0] + X[1]) / 2, (X[0] - X[1]) / 2 * p.largeur
                X = np.stack([mi + co, mi - co])
            niv = sonie_active(X, m, f)
            X = X * 10 ** ((p.lufs - niv) / 20)
            self.sonies[p.nom] = p.lufs
            out += np.fft.irfft(X, m, axis=1)[:, :n]
            for k in env:
                d = getattr(p, k)
                if d:
                    env[k] += X * d
        if np.any(env["echo"]):
            d, retour = echo[0] * self.tempo_s, echo[1]
            ph = np.exp(-2j * np.pi * f * d)
            sombre = 1 / np.sqrt(1 + (f / 4200) ** 4) * np.sqrt((f / 350) ** 4 / (1 + (f / 350) ** 4))
            w = np.zeros((2, len(f)), complex)
            e = (env["echo"][0] + env["echo"][1]) / 2
            for r in range(1, 7):  # l’écho rebondit d’un côté puis de l’autre, un peu plus sombre à chaque fois
                e = e * ph * sombre
                c = r % 2
                w[c] += e * retour ** (r - 1)
                w[1 - c] += e * retour ** (r - 1) * 0.25
            env["salle"] += w * 0.35
            out += np.fft.irfft(w, m, axis=1)[:, :n]
        for nom, (t60, retard), prem, clair, ret, bas in (("piece", piece, 16, 1.0, retour_piece, 180),
                                                          ("salle", salle, 10, 0.8, retour_salle, 260)):
            if not np.any(env[nom]):
                continue
            ir = reverberation(self.rng, t60, retard, prem, clair)
            rep = np.zeros((2, m))
            for s in range(0, ir.shape[1], m):
                b = ir[:, s:s + m]
                rep[:, : b.shape[1]] += b
            IR = np.fft.rfft(rep, axis=1) * np.sqrt((f / bas) ** 4 / (1 + (f / bas) ** 4))
            out += self._conv(env[nom], IR, m) * ret
        return out
