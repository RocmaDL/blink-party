"""Case de la Lunette : octogone crème, télescope sur pied vu de côté et son étoile."""
import math

from cases import FINITION, arrondi, socle  # noqa: F401


def construire():
    octo = arrondi([(1.05 * math.cos(math.radians(45 * i + 22.5)), 1.05 * math.sin(math.radians(45 * i + 22.5))) for i in range(8)], 0.14, 3)
    m = socle("case_lunette", octo, "lampe", "FFFFFF", "C9A77E")
    z, a = 0.05, 34
    ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))

    def le_long(u, l, h):
        """Tronçon du tube, à `u` mètres de son milieu."""
        c = arrondi([(-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2), (-l / 2, h / 2)], 0.05, 2)
        m.plaque([((x + u) * ca - y * sa, (x + u) * sa + y * ca) for x, y in c], 0.11, "nuit", position=(-0.05, 0.12, z), biseau=0.02)

    le_long(-0.50, 0.20, 0.17)
    le_long(-0.16, 0.44, 0.25)
    le_long(0.30, 0.42, 0.36)
    for x in (-0.36, 0.36):
        haut = 0.02 + 0.02 * (x > 0)
        pied = [(-0.05, haut), (0.05, haut), (x + 0.075, -0.66), (x - 0.075, -0.66)]
        m.plaque(pied, 0.09, "nuit", position=(-0.10, 0, z - 0.004 - 0.004 * (x > 0)), biseau=0.015)
    etoile = [((0.17 if i % 2 == 0 else 0.07) * math.cos(math.tau * i / 8), (0.17 if i % 2 == 0 else 0.07) * math.sin(math.tau * i / 8)) for i in range(8)]
    m.plaque(etoile, 0.09, "lilas", position=(-0.46, 0.50, z - 0.01), biseau=0.015)
    return m
