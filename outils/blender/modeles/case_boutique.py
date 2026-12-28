"""Case de La Station : carré arrondi, devanture à auvent rayé en relief, la même que le bâtiment."""
import math

from cases import FINITION, arrondi, barre, socle  # noqa: F401


def construire():
    c = 0.92
    m = socle("case_boutique", arrondi([(-c, -c), (c, -c), (c, c), (-c, c)], 0.42, 6), "boutique", "C9F7E5", "1B8F6B")
    # auvent : quatre bandes festonnées, crème et nuit
    pas = 0.29
    for k in range(4):
        x0 = -2 * pas + pas * k
        feston = [(x0, 0.52), (x0, 0.12)] + [(x0 + pas / 2 - pas / 2 * math.cos(math.pi * i / 6), 0.12 - 0.15 * math.sin(math.pi * i / 6)) for i in range(1, 6)] + [(x0 + pas, 0.12), (x0 + pas, 0.52)]
        m.plaque(feston, 0.12, "nuit" if k % 2 == 0 else "lampe", position=(0, 0, 0.06), biseau=0.012)
    # murs, comptoir
    barre(m, 0.13, 0.62, position=(-0.45, -0.28))
    barre(m, 0.13, 0.62, position=(0.45, -0.28))
    barre(m, 1.03, 0.20, position=(0, -0.48))
    return m
