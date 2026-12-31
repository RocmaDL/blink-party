"""Grue de contrebandier : tour de bois, longue flèche et roue de levage à huit pans. Le grand repère du port.

6,9 × 2 × 6,6 m. La flèche tend son crochet vers +X, à 4 m de l’axe ; l’ancre `Crochet` est sous le crochet, à 2,4 m du sol :
une caisse d’un mètre y pend à 1,4 m du sol, trop bas pour passer au-dessus d’un pion.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.70, "occlusion": 0.50, "portee": 0.8}
VERT = "2B7A75"             # vert pétrole peint : le fond du port, éclairci pour se lire de nuit
CORDE = "DCC19A"
SOMBRE, CLAIR = "7B4F35", "9C6A48"


def poutre(m, a, b, section, couleur, biseau=0.03):
    """Pièce de bois droite de `a` à `b` ; `section` : (épaisseur dans le plan de la pente, largeur)."""
    d = [q - p for p, q in zip(a, b)]
    long = math.dist(a, b)
    m.boite((*section, long), couleur, position=[(p + q) / 2 for p, q in zip(a, b)],
            rotation=(0, math.degrees(math.acos(d[2] / long)), math.degrees(math.atan2(d[1], d[0]))), biseau=biseau)


def entre(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(a, b))


def construire():
    m = Modele("port_grue")
    # socle : deux longerons, un plancher
    for s in (-1, 1):
        m.boite((2.70, 0.30, 0.30), SOMBRE, position=(0, s * 0.78, 0.15), biseau=0.03)
        m.boite((0.34, 0.36, 0.40), "cuivre", position=(s * 1.24, -0.78, 0.17), biseau=0.03)
        m.boite((0.34, 0.36, 0.40), "cuivre", position=(s * 1.24, 0.78, 0.17), biseau=0.03)
    for i in range(4):
        m.boite((0.50, 1.96, 0.12), ("bois", CLAIR)[i % 2], position=(-0.81 + 0.54 * i, 0, 0.35), biseau=0.02)
    # tour : quatre montants qui se resserrent, croisillons devant et derrière
    pieds = {(sx, sy): ((sx * 0.86, sy * 0.66, 0.38), (sx * 0.40, sy * 0.40, 3.30)) for sx in (-1, 1) for sy in (-1, 1)}
    for a, b in pieds.values():
        poutre(m, a, b, (0.22, 0.22), "bois")
    for sy in (-1, 1):
        g, d = pieds[(-1, sy)], pieds[(1, sy)]
        poutre(m, entre(*g, 0.06), entre(*d, 0.52), (0.15, 0.10), CLAIR, 0.02)
        poutre(m, entre(*d, 0.06), entre(*g, 0.52), (0.15, 0.10), SOMBRE, 0.02)
        poutre(m, entre(*g, 0.56), entre(*d, 0.56), (0.17, 0.14), "bois", 0.02)
    # couronne de cuivre et cabine peinte
    m.revolution([(0, 0), (0.74, 0), (0.80, 0.07), (0.80, 0.17), (0.72, 0.22), (0, 0.22)], "cuivre", position=(0, 0, 3.24), rotation=(0, 0, 22.5), cotes=8)
    m.boite((1.10, 0.98, 0.92), VERT, position=(0, 0, 3.88), biseau=0.05)
    m.boite((0.50, 0.06, 0.40), "lampe", position=(-0.18, -0.49, 3.94), biseau=0.0)
    m.aplats.append(m.pieces[-1][2:4])    # la fenêtre est allumée
    m.boite((1.34, 1.24, 0.13), SOMBRE, position=(-0.02, 0, 4.42), rotation=(0, -7, 0), biseau=0.03)
    # flèche : deux longerons qui se rejoignent, échelons, tête de cuivre
    pied, tete = 0.35, (3.62, 6.02)
    for s in (-1, 1):
        poutre(m, (pied, s * 0.60, 3.70), (tete[0], s * 0.13, tete[1]), (0.24, 0.16), "bois")
        m.revolution([(0, -0.09), (0.21, -0.09), (0.21, 0.09), (0, 0.09)], "cuivre", position=(pied, s * 0.60, 3.70), rotation=(90, 22.5, 0), cotes=8)
    for t in (0.22, 0.42, 0.61, 0.79):
        y = 0.60 + (0.13 - 0.60) * t
        m.boite((0.13, 2 * y + 0.02, 0.13), CLAIR, position=(pied + (tete[0] - pied) * t, 0, 3.70 + (tete[1] - 3.70) * t), rotation=(0, -35, 0), biseau=0.02)
    m.boite((0.50, 0.46, 0.34), "cuivre", position=(tete[0] - 0.02, 0, tete[1]), rotation=(0, -35, 0), biseau=0.05)
    m.revolution([(0, -0.10), (0.27, -0.10), (0.21, 0), (0.27, 0.10), (0, 0.10)], SOMBRE, position=(tete[0] + 0.10, -0.02, tete[1] + 0.10), rotation=(90, 0, 0), cotes=8)
    # mât de hauban et câbles
    poutre(m, (-0.42, 0, 4.30), (-0.66, 0, 6.35), (0.20, 0.20), "bois")
    m.revolution([(0, -0.05), (0.22, -0.05), (0.22, 0.08), (0, 0.28)], "cuivre", position=(-0.67, 0, 6.32), rotation=(0, 0, 45), cotes=4)
    m.tube([(-0.65, 0, 6.24), (tete[0] - 0.12, 0, tete[1] + 0.13)], 0.045, CORDE, cotes=5)
    m.tube([(-0.65, 0, 6.24), (-1.70, 0, 4.10)], 0.045, CORDE, cotes=5)
    # roue de levage à huit pans, portée par deux bras derrière la cabine : son poids équilibre la flèche
    cx, cz, r = -1.72, 3.62, 1.02
    for s in (-1, 1):
        poutre(m, (-0.40, s * 0.42, 3.62), (cx - 0.10, s * 0.42, cz), (0.20, 0.13), SOMBRE)
        jante = [(r * math.cos(math.tau * (i + 0.5) / 8), r * math.sin(math.tau * (i + 0.5) / 8)) for i in range(8)]
        creux = [(x * 0.76, y * 0.76) for x, y in jante]
        for i in range(8):
            j = (i + 1) % 8
            m.plaque([jante[i], jante[j], creux[j], creux[i]], 0.13, "cuivre", position=(cx, s * 0.25, cz), rotation=(90, 0, 0), biseau=0.0)
        for i in range(2):
            m.boite((0.14, 0.09 - 0.02 * i, 2 * r * 0.86), CLAIR, position=(cx, s * 0.25, cz), rotation=(0, 45 + 90 * i, 0), biseau=0.0)
    for i in range(8):
        a = math.tau * (i + 0.5) / 8
        m.boite((0.17, 0.52, 0.10), "bois", position=(cx + 0.88 * r * math.cos(a), 0, cz + 0.88 * r * math.sin(a)), rotation=(0, 90 - math.degrees(a), 0), biseau=0.0)
    m.revolution([(0, -0.56), (0.17, -0.56), (0.17, 0.56), (0, 0.56)], "cuivre", position=(cx, 0, cz), rotation=(90, 22.5, 0), cotes=8)
    # filin, moufle et crochet
    xc = tete[0] + 0.10 + 0.24
    m.tube([(xc, 0, tete[1] + 0.12), (xc, 0, 3.20)], 0.05, CORDE, cotes=5)
    m.boite((0.34, 0.24, 0.44), "cuivre", position=(xc, 0, 3.10), biseau=0.05)
    m.revolution([(0, -0.15), (0.13, -0.15), (0.13, 0.15), (0, 0.15)], SOMBRE, position=(xc, 0, 3.10), rotation=(90, 0, 0), cotes=8)
    crochet = [(xc, 0, 2.92), (xc, 0, 2.74)]
    for i in range(8):
        a = math.radians(90 - 34 * i)
        crochet.append((xc + 0.21 * math.cos(a), 0, 2.53 + 0.21 * math.sin(a)))
    m.tube(crochet, [0.07, 0.07, 0.075, 0.08, 0.085, 0.085, 0.08, 0.07, 0.055, 0.03], "cuivre", cotes=6)
    m.ancre("Crochet", (xc, 0, 2.40))
    return m
