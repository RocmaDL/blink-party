"""Grappe de cristaux de l’Observatoire : cinq prismes à pointe, inclinés vers l’extérieur, sur un socle de roche. Hauteur 1,7 m."""
from atelier import Modele

FINITION = {"bas": 0.55, "occlusion": 0.5}


def construire():
    m = Modele("cristaux")
    m.boule(0.72, "trait", (0, 0, 0.10), 6, bosses=0.16, cotes=9, etages=6, echelle=(1.15, 1, 0.42))
    for x, y, h, r, rx, ry, teinte in ((0, 0.05, 1.55, 0.27, 4, 3, "lilas"), (0.38, -0.10, 1.05, 0.21, 6, 24, "ciel"), (-0.38, -0.02, 1.15, 0.22, -3, -22, "B79BFF"), (0.08, -0.36, 0.78, 0.17, 26, 4, "ciel"), (-0.14, 0.36, 0.86, 0.18, -24, -6, "lilas")):
        m.revolution([(0, 0), (r * 0.82, 0), (r, h * 0.62), (r * 0.62, h * 0.86), (0, h)], teinte, position=(x, y, 0.05), rotation=(rx, ry, 17), cotes=6)
    return m
