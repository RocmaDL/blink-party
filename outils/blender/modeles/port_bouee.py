"""Bouée lumineuse du chenal : flotteur de cuivre ceint d’un cordage, tourelle pétrole, grosse lanterne. 1,7 × 1,7 × 3,1 m.

Posée sur les nuages ; penchée de 8 à 10° dans Godot, elle flotte. Ni rayures orange et blanches (à trois mètres de la télé, c’était un
cône de chantier), ni flotteur large et plat (vu d’en haut, il cachait la tourelle).
"""
import math

from atelier import Modele

FINITION = {"bas": 0.72, "occlusion": 0.45, "portee": 0.5}


def construire():
    m = Modele("port_bouee")
    m.revolution([(0, 0), (0.42, 0), (0.82, 0.26), (0.82, 0.52), (0.52, 0.76), (0, 0.76)], "cuivre", rotation=(0, 0, 22.5), cotes=8)
    m.anneau(0.83, 0.085, "DCC19A", position=(0, 0, 0.39), rotation=(0, 0, 22.5), cotes=8, section=5)
    m.revolution([(0, 0.74), (0.46, 0.74), (0.38, 1.22), (0, 1.22)], "2B7A75", rotation=(0, 0, 22.5), cotes=8)
    m.revolution([(0, 1.22), (0.42, 1.22), (0.38, 1.50), (0, 1.50)], "brume_port", rotation=(0, 0, 22.5), cotes=8)
    m.revolution([(0, 1.50), (0.34, 1.50), (0.27, 1.94), (0, 1.94)], "2B7A75", rotation=(0, 0, 22.5), cotes=8)
    m.revolution([(0, 0), (0.24, 0), (0.48, 0.12), (0.48, 0.21), (0, 0.21)], "cuivre", position=(0, 0, 1.86), rotation=(0, 0, 22.5), cotes=8)
    verre = [(0.30, 2.05), (0.50, 2.42), (0.22, 2.74)]
    m.revolution([(0, verre[0][1]), *verre, (0, verre[-1][1])], "lampe", rotation=(0, 0, 45), cotes=4)
    m.aplats.append(m.pieces[-1][2:4])
    for i in range(4):
        a = math.radians(45 + 90 * i)
        m.tube([(r * math.cos(a), r * math.sin(a), z) for r, z in verre], 0.04, "cuivre", cotes=4)
    m.revolution([(0, 0), (0.26, 0), (0.26, 0.07), (0.05, 0.34), (0, 0.34)], "cuivre", position=(0, 0, 2.72), rotation=(0, 0, 45), cotes=4)
    m.ancre("Lumiere", (0, 0, 2.40))
    return m
