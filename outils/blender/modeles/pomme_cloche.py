"""Tout pour ma pomme : la cloche de cuisine qui cache le choix d’un joueur. Sa poignée est une pomme, à la couleur du joueur (`Astres.peindre`).

Pied à l’origine, creuse : on la lève et on voit dessous."""
import math

from atelier import Modele

FINITION = {"bas": 0.84, "occlusion": 0.35, "portee": 0.4}


def construire():
    m = Modele("pomme_cloche", sol=False)

    def acier(c, n):
        """Un reflet franc, en haut à gauche, comme sur toute cloche qui se respecte."""
        if n.z < -0.3 or math.hypot(c.x, c.y) < 0.44 * (1.0 - max(c.z, 0.0) / 0.40):
            return "nuit"
        a = math.degrees(math.atan2(c.y, c.x))
        return "FFFFFF" if -150 < a < -105 and 0.10 < c.z < 0.42 else "argent"

    m.revolution([(0, 0.36), (0.45, 0.05), (0.49, 0.05), (0.47, 0.20), (0.37, 0.37), (0.20, 0.46), (0, 0.485)], acier, cotes=14)
    m.revolution([(0.47, 0.0), (0.535, 0.02), (0.47, 0.085)], "trait", cotes=14)
    # la poignée : une pomme sur son pied
    m.revolution([(0.09, 0.465), (0.055, 0.53)], "joueur_fonce", cotes=8)
    m.revolution([(0.05, 0.515), (0.13, 0.565), (0.155, 0.665), (0.10, 0.74), (0, 0.70)], "joueur", cotes=9)
    m.tube([(0, 0, 0.69), (0.03, 0, 0.80)], [0.018, 0.022], "6E3A2A", cotes=3)
    m.plaque([(0.0, 0.0), (0.08, -0.03), (0.17, 0.05), (0.07, 0.07)], 0.03, "feuille", position=(0.02, 0, 0.755), rotation=(80, 0, 0), biseau=0.0)
    return m
