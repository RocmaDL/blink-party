# Sound design de Blink Party

Tous les sons sont **synthétisés par programme** (Python 3 + numpy, encodage Vorbis par ffmpeg). Aucun échantillon tiers, donc aucun droit à créditer.

## Régénérer

```bash
python3 outils/son/generer.py                              # tout : .ogg, manifeste, spectrogrammes, ecouter.html, copies
python3 outils/son/generer.py --seulement musique_lobby    # refait ce son, garde les autres (plusieurs : séparés par des virgules)
python3 outils/son/generer.py --seulement aucun            # ne calcule aucun son : manifeste, page d’écoute et copies
python3 -m unittest discover -s outils/son -v              # contrôle les fichiers livrés
BLINK_SONS=/chemin/essai python3 -m unittest discover -s outils/son   # contrôle un rendu d’essai
```

Une musique longue demande deux à six minutes de calcul et environ 1 Go de mémoire ; un effet, moins de deux secondes. `--processus 2` calcule deux sons à la fois. Autres options : `--sortie <dossier>`, `--sans-copies`, `--sans-images`.

Sorties :
- `assets-son/` : `*.ogg`, `manifeste.json`, `spectrogrammes/*.png`, `ecouter.html` (avant et après côte à côte, plus une partie simulée où la musique suit le jeu) ;
- `apps/web/public/son/` : tout, servi sous `/son/`, avec une copie `.mp3` de chaque son pour Safari d’avant 18.4 (`mp3.py`, lancé à la fin) ;
- `apps/plateau-godot/assets/son/` : tout sauf la musique du lobby.

`assets-son/v1/` et `assets-son/v2/` gardent les versions précédentes, pour comparer. La graine de chaque son dépend de son nom : deux exécutions donnent les mêmes échantillons.

## Identité sonore « Ciel de poche »

Do majeur à couleur lydienne, marimba, cloches douces, piano électrique, basse ronde. Signature du jeu : le motif **sol – do – mi** (`a_toi`, lobby, pont du plateau). Aucun cuivre brillant : les cors de la fanfare ont un timbre rond.

## Qui fait quoi

| Fichier | Rôle |
|---|---|
| `instruments.py`, `batterie.py` | l’orchestre des musiques : une fonction par instrument, `(fréquence, durée, force, rng)` |
| `partition.py` | accords et placement des notes : décalages humains, forces, notes de passage, relecture des fausses notes |
| `mixage.py` | une piste par instrument, son niveau, son filtre, sa part de réverbération, puis le mélange |
| `musiques.py` | les morceaux |
| `synth.py`, `effets.py` | les voix et les sons courts |
| `danger.py`, `echantillons/` | les bruits de la bombe de « Ça va sauter », à partir de vrais bruits en CC0 (sources dans `echantillons/LISEZMOI.md`) |
| `master.py` | sonie, équilibre du spectre, crêtes |
| `mesurer.py` | les mesures, identiques avant et après une retouche |
| `generer.py`, `planche.py` | catalogue, fichiers, copies, page d’écoute |

## Musique qui suit la partie

`musique_plateau` dure 32 mesures (thème au marimba, variation à la flûte, pont, reprise). Cinq **couches** de 8 mesures se posent dessus : une par quartier, et `couche_tension` aux deux derniers tours. `sons.gd` les choisit d’après l’état public et les fait entrer au début d’une mesure.

Ce qui les fait tenir ensemble :
- un temps vaut un nombre entier d’échantillons, divisible par 3 (`TEMPS_PLATEAU`), donc entier aussi à 32 kHz ;
- une couche dure exactement un quart de la musique ;
- ses notes longues vont avec l’accord du thème **et** avec celui du pont.

Rien n’est fondu au raccord d’une boucle : filtres, échos et réverbération tournent en rond, la fin du morceau déborde sur son début.

## Manifeste

`{ "<cle>": { fichier, duree_s, boucle, volume, usage, categorie, … } }`

- `volume` : gain à la lecture. Les fichiers sont normalisés (musiques à −16 LUFS, couches de −20 à −22,5, effets et interface à −18, ambiance à −24).
- `variantes` : pour `saut_case` et `compteur_tic`. Jouer la variante `(pas − 1) mod n + 1`.
- `baisse_db` : décibels retirés à la musique pendant ce son.
- `mesure_s`, `departs_s`, `couches` (sur `musique_plateau`) : durée d’une mesure, points de départ possibles, couche de chaque quartier et de la tension.
- `plateau: false` : son que le jeu Godot ne joue jamais, inutile de le préparer.

## Lecture dans le jeu

`apps/plateau-godot/scripts/son/sons.gd` (autoload `Sons`) : `jouer`, `musique`, `ambiance`, `quartier`, `tension`, `baisser(db, secondes)`, `regler_actif`.

Dans l’export web, Godot décode un son entier sur le fil principal à sa première lecture : l’image se fige. `moteur_web.gd` confie donc la lecture au navigateur, qui décode en tâche de fond les fichiers servis sous `/son/`. Si un fichier n’y est pas, `Sons` revient aux lecteurs de Godot.

À la télé, `apps/web/src/lib/musique-page.ts` choisit la musique des écrans dessinés par la page. Un mini-jeu déclare la sienne dans `apps/web/src/mini-jeux/index.ts` : une clé, un mélange joué ensemble (`musique_plateau+couche_port`), ou une fonction de la vue quand il fait lui-même du bruit par moments. Une scène jouée par le plateau garde sa propre musique. Le fond de la bombe (`ca-va-sauter/peur.ts`) est calculé en direct par le navigateur, pour monter sans jamais boucler. Le gros de l’explosion (`fracas.ts` : claquement, déflagrations, rugissement), la bête (`bruits.ts` : pas, grognement, mâchoires) et les sons des téléphones (`son-telephone.ts`) le sont aussi : aucun fichier de plus à charger.

## Ajouter un son

1. Écrire une fonction `mon_son(rng)` dans `effets.py` qui renvoie un tableau stéréo `(2, n)` : créer un `Mix(duree)`, y poser des voix avec `m.add(voix, t, gain, pan, envoi_reverb)`, finir par `return m.rendre(duree_reverb)`. Voix de `synth.py` : `marimba`, `cloche`, `tine`, `basse`, `nappe`, `cor_doux`, `tic_bois`, `siffle`, `bruit_balaye`.
2. Le déclarer dans `catalogue()` de `generer.py` : `S(cle, fonction, categorie, usage, volume)`, avec `baisse=4` à `9` s’il doit passer devant la musique.
3. `python3 outils/son/generer.py --seulement mon_son`, puis les tests : moins de 1,2 s pour l’interface, crête sous −1 dBTP, sonie proche des autres. Un son de 1,2 s ou moins est encodé en mono.

Pour une musique : partir de `couche_potager` (`musiques.py`), le plus court des exemples, et comparer avec `mesurer.py` avant et après.
