"""La roulette à tartes : la tarte à la crème. Une croûte cannelée, une montagne de crème, une cerise. Origine au milieu du fond."""
import math

from atelier import Modele
from mathutils import Vector

FINITION = {"bas": 0.88, "occlusion": 0.35, "portee": 0.4}
CROUTE, CROUTE_SOMBRE = "E9A35C", "C97B3E"


def cannele(n, k):
    def deformer(v):
        a = math.atan2(v.y, v.x)
        r = math.hypot(v.x, v.y)
        e = 1.0 + k * min(r / 0.40, 1.0) * math.cos(n * a)
        return Vector((v.x * e, v.y * e, v.z))
    return deformer


def tourbillon(v):
    """Six plis qui tournent en montant, comme à la poche à douille."""
    a = math.atan2(v.y, v.x)
    t = min(max((v.z - 0.18) / 0.42, 0.0), 1.0)
    e = 1.0 + 0.13 * (1.0 - 0.6 * t) * math.cos(6.0 * a - 3.4 * t)
    return Vector((v.x * e, v.y * e, v.z))


def construire():
    m = Modele("roulette_tarte", sol=False)
    m.revolution([(0, 0), (0.33, 0), (0.44, 0.17), (0.475, 0.20), (0.46, 0.245), (0.38, 0.23), (0, 0.20)], lambda c, n: CROUTE if c.z > 0.16 or math.cos(14 * math.atan2(c.y, c.x)) > 0 else CROUTE_SOMBRE, cotes=28, deformer=cannele(14, 0.045))
    m.revolution([(0.37, 0.20), (0.385, 0.27), (0.35, 0.36), (0.24, 0.44), (0.17, 0.56), (0.08, 0.61), (0, 0.62)], "lampe", cotes=18, deformer=tourbillon)
    m.sphere(0.105, "store", position=(0.0, 0.0, 0.67), cotes=10, etages=6)
    m.tube([(0.0, 0.0, 0.75), (0.02, 0.0, 0.84), (0.07, 0.0, 0.90)], 0.018, "feuille_sombre", cotes=5)
    return m
