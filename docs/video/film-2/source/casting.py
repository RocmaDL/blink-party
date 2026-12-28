"""Casting : le même passage, dit d’une traite, par plusieurs voix OmniVoice. Une prise déjà faite est gardée."""
import sys, time, torch, soundfile as sf
from pathlib import Path
torch.set_num_threads(11)
from omnivoice import OmniVoice
T = ("Une soirée entre amis… et tout le monde est sur son téléphone. Parfait. "
     "Blink Party, c’est un jeu de société, sur ta télé. Et la manette ? C’est ton téléphone ! "
     "Tu peux même envoyer un oiseau chiper le Blink du voisin. C’est mesquin… mais c’est dans les règles.")
R = Path.home() / ".claude/skills/voix-off/voix"
V = [
    ("homme-jeune-grave", dict(instruct="male, young adult, low pitch"), {}, 3),
    ("femme-jeune-posee", dict(instruct="female, young adult, low pitch"), {}, 3),
    ("homme-mur", dict(instruct="male, middle-aged, moderate pitch"), {}, 5),
    ("femme-mure", dict(instruct="female, middle-aged, low pitch"), {}, 5),
    ("homme-jeune-vivant", dict(instruct="male, young adult, moderate pitch"), dict(class_temperature=0.3), 7),
    ("femme-jeune-vivante", dict(instruct="female, young adult, moderate pitch"), dict(class_temperature=0.3), 7),
    ("actuelle-qualite-max", None, {}, 3),
]
t0 = time.time(); m = OmniVoice.from_pretrained("k2-fsa/OmniVoice"); print(f"chargé {time.time()-t0:.0f} s", flush=True)
for nom, voix, plus, graine in V:
    f = Path("casting") / f"{nom}.wav"
    if f.exists(): continue
    if voix is None:
        voix = dict(voice_clone_prompt=m.create_voice_clone_prompt(ref_audio=str(R / "habituelle.wav"), ref_text=(R / "habituelle.txt").read_text().strip()))
    torch.manual_seed(graine); t = time.time()
    x = m.generate(text=T, language="French", num_step=32, **voix, **plus)[0]
    sf.write(f, x.squeeze().detach().cpu().float().numpy(), m.sampling_rate)
    print(f"{nom} : {x.shape[-1]/m.sampling_rate:.1f} s, calcul {time.time()-t:.0f} s", flush=True)
print("CASTING_FINI")
