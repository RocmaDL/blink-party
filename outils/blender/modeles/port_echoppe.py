"""Échoppe du port : la boutique, côté contrebande. Cabane de bois de guingois, toit pétrole, auvent rayé en pointes, enseigne carrée.

L’avant regarde la caméra (−Y). 4,6 × 2,9 × 4,5 m. L’auvent garde les couleurs de la boutique et l’enseigne son sac d’objets : c’est
le même commerce qu’au Potager. L’enseigne penche vers le ciel, face à la caméra. L’ancre `Enseigne` est au milieu de son panneau,
`Lumiere` dans la lanterne du coin.
"""
import math

from atelier import Modele

FINITION = {"bas": 0.82, "occlusion": 0.50, "portee": 0.7}
VERT, VERT_CLAIR = "2B7A75", "3A928A"
SOMBRE, CLAIR = "7B4F35", "9C6A48"
LARG = 3.0


def poutre(m, a, b, section, couleur, biseau=0.025):
    d = [q - p for p, q in zip(a, b)]
    long = math.dist(a, b)
    m.boite((*section, long), couleur, position=[(p + q) / 2 for p, q in zip(a, b)],
            rotation=(0, math.degrees(math.acos(d[2] / long)), math.degrees(math.atan2(d[1], d[0]))), biseau=biseau)


def construire():
    m = Modele("port_echoppe")
    m.boite((LARG + 0.50, 2.30, 0.16), SOMBRE, position=(0, 0.05, 0.08), biseau=0.04)
    # murs : fond éclairé de l’intérieur, deux côtés de planches
    # (rien à l’intérieur : de 38° à 54°, l’auvent le cache toujours)
    m.boite((LARG - 0.10, 0.14, 2.30), "F3CFA0", position=(0, 0.92, 1.27), biseau=0.0)
    for s in (-1, 1):
        for i in range(3):
            m.boite((0.14, 0.52, 2.34 - 0.10 * (i == 0)), ("bois", CLAIR, SOMBRE)[i], position=(s * (LARG / 2 - 0.05), -0.18 + 0.54 * i, 1.27), biseau=0.02)
        m.boite((0.20, 0.20, 2.26), "bois", position=(s * (LARG / 2 - 0.02), -0.72, 1.24), biseau=0.025)
    # comptoir
    for i in range(5):
        m.boite((0.55, 0.46, 0.86), ("bois", CLAIR, SOMBRE, "bois", CLAIR)[i], position=(-1.14 + 0.57 * i, -0.66, 0.58), biseau=0.025)
    m.boite((LARG + 0.24, 0.72, 0.12), "cuivre", position=(0, -0.72, 1.06), biseau=0.04)
    # toit de guingois : trois rangs de bardeaux devant, deux derrière, faîtage de cuivre
    penche = 3.0
    pente_av, pente_ar = 27.0, 40.0
    fy, fz = 0.42, 3.22
    for i in range(3):
        d = 0.24 + 0.46 * i
        y, z = fy - d * math.cos(math.radians(pente_av)), fz - d * math.sin(math.radians(pente_av)) - 0.02 * i
        m.boite((LARG + 0.62 - 0.05 * (i % 2), 0.54, 0.12), (VERT, VERT_CLAIR, VERT)[i], position=(0.03 * (i - 1), y, z), rotation=(pente_av + 4, penche, 0), biseau=0.03)
    for i in range(2):
        d = 0.24 + 0.46 * i
        y, z = fy + d * math.cos(math.radians(pente_ar)), fz - d * math.sin(math.radians(pente_ar)) - 0.02 * i
        m.boite((LARG + 0.58, 0.54, 0.12), (VERT_CLAIR, VERT)[i], position=(0, y, z), rotation=(-pente_ar - 4, penche, 0), biseau=0.03)
    m.boite((LARG + 0.78, 0.24, 0.16), "cuivre", position=(0, fy, fz + 0.05), rotation=(0, penche, 0), biseau=0.04)
    # pignons
    for s in (-1, 1):
        m.plaque([(-0.70, 0), (0.92, 0), (0.42, 0.74), (0.30, 0.74)], 0.12, SOMBRE, position=(s * (LARG / 2 - 0.06), 0, 2.40), rotation=(90, 0, 90), biseau=0.0)
    # auvent : six lés plats qui finissent en pointe, accrochés à une traverse
    m.boite((LARG + 0.30, 0.14, 0.14), "bois", position=(0, -0.70, 2.36), biseau=0.0)
    n = 6
    pas = (LARG + 0.50) / n
    for k in range(n):
        x = -(LARG + 0.50) / 2 + pas * (k + 0.5)
        teinte = "boutique" if k % 2 == 0 else "lampe"
        m.boite((pas - 0.004, 1.05, 0.08), teinte, position=(x, -1.12, 2.22), rotation=(26, 0, 0), biseau=0.0)
        m.plaque([(-pas / 2 + 0.002, 0.03), (-pas / 2 + 0.002, -0.10), (0, -0.36), (pas / 2 - 0.002, -0.10), (pas / 2 - 0.002, 0.03)], 0.07, teinte, position=(x, -1.60, 1.98), rotation=(90, 0, 0), biseau=0.0)
    for s in (-1, 1):
        poutre(m, (s * (LARG / 2 + 0.02), -0.76, 1.52), (s * (LARG / 2 + 0.02), -1.48, 1.97), (0.11, 0.11), SOMBRE)
    # enseigne : panneau carré cerclé de cuivre, sur deux montants plantés dans le toit
    inc, zc, yc = 28.0, 3.98, -0.18
    ci, si = math.cos(math.radians(inc)), math.sin(math.radians(inc))

    def sur(x, h, e):
        """Point de l’enseigne : x, hauteur dans le panneau, avancée vers la caméra."""
        return (x, yc + h * si - e * ci, zc + h * ci + e * si)

    for x in (-0.36, 0.36):
        poutre(m, (x, 0.10, 2.98), sur(x, 0.10, -0.10), (0.13, 0.13), "bois")
    m.boite((1.34, 0.14, 1.24), "cuivre", position=sur(0, 0, 0), rotation=(-inc, 0, 0), biseau=0.05)
    m.boite((1.08, 0.08, 0.98), "boutique", position=sur(0, 0, 0.06), rotation=(-inc, 0, 0), biseau=0.0)
    m.plaque([(-0.26, -0.34), (0.26, -0.34), (0.35, 0.10), (-0.35, 0.10)], 0.07, "nuit", position=sur(0, 0, 0.12), rotation=(90 - inc, 0, 0), biseau=0.0)
    m.aplats.append(m.pieces[-1][2:4])    # dessin plat : le trait de contour y ferait un double bord
    m.tube([sur(0.18 * math.cos(math.pi * i / 6), 0.09 + 0.23 * math.sin(math.pi * i / 6), 0.12) for i in range(7)], 0.045, "nuit", cotes=5)
    m.aplats.append(m.pieces[-1][2:4])
    m.ancre("Enseigne", sur(0, 0, 0.16))
    # cheminée coudée et caisse posée contre le mur : la cabane n’est pas symétrique
    m.tube([(1.05, 0.98, 2.55), (1.05, 0.98, 3.55), (1.28, 0.98, 3.85), (1.28, 0.98, 4.10)], 0.13, "cuivre", cotes=6)
    m.revolution([(0, 0), (0.26, 0), (0.10, 0.17), (0, 0.17)], "cuivre", position=(1.28, 0.98, 4.07), cotes=6)
    # lanterne au coin de l’auvent, même verre à épaules que `port_lanterne`
    lx, ly = 1.98, -1.10
    poutre(m, (1.40, ly, 2.13), (lx + 0.14, ly, 2.20), (0.10, 0.10), SOMBRE)
    m.tube([(lx, ly, 2.18), (lx, ly, 1.98)], 0.04, "cuivre", cotes=5)
    m.revolution([(0, 0), (0.20, 0), (0.20, 0.05), (0.06, 0.14), (0, 0.14)], "cuivre", position=(lx, ly, 1.90), rotation=(0, 0, 45), cotes=4)
    m.revolution([(0, 1.38), (0.22, 1.38), (0.36, 1.68), (0.18, 1.91), (0, 1.91)], "lampe", position=(lx, ly, 0), rotation=(0, 0, 45), cotes=4)
    m.aplats.append(m.pieces[-1][2:4])
    m.revolution([(0, 0), (0.18, 0), (0.27, 0.06), (0.27, 0.11), (0, 0.11)], "cuivre", position=(lx, ly, 1.29), rotation=(0, 0, 45), cotes=4)
    m.ancre("Lumiere", (lx, ly, 1.68))
    m.boite((0.66, 0.66, 0.60), CLAIR, position=(-1.98, -0.30, 0.30), rotation=(0, 0, 10), biseau=0.03)
    for z in (0.10, 0.50):
        m.boite((0.70, 0.70, 0.09), "cuivre", position=(-1.98, -0.30, z), rotation=(0, 0, 10), biseau=0.0)
    m.boite((0.44, 0.44, 0.38), SOMBRE, position=(-1.93, -0.24, 0.78), rotation=(0, 0, -18), biseau=0.03)
    return m
