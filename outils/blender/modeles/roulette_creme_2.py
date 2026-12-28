"""La roulette à tartes : la crème d’une deuxième tarte, en barbe sous les yeux du pion. Même origine que `roulette_creme_1`.

Le bas des pions est plus bombé que leur front : la barbe avance donc vers la caméra en son milieu."""
from atelier import Modele
from modeles.roulette_creme_1 import FINITION, arc, goutte  # noqa: F401


def construire():
    m = Modele("roulette_creme_2", sol=False)
    arc(m, 203, 337, 0.52, 0.43, [0.10, 0.17, 0.20, 0.23, 0.21, 0.17, 0.11], avance=0.29)
    goutte(m, 0.05, -0.52, 0.21, 0.105, -0.24)
    goutte(m, -0.24, -0.46, 0.15, 0.085, -0.18)
    goutte(m, 0.29, -0.42, 0.09, 0.080, -0.15)
    return m
