"""Bande son du film : voix, musiques et bruitages du jeu, calés sur les plans. Écrit son/film.wav (48 kHz, stéréo) et son/rapport.json."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path.home() / ".claude/skills/musique-bruitages/scripts"))
from analyse import niveau_integre, crete_vraie  # noqa: E402
from mixage import mastering  # noqa: E402
from synthe import FS, bruit, bruit_brun, bruit_rose, db, ecrire_wav, pb, ph, pbande, alea, filtre_variable, reverberation  # noqa: E402

GAIN_FX = 1.12
F = Path.home() / ".cache/blinkparty-film"
VOIX = sys.argv[1]                       # homme ou femme
JEU = Path.home() / "Dev/BlinkParty/assets-son"
(F / "son").mkdir(exist_ok=True)
PLANS = [l.split("/")[1].split(".")[0] for l in (F / "montage.txt").read_text().splitlines()]


def nb_images(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(F / f"rendus/{p}.mp4")], capture_output=True, text=True)
    return int(r.stdout.strip().strip(","))


D, total = {}, 0
for p in PLANS:
    D[p] = total / 30.0
    total += nb_images(p)
DUREE = total / 30.0
N = int(DUREE * FS)


def lire(f):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ac", "2", "-ar", str(FS), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).astype(np.float64)


_cache = {}


def jeu(nom):
    if nom not in _cache:
        _cache[nom] = lire(JEU / f"{nom}.ogg")
    return _cache[nom]


def poser(piste, x, t, gain=0.0):
    i = int(round(t * FS))
    if i < 0:
        x, i = x[-i:], 0
    k = min(len(x), len(piste) - i)
    if k > 0:
        piste[i:i + k] += x[:k] * db(gain)


def env(points):
    """Courbe de gain (dB) : [(t, dB), …], constante aux bords."""
    t = np.arange(N) / FS
    a = np.array(points, float)
    return db(np.interp(t, a[:, 0], a[:, 1]))[:, None]


def morceau(nom, debut, fin, depuis=0.0, entree=0.01, sortie=0.05):
    """Une musique du jeu, en boucle, de `debut` à `fin` (temps du film)."""
    x = jeu(nom)
    n = int((fin - debut) * FS)
    i0 = int(depuis * FS)
    y = x[(i0 + np.arange(n)) % len(x)].copy()
    a, b = int(entree * FS), int(sortie * FS)
    y[:a] *= np.linspace(0, 1, a)[:, None]
    y[-b:] *= np.linspace(1, 0, b)[:, None] ** 1.5
    p = np.zeros((N, 2))
    poser(p, y, debut)
    return p


# ------------------------------------------------------------------ voix
voix, dits = np.zeros((N, 2)), []


def dire(f, t, de=0.0, a=None):
    x = lire(f).mean(1)
    a = len(x) / FS if a is None else a
    x = x[int(de * FS):int(a * FS)].copy()
    k = int(0.012 * FS)
    x[:k] *= np.linspace(0, 1, k)
    x[-k:] *= np.linspace(1, 0, k)
    x = ph(x, 75)
    poser(voix, np.stack([x, x], 1), t)
    dits.append((t, t + len(x) / FS, Path(f).stem))


def creux(f, autour, marge=0.14):
    """Instant le plus silencieux autour de `autour` : là où couper entre deux phrases."""
    x = lire(f).mean(1)
    n = int(0.03 * FS)
    ts = np.arange(autour - marge, autour + marge, 0.005)
    return float(ts[np.argmin([np.sqrt((x[int(t * FS):int(t * FS) + n] ** 2).mean()) for t in ts])]) + 0.015


V = F / "voix2" / VOIX
MOTS = json.loads((V / "mots.json").read_text())


def replique(cle, t, avant=None, sur=None):
    """Pose une réplique ; `avant` : instant à ne pas dépasser ; `sur` : (mot, instant) pour caler un mot sur l’image."""
    d = MOTS[cle]["duree"]
    if sur:
        t = sur[1] - next(q for q, m in MOTS[cle]["mots"] if m.startswith(sur[0]))
    if avant and t + d > avant:
        print(f"!! {cle} déborde de {t + d - avant:.2f} s")
    dire(V / f"{cle}.wav", t)


P = D
replique("r01", P["p01"] + 3.45, P["p01"] + 8.2)
replique("r02", P["p01"] + 8.55, P["p02"] + 0.1)
replique("r03", P["p02"] + 2.70, P["p03"] + 0.3)
replique("r04", P["p03"] + 0.55, P["p04"])
replique("r05", P["p04"] + 0.45, P["p05"])
replique("r06", P["p05"] + 0.40, P["p06"])
replique("r07", P["p06"] + 0.32, P["p07"])
replique("r08", P["p07"] + 0.30, P["p08a"])
replique("r09", P["p08a"] + 0.20, P["p08a"] + 3.05)
replique("r10a", P["p08a"] + 3.15, P["p08b"])
replique("r10b", P["p08b"] + 0.55, P["p08c"])
replique("r10c", P["p08c"] + 0.70, P["p08d"])
replique("r10d", P["p08d"] + 0.18, P["p08d"] + 1.6)
replique("r11", P["p08d"] + 3.60, P["p08d"] + 6.2)
replique("r12", P["p09"] + 0.55, P["p09"] + 6.9)
replique("r13", P["p10"] + 0.75, P["p10"] + 4.6)
replique("r14", 0, P["p10"] + 7.6, ("ensemble", P["p10"] + 5.75))
voix *= db(-16.0 - niveau_integre(voix))

# ------------------------------------------------------------------ musiques
B_LOBBY, B_PLATEAU = 71.28 / 128, 83.2 / 128
p2, p3, p4, p5, p6, p7 = (D[k] for k in ("p02", "p03", "p04", "p05", "p06", "p07"))
a8, b8, c8, d8, p9, p10 = (D[k] for k in ("p08a", "p08b", "p08c", "p08d", "p09", "p10"))
L0 = p3 + 4.66 + 0.52 - 20 * B_LOBBY                 # les amis tombent sur les temps
SPLAT = d8 + 10.86 - 4.567
mus = np.zeros((N, 2))
mus += morceau("musique_lobby", L0, p4 + 0.05, 0.0, 0.01, 0.35) * db(-1.0)
plateau = morceau("musique_plateau", p4, a8 + 1.5, 0.0, 0.02, 0.15)
plateau += 0.8 * morceau("couche_potager", p4, a8 + 1.5, 0.0, 0.02, 0.15) * env([(p6 - 0.2, 0), (p6 + 0.2, -60), (p7 - 0.2, -60), (p7 + 0.2, 0)])
plateau += 0.9 * morceau("couche_observatoire", p4, a8 + 1.5, 0.0, 0.02, 0.15) * env([(p6 - 0.2, -60), (p6 + 0.2, 0), (p7 - 0.2, 0), (p7 + 0.2, -60)])
# en sortant de la télé, la musique reste dedans : étouffée, puis elle s’éteint
sourd = pb(ph(plateau, 220), 1500) * db(-3.0)
k = np.clip((np.arange(N) / FS - a8 - 0.1) / 0.9, 0, 1)[:, None]
mus += plateau * (1 - k) + sourd * k
mus += morceau("musique_compte_juste", a8 + 1.95, b8, 0.0, 0.02, 0.06) * db(-5.0)
extrait = morceau("musique_lobby", b8, SPLAT, 32 * B_LOBBY, 0.01, 0.02)
en_tele = pb(ph(extrait, 260), 2600) * db(-1.0)      # l’extrait sort de la télé ; au mini-jeu suivant, il prend toute la place
k = (np.arange(N) / FS >= c8 - 0.01)[:, None]
mus += np.where(k, extrait, en_tele)
mus += morceau("couche_tension", p9 + 0.35, p9 + 6.95, 0.0, 0.5, 0.12) * env([(p9, -2), (p9 + 6.9, 2)])
FERME = p10 + 7.75
mus += morceau("musique_podium", p10 - 0.05, FERME, 0.0, 0.4, 0.35)

# ------------------------------------------------------------------ bruitages
fx = np.zeros((N, 2))
rng = alea("film-2")


def s(nom, t, gain=0.0, avance=0.0):
    poser(fx, jeu(nom), t - avance, gain)


def souffle(t, duree=0.55, gain=-12.0, haut=2600, bas=350):
    """Passage d’air : bruit filtré qui monte puis redescend."""
    n = int(duree * FS)
    u = np.linspace(0, 1, n)
    f = bas + (haut - bas) * np.sin(np.pi * u) ** 2
    x = filtre_variable(bruit_rose(rng, n), f, 1.1) * np.sin(np.pi * u) ** 2
    x /= np.abs(x).max()
    pan = np.linspace(-0.5, 0.5, n)
    poser(fx, np.stack([x * (1 - pan) * 0.7, x * (1 + pan) * 0.7], 1), t - duree / 2, gain)


def splat(t, gain=-3.0):
    """Tarte : un coup sourd, puis la crème."""
    n = int(0.55 * FS)
    tt = np.arange(n) / FS
    coup = np.sin(2 * np.pi * (150 * tt * np.exp(-tt * 9) + 45 * tt)) * np.exp(-tt * 16)
    gras = filtre_variable(bruit(rng, n), 300 + 3600 * np.exp(-tt * 15), 1.3) * np.exp(-tt * 11) * (1 + 0.6 * np.sin(2 * np.pi * 31 * tt))
    x = 0.9 * coup + 0.75 * gras / np.abs(gras).max()
    poser(fx, np.stack([x, x], 1) / np.abs(x).max(), t, gain)


def coule(t, duree, gain=-16.0):
    n = int(duree * FS)
    u = np.linspace(0, 1, n)
    x = filtre_variable(bruit(rng, n), 900 - 600 * u + 180 * np.sin(2 * np.pi * 7 * u * duree), 2.5) * np.sin(np.pi * u) ** 0.8
    poser(fx, np.stack([x, x], 1) / np.abs(x).max(), t, gain)


def crayon(t, duree, gain=-17.0):
    n = int(duree * FS)
    u = np.linspace(0, 1, n)
    x = pbande(bruit(rng, n), 3200, 0.9) * (0.45 + 0.55 * np.abs(np.sin(2 * np.pi * 4.3 * u * duree))) * np.minimum(1, np.minimum(u, 1 - u) * 14)
    poser(fx, np.stack([x * 0.7, x], 1) / np.abs(x).max(), t, gain)


# 1. le salon éteint : un souffle de pièce, des écrans qui s’allument, puis la télé
n = int((D["p02"] + 2.9) * FS)
piece = pb(bruit_brun(rng, n), 420)
piece /= np.abs(piece).max()
piece[-int(0.8 * FS):] *= np.linspace(1, 0, int(0.8 * FS))
poser(fx, np.stack([piece, np.roll(piece, 900)], 1), 0.0, -25.0)
for i in range(8):
    s(["compteur_tic_1", "compteur_tic_2", "compteur_tic_3"][i % 3], 0.32 + i * 0.40, -9.0)
s("notification", 2.05, -15.0)
s("notification", 6.55, -17.0)
s("transition", 7.72, -5.0, 0.40)
# 2. l’œil, le logo, les téléphones levés
s("blink_apparait", p2 + 0.30, -5.0)
s("clic_retour", p2 + 1.42, -8.0)
souffle(p2 + 2.45, 0.8, -13.0)
s("clic_retour", p2 + 7.47, -12.0)
for i in range(8):
    s(f"rejoindre_{i + 1}", p2 + 5.55 + 0.11 * i + 0.14, -11.0)
# 3. le code, le personnage, les chutes
s("clic", p3 + 1.62, -3.0); s("notification", p3 + 1.66, -8.0)
s("clic", p3 + 2.62, -3.0)
s("pret", p3 + 3.36, -7.0)
souffle(p3 + 4.05, 0.9, -10.0)
for i in range(8):
    quand = 0.0 if i == 0 else B_LOBBY * (1 + 0.5 * (i - 1))
    s(f"rejoindre_{i + 1}", p3 + 4.66 + 0.52 + quand, -7.0)
# 4. le dé, les bonds, le recul
s("de_roule", p4 + 0.85, -6.0); s("de_stop", p4 + 1.95, -5.0)
for i in range(5):
    s(f"saut_case_{i % 4 + 1}", p4 + 2.62 + 0.435 * (i + 0.86), -6.0)
souffle(p4 + 4.6, 1.8, -15.0, 1500, 180)
# 5. le Blink
s("saut_case_2", p5 + 1.30, -8.0)
s("blink_apparait", p5 + 1.75, -8.0)
s("blink_achat", p5 + 2.55, -4.0)
s("case_bleue", p5 + 5.10, -9.0)
# 6. le pari
s("clic", p6 + 2.05, -2.0); s("pret", p6 + 2.10, -13.0)
s("de_roule", p6 + 3.36, -6.0); s("de_stop", p6 + 4.50, -4.0)
s("case_bleue", p6 + 4.66, -7.0); s("achat_objet", p6 + 5.45, -8.0)
# 7. la Pie
s("blink_vol", p7 + 1.10, -6.0, 0.5)
s("case_rouge", p7 + 2.02, -6.0)
s("blink_apparait", p7 + 3.98, -8.0)
souffle(p7 + 4.9, 0.9, -17.0)
# 8. les mini-jeux
s("mini_jeu_intro", a8 + 1.50, -6.0, 0.60)
for d, l in ((2.45, 0.85), (3.36, 0.40), (3.82, 0.40), (4.28, 0.42)):
    crayon(a8 + d, l)
s("pret", b8 + 1.50, -8.0)
souffle(c8 + 0.55, 0.5, -11.0)
s("case_chaos", c8 + 0.95, -9.0, 0.10)
s("de_stop", d8 + 1.00, -2.0); souffle(d8 + 1.18, 0.4, -9.0)
splat(d8 + 1.42, -7.0)
s("de_stop", d8 + 5.90, -2.0); souffle(d8 + 6.10, 0.45, -8.0)
splat(SPLAT, -5.0)
# 9. la crème coule, les Blinks tombent, les marches
coule(p9 + 0.10, 0.95)
s("blink_filant", p9 + 2.35, -7.0, 1.0)
s("blink_filant", p9 + 2.80, -9.0, 1.0)
for q in (3.50, 3.95, 4.30):
    souffle(p9 + q, 0.3, -20.0)
s("blink_filant", p9 + 4.62, -4.0, 1.0)
s("rejoindre_3", p9 + 5.75, -5.0); s("rejoindre_5", p9 + 6.30, -5.0)
s("podium_fanfare", p9 + 7.55, -5.5)
# 10. ensemble ; l’œil ; le logo
for i, q in enumerate((1, 3, 5, 8)):
    s(f"rejoindre_{q}", p10 + 5.77 + 0.02 * i, -9.0)
s("transition", p10 + 7.72, -7.0, 0.40)
s("blink_apparait", p10 + 8.02, -5.0)
s("clic_retour", p10 + 8.87, -8.0)
souffle(p10 + 9.75, 0.8, -13.0)
s("victoire_manche", p10 + 10.10, -4.0)
s("clic_retour", p10 + 11.72, -12.0)

# ------------------------------------------------------------------ mélange
t = np.arange(N) / FS
parle = np.zeros(N)
for a, b, _ in dits:
    parle = np.maximum(parle, np.clip(np.minimum((t - a + 0.22) / 0.18, (b + 0.30 - t) / 0.30), 0, 1))
parle = parle[:, None]
actif = np.abs(mus).max(1) > 1e-4
mus *= db(-19.0 - niveau_integre(mus))
bus = mus * db(-9.0 * parle) + fx * db(-3.5 * parle) * GAIN_FX + voix
sortie = int(0.35 * FS)
bus[-sortie:] *= np.linspace(1, 0, sortie)[:, None]
y, r = mastering(bus)
ecrire_wav(str(F / f"son/film-{VOIX}.wav"), y[:N])
rap = {"duree": DUREE, "plans": D, "voix": [(round(a, 2), round(b, 2), c) for a, b, c in dits], "master": r,
       "niveau_voix": round(niveau_integre(voix), 1), "niveau_fx": round(niveau_integre(fx * GAIN_FX), 1),
       "crete_fx": round(crete_vraie(fx * GAIN_FX), 1)}
(F / f"son/rapport-{VOIX}.json").write_text(json.dumps(rap, ensure_ascii=False, indent=1))
np.savez(F / f"son/pistes-{VOIX}.npz", mus=(mus * db(-9.0 * parle))[::8].astype(np.float32), fx=(fx * db(-3.5 * parle) * GAIN_FX)[::8].astype(np.float32), voix=voix[::8].astype(np.float32))
for a, b in zip(rap["voix"], rap["voix"][1:] + [None]):
    print(a, "" if b is None else f"silence {b[0] - a[1]:.2f}")
print(json.dumps({k: rap[k] for k in ("duree", "master", "niveau_voix", "niveau_fx", "crete_fx")}, ensure_ascii=False))
