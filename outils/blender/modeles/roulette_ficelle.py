"""La roulette à tartes, gadget : la ficelle de pâtissier, une pelote crème et corail dont un bout s’échappe."""
import math

from atelier import Modele
from mathutils import Euler, Vector
from objets import FINITION, tourner  # noqa: F401


def construire():
    m = Modele("roulette_ficelle", sol=False)
    c, r = Vector((0, 0, 0.56)), 0.47
    m.sphere(r, "E9C79B", position=c, cotes=22, etages=12)
    # deux paquets de tours croisés devant, le crème par-dessus le corail : sans trait de contour, qui les boucherait de loin
    for rx, ry, teinte, ecarts, dehors in ((-26, 36, "store", (-0.24, -0.12, 0.0, 0.12, 0.24), 0.0), (22, -48, "lampe", (-0.06, 0.06), 0.045)):
        axe = Vector((0, 0, 1))
        axe.rotate(Euler((math.radians(rx), math.radians(ry), 0), "XYZ"))
        for d in ecarts:
            m.anneau(math.sqrt(r * r - d * d) - 0.004 + dehors, 0.045 if dehors == 0.0 else 0.058, teinte, position=c + axe * d, rotation=(rx, ry, 0), cotes=24, section=5)
            m.aplats.append(m.pieces[-1][2:4])
    # le bout libre
    m.tube([(0.26, -0.34, 0.34), (0.42, -0.46, 0.12), (0.58, -0.46, 0.05), (0.72, -0.34, 0.05), (0.74, -0.18, 0.05), (0.86, -0.08, 0.05)], [0.05] * 5 + [0.06], "store", cotes=8)
    tourner(m, 0, (0, 0, 0.6), rz=-6)
    return m
