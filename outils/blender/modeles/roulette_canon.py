"""La roulette à tartes : le canon, une marmite de cuivre qui crache des tartes. Rien d’une arme : un ventre de casserole, une
gueule cannelée comme un moule à cannelé, des lèvres corail, un entonnoir en guise de chapeau.

L’origine est l’axe de bascule (les deux tourillons, selon X). La gueule regarde l’avant (−Y, donc +Z dans Godot).
Modèles à part, posés sur ses ancres : `roulette_yeux` (« Yeux ») et `roulette_manivelle` (« Manivelle »).
"""
import math

from atelier import Modele
from mathutils import Vector

FINITION = {"bas": 0.80, "occlusion": 0.45, "portee": 0.6}
CUIVRE, CUIVRE_CLAIR, CUIVRE_SOMBRE = "E08B5E", "FFC3A0", "B4583A"
AXE = (90, 0, 0)    # l’axe Z d’un profil devient l’avant


def construire():
    m = Modele("roulette_canon", sol=False)

    def panse(c, n):
        """Un reflet clair sur le dessus du ventre, comme sur une casserole bien frottée."""
        a = math.degrees(math.atan2(c.x, c.y))
        return CUIVRE_CLAIR if 26 < abs(a) < 52 and -0.62 < c.z < 0.60 else CUIVRE

    ventre = [(0, -0.98), (0.30, -0.96), (0.56, -0.84), (0.74, -0.60), (0.83, -0.28), (0.84, 0.05), (0.78, 0.36), (0.66, 0.62), (0.57, 0.80), (0.55, 0.88)]
    m.revolution(ventre, panse, rotation=AXE, cotes=28)

    def canneler(v):
        """Les cannelures naissent au col et s’ouvrent vers les lèvres."""
        a = math.atan2(v.y, v.x)
        k = 1.0 + 0.075 * min(max((v.z - 0.84) / 0.30, 0.0), 1.0) * math.cos(12.0 * a)
        return Vector((v.x * k, v.y * k, v.z))

    def creux(c, n):
        return CUIVRE if math.cos(12.0 * math.atan2(c.y, c.x)) > 0 else CUIVRE_SOMBRE

    m.revolution([(0.54, 0.84), (0.61, 0.97), (0.76, 1.22), (0.70, 1.27)], creux, rotation=AXE, cotes=48, deformer=canneler)
    # la gueule : des lèvres rondes, un gosier nuit
    m.anneau(0.68, 0.145, "store", position=(0, -1.30, 0), rotation=AXE, cotes=30, section=8)
    m.revolution([(0.62, 1.34), (0.52, 1.20), (0.48, 0.92), (0, 0.80)], "nuit", rotation=AXE, cotes=24)
    # deux cerclages corail, leurs rivets crème
    for z, r in ((-0.46, 0.795), (0.38, 0.775)):
        m.revolution([(r - 0.05, z - 0.10), (r + 0.045, z - 0.085), (r + 0.055, z), (r + 0.035, z + 0.085), (r - 0.06, z + 0.10)], "store", rotation=AXE, cotes=28)
        for i in range(8):
            a = math.tau * (i + 0.5) / 8
            m.revolution([(0.050, -0.03), (0.050, 0.015), (0, 0.040)], "lampe", position=((r + 0.055) * math.sin(a), -z, (r + 0.055) * math.cos(a)), rotation=(0, math.degrees(a), 0), cotes=6)
    # tourillons
    for s in (-1, 1):
        m.revolution([(0.15, 0), (0.15, 0.25), (0.11, 0.29), (0, 0.29)], CUIVRE_SOMBRE, position=(s * 0.80, 0, 0), rotation=(0, s * 90, 0), cotes=14)
    # culot : le moyeu où tourne la manivelle
    m.revolution([(0.24, 0.92), (0.24, 1.02), (0.18, 1.07), (0, 1.07)], "store", rotation=(-90, 0, 0), cotes=18)
    # l’entonnoir de chargement, posé comme un chapeau, un peu de travers
    incline = (-10, 7, 0)
    m.revolution([(0.20, 0.60), (0.20, 0.98), (0.27, 1.06), (0.55, 1.40), (0.60, 1.42), (0.60, 1.48), (0.53, 1.48), (0.24, 1.12), (0, 1.08)],
                 lambda c, n: "lampe" if c.z > 1.39 else ("nuit" if n.z > 0.2 and math.hypot(c.x, c.y) < 0.26 else (CUIVRE_SOMBRE if n.z > 0.2 else CUIVRE)),
                 position=(0, 0.16, 0), rotation=incline, cotes=24)
    m.revolution([(0.20, 0.885), (0.265, 0.90), (0.265, 0.98), (0.20, 1.0)], "store", position=(0, 0.16, 0), rotation=incline, cotes=18)
    # l’arcade de cuivre où se nichent les yeux, d’un seul bourrelet, derrière les lèvres
    m.sphere(0.25, CUIVRE, position=(0, -0.66, 0.66), cotes=18, etages=8, echelle=(2.05, 1.05, 0.95))
    m.ancre("Bouche", (0, -1.44, 0))
    m.ancre("Entonnoir", (0.18, 0.40, 1.47))
    m.ancre("Manivelle", (0, 1.07, 0))
    m.ancre("Yeux", (0, -0.74, 0.80))
    return m
