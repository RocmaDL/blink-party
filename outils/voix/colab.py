"""Voix off du jeu, étape 1 sur une carte graphique de Google Colab : écrit le notebook à y ouvrir (quelques minutes, contre plusieurs
heures sur le PC). Il ne contient que les textes du jeu ; la voix de référence vient du dépôt public.
Usage : python3 outils/voix/colab.py            écrit outils/voix/colab.ipynb (à ouvrir sur colab.research.google.com, avec un GPU)
        ….venv/bin/python outils/voix/colab.py prises-voix.zip   range les prises rapportées dans ~/.cache/blinkparty-voix"""
import hashlib, io, json, sys, zipfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
GRAINES = (31, 32, 33)
REF = "https://raw.githubusercontent.com/RocmaDL/blink-party/main/docs/video/film-2/source/voix/ref.wav"

CELLULE = '''!pip -q install omnivoice soundfile
import io, json, time, urllib.request, zipfile
import soundfile as sf, torch
from omnivoice import OmniVoice

GRAINES = __GRAINES__
PRISES = json.loads(r"""__PRISES__""")
print(torch.cuda.get_device_name(0), "|", len(PRISES), "prises,", len(GRAINES), "versions")
urllib.request.urlretrieve("__REF__", "ref.wav")
m = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cuda:0", dtype=torch.float16)
clone = m.create_voice_clone_prompt(ref_audio="ref.wav", ref_text="__TEXTE_REF__")
debut = time.time()
with zipfile.ZipFile("prises-voix.zip", "w") as z:
    for graine in GRAINES:
        for i, texte in enumerate(PRISES):
            torch.manual_seed(graine)
            y = m.generate(text=texte, language="French", voice_clone_prompt=clone, num_step=32, class_temperature=0.3)[0]
            y = y.squeeze().detach().cpu().float().numpy() if hasattr(y, "detach") else y.squeeze()
            b = io.BytesIO(); sf.write(b, y, m.sampling_rate, format="FLAC")
            z.writestr(f"{graine}-{i:02d}.flac", b.getvalue())
        print("version", graine, "faite,", round(time.time() - debut), "s", flush=True)
    z.writestr("prises.json", json.dumps(PRISES, ensure_ascii=False))
print("PRISES_FINIES")
from google.colab import files
files.download("prises-voix.zip")
'''


def lire_generer():
    """Les groupes de répliques et la phrase de référence de generer.py, sans charger le modèle."""
    source = (ICI / "generer.py").read_text().replace("import soundfile as sf, torch\n", "")
    espace = {"__name__": "generer", "__file__": str(ICI / "generer.py")}
    exec(compile(source, "generer.py", "exec"), espace)
    return espace


g = lire_generer()
r = json.loads((ICI / "repliques.json").read_text())
prises = [" ".join(r[k] for k in cles) for cles in g["groupes"](r)]

if len(sys.argv) > 1:
    import soundfile as sf
    with zipfile.ZipFile(sys.argv[1]) as z:
        textes = json.loads(z.read("prises.json"))
        for cles in g["groupes"](r):
            texte = " ".join(r[k] for k in cles)
            for graine in GRAINES:
                nom = hashlib.sha1(f"{texte}|{graine}".encode()).hexdigest()[:12]
                son, hz = sf.read(io.BytesIO(z.read(f"{graine}-{textes.index(texte):02d}.flac")))
                sf.write(g["CACHE"] / f"{nom}.wav", son, hz)
                (g["CACHE"] / f"{nom}.json").write_text(json.dumps({"cles": cles, "textes": {k: r[k] for k in cles}}, ensure_ascii=False))
    print(len(prises) * len(GRAINES), "prises rangées")
else:
    code = CELLULE.replace("__GRAINES__", repr(GRAINES)).replace("__REF__", REF).replace("__TEXTE_REF__", g["TEXTE_REF"])
    code = code.replace("__PRISES__", json.dumps(prises, ensure_ascii=False, indent=1))
    notebook = {"cells": [{"cell_type": "code", "execution_count": None, "metadata": {}, "outputs": [], "source": code.splitlines(keepends=True)}],
                "metadata": {"accelerator": "GPU", "colab": {"gpuType": "T4", "name": "blink-party-voix.ipynb"}, "kernelspec": {"name": "python3", "display_name": "Python 3"}},
                "nbformat": 4, "nbformat_minor": 0}
    (ICI / "colab.ipynb").write_text(json.dumps(notebook, ensure_ascii=False, indent=1))
    print(len(prises), "prises dans", ICI / "colab.ipynb")
