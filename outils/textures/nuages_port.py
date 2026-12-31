#!/usr/bin/env python3
"""Fabrique `assets/textures/nuages_port.png`, la mer de nuages de Port-Brume : un carreau de 384 px qui se répète sans couture.

Rouge : hauteur des boules de nuage. Vert : leur côté éclairé (soleil en haut à gauche). Bleu : grands creux et grandes bosses.
L’image est lue par `shaders/mer_brume.gdshader`. Demande numpy et Pillow : `python3 outils/textures/nuages_port.py`.
"""
from pathlib import Path

import numpy as np
from PIL import Image

SORTIE = Path(__file__).resolve().parents[2] / "apps/plateau-godot/assets/textures/nuages_port.png"
COTE = 384
alea = np.random.default_rng(11)
y, x = np.mgrid[0:COTE, 0:COTE] / COTE
haut = np.zeros((COTE, COTE))


def boule(cx, cy, r, pied=0.0):
    """Ajoute une demi-sphère ; elle déborde d’un bord sur l’autre."""
    dx, dy = np.abs(x - cx % 1), np.abs(y - cy % 1)
    d2 = np.minimum(dx, 1 - dx) ** 2 + np.minimum(dy, 1 - dy) ** 2
    np.maximum(haut, np.where(d2 < r * r, pied + np.sqrt(np.maximum(r * r - d2, 0)), 0), out=haut)


def adoucir(a, fois):
    for _ in range(fois):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


for _ in range(26):    # de gros bancs, bordés de petites boules
    cx, cy = alea.random(2)
    r = alea.uniform(0.075, 0.135)
    boule(cx, cy, r)
    for _ in range(7):
        angle, loin = alea.random() * 2 * np.pi, r * alea.uniform(0.55, 1.05)
        boule(cx + loin * np.cos(angle), cy + loin * np.sin(angle), r * alea.uniform(0.35, 0.62), alea.uniform(0, 0.02))
for _ in range(260):
    boule(*alea.random(2), alea.uniform(0.018, 0.05))

pente_x = (np.roll(haut, -1, 1) - np.roll(haut, 1, 1)) * COTE / 2
pente_y = (np.roll(haut, -1, 0) - np.roll(haut, 1, 0)) * COTE / 2
normale = np.stack([-pente_x, np.ones_like(haut), -pente_y], -1)
normale /= np.linalg.norm(normale, axis=-1, keepdims=True)
soleil = np.array([-0.36, 0.81, 0.46])
clair = adoucir(np.clip(normale @ (soleil / np.linalg.norm(soleil)), 0, 1), 2)

haut = adoucir(haut, 5)    # sans quoi le bord des boules, presque vertical, dessine un escalier à l’écran

houle = np.zeros((COTE, COTE))
for f in (1, 2, 3):
    for _ in range(5):
        kx, ky = alea.integers(-f, f + 1, 2)
        houle += np.sin(2 * np.pi * (kx * x + ky * y) + alea.random() * 2 * np.pi) / f
houle = (houle - houle.min()) / np.ptp(houle)

image = np.stack([haut / haut.max(), clair, houle], -1)
SORTIE.parent.mkdir(parents=True, exist_ok=True)
Image.fromarray((np.round(image * 127) / 127 * 255).astype("uint8")).save(SORTIE, optimize=True)
print(f"{SORTIE.name} : {SORTIE.stat().st_size} octets")
