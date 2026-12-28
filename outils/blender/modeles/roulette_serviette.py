"""La roulette à tartes, gadget : la serviette à carreaux, pliée en éventail dans son rond de bois. On s’essuie, on regagne une vie."""
import math

from atelier import Modele, lineaire
from objets import FINITION, tourner  # noqa: F401

VICHY = {0: "lampe", 1: "FFB09C", 2: "store"}


def construire():
    m = Modele("roulette_serviette", sol=False)
    # du bas vers le haut : une jupe courte, un cou serré dans le rond, un grand éventail
    rangs = [(0.00, 0.36), (0.17, 0.27), (0.34, 0.15), (0.50, 0.17), (0.68, 0.34), (0.86, 0.48), (1.04, 0.60), (1.22, 0.70)]
    colonnes = 12
    grille = []
    for z, demi in rangs:
        ligne = []
        for k in range(colonnes + 1):
            u = 2.0 * k / colonnes - 1.0
            pli = 0.035 * (1 if k % 2 else -1) * min(demi / 0.45, 1.0)
            ligne.append((demi * u, pli, z + (-0.22 * u * u * (z - 0.42) if z > 0.42 else 0.30 * u * u * (0.42 - z))))
        grille.append(ligne)
    m.nappe(grille, 0.055, "lampe")
    # carreaux : deux facettes (dessus, dessous) par maille, dans l’ordre de `nappe`
    f0 = m.pieces[-1][2]
    for i in range(len(rangs) - 1):
        for j in range(colonnes):
            teinte = lineaire(VICHY[i % 2 + (j // 2) % 2])
            for q in (0, 1):
                m.couleurs[f0 + 2 * (i * colonnes + j) + q] = teinte
    m.revolution([(0.15, -0.11), (0.225, -0.10), (0.245, 0.0), (0.225, 0.10), (0.15, 0.11)], "boutique", position=(0, 0, 0.42), cotes=20, deformer=lambda v: type(v)((v.x, v.y * 0.85, v.z)))
    tourner(m, 0, (0, 0, 0.6), rz=-10, ry=5)
    return m
