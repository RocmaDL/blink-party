"""Filet qui sèche sur son chevalet : grandes mailles en losange, flotteurs de cuivre, boules de verre. 3,7 × 2,5 × 2,3 m.

La nappe descend vers la caméra (−Y) : vue d’en haut, elle se présente presque de face. Mailles larges et fil épais, sinon le trait
de contour les bouche à la distance du jeu.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.80, "occlusion": 0.35, "portee": 0.35}
LARG, HAUT, BAS = 2.90, 2.00, 0.42
COLS, RANGS = 5, 4


def nappe(u, v):
    """u : de 0 à COLS le long de la barre ; v : de 0 (barre) à RANGS (bas du filet)."""
    t = v / RANGS
    x = LARG * (u / COLS - 0.5)
    creux = 0.16 * math.sin(math.pi * t) + 0.05 * t * math.cos(math.tau * u / COLS)
    return (x, 0.30 - 1.35 * t, HAUT + 0.02 + (BAS - HAUT) * t - creux)


def poutre(m, a, b, section, couleur, biseau=0.025):
    d = [q - p for p, q in zip(a, b)]
    long = math.dist(a, b)
    m.boite((*section, long), couleur, position=[(p + q) / 2 for p, q in zip(a, b)],
            rotation=(0, math.degrees(math.acos(d[2] / long)), math.degrees(math.atan2(d[1], d[0]))), biseau=biseau)


def construire():
    m = Modele("port_filet")
    for s in (-1, 1):
        poutre(m, (s * 1.58, -1.02, 0.0), (s * 1.58, 0.42, 2.24), (0.16, 0.16), "bois")
        poutre(m, (s * 1.58, 0.92, 0.0), (s * 1.58, 0.16, 2.24), (0.16, 0.16), "7B4F35")
    m.boite((3.56, 0.17, 0.17), "9C6A48", position=(0, 0.29, HAUT + 0.02), biseau=0.025)
    for s in (-1, 1):
        m.boite((0.14, 0.24, 0.24), "cuivre", position=(s * 1.76, 0.29, HAUT + 0.02), biseau=0.03)
    # fils en biais, dans les deux sens
    for sens in (1, -1):
        for k in range(-RANGS + 1, COLS):
            fil = []
            for i in range(RANGS + 1):
                u = k + i
                if 0 <= u <= COLS:
                    fil.append(nappe(u if sens > 0 else COLS - u, i))
            if len(fil) >= 2:
                m.tube(fil, 0.036, "brume_port", cotes=4)
    m.tube([nappe(COLS * i / 10, RANGS) for i in range(11)], 0.05, "DCC19A", cotes=5)
    for s in (0, COLS):
        m.tube([nappe(s, RANGS * i / 4) for i in range(5)], 0.045, "DCC19A", cotes=5)
    for i in range(6):
        x, y, z = nappe(COLS * i / 5, RANGS)
        m.sphere(0.15, "cuivre", position=(x, y, z), cotes=8, etages=5)
    for x, y, r in ((0.55, 0.62, 0.24), (0.98, 0.80, 0.17)):
        m.sphere(r, "3FA59B", position=(x, y - 1.9, r * 0.95), cotes=9, etages=6)
    return m
