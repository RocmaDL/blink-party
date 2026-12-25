"""Tout pour ma pomme : le coffre, ventru, court sur pattes, inquiet pour son trésor. Pied à l’origine, face à la caméra (−Y).

Le couvercle est un modèle à part (`pomme_couvercle`), posé sur l’ancre « Charniere ». Les tas (`pomme_tas_*`) vont sur « Tas »,
deux `pomme_oeil` sur « OeilG » et « OeilD ».
"""
import math

from atelier import Modele
from mathutils import Vector

FINITION = {"bas": 0.88, "occlusion": 0.38, "portee": 0.6}
A, B, N = 1.0, 0.70, 5.0      # demi-largeur, demi-profondeur, carrure : un rectangle aux angles ronds
HAUT, FOND = 0.86, 0.32
OEIL = (0.235, -0.765, 0.695)      # devant, au ras du bord : visibles couvercle ouvert ou fermé, sans cacher le trésor
BOIS, DEDANS = ("C98A55", "B97A48", "D79A64"), "8A4B36"
PROFIL = [(0.82, 0.10), (0.97, 0.32), (1.02, 0.55), (0.99, 0.78)]    # sans fond : personne ne le retourne
POMME = [(0.0, 0.62), (0.30, 0.80), (0.66, 0.72), (0.88, 0.36), (0.84, -0.10), (0.60, -0.58), (0.28, -0.84), (0.0, -0.74)]


def carrer(v):
    """D’un cercle à un rectangle arrondi : le rayon devient une proportion de la largeur et de la profondeur."""
    s = math.hypot(v.x, v.y)
    if s < 1e-6:
        return v
    x, y = (math.copysign(abs(k / s) ** (2.0 / N), k) for k in (v.x, v.y))
    return Vector((s * A * x, s * B * y, v.z))


def bord(x, s):
    """Profondeur du bord en `x`, pour la proportion `s`."""
    return s * B * max(1.0 - abs(x / (s * A)) ** N, 0.0) ** (1.0 / N)


def pomme(r):
    """Contour d’une pomme, dans un carré de demi-côté `r`."""
    pts = POMME + [(-x, y) for x, y in reversed(POMME[1:-1])]
    return [(x * r, y * r) for x, y in pts][::-1]


def rivet(m, position, rotation=(90, 0, 0)):
    m.revolution([(0.045, -0.02), (0.045, 0.012), (0, 0.032)], "lampe", position=position, rotation=rotation, cotes=6)


def bois(c, n):
    if c.z > FOND - 0.01 and (abs(c.x / A) ** N + abs(c.y / B) ** N) ** (1.0 / N) < 0.915:
        return DEDANS
    return BOIS[0] if c.z < 0.32 else (BOIS[1] if c.z < 0.55 else BOIS[2])


def construire():
    m = Modele("pomme_coffre")
    # dehors, bord et dedans d’une seule peau : une cuve à part serait tournée à l’envers
    m.revolution([*PROFIL, (0.90, 0.80), (0.86, FOND), (0, FOND)], bois, cotes=20, deformer=carrer)
    m.revolution([(0.98, 0.74), (1.055, 0.76), (1.055, HAUT - 0.01), (0.89, HAUT - 0.01)], "store", cotes=20, deformer=carrer)
    # deux ferrures corail et leurs rivets
    for s in (-1, 1):
        x0 = s * 0.62
        m.nappe([[(x, -bord(x, r) - 0.028, z) for x in ((x0 - 0.085, x0 + 0.085))] for r, z in PROFIL], 0.05, "store")
        rivet(m, (x0, -bord(x0, 1.01) - 0.05, 0.50))
    # quatre pattes rondes
    for x in (-0.70, 0.70):
        for y in (-0.44, 0.44):
            m.sphere(0.17, "store", position=(x, y, 0.13), cotes=6, etages=4, echelle=(1.1, 1.1, 0.9))
    # la serrure : une pomme, sa feuille, un trou rond comme une bouche inquiète
    y = -bord(0.0, 0.98)
    m.revolution([(0.200, -0.02), (0.190, 0.055), (0, 0.055)], "lampe", position=(0, y, 0.300), rotation=(90, 0, 0), cotes=12)
    m.plaque(pomme(0.158), 0.09, "store", position=(0, y - 0.085, 0.290), rotation=(90, 0, 0), biseau=0.0)
    m.plaque([(0.0, 0.0), (0.08, 0.0), (0.135, 0.07), (0.045, 0.062)], 0.06, "feuille", position=(0.01, y - 0.085, 0.402), rotation=(90, 0, 0), biseau=0.0)
    m.revolution([(0.05, -0.01), (0.05, 0.012), (0, 0.012)], "nuit", position=(0, y - 0.125, 0.278), rotation=(90, 0, 0), cotes=8)
    m.aplats.append(m.pieces[-1][2:4])
    # les paupières et les sourcils, relevés au milieu : il voit les mains venir. L’œil est à part (`pomme_oeil`) pour pouvoir tourner
    for s in (-1, 1):
        x, y, z = s * OEIL[0], OEIL[1], OEIL[2]
        m.revolution([(0.150, 0.150), (0.105, 0.187), (0, 0.213)], BOIS[2], position=(x, y, z), rotation=(-6, s * 22, 0), cotes=9)
        m.tube([(s * 0.12, y - 0.10, z + 0.290), (x + s * 0.02, y - 0.12, z + 0.250), (x + s * 0.17, y - 0.08, z + 0.150)], [0.028, 0.040, 0.028], "6E3A2A", cotes=5)
        m.ancre("OeilD" if s > 0 else "OeilG", (x, y, z))
    m.ancre("Charniere", (0, B, HAUT))
    m.ancre("Tas", (0, 0, FOND))
    return m
