"""Tout pour ma pomme : ce que montre la cloche de celui qui partage, une petite assiette et une pièce coupée en deux. Pied à l’origine."""
import math

from atelier import Modele
from modeles.pomme_piece import CHOCOLAT, CHOCOLAT_CLAIR, CUIVRE_SOMBRE

FINITION = {"bas": 0.90, "occlusion": 0.35, "portee": 0.3}


def construire():
    m = Modele("pomme_part", sol=False)
    m.revolution([(0, 0), (0.26, 0), (0.40, 0.05), (0.39, 0.075), (0.27, 0.035), (0, 0.035)], lambda c, n: "joueur" if math.hypot(c.x, c.y) > 0.31 and n.z > 0.2 else "lampe", cotes=18)
    # deux moitiés égales, déballées : le chocolat devant, son papier corail derrière
    for s in (-1, 1):
        rot, pos = (68, s * 16, 0), (s * 0.055, 0.0, 0.225)
        for r, epais, avance, teinte in ((0.250, 0.05, 0.0, "store"), (0.205, 0.05, -0.045, CHOCOLAT_CLAIR)):
            demi = [(s * r * math.cos(a), r * math.sin(a)) for a in [math.radians(-90 + 180 * k / 8) for k in range(9)]]
            m.plaque(demi if s > 0 else demi[::-1], epais, lambda c, n, t=teinte: t if abs(n.z) > 0.5 else (CHOCOLAT if t == CHOCOLAT_CLAIR else CUIVRE_SOMBRE),
                     position=(pos[0], pos[1] + avance, pos[2] - avance * 0.4), rotation=rot, biseau=0.0)
    return m
