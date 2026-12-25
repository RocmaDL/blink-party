"""La roulette à tartes : l’affût du canon, un chariot de pâtissier monté sur deux roulettes à pâte dentelées.

Pied à l’origine, à poser sur l’ancre « Socle » de `roulette_anneau` ; il tourne avec lui. Ancre « Canon » : l’axe de bascule.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.80, "occlusion": 0.50, "portee": 0.6}
AXE_Z = 1.30


def roulette(rayon, dents):
    """Contour d’une roulette à pâte : un bord en vagues."""
    n = dents * 4
    return [((rayon + 0.055 * math.cos(math.tau * dents * i / n)) * math.cos(math.tau * i / n), (rayon + 0.055 * math.cos(math.tau * dents * i / n)) * math.sin(math.tau * i / n)) for i in range(n)]


def construire():
    m = Modele("roulette_socle")
    # châssis de bois et ses deux joues, qui portent les tourillons
    m.boite((1.86, 1.50, 0.22), "terre", position=(0, 0.10, 0.27), biseau=0.05)
    m.boite((1.50, 0.30, 0.20), "ambre", position=(0, -0.56, 0.44), biseau=0.05)
    # l’essieu, d’une roulette à l’autre
    m.revolution([(0, -1.16), (0.09, -1.16), (0.09, 1.16), (0, 1.16)], "A9552F", position=(0, 0.06, 0.655), rotation=(0, 90, 0), cotes=8)
    joue = [(-0.74, 0.14), (0.86, 0.14), (0.86, 0.36), (0.34, 1.12), (0.22, AXE_Z + 0.04), (-0.22, AXE_Z + 0.04), (-0.34, 1.12), (-0.74, 0.46)]
    for s in (-1, 1):
        m.plaque(joue, 0.13, "ambre", position=(s * 0.955, 0, 0), rotation=(90, 0, 90), biseau=0.03)
        # le coussinet corail du tourillon
        m.revolution([(0.13, -0.09), (0.24, -0.09), (0.25, 0.0), (0.24, 0.09), (0.13, 0.09)], "store", position=(s * 0.955, 0, AXE_Z), rotation=(0, 90, 0), cotes=18)
        # roulette à pâte : crème, moyeu corail
        m.plaque(roulette(0.60, 12), 0.13, "lampe", position=(s * 1.15, 0.06, 0.655), rotation=(90, 0, 90), biseau=0.0)
        m.revolution([(0.33, 0.0), (0.36, 0.05), (0.33, 0.085), (0.24, 0.085), (0.21, 0.05)], "A9552F", position=(s * 1.185, 0.06, 0.655), rotation=(0, s * 90, 0), cotes=20)
        m.revolution([(0.13, -0.10), (0.13, 0.10), (0.08, 0.15), (0, 0.15)], "store", position=(s * 1.185, 0.06, 0.655), rotation=(0, s * 90, 0), cotes=12)
    m.ancre("Canon", (0, 0, AXE_Z))
    return m
