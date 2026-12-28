"""La tête de mort du Chaos : à plat sur sa case (`crane_plat`), et géante dans la scène (`crane_geant`, `machoire`)."""
import math

OS = "FFF1DC"
OS_OMBRE = "D9A79B"
CREUX = "1A0509"
LUEUR = "FF2E3E"


def _oeil(cx, cy, rx, ry, penche, n=12):
    """Orbite en colère : une ellipse coupée en biais du côté du nez."""
    s = 1 if cx > 0 else -1
    points = []
    for i in range(n):
        a = math.tau * i / n
        x, y = rx * math.cos(a), ry * math.sin(a)
        y = min(y, ry * 0.42 + penche * s * x)
        points.append((cx + x, cy + y))
    return points


def crane_plat(m):
    """Vu d’en haut : front bombé, orbites et nez noirs, pupilles rouges, trois traits entre les dents."""
    m.sphere(1.0, OS, position=(0, 0.16, 0.03), cotes=20, etages=8, echelle=(0.60, 0.50, 0.17))
    m.plaque([(-0.31, 0.02), (-0.29, -0.52), (-0.20, -0.60), (0.20, -0.60), (0.29, -0.52), (0.31, 0.02)], 0.13, OS, position=(0, 0, 0.065), biseau=0.03)
    for s in (-1, 1):
        m.plaque(_oeil(s * 0.255, 0.075, 0.185, 0.19, 0.55), 0.08, CREUX, position=(0, 0, 0.185), biseau=0.0)
        m.plaque([(s * 0.235 + 0.055 * math.cos(math.tau * i / 8), 0.04 + 0.055 * math.sin(math.tau * i / 8)) for i in range(8)], 0.04, LUEUR, position=(0, 0, 0.235), biseau=0.0)
    m.plaque([(0, -0.06), (-0.085, -0.22), (0.085, -0.22)], 0.08, CREUX, position=(0, 0, 0.165), biseau=0.0)
    for x in (-0.14, 0.0, 0.14):
        m.plaque([(x - 0.022, -0.585), (x + 0.022, -0.585), (x + 0.022, -0.36), (x - 0.022, -0.36)], 0.05, CREUX, position=(0, 0, 0.12), biseau=0.0)


def crane_geant(m):
    """Debout, face à la caméra (−Y), 2 m de haut avec sa mâchoire. L’origine est au niveau des dents du haut."""
    def front(v):
        # tempes creusées, arcades en avant
        k = 1.0 - 0.10 * max(0.0, 0.35 - abs(v.z)) * (1.0 if abs(v.x) > 0.5 else 0.0)
        v.x *= k
        return v
    m.revolution([(0, -0.62), (0.52, -0.55), (0.74, -0.32), (0.86, 0.02), (0.84, 0.36), (0.66, 0.66), (0.36, 0.84), (0, 0.90)], OS, position=(0, 0.10, 0.78), cotes=22, deformer=front)
    m.boite((0.92, 0.72, 0.52), OS, position=(0, -0.28, 0.24), biseau=0.12, segments=2)
    for s in (-1, 1):
        m.sphere(0.30, OS, position=(s * 0.55, -0.46, 0.44), cotes=12, etages=6, echelle=(1.0, 0.8, 0.62))
        m.plaque(_oeil(s * 0.34, 0.80, 0.27, 0.27, 0.55, 16), 0.24, CREUX, position=(0, -0.72, 0), rotation=(90, 0, 0), biseau=0.0)
        m.sphere(0.085, LUEUR, position=(s * 0.31, -0.86, 0.75), cotes=10, etages=6)
        m.boite((0.56, 0.22, 0.16), OS, position=(s * 0.36, -0.76, 1.02), rotation=(0, s * -26, 0), biseau=0.06)
    m.plaque([(0, 0.62), (-0.13, 0.36), (0.13, 0.36)], 0.24, CREUX, position=(0, -0.60, 0), rotation=(90, 0, 0), biseau=0.0)
    for i in range(6):
        m.boite((0.135, 0.16, 0.24), OS_OMBRE if i % 2 else OS, position=(-0.36 + 0.144 * i, -0.60, -0.03), biseau=0.03)


def machoire(m):
    """La mâchoire seule : la scène la fait claquer en la descendant. Même origine que le crâne."""
    m.boite((0.86, 0.62, 0.30), OS, position=(0, -0.24, -0.46), biseau=0.12, segments=2)
    for s in (-1, 1):
        m.boite((0.17, 0.34, 0.56), OS, position=(s * 0.50, 0.02, -0.26), rotation=(0, s * -8, 0), biseau=0.05)
    for i in range(6):
        m.boite((0.125, 0.15, 0.22), OS if i % 2 else OS_OMBRE, position=(-0.335 + 0.134 * i, -0.50, -0.27), biseau=0.03)
