"""Case cadeau : hexagone clair, paquet vu de face avec son nœud."""
import math

from cases import FINITION, arrondi, socle  # noqa: F401


def construire():
    hexa = arrondi([(1.06 * math.cos(math.radians(60 * i + 30)), 1.06 * math.sin(math.radians(60 * i + 30))) for i in range(6)], 0.16, 3)
    m = socle("case_cadeau", hexa, "brume", "lampe", "6D78C8")
    z = 0.05
    for x in (-0.27, 0.27):
        m.plaque(arrondi([(x - 0.20, -0.58), (x + 0.20, -0.58), (x + 0.20, 0.02), (x - 0.20, 0.02)], 0.05, 2), 0.10, "nuit", position=(0, 0, z), biseau=0.015)
        m.plaque(arrondi([(x - 0.24, 0.08), (x + 0.24, 0.08), (x + 0.24, 0.27), (x - 0.24, 0.27)], 0.05, 2), 0.14, "nuit", position=(0, 0, z + 0.02), biseau=0.015)
    # ruban et deux boucles
    m.plaque([(-0.055, -0.58), (0.055, -0.58), (0.055, 0.27), (-0.055, 0.27)], 0.12, "store", position=(0, 0, z + 0.01), biseau=0.01)
    for s in (-1, 1):
        boucle = [(s * (0.21 + 0.19 * math.cos(math.tau * i / 14)), 0.43 + 0.13 * math.sin(math.tau * i / 14)) for i in range(15)]
        m.tube([(x, y, 0.06) for x, y in boucle], 0.05, "store", cotes=6)
    m.sphere(0.10, "store", position=(0, 0.36, 0.08), cotes=10, etages=6)
    return m
