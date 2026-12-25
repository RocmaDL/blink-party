"""La roulette à tartes, gadget : le goûteur, une cuillère en toque qui avale le prochain projectile. Elle a déjà fini le précédent."""
from atelier import Modele
from objets import FINITION, tourner  # noqa: F401


def aplat(m):
    """La dernière pièce est un trait du visage : ni ombre peinte ni contour, sinon la pupille se cerne en cible."""
    m.aplats.append(m.pieces[-1][2:4])


def construire():
    m = Modele("roulette_gouteur", sol=False)
    # le long manche plat, plus large au bout, comme une vraie cuillère
    m.revolution([(0, 0), (0.075, 0.015), (0.115, 0.07), (0.115, 0.14), (0.080, 0.28), (0.058, 0.44), (0.066, 0.56), (0, 0.60)], "brume", cotes=14, deformer=lambda v: type(v)((v.x, v.y * 0.60, v.z)))
    # la tête : le creux de la cuillère regarde l’avant
    m.revolution([(0, 0.13), (0.18, 0.11), (0.275, 0.03), (0.305, -0.06), (0.28, -0.09), (0.23, -0.045), (0.13, 0.0), (0, 0.015)],
                 lambda c, n: "argent" if c.z < 0.02 else "brume", position=(0, -0.02, 0.83), rotation=(-90, 0, 0), cotes=24, deformer=lambda v: type(v)((v.x, v.y * (1.28 if v.y < 0 else 1.05), v.z)))
    for s in (-1, 1):
        m.sphere(0.115, "lampe", position=(s * 0.112, -0.07, 0.935), cotes=14, etages=8, echelle=(1.0, 0.8, 1.15))
        m.sphere(0.062, "nuit", position=(s * 0.088, -0.142, 0.945), cotes=10, etages=6, echelle=(1.0, 0.5, 1.2))
        aplat(m)
    # la moustache de crème, et la langue tirée
    m.sphere(0.105, "store", position=(0.035, -0.10, 0.660), cotes=12, etages=8, echelle=(0.85, 0.42, 1.15))
    for s in (-1, 1):
        m.tube([(0.0, -0.13, 0.775), (s * 0.10, -0.145, 0.765), (s * 0.195, -0.13, 0.800), (s * 0.235, -0.12, 0.845)], [0.050, 0.058, 0.040, 0.014], "lampe", cotes=7)
    # la toque
    m.revolution([(0, 1.08), (0.185, 1.08), (0.20, 1.24), (0, 1.26)], "lampe", position=(0, 0.01, 0), cotes=16)
    m.revolution([(0.185, 1.07), (0.205, 1.075), (0.207, 1.125), (0.187, 1.13)], "store", position=(0, 0.01, 0), cotes=16)
    for x, y, z, r in ((-0.13, 0.0, 1.31, 0.145), (0.13, 0.0, 1.31, 0.145), (0.0, -0.07, 1.35, 0.15), (0.0, 0.10, 1.33, 0.14)):
        m.sphere(r, "lampe", position=(x, y + 0.01, z), cotes=11, etages=7)
    tourner(m, 0, (0, 0, 0.6), ry=-10, rz=-8)
    return m
