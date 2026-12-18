#!/usr/bin/env python3
"""Assemble donnees.js à partir de donnees-base.json (liste des 341 jeux)
et de donnees.json (résumés et visuels, s’il existe).

Le navigateur ouvre index.html en file:// : il ne peut pas lire un JSON
par fetch, d’où ce fichier JavaScript qui déclare window.MINI_JEUX.

Usage : python3 construire.py
"""
import json
import pathlib
import sys

ICI = pathlib.Path(__file__).resolve().parent
base = json.loads((ICI / "donnees-base.json").read_text(encoding="utf-8"))

enrichi = {}
chemin_enrichi = ICI / "donnees.json"
if chemin_enrichi.exists():
    for entree in json.loads(chemin_enrichi.read_text(encoding="utf-8")):
        enrichi[entree["id"]] = entree

champs = ["nom_affiche", "resume", "type", "joueurs", "controles", "duree", "image", "image_page"]
manquants = 0
sortie = []
for jeu in base:
    complet = dict(jeu)
    extra = enrichi.get(jeu["id"], {})
    if not extra:
        manquants += 1
    for champ in champs:
        complet[champ] = extra.get(champ)
    sortie.append(complet)

(ICI / "donnees.js").write_text(
    "// Fichier généré par construire.py, ne pas modifier à la main.\n"
    "window.MINI_JEUX = " + json.dumps(sortie, ensure_ascii=False, indent=1) + ";\n",
    encoding="utf-8",
)
avec_image = sum(1 for j in sortie if j.get("image"))
print(f"{len(sortie)} jeux, {len(sortie) - manquants} enrichis, {avec_image} avec image")
if manquants and enrichi:
    print(f"Attention : {manquants} jeux sans données enrichies", file=sys.stderr)
