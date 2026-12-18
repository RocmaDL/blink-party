# Sound design de Blink Party

Tous les sons sont **synthétisés par programme** (Python 3 + numpy, encodage Vorbis par ffmpeg). Aucun échantillon tiers, donc aucun droit à créditer.

## Régénérer

```bash
python3 outils/son/generer.py          # ~30 s : .ogg, manifeste, spectrogrammes, ecouter.html, copies
python3 -m unittest discover -s outils/son -v   # tests (~1 min, régénère dans un dossier temporaire)
```

Options : `--sortie <dossier>`, `--sans-copies`, `--sans-images`.

Sorties :
- `assets-son/` : `*.ogg`, `manifeste.json`, `spectrogrammes/*.png`, `ecouter.html` (ouvrir dans un navigateur pour écouter chaque son avec son usage) ;
- copies des `.ogg` et du manifeste dans `apps/plateau-godot/assets/son/` et `apps/web/public/son/`.

La graine de chaque son dépend de son nom : deux exécutions donnent les mêmes échantillons.

## Identité sonore « Ciel de poche »

Do majeur à couleur lydienne (un fa dièse rare), timbres de marimba, cloches douces, piano électrique à dents (FM), nappes chaudes, basse ronde. Réverbération stéréo courte pour l’espace. Signature du jeu : le motif **sol – do – mi** (`a_toi`, lobby). Aucun cuivre brillant : la fanfare utilise un timbre rond.

## Manifeste

`{ "<cle>": { fichier, duree_s, boucle, volume, usage, categorie, variantes? } }`

- `volume` : gain conseillé à la lecture (les fichiers sont tous normalisés au même niveau, environ −20 dB RMS ; la musique du plateau joue à 0,4, `tour_joueur` à 0,6).
- `categorie` : `interface`, `effet`, `musique` ou `ambiance`.
- `variantes` : pour `saut_case` (`saut_case_1` à `_4`, hauteur montante do, ré, mi, sol) et `compteur_tic` (`_1` à `_3`). Jouer la variante `(pas − 1) mod 4 + 1`.
- Boucles (`boucle: true`) : `ambiance_plateau`, `musique_lobby`, `musique_plateau`. Dans Godot, activer « Loop » dans l’import des `.ogg` ; sur le web, `audio.loop = true`.
- Côté Godot, un `AudioStreamPlayer` par son ; ne pas dépasser 3 sons simultanés (voir `direction-artistique/09-son.md`).

## Ajouter un son

1. Écrire une fonction `mon_son(rng)` dans `effets.py` (ou `musiques.py` pour une boucle) qui renvoie un tableau stéréo `(2, n)` : créer un `Mix(duree)`, y poser des voix avec `m.add(voix, t, gain, pan, envoi_reverb)`, finir par `return m.rendre(duree_reverb)`. Voix disponibles dans `synth.py` : `marimba`, `cloche`, `tine`, `basse`, `nappe`, `cor_doux`, `tic_bois`, `siffle`, `bruit_balaye`.
2. Pour une boucle : `Mix(duree, boucle=True)` (les notes en fin de boucle reviennent au début, réverbération circulaire).
3. Déclarer le son dans `catalogue()` de `generer.py` avec `S(cle, fonction, categorie, usage, volume, boucle)`.
4. Relancer `generer.py` puis les tests : durée (interface < 1,2 s, boucles de 20 à 90 s), crête < −1 dBFS, bouclage sans clic, loudness cohérente (6 dB d’écart au plus).
5. Ajouter la clé à `SPECTROS` si on veut son spectrogramme dans la planche d’écoute.

## Version 2 (production et mixage)

`assets-son/v1/` garde la première génération (fichiers et spectrogrammes) ; `assets-son/ecouter.html` compare v1 et v2 son par son. Changements : 48 kHz, partiels et FM à bande limitée (FM suréchantillonnée), coupure nette au-dessus de 14 à 17,5 kHz, creux de bas-médiums à 320 Hz, tout passe-haut à 110 Hz sauf la basse (centrée), réverbération plus courte avec pré-délai et retour passe-haut (interface quasi sec), largeur stéréo réduite, musiques allégées (mélodie devant), compression de bus, limiteur doux, loudness ebur128 (musiques −16 LUFS, interface et effets −18, ambiance −22 ; crêtes réelles sous −1,5 dBTP avant encodage), Vorbis `-q:a 6`. Les mesures sont dans `master.py` et `test_generer.py`.
