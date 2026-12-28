"""La roulette à tartes, gadget : la loupe, qui montre le prochain projectile à celui qui la tient."""
import math

from atelier import Modele
from objets import FINITION, tourner  # noqa: F401


def construire():
    m = Modele("roulette_loupe", sol=False)
    c = (0, 0, 0.86)
    m.revolution([(0.33, -0.09), (0.45, -0.09), (0.48, -0.05), (0.48, 0.05), (0.45, 0.09), (0.33, 0.09), (0.33, -0.09)], "store", position=c, rotation=(90, 0, 0), cotes=32)
    # le verre bombé et deux reflets francs
    m.revolution([(0.34, -0.03), (0.34, 0.02), (0.20, 0.055), (0, 0.07)], "ciel", position=c, rotation=(90, 0, 0), cotes=24)
    m.plaque([(0.25 * math.cos(a), 0.25 * math.sin(a)) for a in [math.radians(110 + 14 * k) for k in range(6)]] + [(0.16 * math.cos(a), 0.16 * math.sin(a)) for a in [math.radians(180 - 14 * k) for k in range(6)]], 0.05, "lampe", position=(0, -0.055, 0.86), rotation=(90, 0, 0), biseau=0.0)
    m.revolution([(0, 0), (0.10, 0), (0.125, 0.05), (0.11, 0.38), (0.075, 0.44), (0, 0.44)], "terre", position=(0, 0, -0.16), cotes=14)
    m.revolution([(0, 0.27), (0.12, 0.27), (0.12, 0.38), (0.09, 0.44), (0, 0.46)], "lampe", position=(0, 0, -0.04), cotes=14)
    tourner(m, 0, (0, 0, 0.6), ry=-32, rz=-8)
    return m
