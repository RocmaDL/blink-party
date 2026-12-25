"""Arche de départ : deux pots de terre, une tige géante qui s’y rejoint, bannière « DÉPART ». 7,4 × 1,4 × 4,9 m. Se place derrière les pions."""
import math

from atelier import Modele

E = 3.05
H = 3.35


def arc(t):
    """t de 0 (pot gauche) à 1 (pot droit)."""
    a = math.pi * (1 - t)
    return E * math.copysign(abs(math.cos(a)) ** 0.72, math.cos(a)), 0.10 * math.sin(6 * a), 0.85 + H * math.sin(a) ** 0.72


def construire():
    m = Modele("arche")
    for s in (-1, 1):
        m.revolution([(0, 0), (0.44, 0), (0.62, 0.74), (0.72, 0.74), (0.74, 0.98), (0.62, 0.98), (0.58, 0.88), (0, 0.88)], "terre", position=(s * E, 0, 0), cotes=20)
        m.revolution([(0.525, 0.36), (0.545, 0.36), (0.575, 0.50), (0.555, 0.50)], "lampe", position=(s * E, 0, 0), cotes=20)
    n = 26
    pts = [arc(i / n) for i in range(n + 1)]
    m.tube(pts, [0.21 - 0.07 * math.sin(math.pi * i / n) for i in range(n + 1)], "feuille", cotes=9)
    # vrille claire enroulée autour de la tige
    vr = []
    for i in range(61):
        x, y, z = arc(0.03 + 0.94 * i / 60)
        a = i * 0.72
        vr.append((x + 0.19 * math.cos(a) * 0.5, y + 0.21 * math.sin(a), z + 0.19 * math.cos(a)))
    m.tube(vr, 0.045, "feuille_claire", cotes=5)
    for k, (t, az, lg, mt) in enumerate(((0.10, 200, 0.95, 42), (0.20, 160, 1.0, 48), (0.31, 120, 0.85, 62), (0.69, 60, 0.85, 62), (0.80, 20, 1.0, 48), (0.90, -20, 0.95, 42), (0.16, -60, 0.8, 35), (0.84, -120, 0.8, 35))):
        m.feuille(az, lg, 0.25, mt, 70, ("feuille_claire", "feuille", "feuille_sombre")[k % 3], base=arc(t), epaisseur=0.06)
    # bannière bombée suspendue, penchée vers le ciel : la caméra du jeu la regarde d’en haut
    larg, haut, zc, penche = 4.3, 0.98, 3.02, 30.0
    c, s_ = math.cos(math.radians(penche)), math.sin(math.radians(penche))

    def pencher(x, y, z):
        """Tourne un point autour de l’axe horizontal du panneau."""
        dy, dz = y + 0.16, z - zc
        return (x, -0.16 + dy * c + dz * s_, zc - dy * s_ + dz * c)

    grille = [[pencher(larg * (i / 12 - 0.5), -0.16 - 0.10 * math.cos(math.pi * (i / 12 - 0.5)), zc + haut * (j / 2 - 0.5) + 0.10 * math.cos(math.pi * (i / 12 - 0.5))) for j in range(3)] for i in range(13)]
    m.nappe(grille, 0.10, "releve")
    m.tube([g[2] for g in grille], 0.05, "ambre", cotes=6)
    m.tube([g[0] for g in grille], 0.05, "ambre", cotes=6)
    m.texte("DÉPART", 0.60, 0.10, "lampe", position=pencher(0, -0.335, zc + 0.10), rotation=(90 - penche, 0, 0), espace=1.06)
    for x in (-1.75, 1.75):
        m.tube([pencher(x, -0.19, zc + haut / 2), (x * 0.98, 0, zc + haut / 2 + 0.55)], 0.03, "lampe", cotes=5)
    # Saturne au sommet, clin d’œil au nom du plateau
    m.sphere(0.42, "ambre", position=(0, 0, 0.85 + H + 0.44), cotes=18, etages=11)
    m.anneau(0.68, 0.055, "lampe", position=(0, 0, 0.85 + H + 0.44), rotation=(18, -14, 0), cotes=28, section=6)
    return m
