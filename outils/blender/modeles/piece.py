"""Pièce argentée, bord cranté, étoile à huit rais d’Aperçu en relief sur les deux faces. Debout, face à la caméra. Ø 0,7 m."""
import math

from atelier import Modele

FINITION = {"bas": 0.88, "occlusion": 0.45}


def construire():
    m = Modele("piece", sol=False)
    crans = [((0.35 if i % 2 else 0.325) * math.cos(math.tau * i / 28), (0.35 if i % 2 else 0.325) * math.sin(math.tau * i / 28)) for i in range(28)]
    m.plaque(crans, 0.10, "trait", position=(0, 0, 0.35), rotation=(90, 0, 0), biseau=0.0)
    for cote in (1, -1):
        m.revolution([(0, 0), (0.29, 0), (0.29, 0.035), (0.24, 0.035), (0.23, 0.02), (0, 0.02)], "argent", position=(0, -cote * 0.05, 0.35), rotation=(90 * cote, 0, 0), cotes=24)
        etoile = [((0.18 if i % 4 == 0 else 0.11 if i % 4 == 2 else 0.055) * math.cos(math.tau * i / 16), (0.18 if i % 4 == 0 else 0.11 if i % 4 == 2 else 0.055) * math.sin(math.tau * i / 16)) for i in range(16)]
        m.plaque(etoile, 0.03, "trait", position=(0, -cote * 0.082, 0.35), rotation=(90, 0, 0), biseau=0.0)
    m.ancre("Centre", (0, 0, 0.35))
    return m
