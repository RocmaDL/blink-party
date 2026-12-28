"""Découpe les prises longues en répliques : python decouper.py homme|femme. Écrit voix2/<voix>/rXX.wav, r10a…d.wav et mots.json."""
import json, re, sys, unicodedata, difflib, numpy as np, soundfile as sf
from faster_whisper import WhisperModel
v = sys.argv[1]; R = json.load(open("repliques2.json"))
PRISE = {"homme": "homme-jeune-vivant", "femme": "femme-jeune-vivante"}[v]
G = {f"casting/{PRISE}.wav": ["r01", "r02", "r03", "r08"], f"voix2/{v}/g2.wav": ["r04", "r05", "r06"], f"voix2/{v}/g3.wav": ["r07", "r09", "r10a", "r10b", "r10c", "r10d", "r11"], f"voix2/{v}/g4.wav": ["r12", "r13", "r14"]}
R.update(r10a="On dessine.", r10b="On devine.", r10c="On bluffe.", r10d="On s’entarte !")
def plat(t): return re.sub(r"[^a-z0-9 ]", " ", unicodedata.normalize("NFD", t.lower().replace("’", " ").replace("'", " ")).encode("ascii", "ignore").decode())
M = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=10); sortie, ok = {}, True
for f, cles in G.items():
    x, fs = sf.read(f)
    seg, _ = M.transcribe(f, language="fr", beam_size=5, word_timestamps=True, condition_on_previous_text=False)
    lu = [(p, w.start, w.end) for s in seg for w in s.words for p in plat(w.word).split()]
    voulu = [(p, c) for c in cles for p in plat(R[c]).split()]
    sm = difflib.SequenceMatcher(None, "".join(p + " " for p, _ in voulu), "".join(p + " " for p, *_ in lu), autojunk=False)
    pos = {}                                                     # position de lettre voulue → position de lettre lue
    for b in sm.get_matching_blocks():
        for k in range(b.size): pos[b.a + k] = b.b + k
    lettre = [i for i, (p, *_) in enumerate(lu) for _ in range(len(p) + 1)]
    def instant(k):
        while k not in pos: k += 1
        return lu[lettre[pos[k]]][1]
    debuts, k = [], 0
    for i, (p, c) in enumerate(voulu):
        if i == 0 or c != voulu[i-1][1]: debuts.append((c, instant(k)))
        k += len(p) + 1
    def creux(a, b):
        n = int(.04 * fs); t = np.arange(max(0, a), min(b, len(x)/fs - .05), .005)
        return float(t[np.argmin([np.square(x[int(u*fs):int(u*fs)+n]).mean() for u in t])]) + .02
    bornes = [0.0] + [creux(t - .42, t + .12) for _, t in debuts[1:]] + [len(x) / fs]
    print(f"{f} ressemblance {sm.ratio():.2f}")
    for (c, _), a, b in zip(debuts, bornes, bornes[1:]):
        y = x[int(a*fs):int(b*fs)]; e = np.sqrt(np.convolve(y**2, np.ones(480)/480, "same")); fort = np.flatnonzero(e > .02 * e.max())
        g, d = max(0, fort[0] - int(.03*fs)), min(len(y), fort[-1] + int(.09*fs)); y = y[g:d].copy()
        n = int(.012*fs); y[:n] *= np.linspace(0, 1, n); n = int(.05*fs); y[-n:] *= np.linspace(1, 0, n)
        sf.write(f"voix2/{v}/{c}.wav", y, fs); d0 = a + g / fs
        sortie[c] = {"duree": round(len(y)/fs, 2), "mots": [[round(s - d0, 2), p] for p, s, _ in lu if a - .05 <= s < b - .02]}
        print(f"  {c} {len(y)/fs:.2f} s  " + " ".join(f"{t}:{p}" for t, p in sortie[c]["mots"]))
json.dump(sortie, open(f"voix2/{v}/mots.json", "w"), ensure_ascii=False)
