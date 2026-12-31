"""Gabarit commun des cases (DESIGN.md §7) : forme, couleur, symbole nuit en relief.

Le dessus est à z = 0 ; le corps descend à −1,2 m pour rester planté dans les pentes.
"""
import json
import math
import pathlib

import bmesh
from mathutils import Matrix

from atelier import Modele

FINITION = {"bas": 0.62, "occlusion": 0.45, "portee": 0.35}
PROFONDEUR = 1.2


def disque(r, n=28):
    return [(r * math.cos(math.tau * i / n), r * math.sin(math.tau * i / n)) for i in range(n)]


def arrondi(sommets, r, n=5):
    """Polygone aux coins arrondis."""
    contour = []
    k = len(sommets)
    for i in range(k):
        (px, py), (x, y), (sx, sy) = sommets[i - 1], sommets[i], sommets[(i + 1) % k]
        a, b = math.hypot(px - x, py - y), math.hypot(sx - x, sy - y)
        d = min(r, a / 2, b / 2)
        p, q = (x + (px - x) * d / a, y + (py - y) * d / a), (x + (sx - x) * d / b, y + (sy - y) * d / b)
        for j in range(n + 1):
            t = j / n
            contour.append(tuple((1 - t) ** 2 * p[c] + 2 * t * (1 - t) * (x, y)[c] + t * t * q[c] for c in (0, 1)))
    return contour


def echelle(contour, k):
    return [(x * k, y * k) for x, y in contour]


# Profil d’une case, du fond au milieu du dessus : (part du contour, hauteur). Corps, plateau biseauté, liseré en relief.
PROFIL = [(0.95, -0.16 - PROFONDEUR), (0.95, -0.19), (1.0, -0.18), (1.0, -0.06), (0.982, -0.018), (0.94, 0.0), (0.90, 0.016), (0.84, 0.016), (0.84, 0.0)]


def socle(nom, contour, couleur, clair, sombre):
    """Corps sombre, plateau biseauté de la couleur du type, liseré clair. D’un seul tenant, sans face cachée : il y a près
    de quatre-vingts cases sur le plateau, chaque triangle y compte."""
    m = Modele(nom, sol=False)
    m.pose = True
    bm = bmesh.new()
    anneaux = [[bm.verts.new((x * k, y * k, z)) for x, y in contour] for k, z in PROFIL]
    bm.faces.new(anneaux[0][::-1])
    bm.faces.new(anneaux[-1])
    n = len(contour)
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))

    def teinte(c, normale):
        if c.z < -0.17:
            return sombre
        return clair if c.z > 0.012 or (c.z > 0.004 and normale.z < 0.4) else couleur

    m._ajouter(bm, teinte, Matrix.Identity(4))
    return m


def _reglages():
    chemin = pathlib.Path(__file__).resolve().parents[2] / "apps" / "server" / "src" / "moteur" / "reglages.json"
    return json.loads(chemin.read_text(encoding="utf-8"))


def reglage(cle, defaut=None):
    """Valeur d’économie du serveur : le chiffre gravé sur une case ne peut pas mentir. `defaut` : si la clé n’existe pas encore."""
    cases = _reglages()["cases"]
    return int(cases[cle] if defaut is None else cases.get(cle, defaut))


def reglage_du_soir(cle):
    """La même valeur au Crépuscule, multipliée par le facteur des réglages."""
    r = _reglages()
    return int(round(r["cases"][cle] * r["attractions"]["crepuscule"]["facteur"]))


def valeur(m, signe, n, hauteur=0.70):
    """« +4 » ou « −2 » en grand relief. L’ancre porte la valeur : un test la compare aux réglages."""
    m.texte("%s%d" % (signe, n), hauteur, 0.10, "nuit", position=(0, 0, 0.05), rotation=(0, 0, 0), espace=1.12)
    m.ancre("Valeur_%d" % n, (0, 0, 0))


def barre(m, l, h, position=(0, 0), couleur="nuit", relief=0.09):
    m.plaque(arrondi([(-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2), (-l / 2, h / 2)], min(l, h) * 0.32, 3), relief, couleur, position=(*position, relief / 2), biseau=0.02)
