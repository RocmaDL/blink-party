"""Navette du Port spatial : une boîte de conserve au couvercle enroulé, avec une hélice de hors-bord.

L’avant est vers +X. Mêmes ancres et même hauteur de plancher que l’arrosoir.
"""
import math

from atelier import Modele


def couvercle(rayon=0.92, courbure=0.52, charniere=(-1.03, 1.58), n=14, m=8):
    """Tôle ronde enroulée vers l’arrière, comme ouverte à la clé. Renvoie une grille de points."""
    grille = []
    for i in range(n + 1):
        u = 2.0 * rayon * i / n
        demi = max(math.sqrt(max(rayon * rayon - (u - rayon) ** 2, 0.0)), 0.30)
        a = u / (courbure * (1.0 - 0.10 * i / n))
        r = courbure * (1.0 - 0.22 * i / n)
        x = charniere[0] - courbure + r * math.cos(a)
        z = charniere[1] + r * math.sin(a) + 0.10 * min(i, 3) / 3
        grille.append([(x, demi * (2.0 * j / m - 1.0), z) for j in range(m + 1)])
    return grille


def construire():
    m = Modele("conserve", sol=False)
    # boîte : deux jantes roulées, tôle nervurée, étiquette corail
    m.revolution([(0, 0.30), (0.92, 0.30), (1.02, 0.30), (1.08, 0.34), (1.08, 0.40), (1.03, 0.44)], "brume", cotes=22)
    m.revolution([(1.03, 0.43), (1.03, 0.52), (1.07, 0.56), (1.03, 0.60), (1.03, 0.64)], "argent", cotes=22)
    m.revolution([(1.03, 0.63), (1.06, 0.64), (1.06, 1.22), (1.03, 1.23)], "store", cotes=22)
    m.revolution([(1.03, 1.22), (1.03, 1.28), (1.07, 1.32), (1.03, 1.36), (1.03, 1.46)], "argent", cotes=22)
    m.revolution([(0.90, 1.46), (1.03, 1.45), (1.09, 1.50), (1.09, 1.58), (1.04, 1.63), (0.94, 1.63), (0.89, 1.58), (0.89, 1.46)], "releve", cotes=22)
    m.revolution([(0.91, 1.54), (0.87, 1.18), (0, 1.18)], "trait", cotes=22)
    # un hublot de chaque côté
    for cote in (1, -1):
        m.revolution([(0, 0), (0.30, 0), (0.32, 0.03), (0.30, 0.10), (0, 0.10)], "lampe", position=(0, cote * 0.98, 0.93), rotation=(-90 * cote, 0, 0), cotes=18)
        m.anneau(0.40, 0.035, "releve", position=(0, cote * 1.075, 0.93), rotation=(-90 * cote, 0, 0), cotes=22, section=6)
    # couvercle enroulé, charnière à l’arrière, et sa clé
    tole = couvercle()
    m.nappe(tole, 0.05, "brume")
    bout = tole[-1][len(tole[-1]) // 2]
    m.tube([(bout[0], -0.44, bout[2]), (bout[0], 0.44, bout[2])], 0.055, "releve", cotes=8)
    m.anneau(0.15, 0.035, "releve", position=(bout[0], 0.60, bout[2]), rotation=(0, 90, 0), cotes=14, section=6)
    # hélice de hors-bord
    m.tube([(-0.95, 0, 0.72), (-1.42, 0, 0.72)], [0.12, 0.10], "trait", cotes=10)
    m.revolution([(0, -0.10), (0.15, -0.06), (0.15, 0.08), (0, 0.18)], "releve", position=(-1.46, 0, 0.72), rotation=(0, -90, 0), cotes=12)
    pale = [(0.08, -0.07), (0.30, -0.17), (0.52, -0.13), (0.58, 0.02), (0.46, 0.14), (0.22, 0.13), (0.08, 0.07)]
    for i in range(3):
        a = math.tau * i / 3 + math.pi / 6
        m.plaque([(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in pale], 0.06, "store",
                 position=(-1.44, 0, 0.72), rotation=(0, -90, 0), biseau=0.02)
    # fanal de proue
    m.tube([(1.00, 0, 1.30), (1.28, 0, 1.44), (1.34, 0, 1.70)], 0.05, "releve", cotes=8)
    m.sphere(0.17, "lampe", position=(1.34, 0, 1.84), cotes=12, etages=8)
    m.revolution([(0.12, 0), (0.20, 0.02), (0.10, 0.12), (0, 0.14)], "store", position=(1.34, 0, 1.94), cotes=12)
    m.revolution([(0, 0.32), (0.40, 0.32), (0.44, 0.24), (0.56, 0.06), (0.48, 0.06), (0.34, 0.22), (0, 0.22)], "trait", cotes=18)
    m.pieds()
    m.ancre("Pion", (0, 0, 1.18))
    m.ancre("Tuyere", (0, 0, 0.06))
    m.ancre("Pomme", (-1.6, 0, 0.72))
    return m
