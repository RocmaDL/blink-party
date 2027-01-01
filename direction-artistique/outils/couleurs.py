"""Vérification de la palette de Blink Party : contrastes WCAG et daltonisme.

Lancer : python3 outils/couleurs.py  (depuis direction-artistique/)
Sortie : un rapport texte, et captures/couleurs-rapport.json.

Méthodes
- Contraste : formule de luminance relative WCAG 2.x (sRGB linéarisé).
- Daltonisme : matrices de Machado, Oliveira et Fernandes (2009), sévérité 1,0
  (dichromatie complète : protanopie, deutéranopie, tritanopie), appliquées en
  RGB linéaire. C’est le même modèle que l’émulation de Chrome DevTools.
  Achromatopsie : luminance seule.
- Écart perçu : CIEDE2000 (ΔE00) entre chaque paire de couleurs simulées.
  Repères usuels : < 10 difficile à distinguer sur un petit objet vu de loin,
  10 à 20 distinct côte à côte, > 20 net.

Couleurs : celles de system/tokens.json, que outils/generer.py copie du site.
Une couleur nouvelle s’ajoute d’abord dans apps/web/src/styles/tokens.css.
"""
import itertools
import json
import math
import os

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)

# Noms des jetons, sans « c- » ni « j- » dans le rapport.
SOLS = ["papier", "creux", "sol-ciel", "sol-menthe", "sol-peche", "sol-rose", "sol-lilas"]
TEXTES = ["encre", "encre-douce", "perte"]
CIEL = ["c-outremer", "c-nuit", "c-rue"]              # la nuit : le ciel du plateau, le générique
TEXTES_CIEL = ["c-lampe", "c-brume"]
JOUEURS = ["j-tomate", "j-ciel", "j-pomme", "j-lilas", "j-mandarine", "j-lagon", "j-rose", "j-lune", "j-canard",
           "j-caramel"]
CASES = ["c-case-bleue", "c-case-rouge", "c-blink", "c-boutique", "c-chaos", "c-serre", "c-cueillette", "c-citerne",
         "c-generique"]


def lire(*noms):
    with open(os.path.join(RACINE, "system", "tokens.json"), encoding="utf-8") as fh:
        jetons = json.load(fh)["jetons"]
    return {n.removeprefix("c-").removeprefix("j-"): jetons[n] for n in noms}


MACHADO = {
    "protanopie": [[0.152286, 1.052583, -0.204868],
                   [0.114503, 0.786281, 0.099216],
                   [-0.003882, -0.048116, 1.051998]],
    "deuteranopie": [[0.367322, 0.860646, -0.227968],
                     [0.280085, 0.672501, 0.047413],
                     [-0.011820, 0.042940, 0.968881]],
    "tritanopie": [[1.255528, -0.076749, -0.178779],
                   [-0.078411, 0.930809, 0.147602],
                   [0.004733, 0.691367, 0.303900]],
}


def hex_rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def delin(c):
    c = min(max(c, 0.0), 1.0)
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def luminance(h):
    r, g, b = (lin(c) for c in hex_rgb(h))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contraste(a, b):
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def simuler(h, type_):
    rgb = [lin(c) for c in hex_rgb(h)]
    if type_ == "achromatopsie":
        y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
        out = [y, y, y]
    else:
        m = MACHADO[type_]
        out = [sum(m[i][j] * rgb[j] for j in range(3)) for i in range(3)]
    return "#" + "".join(f"{round(delin(c) * 255):02X}" for c in out)


def lab(h):
    r, g, b = (lin(c) for c in hex_rgb(h))
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = (0.2126 * r + 0.7152 * g + 0.0722 * b)
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883

    def fn(t):
        return t ** (1 / 3) if t > 216 / 24389 else (24389 / 27 * t + 16) / 116
    fx, fy, fz = fn(x), fn(y), fn(z)
    return 116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)


def de2000(h1, h2):
    L1, a1, b1 = lab(h1)
    L2, a2, b2 = lab(h2)
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2)
    Cb = (C1 + C2) / 2
    G = 0.5 * (1 - math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)))
    a1p, a2p = (1 + G) * a1, (1 + G) * a2
    C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360
    h2p = math.degrees(math.atan2(b2, a2p)) % 360
    dLp = L2 - L1
    dCp = C2p - C1p
    if C1p * C2p == 0:
        dhp = 0
    else:
        dhp = h2p - h1p
        if dhp > 180:
            dhp -= 360
        elif dhp < -180:
            dhp += 360
    dHp = 2 * math.sqrt(C1p * C2p) * math.sin(math.radians(dhp / 2))
    Lbp = (L1 + L2) / 2
    Cbp = (C1p + C2p) / 2
    if C1p * C2p == 0:
        hbp = h1p + h2p
    elif abs(h1p - h2p) <= 180:
        hbp = (h1p + h2p) / 2
    elif h1p + h2p < 360:
        hbp = (h1p + h2p + 360) / 2
    else:
        hbp = (h1p + h2p - 360) / 2
    T = (1 - 0.17 * math.cos(math.radians(hbp - 30)) + 0.24 * math.cos(math.radians(2 * hbp))
         + 0.32 * math.cos(math.radians(3 * hbp + 6)) - 0.20 * math.cos(math.radians(4 * hbp - 63)))
    dth = 30 * math.exp(-((hbp - 275) / 25) ** 2)
    Rc = 2 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7))
    Sl = 1 + 0.015 * (Lbp - 50) ** 2 / math.sqrt(20 + (Lbp - 50) ** 2)
    Sc = 1 + 0.045 * Cbp
    Sh = 1 + 0.015 * Cbp * T
    Rt = -math.sin(math.radians(2 * dth)) * Rc
    return math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh))


VISIONS = ["normale", "protanopie", "deuteranopie", "tritanopie", "achromatopsie"]


def paires(groupe):
    res = {}
    for v in VISIONS:
        sim = {k: (h if v == "normale" else simuler(h, v)) for k, h in groupe.items()}
        ds = sorted(((de2000(sim[a], sim[b]), a, b) for a, b in itertools.combinations(groupe, 2)))
        res[v] = {"simulees": sim, "paires": [(round(d, 1), a, b) for d, a, b in ds]}
    return res


def main():
    rapport = {"contrastes": {}, "joueurs": {}, "cases": {}}
    joueurs, cases = lire(*JOUEURS), lire(*CASES)
    print("== Contrastes WCAG (texte ≥ 4,5:1 ; grand texte et formes ≥ 3:1)")
    for textes, fonds in ((TEXTES, SOLS), (TEXTES_CIEL, CIEL)):
        for (nt, te), (nf, fo) in itertools.product(lire(*textes).items(), lire(*fonds).items()):
            c = rapport["contrastes"][f"{nt}/{nf}"] = round(contraste(te, fo), 2)
            print(f"  {nt:12s} sur {nf:12s} {c:5.2f}")
    print("  -- encre posée sur une couleur (≥ 4,5:1), et cette couleur sur le ciel du plateau (≥ 3:1)")
    encre, outremer = lire("encre")["encre"], lire("c-outremer")["outremer"]
    for n, h in {**joueurs, **cases}.items():
        dessus = rapport["contrastes"][f"encre/{n}"] = round(contraste(encre, h), 2)
        ciel = rapport["contrastes"][f"{n}/outremer"] = round(contraste(h, outremer), 2)
        print(f"  {n:12s} {h}  encre dessus {dessus:5.2f}  sur outremer {ciel:5.2f}")

    for nom, groupe in (("joueurs", joueurs), ("cases", cases)):
        print(f"\n== Daltonisme : {nom} (ΔE00 des 3 paires les plus proches)")
        res = paires(groupe)
        rapport[nom] = res
        for v in VISIONS:
            p = res[v]["paires"][:3]
            print(f"  {v:13s} " + " ; ".join(f"{a}/{b} {d}" for d, a, b in p))
    os.makedirs(os.path.join(RACINE, "captures"), exist_ok=True)
    with open(os.path.join(RACINE, "captures", "couleurs-rapport.json"), "w", encoding="utf-8") as fh:
        json.dump(rapport, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
