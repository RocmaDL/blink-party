"""Navette du Potager : un arrosoir volant en tôle émaillée. Le pion se tient dedans, tête et yeux au-dessus du bord.

Le bec pointe vers +X (sens du vol). Hauteur au bord : 1,6 m ; le pion (1,5 m) se pose sur l’ancre « Pion ».
"""
import math

from atelier import Modele


def feuille(longueur, largeur, n=9):
    """Contour d’une feuille pointue, base à l’origine, pointe vers +X."""
    haut = [(longueur * i / n, largeur * math.sin(math.pi * (i / n) ** 0.8)) for i in range(n + 1)]
    bas = [(x, -y) for x, y in reversed(haut[1:-1])]
    return haut + bas


def construire():
    m = Modele("arrosoir", sol=False)
    # cuve émaillée crème, liseré bleu nuit, bande menthe
    m.revolution([(0, 0.30), (0.78, 0.30), (0.95, 0.36), (1.06, 0.50), (1.12, 0.70)], "lampe", cotes=24)
    m.revolution([(1.12, 0.70), (1.17, 0.72), (1.155, 0.98), (1.10, 1.00)], "boutique", cotes=24)
    m.revolution([(1.10, 1.00), (1.06, 1.24), (1.00, 1.48)], "lampe", cotes=24)
    m.revolution([(0.90, 1.46), (1.04, 1.46), (1.08, 1.52), (1.08, 1.60), (1.04, 1.65), (0.92, 1.65), (0.88, 1.60), (0.88, 1.46)], "releve", cotes=24)
    # plancher intérieur, où se pose le pion
    m.revolution([(0.90, 1.55), (0.86, 1.18), (0, 1.18)], "trait", cotes=24)
    # bec et pomme percée
    m.tube([(0.95, 0, 0.62), (1.35, 0, 0.86), (1.75, 0, 1.28), (2.02, 0, 1.66)], [0.30, 0.24, 0.18, 0.16], "lampe", cotes=12)
    m.revolution([(0.17, 0), (0.20, 0.05), (0.44, 0.30), (0.47, 0.36), (0.44, 0.40), (0, 0.44)], "store", position=(1.98, 0, 1.60), rotation=(0, 38, 0), cotes=16)
    for i in range(7):
        a = math.tau * i / 6
        r = 0.0 if i == 6 else 0.25
        c, s = math.cos(math.radians(38)), math.sin(math.radians(38))
        x, y, z = r * math.cos(a), r * math.sin(a), 0.425 if i < 6 else 0.445
        m.revolution([(0.055, 0), (0.055, 0.02), (0, 0.02)], "nuit", position=(1.98 + x * c + z * s, y, 1.60 - x * s + z * c), rotation=(0, 38, 0), cotes=8)
    # anse arrière
    m.tube([(-0.98, 0, 1.50), (-1.35, 0, 1.78), (-1.72, 0, 1.72), (-1.86, 0, 1.36), (-1.70, 0, 0.94), (-1.34, 0, 0.70), (-1.02, 0, 0.66)], 0.10, "store", cotes=10)
    # ailes en feuilles, nervure plus sombre
    for cote in (1, -1):
        m.plaque(feuille(1.7, 0.46), 0.10, "boutique", position=(-0.15, cote * 0.98, 0.92), rotation=(0, -20, 104 * cote), biseau=0.03)
        m.plaque(feuille(1.4, 0.06), 0.06, "1F9E78", position=(-0.17, cote * 1.02, 1.005), rotation=(0, -20, 104 * cote), biseau=0.0)
    # tuyère et trois pieds
    m.revolution([(0, 0.32), (0.40, 0.32), (0.44, 0.24), (0.56, 0.06), (0.48, 0.06), (0.34, 0.22), (0, 0.22)], "trait", cotes=18)
    for i in range(3):
        a = math.tau * i / 3 + math.pi / 3
        x, y = math.cos(a), math.sin(a)
        m.tube([(0.72 * x, 0.72 * y, 0.40), (0.98 * x, 0.98 * y, 0.06)], [0.09, 0.07], "trait", cotes=8)
        m.revolution([(0, 0), (0.15, 0), (0.17, 0.03), (0.13, 0.08), (0, 0.09)], "trait", position=(1.0 * x, 1.0 * y, 0), cotes=10)
    m.ancre("Pion", (0, 0, 1.18))
    m.ancre("Tuyere", (0, 0, 0.06))
    m.ancre("Pomme", (2.25, 0, 1.95))
    return m
