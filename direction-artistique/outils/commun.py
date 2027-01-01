"""Outils communs du générateur graphique de Blink Party.

Repris d’Aperçu (design/univers/outils/commun.py, même client) et adapté :
- conservés tels quels : f(), svg(), etoile_path() (étoile à huit rais
  inégaux d’Aperçu, utilisée ici pour le ciel du plateau et la couronne de
  Mira), champ_etoiles() ;
- remplacés : la palette (celle de Blink Party, voir system/tokens.json) et la
  vectorisation du texte (Unbounded au lieu de Young Serif).

Tout ce qui est dessiné ici sort en SVG statique dans ../assets/.
Relancer : python3 outils/generer.py (depuis direction-artistique/).
"""
import math
import os
import random

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
ASSETS = os.path.join(RACINE, "assets")

# Palette ------------------------------------------------------------------
# Fonds repris d’Aperçu (« heure bleue ») ; le reste est propre à Blink Party.
OUTREMER = "#14206E"   # le ciel autour du plateau (Aperçu)
NUIT = "#0E1652"       # contour des dessins, encre des textes (Aperçu)
RUE = "#080D3A"        # le plus profond du ciel (Aperçu)
RELEVE = "#1C2A86"     # la route du plateau d’exemple (Aperçu « ciel-relevé »)
TRAIT = "#6D78C8"      # bordures sur fond sombre, jamais du texte (Aperçu)
LAMPE = "#FFF3D6"      # blanc des yeux, texte sur le ciel (Aperçu)
BRUME = "#B9C2F0"      # case générique (Aperçu)
STORE = "#FF6B4A"      # case rouge, perte (Aperçu « store »)

BLINK = "#FFD23F"      # le jaune n’appartient qu’au Blink
BLINK_FONCE = "#C98A00"
ARGENT = "#DCE3FF"     # pièces
ARGENT_FONCE = "#8C97D6"

CASE_BLEUE = "#3F86FF"
CASE_ROUGE = STORE
BOUTIQUE = "#33D69F"
CHAOS = "#FF6FD8"      # la vieille case Chaos de assets/ ; dans le jeu elle est rouge (--c-chaos)
GENERIQUE = BRUME

# Les 10 couleurs de joueur, dans l’ordre d’attribution par défaut.
JOUEURS = [
    ("tomate", "#FF3D2E"),
    ("ciel", "#7AB4FF"),
    ("pomme", "#C8F290"),
    ("lilas", "#9670FF"),
    ("mandarine", "#FFA114"),
    ("lagon", "#3FE6E6"),
    ("rose", "#F7699F"),
    ("lune", "#F4F1E4"),
    ("canard", "#1F998B"),
    ("caramel", "#B28668"),
]


def f(x):
    """Arrondi compact pour les coordonnées (Aperçu)."""
    s = f"{x:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def etoile_path(cx, cy, r, *, court=0.42, creux=0.11, rot=0.0, queue=1.0,
                pince=0.35, lat=1.0):
    """Étoile d’Aperçu : huit rais, quatre longs et quatre courts (copie)."""
    pts = []
    for i in range(8):
        a = math.radians(i * 45 + rot)
        L = r if i % 2 == 0 else r * court
        if i == 4:
            L *= queue
        if i in (2, 6):
            L *= lat
        pts.append((a, L))
    d = []
    for i in range(8):
        a, L = pts[i]
        tx, ty = cx + L * math.sin(a), cy - L * math.cos(a)
        if i == 0:
            d.append(f"M{f(tx)} {f(ty)}")
        am = a + math.radians(22.5)
        vx, vy = cx + r * creux * math.sin(am), cy - r * creux * math.cos(am)
        c1x, c1y = cx + L * pince * math.sin(a), cy - L * pince * math.cos(a)
        a2, L2 = pts[(i + 1) % 8]
        n2x, n2y = cx + L2 * math.sin(a2), cy - L2 * math.cos(a2)
        c2x, c2y = cx + L2 * pince * math.sin(a2), cy - L2 * pince * math.cos(a2)
        d.append(f"Q{f(c1x)} {f(c1y)} {f(vx)} {f(vy)}")
        d.append(f"Q{f(c2x)} {f(c2y)} {f(n2x)} {f(n2y)}")
    d.append("Z")
    return "".join(d)


# Forme canonique de l’étoile d’Aperçu (outils/logo.py, FORME)
FORME_APERCU = dict(court=0.78, creux=0.34, pince=0.6, queue=1.16, lat=0.92, rot=-4)


def svg(w, h, corps, *, titre="", desc="", extra="", vb=None, cls=""):
    """Enveloppe SVG accessible (Aperçu)."""
    vb = vb or f"0 0 {f(w)} {f(h)}"
    t = f"<title>{titre}</title>" if titre else ""
    dd = f"<desc>{desc}</desc>" if desc else ""
    c = f' class="{cls}"' if cls else ""
    role = ' role="img"' if titre else ' aria-hidden="true"'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" '
            f'width="{f(w)}" height="{f(h)}"{role}{c}{extra}>{t}{dd}{corps}</svg>\n')


def ecrire(nom, contenu):
    chemin = os.path.join(ASSETS, nom)
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin, "w", encoding="utf-8") as fh:
        fh.write(contenu)
    return chemin


def champ_etoiles(w, h, n, graine, *, rmin=0.8, rmax=2.6, couleur=LAMPE,
                  omin=0.25, omax=0.9, brillantes=0, scintille=0.0,
                  zone=None, classe_sc="sc"):
    """Champ d’étoiles déterministe (Aperçu). Rayons relevés pour la télé :
    à 3 m, une étoile de moins de 1,5 px disparaît."""
    rng = random.Random(graine)
    out = []
    k = 0
    while k < n:
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        if zone and not zone(x, y):
            continue
        k += 1
        t = rng.random() ** 2.6
        r = rmin + (rmax - rmin) * t
        o = omin + (omax - omin) * (0.35 + 0.65 * t) * rng.uniform(0.7, 1.0)
        attr = ""
        if scintille and rng.random() < scintille:
            d = rng.uniform(0, 6.3)
            du = rng.uniform(3.2, 7.4)
            attr = f' class="{classe_sc}" style="--d:{d:.1f}s;--du:{du:.1f}s"'
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{couleur}" '
                   f'opacity="{o:.2f}"{attr}/>')
    for _ in range(brillantes):
        while True:
            x, y = rng.uniform(20, w - 20), rng.uniform(20, h - 20)
            if not zone or zone(x, y):
                break
        r = rng.uniform(6, 11)
        attr = ""
        if scintille:
            attr = (f' class="{classe_sc}" style="--d:{rng.uniform(0, 5):.1f}s;'
                    f'--du:{rng.uniform(4, 8):.1f}s"')
        out.append(f'<g{attr}><path d="{etoile_path(x, y, r, **FORME_APERCU)}" '
                   f'fill="{couleur}"/></g>')
    return "".join(out)


# Texte vectorisé (Unbounded) ----------------------------------------------
# Comme chez Aperçu : le logo ne dépend d’aucune police chargée, il est fait
# de tracés tirés de la police puis retouchés.
_INSTANCES = {}


def police(graisse):
    """Instance statique d’Unbounded à la graisse demandée (axe wght 200–900)."""
    if graisse not in _INSTANCES:
        from fontTools.ttLib import TTFont
        from fontTools.varLib import instancer
        src = TTFont(os.path.join(ICI, "Unbounded-wght.ttf"))
        _INSTANCES[graisse] = instancer.instantiateVariableFont(src, {"wght": graisse})
    return _INSTANCES[graisse]


def glyphe_path(graisse, nom_glyphe, x, y, echelle):
    """Tracé SVG d’un glyphe, origine sur la ligne de base, y vers le bas."""
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    p = police(graisse)
    gs = p.getGlyphSet()
    pen = SVGPathPen(gs, ntos=f)
    gs[nom_glyphe].draw(TransformPen(pen, (echelle, 0, 0, -echelle, x, y)))
    return pen.getCommands(), p["hmtx"][nom_glyphe][0] * echelle


def texte_path(txt, x, y, taille, graisse=700, approche=0.0, ancre="start"):
    """Mot en tracés. approche en em, ancre start|middle|end."""
    p = police(graisse)
    cmap = p.getBestCmap()
    e = taille / p["head"].unitsPerEm
    largeur = sum(p["hmtx"][cmap[ord(c)]][0] * e for c in txt) + approche * taille * (len(txt) - 1)
    if ancre == "middle":
        x -= largeur / 2
    elif ancre == "end":
        x -= largeur
    d = []
    for c in txt:
        g = cmap[ord(c)]
        cmd, adv = glyphe_path(graisse, g, x, y, e)
        d.append(cmd)
        x += adv + approche * taille
    return "".join(d), largeur
