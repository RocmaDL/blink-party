"""Trois pieux liés par un cordage : ils portent les pontons et s’enfoncent dans les nuages. 1,2 × 1,1 m.

La hauteur 0 est celle du dessus du ponton, comme pour `port_ponton` : les têtes montent à 0,55, 0,75 et 1,10 m, les pieds descendent
à −3,2 m. Se pose contre le bord du ponton, jamais dessus.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.55, "occlusion": 0.45, "portee": 0.35}
BAS = -3.2
PIEUX = ((-0.24, 0.10, 0.215, 0.90, "bois"), (0.25, 0.17, 0.20, 0.55, "7B4F35"), (0.03, -0.26, 0.19, 0.35, "9C6A48"))


def construire():
    m = Modele("port_pieux", sol=False)
    m.pose = True
    for i, (x, y, r, haut, teinte) in enumerate(PIEUX):
        # les pieds s’écartent un peu : le faisceau tient debout tout seul
        m.revolution([(0, BAS), (r * 0.9, BAS), (r, -1.0), (r, haut), (0, haut)], teinte, position=(x, y, 0), rotation=(0, 0, 15 + 40 * i), cotes=7,
                     deformer=lambda v, x=x, y=y: v + (type(v)((x, y, 0)) * max(0.0, -v.z) * 0.22))
        m.revolution([(0, -0.10), (r + 0.035, -0.10), (r + 0.035, 0.04), (0, 0.20)], "cuivre", position=(x, y, haut), rotation=(0, 0, 15 + 40 * i), cotes=7)
    # trois tours de cordage autour du faisceau
    for z in (-0.14, 0.0, 0.14):
        tour = [(x + (r + 0.05) * math.cos(a), y + (r + 0.05) * math.sin(a), z)
                for (x, y, r, _, _), debut in ((PIEUX[0], 95), (PIEUX[2], 215), (PIEUX[1], 325))
                for a in (math.radians(debut + 38 * k) for k in range(4))]
        m.tube(tour + tour[:1], 0.07, "DCC19A", cotes=5)
    return m
