"""Le trèfle à quatre feuilles du Chaos, l’autre face de la tête de mort : sa couleur et sa feuille en cœur, pour la petite case
(`modeles/case_chaos.py`) et le trèfle géant de la scène (`modeles/trefle_chaos.py`)."""
import math

CHANCE = "3EE05A"


def feuille(longueur, direction, centre):
    """Une feuille en cœur, la pointe au milieu du trèfle, l’échancrure au bout. `direction` en degrés."""
    profil = [(0.0, 0.0), (0.34, 0.25), (0.60, 0.44), (0.82, 0.47), (0.98, 0.35), (1.01, 0.18), (0.92, 0.06), (0.76, 0.0)]
    profil += [(u, -v) for u, v in profil[-2:0:-1]]
    c, s = math.cos(math.radians(direction)), math.sin(math.radians(direction))
    ecart = 0.035    # les quatre pointes ne se touchent pas : on compte les feuilles
    return [(centre[0] + c * (u * longueur + ecart) - s * v * longueur, centre[1] + s * (u * longueur + ecart) + c * v * longueur) for u, v in profil]
