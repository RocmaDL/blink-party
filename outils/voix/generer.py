"""Voix off du jeu, étape 1 : dit les répliques par groupes, d’une traite, avec la voix du film 2 (OmniVoice, en local).
Usage : ~/.config/VoiceStudio/runtime/project/.venv/bin/python outils/voix/generer.py [--seulement id,id] [--graine N]
Prises gardées dans ~/.cache/blinkparty-voix (une prise déjà faite n’est pas refaite). Suite : decouper.py."""
import hashlib, json, sys, time
from pathlib import Path
import soundfile as sf, torch

RACINE = Path(__file__).resolve().parents[2]
CACHE = Path.home() / ".cache/blinkparty-voix"; CACHE.mkdir(exist_ok=True)
REF = RACINE / "docs/video/film-2/source/voix/ref.wav"
TEXTE_REF = "Parfait. Blink Party, c’est un jeu de société, sur ta télé. Et la manette ? C’est ton téléphone !"
MAX = 230  # caractères par prise : au-delà, la voix fatigue et la découpe se trompe

def opt(nom, defaut=None):
    return sys.argv[sys.argv.index(nom) + 1] if nom in sys.argv else defaut

def groupes(r):
    g, taille, famille = [], 0, None
    for cle, texte in r.items():
        f = ".".join(cle.split(".")[:2]) if cle.startswith("film.") else cle.split(".")[0]
        if g and (f != famille or taille + len(texte) > MAX):
            yield g; g, taille = [], 0
        g.append(cle); taille += len(texte); famille = f
    if g: yield g

if __name__ == "__main__":
    r = json.loads((RACINE / "outils/voix/repliques.json").read_text())
    seuls = opt("--seulement"); graine = int(opt("--graine", "31"))
    if seuls: r = {k: r[k] for k in seuls.split(",")}
    torch.set_num_threads(int(opt("--fils", "9")))
    a_faire = []
    for cles in ([[k] for k in r] if seuls else groupes(r)):
        texte = " ".join(r[k] for k in cles)
        nom = hashlib.sha1(f"{texte}|{graine}".encode()).hexdigest()[:12]
        (CACHE / f"{nom}.json").write_text(json.dumps({"cles": cles, "textes": {k: r[k] for k in cles}}, ensure_ascii=False))
        if not (CACHE / f"{nom}.wav").exists(): a_faire.append((nom, texte, cles))
    print(len(a_faire), "prises à faire", flush=True)
    if a_faire:
        from omnivoice import OmniVoice
        t = time.time(); m = OmniVoice.from_pretrained("k2-fsa/OmniVoice"); print(f"chargé en {time.time()-t:.0f} s", flush=True)
        clone = m.create_voice_clone_prompt(ref_audio=str(REF), ref_text=TEXTE_REF)
        for nom, texte, cles in a_faire:
            t = time.time(); torch.manual_seed(graine)
            y = m.generate(text=texte, language="French", voice_clone_prompt=clone, num_step=32, class_temperature=0.3)[0]
            sf.write(CACHE / f"{nom}.wav", y.squeeze().detach().cpu().float().numpy(), m.sampling_rate)
            print(f"{nom} {cles[0]}… ×{len(cles)} : {y.shape[-1]/m.sampling_rate:.1f} s, calcul {time.time()-t:.0f} s", flush=True)
    print("PRISES_FINIES", flush=True)
