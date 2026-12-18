#!/usr/bin/env python3
"""Vérifie la structure, les types et les distances du Potager de Saturne."""
import json
import math
import pathlib
import sys
from collections import Counter, deque


ICI = pathlib.Path(__file__).resolve().parent
FICHIER = ICI.parents[1] / "packages" / "shared" / "src" / "plateaux" / "potager-saturne.json"
ATTENDUS = {
    "bleue": 28,
    "rouge": 11,
    "boutique": 13,
    "chaos": 8,
    "cadeau": 2,
    "vol_blink": 2,
}
QUARTIERS = {"potager", "observatoire", "port", "verger"}


def verifier():
    plateau = json.loads(FICHIER.read_text(encoding="utf-8"))
    erreurs = []
    cases = plateau.get("cases", [])
    ids = {case["id"] for case in cases}
    par_id = {case["id"]: case for case in cases}
    liens = plateau.get("liens", [])
    suivants = {ident: [] for ident in ids}
    for lien in liens:
        depart, arrivee = lien.get("de"), lien.get("vers")
        if depart not in ids or arrivee not in ids:
            erreurs.append(f"Lien inconnu : {depart} → {arrivee}.")
            continue
        suivants[depart].append(arrivee)

    if not 60 <= len(cases) <= 68:
        erreurs.append(f"Nombre de cases hors limites : {len(cases)} (60 à 68 attendu).")
    if any(not suivants[ident] for ident in ids):
        erreurs.append("Au moins une case n’a aucun suivant.")
    if ids:
        atteints = set()
        file = deque([next(iter(ids))])
        while file:
            ident = file.popleft()
            if ident in atteints:
                continue
            atteints.add(ident)
            file.extend(suivants[ident])
        if atteints != ids:
            erreurs.append(f"Graphe orienté non connexe : {len(ids - atteints)} case(s) inaccessible(s).")

    comptes = Counter(case["type"] for case in cases)
    if comptes != Counter(ATTENDUS):
        erreurs.append(f"Répartition des types incorrecte : {dict(comptes)}.")
    if any(case.get("quartier") not in QUARTIERS for case in cases):
        erreurs.append("Chaque case doit appartenir à l’un des quatre quartiers.")

    emplacements = plateau.get("emplacementsBlink", [])
    if not 6 <= len(emplacements) <= 8 or len(set(emplacements)) != len(emplacements):
        erreurs.append("Il faut de 6 à 8 emplacements du Blink distincts.")
    if any(ident not in ids for ident in emplacements):
        erreurs.append("Un emplacement du Blink ne correspond à aucune case.")
    if any(par_id[ident]["type"] != "bleue" for ident in emplacements if ident in ids):
        erreurs.append("Chaque emplacement du Blink doit être une case bleue.")
    if any(case.get("emplacementBlink") != (case["id"] in emplacements) for case in cases):
        erreurs.append("Les indicateurs des cases et la liste des emplacements du Blink divergent.")
    repartition_blink = Counter(par_id[ident]["quartier"] for ident in emplacements if ident in ids)
    if set(repartition_blink) != QUARTIERS or max(repartition_blink.values(), default=0) > 2:
        erreurs.append(f"Emplacements du Blink mal répartis : {dict(repartition_blink)}.")

    branches = plateau.get("embranchements", [])
    if not 4 <= len(branches) <= 5 or any(len(suivants.get(ident, [])) < 2 for ident in branches):
        erreurs.append("Il faut 4 ou 5 embranchements, chacun avec au moins deux voies.")
    navettes = {lien.get("navette", lien.get("navetteRetour")) for lien in liens
                if lien.get("navette") is not None or lien.get("navetteRetour") is not None}
    if navettes != {1, 2, 3}:
        erreurs.append(f"Nombre de navettes incorrect : {len(navettes)} au lieu de 3.")

    minimum = math.inf
    paire_min = None
    for index, a in enumerate(cases):
        if not all(cle in a for cle in ("x", "y", "z")):
            erreurs.append(f"Position 3D incomplète pour {a['id']}.")
            continue
        for b in cases[index + 1:]:
            distance = math.dist((a["x"], a["y"], a["z"]), (b["x"], b["y"], b["z"]))
            if distance < minimum:
                minimum, paire_min = distance, (a["id"], b["id"])
    if minimum < 2.5:
        erreurs.append(f"Cases trop proches : {paire_min[0]} et {paire_min[1]} ({minimum:.2f} m).")

    if erreurs:
        print("ÉCHEC — vérification du Potager de Saturne :")
        for erreur in erreurs:
            print(f"- {erreur}")
        return 1
    print(f"OK — {len(cases)} cases, {len(branches)} embranchements, 3 navettes, "
          f"{len(emplacements)} emplacements du Blink.")
    print(f"Types : {dict(comptes)}.")
    print(f"Distance minimale : {minimum:.2f} m ({paire_min[0]}–{paire_min[1]}).")
    return 0


if __name__ == "__main__":
    sys.exit(verifier())
