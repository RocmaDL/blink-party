"""La roulette à tartes : la manivelle qui charge le canon, à poser sur l’ancre « Manivelle ». Elle tourne autour de Z dans Godot
(l’axe du canon), l’origine est son moyeu."""
from atelier import Modele

FINITION = {"bas": 0.90, "occlusion": 0.35, "portee": 0.4}


def construire():
    m = Modele("roulette_manivelle", sol=False)
    m.revolution([(0, -0.02), (0.12, -0.02), (0.12, 0.13), (0.08, 0.17), (0, 0.17)], "nuit", rotation=(-90, 0, 0), cotes=14)
    m.boite((0.13, 0.09, 0.72), "A9552F", position=(0, 0.08, 0.30), biseau=0.03)
    m.revolution([(0, 0), (0.07, 0), (0.07, 0.12), (0.10, 0.16), (0.115, 0.30), (0.09, 0.42), (0, 0.45)], "lampe", position=(0, 0.10, 0.58), rotation=(-90, 0, 0), cotes=14)
    return m
