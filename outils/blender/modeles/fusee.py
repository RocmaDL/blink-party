"""La fusée du lobby, à part du décor : elle souffle quand la partie peut partir. Pied à l’origine, 4,2 m."""
import lobby as pieces
from scene_fondue import SceneFondue

FINITION = {"occlusion": 0.45, "portee": 0.7, "rayons": 32}


def construire():
    s = SceneFondue("fusee")
    s.poser(pieces.fusee(), bas=0.86)
    pied = (pieces.FUSEE[0], pieces.HAUTEUR_FUSEE, pieces.FUSEE[2])
    s.cadrer([(v - p) / pieces.ECHELLE_FUSEE for v, p in zip(pieces.VUE, pied)], pieces.SOLEIL)
    return s
