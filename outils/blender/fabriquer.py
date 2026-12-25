"""Point d’entrée lancé par `modeler.sh` dans Blender : fabrique les modèles demandés et les exporte en GLB.

`--controle` : cherche seulement les défauts mécaniques (pièces flottantes, trous, faces confondues), sans rien écrire.
"""
import importlib.util
import pathlib
import sys

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
SORTIE = ICI.parents[1] / "apps" / "plateau-godot" / "assets" / "modeles"

noms = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
controle = "--controle" in noms
noms = [n for n in noms if n != "--controle"]
if not noms:
    noms = sorted(p.stem for p in (ICI / "modeles").glob("*.py"))
SORTIE.mkdir(parents=True, exist_ok=True)
for nom in noms:
    source = ICI / "modeles" / (nom + ".py")
    spec = importlib.util.spec_from_file_location(nom, source)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    modele = module.construire()
    for defaut in modele.controler():
        print(f"[contrôle] {nom} : {defaut}")
    if controle:
        continue
    modele.fabriquer(**getattr(module, "FINITION", {}))
    modele.exporter(str(SORTIE / (nom + ".glb")))
    print("[atelier] écrit", SORTIE / (nom + ".glb"))
