"""Change le type de cases du Potager de Saturne dans ses trois copies (JSON partagé, TypeScript, projet Godot).

Usage : python3 repartir_types.py P07=boutique P20=bleue …   Sans argument : affiche la suite des cases.
Le Blink peut se poser sur toutes les cases bleues : ses emplacements suivent les types. Finir par `verifier_plateau.py`.
"""
import json
import pathlib
import sys

RACINE = pathlib.Path(__file__).resolve().parents[2]
SOURCE = RACINE / "packages/shared/src/plateaux/potager-saturne.json"
GODOT = RACINE / "apps/plateau-godot/donnees/potager-saturne.json"
TS = RACINE / "packages/shared/src/plateau-potager-saturne.ts"


def appliquer(plateau, types):
    for case in plateau["cases"]:
        case["type"] = types.pop(case["id"], case["type"]) if case["type"] != "depart" else "depart"
        case["emplacementBlink"] = case["type"] == "bleue"
    plateau["emplacementsBlink"] = [case["id"] for case in plateau["cases"] if case["type"] == "bleue"]
    if types:
        sys.exit(f"Cases inconnues : {', '.join(types)}")
    return json.dumps(plateau, ensure_ascii=False, indent=2)


def main():
    changements = dict(a.split("=") for a in sys.argv[1:])
    brut = SOURCE.read_text(encoding="utf-8")
    if not changements:
        print(" ".join(f"{c['id']}={c['type']}" for c in json.loads(brut)["cases"]))
        return
    json_texte = appliquer(json.loads(brut), dict(changements)) + brut[len(brut.rstrip("\n")):]
    ts = TS.read_text(encoding="utf-8")
    debut, fin = ts.index("= {") + 2, ts.rindex("}") + 1
    ts_texte = ts[:debut] + appliquer(json.loads(ts[debut:fin]), dict(changements)) + ts[fin:]
    SOURCE.write_text(json_texte, encoding="utf-8")
    GODOT.write_text(json_texte, encoding="utf-8")
    TS.write_text(ts_texte, encoding="utf-8")


if __name__ == "__main__":
    main()
