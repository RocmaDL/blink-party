"""La roulette à tartes : la place d’un joueur, une assiette à son liseré (`Astres.peindre`), sa fourchette et sa cuillère.

Origine sur le bois de la table. Le pion se tient dans l’assiette, à 0,05 m (ancre « Pion »)."""
import math

from atelier import Modele

FINITION = {"bas": 0.94, "occlusion": 0.30, "portee": 0.4}


def construire():
    m = Modele("roulette_place", sol=False)

    def teinte(c, n):
        return "joueur" if math.hypot(c.x, c.y) > 0.612 else "lampe"

    m.revolution([(0, -0.02), (0.55, -0.02), (0.735, 0.06), (0.765, 0.095), (0.735, 0.115), (0.615, 0.075), (0.54, 0.05), (0, 0.05)], teinte, cotes=24)
    # à gauche la fourchette à trois dents, à droite la cuillère
    fourche = [(-0.04, -0.44), (0.04, -0.44), (0.04, 0.04), (0.15, 0.14), (0.15, 0.44), (0.085, 0.44), (0.075, 0.20), (0.032, 0.20), (0.032, 0.44), (-0.032, 0.44), (-0.032, 0.20), (-0.075, 0.20), (-0.085, 0.44), (-0.15, 0.44), (-0.15, 0.14), (-0.04, 0.04)]
    m.plaque(fourche, 0.05, "argent", position=(-0.99, 0, 0.02), rotation=(0, 0, 6), biseau=0.0)
    ovale = [(0.145 * math.sin(math.tau * k / 10), 0.26 - 0.19 * math.cos(math.tau * k / 10)) for k in range(1, 10)]
    m.plaque([(0.04, -0.44), *ovale, (-0.04, -0.44)], 0.05, "argent", position=(0.99, 0, 0.02), rotation=(0, 0, -6), biseau=0.0)
    m.ancre("Pion", (0, 0, 0.05))
    return m
