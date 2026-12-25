"""Le podium de la fin de partie : trois marches chiffrées sous une arche d’ampoules, et une terrasse pour les autres.

L’avant regarde la caméra (−Y). Le haut du plateau des marches est à z = 0, la terrasse 1,7 m plus bas : personne ne
cache personne. Les pseudos et les scores sont écrits par Godot sur les ancres « Plaque_n » et « Nom_n ».
Aucun jaune : le doré arrive avec l’œil, au-dessus du gagnant.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.84, "occlusion": 0.5, "portee": 1.6}
LARGE, PROFOND = 3.8, 2.8
# rang : (x, hauteur de la marche, hauteur du chiffre, teinte du dessus)
MARCHES = {1: (0.0, 3.95, 1.10, "store"), 2: (-3.95, 3.25, 0.85, "ciel"), 3: (3.95, 2.75, 0.70, "boutique")}
TERRASSE = -1.7
PAS_AUTRES = 3.35


def ovale(rx, ry, n=44, e=3.2):
    """Contour entre l’ellipse et le rectangle, comme le quai du lobby."""
    pts = []
    for i in range(n):
        a = math.tau * i / n
        c, s = math.cos(a), math.sin(a)
        pts.append((rx * math.copysign(abs(c) ** (2 / e), c), ry * math.copysign(abs(s) ** (2 / e), s)))
    return pts


def construire():
    m = Modele("podium", sol=False)
    # plateau des marches et terrasse, chacun avec son liseré clair
    m.plaque(ovale(7.1, 2.9), 1.75, "releve", position=(0, 0.5, -0.99), biseau=0.06)
    m.plaque(ovale(7.25, 3.05), 0.16, "lampe", position=(0, 0.5, -0.08), biseau=0.05)
    m.plaque(ovale(9.2, 3.8), 0.70, "trait", position=(0, -1.8, TERRASSE - 0.47), biseau=0.08)
    m.plaque(ovale(9.4, 4.0), 0.18, "releve", position=(0, -1.8, TERRASSE - 0.09), biseau=0.05)
    # les trois marches : corps, plaque nuit où Godot écrit, dessus de couleur qui déborde
    for rang, (x, h, f, teinte) in MARCHES.items():
        m.boite((LARGE - 0.16, PROFOND, h - 0.20), "trait", position=(x, 0, (h - 0.20) / 2), biseau=0.10, segments=2)
        m.boite((LARGE - 0.52, 0.12, h - 0.56), "nuit", position=(x, -PROFOND / 2 - 0.02, (h - 0.24) / 2), biseau=0.05)
        m.boite((LARGE + 0.06, PROFOND + 0.22, 0.26), teinte, position=(x, 0, h - 0.13), biseau=0.09, segments=2)
        haut = h - 0.46 - f / 2
        m.texte(str(rang), f, 0.12, "lampe", position=(x, -PROFOND / 2 - 0.10, haut))
        m.ancre("Marche_%d" % rang, (x, 0, h))
        m.ancre("Plaque_%d" % rang, (x, -PROFOND / 2 - 0.10, (h - 0.46 - f + 0.06) / 2))
    # arche à ampoules, derrière : deux bandes et dix-neuf globes
    for r, e, teinte in ((0.0, 0.42, "lilas"), (-0.46, 0.16, "releve")):
        points = []
        for i in range(29):
            a = math.pi * i / 28
            points.append(((7.7 + r) * math.cos(a), 2.35, (8.3 + r) * math.sin(a) - 0.05))
        m.tube(points, e, teinte, cotes=10)
    for i in range(19):
        a = math.pi * (i + 0.5) / 19
        m.sphere(0.21, "lampe", position=(7.7 * math.cos(a), 1.92, 8.3 * math.sin(a) - 0.05), cotes=10, etages=6)
    for cote in (1, -1):
        m.revolution([(0, 0), (0.86, 0), (0.86, 0.22), (0.66, 0.34), (0.60, 0.70), (0, 0.70)], "releve", position=(cote * 7.7, 2.35, -0.35), cotes=16)
    # le ciel de la fête : trois planètes loin derrière, sur les côtés que le podium laisse vides
    m.sphere(3.3, "ciel", position=(-16.0, 13.0, 5.6), cotes=28, etages=16)
    anneau = [(4.3, -0.06), (5.5, -0.06), (5.5, 0.06), (4.3, 0.06), (4.3, -0.06)]
    m.revolution(anneau, "brume", position=(-16.0, 13.0, 5.6), rotation=(16, -20, 0), cotes=40)
    m.sphere(1.9, "store", position=(15.6, 12.0, 9.3), cotes=22, etages=12)
    m.sphere(1.15, "chaos", position=(18.2, 14.0, 2.6), cotes=18, etages=10)
    m.sphere(0.7, "boutique", position=(12.6, 14.0, 5.0), cotes=14, etages=8)
    # terrasse : cinq pastilles pour les rangs 4 à 8
    for i in range(5):
        x = (i - 2) * PAS_AUTRES
        m.revolution([(0, 0), (0.82, 0), (0.86, 0.05), (0.86, 0.10), (0.80, 0.15), (0, 0.15)], "brume", position=(x, -3.2, TERRASSE - 0.02), cotes=24)
        m.ancre("Autre_%d" % i, (x, -3.2, TERRASSE + 0.13))
        m.ancre("Nom_%d" % i, (x, -4.75, TERRASSE))
    m.ancre("Oeil", (0, 0, MARCHES[1][1] + 3.40))
    return m
