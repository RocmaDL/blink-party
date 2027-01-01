"""Le lobby en une pièce : îlot, quai à deux étages, tour de lancement, phare, jardin et ciel. Trois dessins à l’écran.

Positions en repère de Godot (x à droite, y en haut, z vers la caméra), les mêmes que dans `scripts/lobby/quai.gd` : les
places y sont relues sur les ancres `Place_n` (`tests/test_quai.gd`). La fusée est à part (`modeles/fusee.py`) : ses hublots s’allument.
"""
import importlib.util
import pathlib

import lobby as pieces
from lobby import FUSEE, HAUTEUR_FUSEE, SOLEIL, VUE
from scene_fondue import SOL, SceneFondue

ICI = pathlib.Path(__file__).resolve().parent
FINITION = {"occlusion": 0.55, "portee": 1.0, "rayons": 32}

# De gauche à droite. Les numéros suivent l’ordre de remplissage : du centre vers les bords, rangée de devant d’abord.
DEVANT = [(-3.24, 0.24), (-1.62, 0.06), (0.0, 0.0), (1.62, 0.06), (3.24, 0.24)]
DERRIERE = [(-3.50, -2.54), (-1.75, -2.70), (0.0, -2.75), (1.75, -2.70), (3.50, -2.54)]


def modele(nom):
    """Un modèle déjà fait pour le plateau (arbre, citrouille…)."""
    spec = importlib.util.spec_from_file_location("piece_" + nom, ICI / (nom + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.construire()


def construire():
    s = SceneFondue("lobby")
    ilot = pieces.Ilot(
        bord=[(-7.0, 1.0), (-4.6, 1.75), (-1.5, 1.95), (1.6, 1.98), (3.65, 1.92), (4.75, 0.95), (5.10, -1.2), (5.60, -3.4), (5.75, -5.6), (4.6, -7.3),
              (1.8, -7.9), (-1.2, -7.7), (-4.2, -7.5), (-6.8, -6.2), (-7.6, -3.6), (-7.5, -1.0)],
        bosses=[(-2.6, -6.4, 2.0, 0.45)],
        herbes=[(-1.6, -6.3, 4.4), (-5.4, 0.6, 3.6)])

    def sol(x, z, dy=0.0):
        return (x, ilot.hauteur(x, z) + dy, z)

    s.poser(ilot.modele(), matiere=SOL, bas=1.0, controle=False)
    s.poser(pieces.quai(DEVANT, DERRIERE))
    s.poser(pieces.escalier(largeur=0.92, pas=0.19), (0, 0, -0.98))

    # derrière la rangée du haut, dans les intervalles entre les places : le phare du Blink, puis la fusée et sa tour
    s.poser(pieces.phare(2.12), sol(0.88, -4.95))
    s.poser(pieces.pas_de_tir(), (FUSEE[0], 0.08, FUSEE[2]))
    s.poser(pieces.tour(), sol(FUSEE[0] + 1.72, FUSEE[2] - 0.25), 180)
    s.ancre("Fusee", (FUSEE[0], -FUSEE[2], HAUTEUR_FUSEE))

    # jardin : les modèles du Potager et du Verger, à la même échelle que sur le plateau
    s.poser(modele("arbre"), sol(-2.75, -6.35, -0.05), 40, 0.86, vent=0.012)
    s.poser(modele("pommier"), sol(-1.05, -6.9, -0.05), 200, 0.62, vent=0.012)
    s.poser(modele("citrouille"), sol(-2.15, -4.75, -0.04), 70, 0.66)
    s.poser(modele("cristaux"), sol(1.65, -7.0, -0.05), 20, 0.80)
    s.poser(pieces.bagages(), sol(4.62, -3.75), -16, 0.95)
    fleurs = [(4.18, -0.95, "FFF3D6", "E9A35C"), (-3.35, 1.50, "FF8E9E", "FFF3D6")]
    for i, (x, z, teinte, coeur) in enumerate(fleurs):
        s.poser(pieces.fleurs(teinte, coeur, i + 1), sol(x, z), i * 50, vent=0.05)
    for i, (x, z, e) in enumerate([(-2.70, 1.72, 0.8), (4.45, -1.75, 0.8), (-0.75, -4.55, 0.9), (-3.4, -4.6, 1.0), (0.4, -7.2, 1.0)]):
        s.poser(pieces.touffe(i + 1), sol(x, z), i * 35, e, vent=0.05)

    # le ciel : la destination qui se lève derrière la fusée, et un morceau d’îlot au loin, au-dessus de la carte
    s.poser(pieces.saturne(5.4), (15.7, -7.7, -32.0), 0, ciel=True)
    s.poser(pieces.ilot_lointain(4), (-7.9, 0.1, -20.0), 20, 0.92, ciel=True)
    s.cadrer(VUE, SOLEIL)
    s.ancre("Vue", (VUE[0], -VUE[2], VUE[1]))
    s.ancre("Soleil", (SOLEIL[0], -SOLEIL[2], SOLEIL[1]))
    return s
