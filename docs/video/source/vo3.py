# Voix off de la vidéo de présentation, avec OmniVoice (voix conçue une fois, puis clonée).
import json, os, sys, time
import soundfile as sf
import torch
torch.set_num_threads(12)
from omnivoice import OmniVoice

SEG = [
 "Blink Party, c’est un jeu de soirée : la télé sert de plateau, et chaque téléphone devient une manette.",
 "On scanne le QR code, on choisit son astre et son pseudo, et c’est parti. Rien à installer.",
 "Jusqu’à huit joueurs se retrouvent sur le Potager de Saturne : soixante-quatre cases, quatre quartiers, des embranchements et des navettes.",
 "Chacun joue à son tour. On lance le dé depuis son téléphone, on choisit sa route, et la caméra suit son astre, case après case.",
 "Le but : récolter des Blinks, ces petits yeux qui font un clin d’œil. On les achète vingt pièces en passant… quand on ne se les fait pas voler.",
 "À la Station, on dépense ses pièces en objets : de quoi se protéger… ou piéger les autres.",
 "Après chaque manche, un mini-jeu réunit tout le monde. Ici, Compte juste. Le classement rapporte des pièces, et le gagnant repart avec un objet.",
 "Et ce n’est qu’un début. Six mini-jeux sont déjà prévus, une quarantaine d’idées attendent au catalogue, et chaque nouveau jeu se branche sur le plateau sans le modifier.",
 "À la fin de la partie, les Blinks filants peuvent encore tout renverser, avant le podium de l’étoile de la soirée.",
 "Blink Party. Rendez-vous le trente et un décembre.",
]
t0 = time.time()
m = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cpu") if "device_map" in OmniVoice.from_pretrained.__code__.co_varnames else OmniVoice.from_pretrained("k2-fsa/OmniVoice")
sr = m.sampling_rate
print("modèle chargé", round(time.time() - t0), "s, sr", sr, flush=True)
def ecrire(i, a):
    w = a.squeeze().detach().cpu().float().numpy()
    sf.write(f"vo/vo{i:02d}.wav", w, sr)
    print(f"vo{i:02d} : {len(w)/sr:.2f} s ({round(time.time()-t0)} s écoulées)", flush=True)
prompt = m.create_voice_clone_prompt(ref_audio="vo/vo01.wav", ref_text=SEG[0])
for i, t in list(enumerate(SEG[1:], 2))[4:]:
    a = m.generate(text=t, language="French", voice_clone_prompt=prompt, seed=11)[0]
    ecrire(i, a)
print("fini")
