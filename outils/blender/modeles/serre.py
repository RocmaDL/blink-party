"""Serre en berceau : muret de terre cuite, arceaux crème, vitres bleu ciel à reflets, porte vers la caméra. 3,6 × 2,6 × 2,4 m."""
import math

from atelier import Modele

L, R, MUR = 3.4, 1.22, 0.50


def arc(rayon, n=10):
    return [(rayon * math.cos(math.pi * i / n), MUR + 1.42 * rayon * math.sin(math.pi * i / n)) for i in range(n + 1)]


def construire():
    m = Modele("serre")
    m.boite((L + 0.30, 2 * R + 0.34, MUR), "terre", position=(0, 0, MUR / 2), biseau=0.05)
    m.boite((L + 0.42, 2 * R + 0.46, 0.10), "ambre", position=(0, 0, MUR + 0.02), biseau=0.03)
    # vitrage : trois travées, chacune un peu en retrait des arceaux
    for k in range(3):
        x0 = -L / 2 + L * k / 3
        m.nappe([[(x, y, z) for y, z in arc(R)] for x in (x0 + 0.03, x0 + L / 6, x0 + L / 3 - 0.03)], 0.05, "ciel" if k != 1 else "A9D0FF")
    for x in [-L / 2 + L * k / 3 for k in range(4)]:
        m.tube([(x, y, z) for y, z in arc(R + 0.03)], 0.065, "lampe", cotes=7)
    m.tube([(-L / 2 - 0.05, 0, MUR + 1.42 * R + 0.05), (L / 2 + 0.05, 0, MUR + 1.42 * R + 0.05)], 0.07, "lampe", cotes=8)
    # pignons pleins et porte ronde
    for cote in (1, -1):
        contour = [(y, z) for y, z in arc(R - 0.02)]
        m.plaque(contour, 0.05, "A9D0FF", position=(cote * L / 2, 0, 0), rotation=(90, 0, 90), biseau=0.0)
    m.boite((0.92, 0.12, 1.30), "releve", position=(0, -R - 0.17, 0.68), biseau=0.05)
    m.boite((0.72, 0.10, 1.10), "boutique", position=(0, -R - 0.22, 0.64), biseau=0.05)
    m.sphere(0.06, "lampe", position=(0.24, -R - 0.30, 0.64), cotes=8, etages=6)
    return m
