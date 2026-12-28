# Blink Party, deuxième film : « Tout le monde est sur son téléphone »

Écrit le 27 décembre 2026. Remplace la vidéo du 18 décembre, qui montrait surtout des écrans.

## Le parti pris

- **Pour qui** : quelqu’un qui n’a jamais entendu parler de Blink Party. Il doit pouvoir dire après coup : « c’est un jeu de société sur la télé, on joue avec son téléphone ».
- **L’idée** : partir d’une scène que tout le monde connaît, une soirée où chacun regarde son téléphone, et la retourner. Le film finit sur la même image, avec un seul mot de différence.
- **Le style** : un petit film d’animation tourné dans le moteur du jeu, avec ses vrais personnages et ses vrais lieux. Les invités de la soirée sont les pions du plateau.
- **Durée** : 1 min 40.

## Les règles

1. Une seule idée et un seul sujet par plan.
2. Aucun texte ajouté, sauf le logo. Les mots visibles sont ceux du jeu.
3. Pas de tableau de scores ni de bandeaux : l’affichage du jeu est retiré, sauf sur les téléphones, qui sont filmés tels quels.
4. Seulement ce qui existe aujourd’hui. D’autres jeux pourront s’ajouter : une phrase, aucune liste.
5. Une histoire suit deux personnages : Léa (l’Anneau rouge) attrape un Blink, Samir (le Croissant bleu) le lui chipe, Léa se rattrape à la fin.
6. Les plans s’enchaînent par un objet ou par un clin d’œil (deux paupières), jamais par un fondu passe-partout.
7. Le jaune est réservé au Blink : dans le noir, c’est lui qui éclaire.

## Les plans

Tels que tournés. Durée totale : 1 min 40.

| # | Début | Image | Voix |
|---|---|---|---|
| 1 | 0:00 | Noir. Des téléphones s’allument un par un et éclairent huit visages serrés autour d’un canapé. La télé s’allume hors champ : tous les yeux se lèvent. | Une soirée entre amis. Et tout le monde est sur son téléphone. (silence) Parfait. |
| 2 | 0:10 | Vu de derrière le canapé : un œil doré s’ouvre sur la télé, cligne, et le logo se forme autour de lui. Les huit téléphones se lèvent, chacun à la couleur de son joueur. | Blink Party, c’est un jeu de société, sur ta télé. Et la manette ? C’est ton téléphone ! |
| 3 | 0:19 | Un téléphone scanne le code, puis montre le vrai choix du personnage. On entre dans la télé ; les huit amis tombent sur le quai, en rythme. | Tu scannes un code, tu choisis ton personnage, et c’est parti. Y a rien à installer. |
| 4 | 0:28 | Le dé tourne, Léa bondit de case en case, la caméra recule jusqu’à montrer l’île entière. | Chacun son tour, on lance le dé, et on avance sur une petite planète. |
| 5 | 0:36 | Léa arrive devant le Blink, qui vole jusqu’à elle dans ses rayons dorés. | Le but ? Attraper les Blinks. À la fin, celui qui en a le plus a gagné. |
| 6 | 0:43 | Le téléphone de Samir, vrai écran de pari : il mise sur 4, 5, 6. Le dé de Tom fait 5, le gain s’affiche. | C’est pas ton tour ? Parie tes pièces sur le dé des autres ! |
| 7 | 0:51 | La Pie prend le Blink de Léa et le livre à Samir, qui regarde ailleurs. | Tu peux même envoyer un oiseau chiper le Blink du voisin. C’est mesquin. Mais c’est dans les règles. |
| 8 | 0:59 | On ressort de la télé. Quatre plans courts : un dessin, un blind test, un coffre qui s’ouvre, une tarte. La seconde tarte couvre l’objectif. | Et quand tout le monde a joué : mini-jeu ! On dessine… On devine… On bluffe… Et on s’entarte ! Et d’autres jeux pourront s’ajouter. |
| 9 | 1:15 | La crème et sa cerise glissent, le podium apparaît. Trois Blinks tombent du ciel, Léa prend la première marche. | À la fin, les derniers Blinks tombent du ciel… et là, tout peut basculer. |
| 10 | 1:26 | Le canapé du début, même cadre, lumière allumée. Ils sautent ensemble et se regardent. Les paupières se ferment, l’œil cligne, le logo. | Une soirée entre amis. Tout le monde est sur son téléphone. (silence) Mais cette fois, ensemble. |

Le code à scanner montre une adresse de réseau local inventée : il ne mène nulle part.

## Vérifié dans le jeu

| Phrase | Source |
|---|---|
| Rien à installer, on scanne un code | page web locale, `README.md` |
| On gagne avec le plus de Blinks | `game-design/README.md` |
| Parier ses pièces sur le dé des autres | `docs/superpowers/specs/2026-12-23-paris-sur-le-de.md`, codé le 25 décembre |
| La Pie vole un Blink contre des pièces | `game-design/03-cases.md` |
| Un mini-jeu quand chacun a joué | `game-design/01-boucle-de-tour.md` |
| Dessiner, deviner, bluffer, s’entarter | Trait pour trait, Blind test, Tout pour ma pomme, La roulette à tartes : au registre du serveur |
| Les derniers Blinks tombent du ciel | Blinks filants, `game-design/06-bonus-de-fin.md` |

## Fabrication

1. Copie du projet Godot hors du dépôt, dans `~/.cache/blinkparty-film/godot` : le jeu n’est pas modifié.
2. Un script par plan (`source/film/pXX.gd`), 1920 × 1080 à 30 images par seconde. `source/tourner.sh pXX` refait un plan seul.
3. Voix d’homme choisie par Rocma, faite en local avec OmniVoice : `source/casting.py` (voix), `source/voix2.py` (répliques dites par groupes), `source/decouper.py` (découpe). Ce qui la rend vivante : 32 étapes, `class_temperature` à 0,3, aucune copie de l’ancienne voix. Musiques et bruitages du jeu ; crayon, souffles et tartes synthétisés. Tout est placé par `source/son.py`.
4. `source/assembler.sh` réunit l’image et le son.
5. Contrôles : planches tirées du MP4, niveau à −14 LUFS, transcription du son final, relecture à froid à partir des seules images.
