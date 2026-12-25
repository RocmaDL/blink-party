"""La roulette à tartes : le plateau tournant. Origine à son axe, à poser sur l’ancre « Plateau » de `roulette_table`.

Douze parts de deux bleus et un index crème à l’avant : on voit qu’il tourne, et où il s’arrête."""
import math

from atelier import Modele

FINITION = {"bas": 0.92, "occlusion": 0.45, "portee": 0.6}
HAUT = 0.14


def construire():
    m = Modele("roulette_anneau", sol=False)

    def parts(c, n):
        r = math.hypot(c.x, c.y)
        if n.z < 0.5 or r > 1.66:
            return "lampe" if n.z < 0.5 or r > 1.70 else "terre"
        return "3446B0" if int((math.degrees(math.atan2(c.y, c.x)) + 375) // 30) % 2 else "releve"

    m.revolution([(0, -0.05), (1.76, -0.05), (1.84, 0.02), (1.85, HAUT - 0.03), (1.82, HAUT + 0.02), (1.70, HAUT + 0.02), (1.66, HAUT - 0.01), (0.85, HAUT), (0, HAUT)], parts, cotes=48)
    # l’index : une pointe crème et corail, au bord, à l’avant
    m.plaque([(-0.34, -1.14), (0.0, -1.63), (0.34, -1.14), (0.0, -1.27)], 0.06, "store", position=(0, 0, HAUT + 0.02), biseau=0.015)
    m.ancre("Socle", (0, 0, HAUT))
    return m
