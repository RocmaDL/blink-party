"""Voix du film, deux versions. La prise du casting sert de modèle ; les répliques sont dites par groupes, d’une traite, pour garder l’élan."""
import json, sys, time, numpy as np, soundfile as sf, torch
from pathlib import Path
torch.set_num_threads(11)
from omnivoice import OmniVoice
R = json.loads(Path("repliques2.json").read_text())
G = {"g2": ["r04", "r05", "r06"], "g3": ["r07", "r09", "r10", "r11"], "g4": ["r12", "r13", "r14"]}
REF = "Parfait. Blink Party, c’est un jeu de société, sur ta télé. Et la manette ? C’est ton téléphone !"
V = {"homme": ("homme-jeune-vivant", 4.05, 9.55, 10.08), "femme": ("femme-jeune-vivante", 4.05, 9.90, 10.25)}
GRAINE = {"g2": 31, "g3": 32, "g4": 33}
def creux(x, fs, a, b):
    n = int(.03 * fs); t = np.arange(a, b, .005)
    return float(t[np.argmin([np.square(x[int(u*fs):int(u*fs)+n]).mean() for u in t])]) + .015
m = OmniVoice.from_pretrained("k2-fsa/OmniVoice")
for v, (prise, a, b1, b2) in V.items():
    x, fs = sf.read(f"casting/{prise}.wav"); fin = creux(x, fs, b1, b2)
    sf.write(f"voix2/{v}/ref.wav", x[int(a*fs):int(fin*fs)], fs); print(v, "référence", a, round(fin, 2), flush=True)
    clone = m.create_voice_clone_prompt(ref_audio=f"voix2/{v}/ref.wav", ref_text=REF)
    for g, cles in G.items():
        f = Path(f"voix2/{v}/{g}.wav")
        if f.exists(): continue
        t = time.time(); torch.manual_seed(GRAINE[g])
        y = m.generate(text=" ".join(R[c] for c in cles), language="French", voice_clone_prompt=clone, num_step=32, class_temperature=0.3)[0]
        sf.write(f, y.squeeze().detach().cpu().float().numpy(), m.sampling_rate); print(v, g, f"{y.shape[-1]/m.sampling_rate:.1f} s, calcul {time.time()-t:.0f} s", flush=True)
print("VOIX2_FINI")
