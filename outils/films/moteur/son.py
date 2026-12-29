"""Mixe le son d’un film : la voix, la musique qui s’efface dessous, et les bruitages du jeu. Rien n’est joué sur les haut-parleurs.
Usage : python3 son.py <id>   lit ~/.cache/blinkparty-films/<id>-reperes.json, écrit <id>.wav à côté."""
import json
import sys
from math import gcd
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, lfilter, resample_poly, sosfilt

SR, CIBLE, PLAFOND = 48000, -16.0, 10 ** (-1.8 / 20)
RACINE, CACHE = Path(__file__).resolve().parents[3], Path.home() / ".cache/blinkparty-films"
SONS = RACINE / "apps/web/public/son"


def db(x: float) -> float:
    return 10 ** (x / 20)


def lire(f, vitesse: float = 1.0) -> np.ndarray:
    """Un son en stéréo à 48 kHz. `vitesse` : 1,1 = plus aigu et plus court."""
    x, sr = sf.read(f, dtype="float32", always_2d=True)
    x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x[:, :2]
    if sr != SR:
        g = gcd(sr, SR)
        x = resample_poly(x, SR // g, sr // g, axis=0)
    if vitesse != 1:
        i = np.arange(0, len(x) - 1, vitesse)
        x = np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], axis=1)
    return x


def ponderer(x: np.ndarray) -> np.ndarray:
    """Filtre K (UIT-R BS.1770), à 48 kHz : l’oreille entend mal les graves."""
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x, axis=0)
    return lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y, axis=0)


def blocs(x: np.ndarray, duree: float = 0.4) -> np.ndarray:
    n = int(duree * SR)
    e = (ponderer(np.pad(x, ((0, max(0, n - len(x))), (0, 0)))) ** 2).sum(axis=1)
    c = np.concatenate([[0], np.cumsum(e)])
    d = np.arange(0, len(e) - n + 1, n // 4)
    return (c[d + n] - c[d]) / n


def lufs(x: np.ndarray) -> float:
    """Niveau intégré, avec les deux seuils de la norme."""
    def niveau(p: np.ndarray) -> float:
        return -0.691 + 10 * np.log10(max(1e-12, float(p.mean()))) if len(p) else -120.0
    p = blocs(x)
    p = p[p > 10 ** ((-70 + 0.691) / 10)]
    return niveau(p[p > 10 ** ((niveau(p) - 10 + 0.691) / 10)]) if len(p) else -120.0


def fort(x: np.ndarray) -> float:
    """Le passage le plus fort d’un bruitage."""
    return -0.691 + 10 * np.log10(max(1e-12, float(blocs(x).max())))


def lettre_a_elise(duree: float) -> np.ndarray:
    """Le début de « La Lettre à Élise » (Beethoven, domaine public), en boîte à musique.
    Une double croche vaut 60/264 s, comme la pulsation de blind-test.tsx."""
    pas = 60 / 264
    n = {"mi": 659.26, "red": 622.25, "si": 493.88, "re": 587.33, "do": 523.25, "la": 440.0, "do4": 261.63, "mi4": 329.63, "sold4": 415.30,
         "la2": 110.0, "mi3": 164.81, "la3": 220.0, "mi2": 82.41, "sold3": 207.65}
    theme = "mi red mi red mi si re do".split()
    chant = [(i, s) for i, s in enumerate(theme)] + [(8, "la"), (11, "do4"), (12, "mi4"), (13, "la"), (14, "si"), (17, "mi4"), (18, "sold4"), (19, "si"), (20, "do"), (23, "mi4")]
    chant += [(24 + i, s) for i, s in enumerate(theme)] + [(32, "la"), (35, "do4"), (36, "mi4"), (37, "la"), (38, "si"), (41, "mi4"), (42, "do"), (43, "si"), (44, "la")]
    basse = [(8, "la2"), (9, "mi3"), (10, "la3"), (14, "mi2"), (15, "mi3"), (16, "sold3"), (20, "la2"), (21, "mi3"), (22, "la3")]
    basse += [(32, "la2"), (33, "mi3"), (34, "la3"), (38, "mi2"), (39, "mi3"), (40, "sold3"), (44, "la2"), (45, "mi3"), (46, "la3")]
    y = np.zeros((int((duree + 4) * SR), 2), dtype="float32")
    for tour in range(int(duree / (48 * pas)) + 1):
        for notes, force, tenue, gauche in ((chant, 1.0, 1.1, 0.55), (basse, 0.6, 1.5, 0.45)):
            for i, s in notes:
                t, f, d = np.arange(int(tenue * SR)) / SR, n[s], int((tour * 48 + i) * pas * SR)
                if d + len(t) > len(y):
                    continue
                son = sum(a * np.sin(2 * np.pi * f * h * t) * np.exp(-t * (2.6 + 1.7 * h)) for h, a in ((1, 1), (2, 0.42), (3, 0.16), (4.2, 0.1)))
                son *= force * np.minimum(1, t / 0.004) * np.minimum(1, (tenue - t) / 0.08)
                y[d:d + len(t)] += np.stack([son * gauche, son * (1 - gauche)], axis=1).astype("float32")
    return y


def boucler(x: np.ndarray, n: int, fondu: int = SR // 2) -> np.ndarray:
    """Répète une musique jusqu’à `n` échantillons, avec un fondu à la jointure."""
    y, d = np.zeros((n + len(x), 2), dtype="float32"), 0
    while d < n:
        m = x.copy()
        if d:
            m[:fondu] *= np.linspace(0, 1, fondu)[:, None]
        m[-fondu:] *= np.linspace(1, 0, fondu)[:, None]
        y[d:d + len(m)] += m
        d += len(m) - fondu
    return y[:n]


def limiter(x: np.ndarray) -> np.ndarray:
    """Aucune crête au-dessus du plafond : le volume baisse un peu avant, et remonte doucement."""
    n = int(0.006 * SR)
    g = np.minimum(1, PLAFOND / np.maximum(1e-9, maximum_filter1d(np.abs(x).max(axis=1), 2 * n + 1)))
    return x * np.minimum(g, uniform_filter1d(g, n))[:, None]


def main(film: str) -> None:
    r = json.loads((CACHE / f"{film}-reperes.json").read_text())
    n = round(r["duree"] * SR)
    voix, parle = np.zeros((n, 2), dtype="float32"), np.zeros(n, dtype="float32")
    dites = [v for v in r["voix"] if v["fichier"]]
    passe_haut = butter(2, 75, "high", fs=SR, output="sos")
    for v in r["voix"]:
        a, b = int(v["t"] * SR), min(n, int(v["fin"] * SR))
        parle[a:b] = 1
        if v["fichier"]:
            x = sosfilt(passe_haut, lire(v["fichier"]), axis=0)
            # Une réplique du jeu et une réplique du film arrivent au même niveau.
            x = (x * db(CIBLE - 1 - lufs(x)))[: n - a]
            voix[a:a + len(x)] += x
    # La musique baisse de 7 dB dès qu’on parle, en un quart de seconde, et remonte en douceur.
    creux = uniform_filter1d(maximum_filter1d(parle, int(0.3 * SR)), int(0.35 * SR))
    mus = r["musique"]
    m = lettre_a_elise(r["duree"]) if mus["fichier"] == "lettre-a-elise" else lire(SONS / mus["fichier"])[int(mus.get("de", 0) * SR):]
    m = boucler(m, n)
    m = m * db(CIBLE + mus.get("gain", -11) - lufs(m)) * (10 ** (-7 * creux / 20))[:, None]
    bruits, cache = np.zeros((n, 2), dtype="float32"), {}
    for s in r["sons"]:
        a, cle = int(max(0, s["t"]) * SR), (s["son"], s.get("vitesse", 1))
        if a >= n:
            continue
        if cle not in cache:
            x = lire(SONS / f"{s['son']}.ogg", cle[1])
            cache[cle] = x * min(db(CIBLE - 2 - fort(x)), 0.5 / max(1e-6, float(np.abs(x).max())))
        x = cache[cle]
        if "duree" in s:
            x = x[: int(s["duree"] * SR)].copy()
            f = min(len(x), int(0.08 * SR))
            x[-f:] *= np.linspace(1, 0, f)[:, None]
        x = x[: n - a] * db(s.get("gain", 0))
        bruits[a:a + len(x)] += x * (10 ** (-3 * creux[a:a + len(x)] / 20))[:, None]
    fond = m + bruits
    bords = np.minimum(1, np.minimum(np.arange(n) / (0.25 * SR), (n - 1 - np.arange(n)) / (0.55 * SR)))[:, None]
    tout = (voix + fond) * bords
    complet = len(dites) == len(r["voix"])
    if complet:
        for _ in range(3):
            tout = limiter(tout * db(CIBLE - lufs(tout)))
    else:
        # Sans la voix, monter à −16 LUFS rendrait la musique assourdissante : le niveau reste celui du mélange.
        tout = limiter(tout)
    sf.write(CACHE / f"{film}.wav", tout.astype("float32"), SR, subtype="PCM_24")
    p = parle > 0
    ecart = f", voix {lufs(voix[p]) - lufs(fond[p]):.1f} dB au-dessus du fond" if complet else f", {len(r['voix']) - len(dites)} réplique(s) absente(s)"
    print(f"{film} : {lufs(tout):.1f} LUFS, crête {20 * np.log10(max(1e-9, float(np.abs(tout).max()))):.1f} dB{ecart}")


main(sys.argv[1])
