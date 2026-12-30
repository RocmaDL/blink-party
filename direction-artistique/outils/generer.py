"""Générateur de la direction artistique : system/tokens.json et planche.html.

Depuis direction-artistique/, après « npm run composants » à la racine :
    python3 outils/generer.py              # le JSON et la planche, à partir des feuilles de style du site
    python3 outils/generer.py --dessins    # redessine aussi assets/ (demande fontTools)
Puis regarder la planche :
    NODE_PATH=<node_modules avec playwright> node outils/capture.js planche.html captures/planche.png 1440 900

Aucune valeur de l’interface n’est écrite ici : jetons, polices, composants et gestes sont lus dans apps/web. Les dessins
(pions, logo, cases, dés) sortent de formes.py. Exception : la case Chaos du site a été redessinée depuis (tête de mort).
"""
import base64
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *  # noqa: E402,F401
from formes import *  # noqa: E402,F401
import couleurs  # noqa: E402
import typo_fr  # noqa: E402

WEB = os.path.join(RACINE, "..", "apps", "web")
SYSTEM = os.path.join(RACINE, "system")
PSEUDOS = ["Léa", "Samir", "Jo", "Nadia", "Tom", "Inès", "Maxime", "Zoé"]


# ---------------------------------------------------------------------------
# 1. Assets
# ---------------------------------------------------------------------------
def ecrire_assets():
    ecrire("blink-anime.svg", blink_svg(240, "anime"))
    ecrire("blink-ouvert.svg", blink_svg(120, "ouvert", titre="Blink, œil ouvert"))
    ecrire("blink-ferme.svg", blink_svg(120, "ferme", titre="Blink, clin d’œil"))
    for v in ("empile", "horizontal"):
        for t in ("ciel", "lampe", "mono"):
            ecrire(f"logo-{v}-{t}.svg", logo_svg(v, t, anime=(t != "mono")))
    for t in ("ciel", "lampe", "mono"):
        ecrire(f"logo-petit-{t}.svg", logo_svg("horizontal", t, anime=False, petit=True))
    # symbole seul : l’œil sur un carré outremer (icône d’app, favicon)
    s = 120 / BLINK_W * 0.8
    ecrire("logo-symbole.svg", svg(512, 512,
           f'<rect width="120" height="120" rx="28" fill="{OUTREMER}"/>'
           f'<g transform="translate(12 {f(60 - 44 * s)}) scale({f(s)})">{blink(ep=7, etat="ouvert")}</g>',
           titre="Blink Party, symbole", vb="0 0 120 120"))
    ecrire("favicon.svg", svg(32, 32,
           f'<rect width="120" height="120" rx="24" fill="{OUTREMER}"/>'
           f'<g transform="translate(6 {f(60 - 44 * 0.9)}) scale(.9)">{blink(ep=9, cils=False, etat="ouvert")}</g>',
           titre="Blink Party", vb="0 0 120 120"))
    for i, a in enumerate(ASTRES):
        nom, c = JOUEURS[i]
        ecrire(f"pion-{a}.svg", pion_svg(a, "currentColor", "à la couleur du joueur (currentColor)"))
        ecrire(f"pion-{a}-{nom}.svg", pion_svg(a, c, nom))
    for t in TYPES_CASES:
        ecrire(f"case-{t}.svg", case_svg(t))
    ecrire("mira.svg", svg(160, 160, mira(cligne=False), titre="Mira, l’animatrice", vb="0 0 160 160"))
    ecrire("piece.svg", svg(48, 48, piece(), titre="Pièce", vb="0 0 48 48"))
    for v in range(1, 7):
        ecrire(f"de-{v}.svg", svg(100, 100, de(v), titre=f"Dé : {v}", vb="0 0 100 100"))
    ecrire("ciel-tuile.svg", svg(960, 540, champ_etoiles(960, 540, 90, 7, brillantes=4),
                                 titre="Tuile de ciel étoilé, raccordable", vb="0 0 960 540"))


# ---------------------------------------------------------------------------
# 2. tokens.json : les jetons du site, l’astre de chaque joueur, les contrastes
# ---------------------------------------------------------------------------
def lire(chemin, mode="r"):
    with open(os.path.join(WEB, chemin), mode, encoding=None if "b" in mode else "utf-8") as fh:
        return fh.read()


JETONS = json.loads(lire("src/composants/jetons.json"))    # tokens.css, variables résolues
SOLS = ["ciel", "menthe", "peche", "rose", "lilas"]


def contraste(a, b):
    return round(couleurs.contraste(JETONS[a], JETONS[b]), 2)


def ecrire_tokens_json():
    pales = ["papier", "creux", *(f"sol-{s}" for s in SOLS)]
    vifs = [f"sol-{s}-vif" for s in SOLS]
    data = {
        "$description": "Généré par outils/generer.py : apps/web/src/styles/tokens.css, au téléphone (la télé agrandit les formes).",
        "jetons": JETONS,
        "joueurs": {n: {"couleur": JETONS[f"j-{n}"], "astre": NOMS_ASTRES[a], "encre_dessus": contraste("encre", f"j-{n}")}
                    for a, (n, _) in zip(ASTRES, JOUEURS)},
        "contrastes": {**{f"encre/{s}": contraste("encre", s) for s in pales + vifs},
                       **{f"encre-douce/{s}": contraste("encre-douce", s) for s in pales},
                       **{f"perte/{s}": contraste("perte", s) for s in ("papier", "creux")},
                       "c-lampe/c-outremer": contraste("c-lampe", "c-outremer")},
    }
    with open(os.path.join(SYSTEM, "tokens.json"), "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


# ---------------------------------------------------------------------------
# 3. Plateau d’exemple (télé, 1920 × 1080) : décor « Le Potager de Saturne »
# ---------------------------------------------------------------------------
def courbe_boucle(n, cx=640, cy=560, rx=440, ry=330):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n - math.pi / 2
        # boucle déformée, pas une ellipse parfaite
        r = 1 + 0.09 * math.sin(3 * t + 0.6) + 0.05 * math.cos(5 * t)
        pts.append((cx + rx * r * math.cos(t), cy + ry * r * math.sin(t)))
    return pts


SEQUENCE = ["bleue", "bleue", "rouge", "bleue", "chaos", "bleue", "boutique", "bleue", "rouge", "bleue",
            "blink", "bleue", "bleue", "chaos", "rouge", "bleue", "bleue", "boutique", "bleue", "rouge"]


def rosace(n):
    """Décalages des pions sur une même case (pions de 88 px, 62 px dès 4)."""
    if n == 1:
        return [(0, -30)]
    if n == 2:
        return [(-36, -26), (36, -26)]
    if n == 3:
        return [(-46, -16), (0, -50), (46, -16)]
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2
        pts.append((60 * math.cos(a), 60 * math.sin(a) - 10))
    return pts


def etiquette(x, y, m, ancre="middle"):
    txt = PSEUDOS[m]
    c = JOUEURS[m][1]
    w = 34 + len(txt) * 21
    x0 = x - w / 2 if ancre == "middle" else x
    return (f'<g><rect x="{f(x0)}" y="{f(y - 26)}" width="{f(w)}" height="52" rx="26" fill="{c}" stroke="{NUIT}" stroke-width="4"/>'
            f'<text x="{f(x0 + w / 2)}" y="{f(y + 1)}" text-anchor="middle" dominant-baseline="middle" '
            f'font-family="Atkinson Hyperlegible Next, sans-serif" font-weight="700" font-size="36" fill="{NUIT}">{txt}</text></g>')


def effet(x, y, valeur):
    couleur = LAMPE if valeur.startswith("+") else STORE
    return (f'<g transform="translate({f(x)} {f(y)})"><rect x="-34" y="-34" width="{f(108 + 14 * (len(valeur) - 2))}" height="68" rx="34" fill="{NUIT}"/>'
            f'{piece(0, 0, 22)}<text x="32" y="3" dominant-baseline="middle" font-family="Unbounded, sans-serif" '
            f'font-weight="800" font-size="44" fill="{couleur}">{valeur}</text></g>')


def plateau(W=1920, H=1080):
    g = [f'<defs><clipPath id="avant-anneau"><rect x="0" y="575" width="{W}" height="400"/></clipPath></defs>',
         f'<rect width="{W}" height="{H}" fill="{OUTREMER}"/>']
    g.append(f'<g>{champ_etoiles(W, H, 140, 11, rmin=1, rmax=3, brillantes=6, scintille=0.25, omin=.3, omax=.85)}</g>')
    cx, cy = 640, 560
    # Saturne-potager : planète à bandes de terre, anneau en allée de jardin
    anneau = f'<ellipse cx="{cx}" cy="{cy + 14}" rx="320" ry="66" fill="none" stroke="#2A3794" stroke-width="30" transform="rotate(-8 {cx} {cy})"/>'
    g.append(anneau)
    g.append(f'<circle cx="{cx}" cy="{cy}" r="165" fill="#E9A35C" stroke="{NUIT}" stroke-width="8"/>')
    for yy, col in [(-90, "#B8563A"), (-20, "#C96F45"), (50, "#B8563A"), (110, "#C96F45")]:
        w = math.sqrt(max(165 ** 2 - yy ** 2, 0))
        g.append(f'<path d="M{f(cx - w + 14)} {cy + yy} Q{cx} {cy + yy + 26} {f(cx + w - 14)} {cy + yy}" fill="none" stroke="{col}" stroke-width="16" stroke-linecap="round"/>')
    for x, y in [(cx - 70, cy - 145), (cx + 8, cy - 163), (cx + 84, cy - 142)]:
        g.append(f'<path d="M{x} {y} q-18 -40 0 -58 q18 18 0 58Z" fill="{BOUTIQUE}" stroke="{NUIT}" stroke-width="5"/>')
    g.append(f'<g clip-path="url(#avant-anneau)">{anneau}</g>')
    pts = courbe_boucle(len(SEQUENCE), cx, cy)
    d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in pts) + "Z"
    g.append(f'<path d="{d}" fill="none" stroke="{RELEVE}" stroke-width="40" stroke-linejoin="round"/>')
    g.append(f'<path d="{d}" fill="none" stroke="{LAMPE}" stroke-opacity=".55" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round" stroke-linejoin="round"/>')
    s = 96 / 120
    for (x, y), t in zip(pts, SEQUENCE):
        sc = s * (128 / 96 if t == "blink" else 1)
        g.append(f'<g transform="translate({f(x - 60 * sc)} {f(y - 60 * sc)}) scale({f(sc)})">{case(t)}</g>')
    # pions : 5 sur une case (rosace + liste de pseudos vers l’intérieur), 2 sur une autre, 1 seul
    groupes = [(3, [0, 1, 2, 3, 4]), (12, [5, 6]), (17, [7])]
    dessus = []
    for idx, membres in groupes:
        x, y = pts[idx]
        n = len(membres)
        ps = 88 / 120 * (0.7 if n >= 4 else 1)
        for (dx, dy), m in zip(rosace(n), membres):
            g.append(f'<g class="pions-vivants" style="--d:{(m * 1.7) % 5:.1f}s;--du:{5.2 + m * 0.6:.1f}s">'
                     f'<g transform="translate({f(x + dx - 60 * ps)} {f(y + dy - 60 * ps - 18)}) scale({f(ps)})">{pion(ASTRES[m], JOUEURS[m][1])}</g></g>')
        if n <= 3:
            for k, ((dx, dy), m) in enumerate(zip(rosace(n), membres)):
                dessus.append(etiquette(x + dx, y + dy - 100 - k * 58, m))
        else:
            # liste de quai sur un panneau nuit, posée vers l’intérieur du plateau
            lx, ly = x - 250, y + 96
            dessus.append(f'<path d="M{f(lx + 150)} {f(ly - 44)} L{f(x - 20)} {f(y + 40)}" stroke="{LAMPE}" stroke-width="4" stroke-opacity=".7" stroke-linecap="round"/>'
                          f'<rect x="{f(lx - 16)}" y="{f(ly - 44)}" width="200" height="{f(n * 60 + 28)}" rx="26" fill="{NUIT}" opacity=".94"/>')
            for k, m in enumerate(membres):
                dessus.append(etiquette(lx, ly + k * 60, m, "start"))
    g.extend(dessus)
    # effets du récap express, tous ensemble au-dessus des pions et de leur pseudo
    x, y = pts[17]
    g.append(effet(x - 30, y - 200, "+3"))
    x, y = pts[12]
    g.append(effet(x - 30, y - 270, "−3"))
    x, y = pts[3]
    g.append(effet(x + 120, y - 70, "+3"))
    return svg(W, H, "".join(g), titre="Plateau d’exemple : le Potager de Saturne, 20 cases", vb=f"0 0 {W} {H}")


# ---------------------------------------------------------------------------
# 4. Planche : un seul fichier, polices et dessins compris. Le gabarit appelle les fonctions ci-dessous,
# « - » pour un argument qu’on laisse vide : {{joueur 2 haut - coche}}.
# ---------------------------------------------------------------------------
def feuilles():
    """Les feuilles du site : polices (incluses), jetons, bibliothèque de composants, gestes."""
    css = lire("public/mini-jeux/sdk/blink.css")
    police = lambda m: 'url("data:font/woff2;base64,%s")' % base64.b64encode(lire("src/styles/fonts/" + m[1], "rb")).decode()
    return re.sub(r'url\("polices/([^"]+)"\)', police, css) + lire("src/styles/mouvement.css")


def dessin(nom, largeur="", classe=""):
    """Un dessin du site, tel quel, à la taille que lui donne la page."""
    s = re.sub(r"<title>.*?</title>", "", lire(f"public/da/{nom}.svg").strip())
    s = re.sub(r' (width|height|role)="[^"]*"', "", s[:s.index(">")]) + s[s.index(">"):]
    return s.replace("<svg ", f'<svg aria-hidden="true" class="{classe}"' + (f' style="width:{largeur}px"' if largeur else "") + " ", 1)


def joueur(i, regard="", taille="", coche=""):
    """Un pion, avec le balisage de PionJoueur. `regard` : une humeur de mouvement.css."""
    i = int(i)
    couleur = f"var(--j-{JOUEURS[i][0]})"
    signe = '<span class="bp-pion-joueur__coche"><svg class="bp-icone" viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
    return (f'<span class="bp-pion-joueur{" bp-pion-joueur--coche" if coche else ""}" style="--joueur:{couleur}{f";--pion:{taille}px" if taille else ""}" aria-hidden="true">'
            f'<span class="bp-pion-joueur__pion"><span class="pion-boite pions-vivants{f" regard--{regard}" if regard else ""}" style="color:{couleur};--d:{i * 1.7 % 5:.1f}s;--du:{5.2 + i * 0.6:.1f}s">'
            f'<svg viewBox="0 0 120 120">{pion(ASTRES[i], "currentColor")}</svg></span>{signe if coche else ""}</span></span>')


def equipe():
    """Les huit pions au bas du carton (composant Annonce), debout derrière l’arc de la section suivante."""
    retards = [260, 410, 180, 330, 480, 230, 540, 370]
    bas = lambda i: round(66 + 96 * math.sqrt(1 - ((2 * i + 1) / 8 - 1) ** 2))
    return "".join(f'<span style="--delai:{retards[i]}ms;--bas:{bas(i)}px">{joueur(i, "haut-droite" if i < 4 else "haut-gauche")}</span>' for i in range(8))


def colline(*faits):
    """Les huit pions debout sur leur colline (composant Colline). `faits` : ceux qui ont répondu."""
    lignes = []
    for i in range(8):
        x, fait = (i + 0.5) / 8, str(i) in faits
        lignes.append(f'<li class="bp-colline__joueur{" bp-colline__joueur--fait" if fait else ""}" style="--x:{100 * x}%;--y:{round(300 * x * (1 - x))}px;--delai:{i * 370 % 900}ms">'
                      f'{joueur(i, "bas" if fait else "haut-gauche" if x > 0.6 else "haut", coche=fait)}</li>')
    return ('<div class="bp-colline"><svg class="bp-colline__sol" viewBox="0 0 1920 260" preserveAspectRatio="none"><path d="M0 150Q960 0 1920 150V260H0Z"/></svg>'
            f'<ul class="bp-colline__equipe">{"".join(lignes)}</ul></div>')


def construire_planche():
    assert all(JETONS[f"j-{n}"].lower() == c.lower() for n, c in JOUEURS), "les pions de commun.py n’ont plus les couleurs du jeu"
    appels = {
        "css": feuilles, "dessin": dessin, "joueur": joueur, "equipe": equipe, "colline": colline,
        "blink": lambda etat="anime": blink(etat=etat),
        "jeton": lambda nom: JETONS[nom],
        "contraste": lambda a, b: f"{contraste(a, b):.1f}".replace(".", ","),
    }
    with open(os.path.join(ICI, "planche.template.html"), encoding="utf-8") as fh:
        page = re.sub(r"\{\{(\w+)([^{}]*)\}\}", lambda m: appels[m[1]](*("" if a == "-" else a for a in m[2].split())), fh.read())
    with open(os.path.join(RACINE, "planche.html"), "w", encoding="utf-8") as fh:
        fh.write(typo_fr.html(page))


if __name__ == "__main__":
    if "--dessins" in sys.argv:
        ecrire_assets()
        ecrire("plateau-exemple.svg", plateau())
    ecrire_tokens_json()
    construire_planche()
    print("system/tokens.json et planche.html régénérés" + (", assets/ redessinés" if "--dessins" in sys.argv else ""))
