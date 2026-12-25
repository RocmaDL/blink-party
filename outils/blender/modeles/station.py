"""La Station, boutique d’objets : étal à auvent rayé festonné, enseigne ronde, caisses. L’avant regarde la caméra (−Y). 3 × 1,9 × 3 m."""
import math

from atelier import Modele

LARG = 2.7


def construire():
    m = Modele("station")
    m.boite((LARG + 0.35, 1.75, 0.14), "trait", position=(0, 0, 0.07), biseau=0.04)
    # comptoir et fond
    m.boite((LARG, 0.62, 0.86), "releve", position=(0, -0.45, 0.55), biseau=0.05)
    for i in range(5):
        m.boite((0.40, 0.05, 0.56), "trait", position=(-1.02 + 0.51 * i, -0.78, 0.55), biseau=0.02)
    m.boite((LARG + 0.20, 0.82, 0.12), "ambre", position=(0, -0.45, 1.02), biseau=0.04)
    m.boite((LARG - 0.1, 0.12, 2.0), "brume", position=(0, 0.66, 1.10), biseau=0.04)
    for z in (1.28, 1.72):
        m.boite((LARG - 0.35, 0.28, 0.07), "ambre", position=(0, 0.50, z), biseau=0.02)
    # poteaux
    for x in (-LARG / 2 + 0.02, LARG / 2 - 0.02):
        m.tube([(x, -0.80, 0.1), (x, -0.80, 2.15)], 0.065, "lampe", cotes=8)
        m.tube([(x, 0.66, 0.1), (x, 0.66, 2.51)], 0.065, "lampe", cotes=8)
    # auvent : six bandes bombées, chacune finie par un feston
    n = 6
    pas = (LARG + 0.5) / n
    for k in range(n):
        x0 = -(LARG + 0.5) / 2 + pas * k
        teinte = "boutique" if k % 2 == 0 else "lampe"
        grille = []
        for i in range(8):
            t = i / 7
            y = 0.72 - 1.98 * t
            z = 2.50 - 0.62 * t ** 1.5 + 0.10 * math.sin(math.pi * t)
            grille.append([(x0 + pas * j / 3, y, z) for j in range(4)])
        m.nappe(grille, 0.07, teinte)
        feston = [(0, 0.05), (0, -0.12)] + [(pas / 2 - pas / 2 * math.cos(math.pi * i / 6), -0.12 - 0.17 * math.sin(math.pi * i / 6)) for i in range(1, 6)] + [(pas, -0.12), (pas, 0.05)]
        m.plaque(feston, 0.06, teinte, position=(x0, -1.27, 1.90), rotation=(90, 0, 0), biseau=0.0)
    # enseigne ronde : un sac d’objets, reconnaissable sans lire
    m.revolution([(0, 0), (0.50, 0), (0.54, 0.04), (0.54, 0.12), (0.50, 0.16), (0, 0.16)], "releve", position=(0, -0.42, 2.80), rotation=(90, 0, 0), cotes=24)
    m.revolution([(0, 0), (0.42, 0), (0.42, 0.03), (0, 0.03)], "boutique", position=(0, -0.57, 2.80), rotation=(90, 0, 0), cotes=24)
    m.plaque([(-0.17, -0.22), (0.17, -0.22), (0.24, 0.10), (-0.24, 0.10)], 0.06, "nuit", position=(0, -0.61, 2.77), rotation=(90, 0, 0), biseau=0.02)
    m.tube([(0.12 * math.cos(math.pi * i / 6), -0.61, 2.86 + 0.15 * math.sin(math.pi * i / 6)) for i in range(7)], 0.03, "nuit", cotes=6)
    # marchandises : dé, bouclier, fiole, caisses
    m.boite((0.30, 0.30, 0.30), "lampe", position=(-0.92, -0.42, 1.225), rotation=(0, 0, 22), biseau=0.05)
    m.revolution([(0, 0), (0.15, 0), (0.17, 0.10), (0.16, 0.20), (0.07, 0.28), (0.07, 0.38), (0.10, 0.40), (0, 0.42)], "chaos", position=(-0.30, -0.40, 1.075), cotes=12)
    m.revolution([(0, 0), (0.13, 0), (0.15, 0.16), (0.10, 0.26), (0, 0.28)], "ciel", position=(0.28, -0.46, 1.075), cotes=12)
    m.plaque([(-0.19, 0.18), (0, 0.24), (0.19, 0.18), (0.17, -0.04), (0, -0.22), (-0.17, -0.04)], 0.09, "bleue", position=(0.88, -0.42, 1.285), rotation=(78, 0, -14), biseau=0.025)
    for x, teinte in ((-0.95, "store"), (-0.45, "lilas"), (0.10, "ciel"), (0.62, "boutique"), (1.0, "store")):
        m.boite((0.30, 0.18, 0.24), teinte, position=(x, 0.48, 1.43), biseau=0.03)
    m.boite((0.56, 0.56, 0.50), "terre", position=(1.62, -0.35, 0.25), rotation=(0, 0, 12), biseau=0.03)
    m.boite((0.42, 0.42, 0.38), "ambre", position=(1.60, -0.33, 0.69), rotation=(0, 0, -16), biseau=0.03)
    return m
