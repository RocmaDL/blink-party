"""Le Blink : un œil jaune bien rond, trois cils, iris nuit et reflet. L’avant regarde la caméra (−Y). 1,7 × 1,3 × 0,6 m.

Deux nœuds seraient plus souples pour le clin d’œil, mais Godot peut écraser l’objet en hauteur : l’ancre « Centre » sert de pivot.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.86, "occlusion": 0.35}


def amande(k=1.0, n=14):
    """Contour en amande, large de 1,7 m."""
    haut = [(-0.85 * k + 1.70 * k * i / n, 0.50 * k * math.sin(math.pi * i / n) ** 0.85) for i in range(n + 1)]
    bas = [(x, -y) for x, y in reversed(haut[1:-1])]
    return haut + bas


def construire():
    m = Modele("blink", sol=False)
    m.plaque(amande(), 0.34, "blink", position=(0, 0, 0.62), rotation=(90, 0, 0), biseau=0.09, segments=2)
    m.sphere(0.40, "nuit", position=(0, -0.10, 0.62), cotes=22, etages=12, echelle=(1, 0.62, 1))
    m.sphere(0.13, "lampe", position=(0.14, -0.33, 0.77), cotes=12, etages=8, echelle=(1, 0.5, 1))
    m.sphere(0.06, "lampe", position=(-0.12, -0.34, 0.50), cotes=10, etages=6, echelle=(1, 0.5, 1))
    for angle in (-32, 0, 32):
        a = math.radians(angle)
        x0, z0 = 0.78 * math.sin(a), 0.62 + 0.50 * math.cos(a) ** 1.25
        m.tube([(x0, 0, z0 - 0.04), (x0 + 0.15 * math.sin(a), 0, z0 + 0.15), (x0 + 0.30 * math.sin(a), 0, z0 + 0.27)], [0.085, 0.08, 0.06], "nuit", cotes=9)
    m.ancre("Centre", (0, 0, 0.62))
    return m
