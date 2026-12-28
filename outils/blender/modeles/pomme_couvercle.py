"""Tout pour ma pomme : le couvercle du coffre, avec sa queue et sa feuille de pomme.

L’origine est la charnière, au bord arrière : le couvercle s’étend vers l’avant (−Y). Il s’ouvre en tournant autour de X."""
from atelier import Modele
from modeles.pomme_coffre import A, B, BOIS, DEDANS, N, carrer
from mathutils import Vector

FINITION = {"bas": 0.88, "occlusion": 0.40, "portee": 0.5}
DOME = [(1.0, 0.10), (0.95, 0.27), (0.74, 0.45), (0.38, 0.54), (0, 0.56)]


def hauteur(x, y):
    """Hauteur du dôme en un point, pour y coucher les ferrures."""
    s = (abs(x / A) ** N + abs(y / B) ** N) ** (1.0 / N)
    for (s1, z1), (s0, z0) in zip(DOME, DOME[1:]):
        if s >= s0:
            return z0 + (z1 - z0) * (s - s0) / (s1 - s0)
    return DOME[-1][1]


def bois(c, n):
    x, y = c.x, c.y
    if c.z < hauteur(x, y) - 0.05 and (abs(x / A) ** N + abs(y / B) ** N) ** (1.0 / N) < 0.90:
        return DEDANS
    if c.z < 0.06:
        return "store"      # le dessous du bandeau
    return BOIS[2] if c.z < 0.27 else (BOIS[1] if c.z < 0.45 else BOIS[0])


def construire():
    m = Modele("pomme_couvercle", sol=False)
    centre = Vector((0, -B, 0))
    # dehors et dedans d’une seule peau
    m.revolution([(0, 0.40), (0.66, 0.33), (0.89, 0.01), (1.055, 0.01), *DOME], bois, position=centre, cotes=16, deformer=carrer)
    m.revolution([(1.055, 0.01), (1.055, 0.11), (0.97, 0.14)], "store", position=centre, cotes=16, deformer=carrer)
    for s in (-1, 1):
        x0 = s * 0.62
        m.nappe([[(x, y - B, hauteur(x, y) + 0.022) for x in (x0 + 0.085, x0 - 0.085)] for y in (-0.655, -0.52, -0.27, 0.27, 0.655)], 0.05, "store")
    # la queue et la feuille : ce coffre a la forme de son nom
    m.tube([(0, -B, 0.52), (0.02, -B, 0.68), (0.09, -B - 0.02, 0.80)], [0.060, 0.045, 0.060], "6E3A2A", cotes=5)
    m.feuille(-22, 0.46, 0.15, 40, 74, "feuille", base=(0.03, -B, 0.66), epaisseur=0.045, pli=0.24, n=2)
    return m
