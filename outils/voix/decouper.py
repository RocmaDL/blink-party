"""Voix off du jeu, étape 2 : contrôle et découpe les prises de generer.py, puis écrit apps/web/public/voix/<id>.ogg et
packages/shared/src/voix.json. Une réplique mal dite n’est pas livrée : elle est listée, à refaire avec
« generer.py --seulement <id> --graine <autre> ».
Usage : ~/.config/VoiceStudio/runtime/project/.venv/bin/python outils/voix/decouper.py
        python3 outils/voix/decouper.py --textes     recopie seulement les textes dans voix.json, sans toucher aux voix"""
import difflib, json, os, re, subprocess, sys, unicodedata
from pathlib import Path
TEXTES_SEULS = "--textes" in sys.argv[1:]
if not TEXTES_SEULS:
    import numpy as np, soundfile as sf
    from faster_whisper import WhisperModel

RACINE = Path(__file__).resolve().parents[2]
CACHE = Path.home() / ".cache/blinkparty-voix"
SORTIE = RACINE / "apps/web/public/voix"; FILMS = CACHE / "films"
SEUIL = 0.72  # ressemblance minimale entre le texte voulu et le texte entendu

# Whisper écrit souvent les nombres en chiffres : « 25 pièces » pour « Vingt-cinq pièces ».
CHIFFRES = {"2": "deux", "3": "trois", "4": "quatre", "5": "cinq", "6": "six", "10": "dix", "15": "quinze", "20": "vingt", "25": "vingt cinq", "30": "trente", "40": "quarante"}

def plat(t):
    t = re.sub(r"\d+", lambda m: CHIFFRES.get(m[0], m[0]), t)
    t = unicodedata.normalize("NFD", t.lower().replace("œ", "oe").replace("’", " ").replace("'", " "))
    return re.sub(r"[^a-z0-9 ]", " ", t.encode("ascii", "ignore").decode())

def ressemblance(a, b):
    return difflib.SequenceMatcher(None, "".join(plat(a).split()), "".join(plat(b).split()), autojunk=False).ratio()

def bornes(x, fs, mots, textes):
    """Instants de coupe entre les répliques, au creux de voix le plus proche de chaque début de réplique."""
    lu = [(p, d) for m, d in mots for p in plat(m).split()]
    voulu = [(p, i) for i, t in enumerate(textes) for p in plat(t).split()]
    sm = difflib.SequenceMatcher(None, "".join(p + " " for p, _ in voulu), "".join(p + " " for p, _ in lu), autojunk=False)
    pos = {b.a + k: b.b + k for b in sm.get_matching_blocks() for k in range(b.size)}
    lettre = [i for i, (p, _) in enumerate(lu) for _ in range(len(p) + 1)]
    coupes, k = [0.0], 0
    for n, (p, i) in enumerate(voulu):
        if n and i != voulu[n - 1][1]:
            q = k
            while q not in pos:
                q += 1
                if q > k + 60: return None
            t = lu[lettre[pos[q]]][1]; f = int(.04 * fs)
            c = np.arange(max(0, t - .45), min(t + .12, len(x) / fs - .05), .005)
            coupes.append(float(c[np.argmin([np.square(x[int(u * fs):int(u * fs) + f]).mean() for u in c])]) + .02)
        k += len(p) + 1
    return coupes + [len(x) / fs]

def nette(x, fs):
    """Retire les blancs du bord, avec un fondu court."""
    e = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, "same")); fort = np.flatnonzero(e > .02 * e.max())
    y = x[max(0, fort[0] - int(.03 * fs)):min(len(x), fort[-1] + int(.12 * fs))].copy()
    n = int(.012 * fs); y[:n] *= np.linspace(0, 1, n); n = int(.05 * fs); y[-n:] *= np.linspace(1, 0, n)
    return y

def ecrire_voix(r, durees):
    """voix.json. Sans prise neuve, une réplique garde sa voix tant que son texte n’a pas changé ; sinon elle n’a pas de « ms »,
    et la télé montre le texte sans rien dire, plutôt que de rejouer l’ancienne phrase."""
    chemin = RACINE / "packages/shared/src/voix.json"
    avant = json.loads(chemin.read_text()) if chemin.exists() else {}
    jeu = {}
    for c, texte in r.items():
        if c.startswith("film."): continue
        vieille = avant.get(c, {})
        ms = durees.get(c) or (vieille.get("ms") if vieille.get("texte") == texte else None)
        jeu[c] = {"texte": texte, **({"ms": ms} if ms else {})}
    chemin.write_text(json.dumps(jeu, ensure_ascii=False, indent=1) + "\n")
    return [c for c in jeu if "ms" not in jeu[c]]

def main():
    r = json.loads((RACINE / "outils/voix/repliques.json").read_text())
    if TEXTES_SEULS: return print(f"Sans voix juste : {', '.join(ecrire_voix(r, {})) or 'aucune'}")
    SORTIE.mkdir(parents=True, exist_ok=True); FILMS.mkdir(exist_ok=True)
    # Sur une carte graphique (Colab) : BLINK_WHISPER=cuda, et un modèle plus fin avec BLINK_WHISPER_MODELE=small.
    puce = os.environ.get("BLINK_WHISPER", "cpu")
    m = WhisperModel(os.environ.get("BLINK_WHISPER_MODELE", "base"), device=puce, compute_type="int8" if puce == "cpu" else "float16", cpu_threads=8)
    def entendre(x):
        seg, _ = m.transcribe(x, language="fr", beam_size=5, word_timestamps=True, condition_on_previous_text=False)
        return [(w.word, w.start) for s in seg for w in s.words]
    # Prises les plus récentes d’abord : une réplique refaite l’emporte sur l’ancienne.
    prises = sorted((p for p in CACHE.glob("*.json") if p.with_suffix(".wav").exists()), key=lambda p: -p.with_suffix(".wav").stat().st_mtime)
    note, son = {}, {}
    for p in prises:
        fiche = json.loads(p.read_text())
        cles = [c for c in fiche["cles"] if r.get(c) == fiche["textes"][c]]
        if not cles or all(note.get(c, 0) >= .9 for c in cles): continue
        x, fs = sf.read(p.with_suffix(".wav"), dtype="float32")
        court = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p.with_suffix(".wav")), "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
        mots = entendre(np.frombuffer(court, np.float32))
        b = bornes(x, fs, mots, [fiche["textes"][c] for c in fiche["cles"]]) if mots else None
        if b is None: print(f"prise {p.stem} illisible ({', '.join(fiche['cles'])})"); continue
        for c, d, f in zip(fiche["cles"], b, b[1:]):
            if c not in cles or f - d < .25: continue
            dit = " ".join(w for w, t in mots if d - .06 <= t < f - .02); n = ressemblance(r[c], dit)
            if n > note.get(c, 0): note[c] = n; son[c] = (nette(x[int(d * fs):int(f * fs)], fs), fs, dit)
    durees, refaire = {}, []
    for c, texte in r.items():
        if note.get(c, 0) < SEUIL: refaire.append(c); print(f"À REFAIRE {c} ({note.get(c, 0):.2f}) voulu « {texte} » entendu « {son[c][2] if c in son else ''} »"); continue
        y, fs, _ = son[c]; tmp = CACHE / "tmp.wav"; sf.write(tmp, y, fs)
        film = c.startswith("film."); cible = (FILMS / f"{c}.wav") if film else (SORTIE / f"{c}.ogg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-af", "loudnorm=I=-16:TP=-1.5:LRA=7", "-ar", "48000", "-ac", "1", *([] if film else ["-c:a", "libopus", "-b:a", "48k"]), str(cible)], check=True)
        durees[c] = round(1000 * len(y) / fs)
    ecrire_voix(r, durees)
    (CACHE / "films.json").write_text(json.dumps({c: {"texte": r[c], "ms": durees[c]} for c in r if c.startswith("film.") and c in durees}, ensure_ascii=False, indent=1))
    subprocess.run([sys.executable, str(RACINE / "outils/son/mp3.py")], check=True)  # la copie que lit un vieux Safari
    print(f"{len(durees)} répliques livrées, {len(refaire)} à refaire : {','.join(refaire)}")

if __name__ == "__main__":
    main()
