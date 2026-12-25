"""La roulette à tartes : la troisième tarte, restée sur la tête comme un béret, cerise comprise. Même origine que `roulette_creme_1`."""
import math

from atelier import Modele
from modeles.roulette_tarte import CROUTE, CROUTE_SOMBRE, cannele
from objets import tourner

FINITION = {"bas": 0.88, "occlusion": 0.35, "portee": 0.4}


def construire():
    m = Modele("roulette_creme_3", sol=False)
    # la croûte retournée : le bord cannelé en bas, le fond en haut, un bourrelet de crème qui déborde dessous
    m.revolution([(0, 0.02), (0.40, 0.02), (0.46, 0.07), (0.43, 0.15), (0.32, 0.17), (0, 0.17)], "lampe", cotes=20, deformer=cannele(7, 0.06))
    m.revolution([(0.40, 0.10), (0.50, 0.11), (0.52, 0.16), (0.48, 0.19), (0.38, 0.36), (0.30, 0.38), (0, 0.38)], lambda c, n: CROUTE if c.z > 0.36 or c.z < 0.19 or math.cos(14 * math.atan2(c.y, c.x)) > 0 else CROUTE_SOMBRE, cotes=28, deformer=cannele(14, 0.045))
    m.revolution([(0.17, 0.35), (0.18, 0.42), (0.11, 0.50), (0, 0.52)], "lampe", position=(0.04, 0, 0), cotes=12)
    m.sphere(0.10, "store", position=(0.04, 0, 0.57), cotes=12, etages=8)
    m.tube([(0.04, 0, 0.64), (0.07, 0, 0.73), (0.13, 0, 0.78)], 0.018, "feuille_sombre", cotes=5)
    tourner(m, 0, (0, 0, 0), rx=-8, ry=-13, glisse=(-0.03, 0.20, 0.42))
    return m
