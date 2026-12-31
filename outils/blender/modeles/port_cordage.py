"""Glène de cordage posée sur le pont : trois tours qui montent, trois liens, et un bout qui finit en boucle. 2,2 × 1,7 × 0,5 m."""
import math

from atelier import Modele

FINITION = {"bas": 0.78, "occlusion": 0.60, "portee": 0.30}
CORDE = "DCC19A"
R, TOURS, PAR_TOUR = 0.095, 3.2, 14


def construire():
    m = Modele("port_cordage")
    # le bout libre : une boucle nouée, puis il rejoint la glène
    boucle = [(0.98 + 0.21 * math.cos(math.radians(a)), -0.62 + 0.21 * math.sin(math.radians(a)), R) for a in range(-190, 171, 40)]
    m.tube(boucle, R * 0.80, CORDE, cotes=6)
    m.boite((0.22, 0.26, 0.26), "cuivre", position=(0.72, -0.64, 0.12), rotation=(0, 0, 6), biseau=0.04)
    points = [(0.72, -0.64, R), (0.50, -0.74, R), (0.25, -0.79, R)]
    n = int(TOURS * PAR_TOUR)
    for i in range(n + 1):
        t = i / n
        a = -math.pi / 2 - math.tau * TOURS * t
        r = 0.80 - 0.42 * t
        points.append((r * math.cos(a), r * math.sin(a), R + 0.30 * t))
    m.tube(points, R, CORDE, cotes=6)
    # liens qui serrent les tours : trois traits sombres en étoile, lisibles d’en haut
    for k in range(3):
        a = math.radians(70 + 120 * k)
        c, s = math.cos(a), math.sin(a)
        # où la glène passe sous ce lien, du tour du dehors à celui du dedans
        depart = ((-math.pi / 2 - a) % math.tau) / math.tau
        tours = [(0.80 - 0.42 * t, R + 0.30 * t) for t in ((depart + q) / TOURS for q in range(4)) if t <= 1.0]
        (r0, z0), (r1, z1) = tours[0], tours[-1]
        lien = [(r0 + R + 0.02, 0.03), (r0 + R + 0.02, z0 + 0.03)] + [(r + 0.05, z + R + 0.01) for r, z in tours] + [(r1 - R, z1 + 0.05), (r1 - R - 0.02, 0.03)]
        m.tube([(r * c, r * s, z) for r, z in lien], 0.05, "2B7A75", cotes=5)
    return m
