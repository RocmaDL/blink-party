"""Quai des navettes : une plateforme à huit pans, rampe d’accès vers la caméra (−Y ici, +Z dans Godot).

Le vaisseau se pose sur l’ancre « Navette ». Le feu d’état (ouvert ou fermé) est ajouté par Godot sur l’ancre « Feu ».
"""
import math

from atelier import Modele

HAUT = 0.42


def octogone(r):
    return [(r * math.cos(math.tau * (i + 0.5) / 8), r * math.sin(math.tau * (i + 0.5) / 8)) for i in range(8)]


def construire():
    m = Modele("quai")
    m.plaque(octogone(1.86), 0.26, "terre", position=(0, 0, 0.13), biseau=0.05)
    m.plaque(octogone(1.74), 0.18, "brume", position=(0, 0, 0.33), biseau=0.05)
    # aire de pose : anneau clair et quatre chevrons vers le centre
    m.revolution([(1.16, 0), (1.18, 0.03), (1.36, 0.03), (1.38, 0)], "releve", position=(0, 0, HAUT - 0.005), cotes=32)
    chevron = [(-0.20, -0.02), (0, 0.13), (0.20, -0.02), (0.20, 0.10), (0, 0.25), (-0.20, 0.10)]
    for i in range(4):
        a = 45 + 90 * i
        d = 0.62
        m.plaque(chevron, 0.04, "store", position=(d * math.sin(math.radians(a)), -d * math.cos(math.radians(a)), HAUT + 0.01), rotation=(0, 0, a), biseau=0.0)
    # rampe à lattes
    for i in range(6):
        t = i / 5
        m.boite((1.10, 0.20, 0.09), "ambre" if i % 2 else "terre", position=(0, -1.70 - 0.21 * i, HAUT - 0.05 - t * (HAUT - 0.12)), rotation=(16, 0, 0), biseau=0.02)
    for cote in (1, -1):
        m.tube([(cote * 0.60, -1.62, HAUT - 0.02), (cote * 0.60, -2.82, 0.07)], 0.06, "releve", cotes=8)
    # bittes d’amarrage aux angles, avec un cordage à l’arrière
    coins = [(1.42, -0.92), (-1.42, -0.92), (1.42, 0.92), (-1.42, 0.92)]
    for x, y in coins:
        m.revolution([(0, 0), (0.17, 0), (0.15, 0.06), (0.11, 0.10), (0.10, 0.34), (0.19, 0.40), (0.19, 0.48), (0.12, 0.54), (0, 0.55)], "releve", position=(x, y, HAUT - 0.01), cotes=12)
    corde = []
    for i in range(9):
        t = i / 8
        corde.append((1.42 - 2.84 * t, 0.98 + 0.42 * math.sin(math.pi * t), HAUT + 0.34 - 0.16 * math.sin(math.pi * t)))
    m.tube(corde, 0.05, "lampe", cotes=7)
    # mât du feu
    m.tube([(1.18, 1.18, HAUT), (1.18, 1.18, HAUT + 1.75)], [0.09, 0.06], "lampe", cotes=10)
    m.revolution([(0, 0), (0.17, 0), (0.17, 0.05), (0.10, 0.09), (0, 0.09)], "releve", position=(1.18, 1.18, HAUT + 1.72), cotes=12)
    m.ancre("Navette", (0, 0, HAUT))
    m.ancre("Embarquement", (0, -2.75, 0.05))
    m.ancre("Feu", (1.18, 1.18, HAUT + 2.0))
    return m
