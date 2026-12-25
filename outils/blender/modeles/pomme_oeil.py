"""Tout pour ma pomme : un œil du coffre, à poser sur ses ancres « OeilG » et « OeilD ». Origine au centre, regard vers l’avant (−Y).

À part, pour que la scène le tourne vers les mains qui arrivent."""
from atelier import Modele

FINITION = {"bas": 0.95, "occlusion": 0.10, "portee": 0.1}


def construire():
    m = Modele("pomme_oeil", sol=False)
    m.sphere(0.195, "lampe", cotes=10, etages=5)
    m.revolution([(0.098, 0.150), (0.080, 0.192), (0, 0.206)], "nuit", rotation=(90, 0, 0), cotes=9)
    m.aplats.append(m.pieces[-1][2:4])
    m.revolution([(0.032, 0.190), (0, 0.222)], "FFFFFF", position=(-0.035, 0, 0.045), rotation=(90, 0, 0), cotes=5)
    m.aplats.append(m.pieces[-1][2:4])
    return m
