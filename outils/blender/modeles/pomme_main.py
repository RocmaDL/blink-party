"""Tout pour ma pomme : la main qui rafle, un gros gant de vaisselle à la couleur du joueur (`Astres.peindre`).

L’origine est le poignet, au bout de `pomme_ressort`. Les doigts vont vers l’avant (−Y, donc +Z dans Godot), paume en bas."""
from atelier import Modele

FINITION = {"bas": 0.88, "occlusion": 0.35, "portee": 0.3}


def doigt(m, points, rayons):
    m.tube(points, rayons, "joueur", cotes=6)
    m.sphere(rayons[-1] * 0.99, "joueur_clair", position=points[-1], cotes=6, etages=3)


def construire():
    m = Modele("pomme_main", sol=False)
    # la manchette évasée, crème, puis le bracelet de couleur
    m.revolution([(0, -0.02), (0.24, -0.02), (0.25, 0.04), (0.165, 0.20)], "lampe", rotation=(90, 0, 0), cotes=11)
    m.sphere(0.27, "joueur", position=(0, -0.42, 0), cotes=10, etages=5, echelle=(1.08, 1.05, 0.66))
    for x, long in ((-0.195, 0.92), (0.0, 0.99), (0.195, 0.92)):
        doigt(m, [(x * 0.85, -0.56, 0.02), (x * 1.45, -long * 0.84, 0.075), (x * 1.70, -long, -0.055)], [0.108, 0.122, 0.108])
    doigt(m, [(0.17, -0.34, 0.0), (0.37, -0.44, 0.05), (0.42, -0.61, -0.04)], [0.100, 0.115, 0.104])
    m.ancre("Prise", (0, -0.80, -0.14))
    return m
