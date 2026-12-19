# Plan — Accueil des débutants, lisibilité et contrat des mini-jeux (19 décembre, suite)

## Pourquoi

Après une vraie partie, Rocma trouve le lobby réussi, mais la suite pas assez accueillante : « C’est très beau, très bien fait, mais pas accessible. Ça va trop vite, quelqu’un qui ne connaît pas ne peut pas comprendre. » Trois analyses ont été menées sur le code (rapports dans le dossier de travail de la session : `analyse/o1`, `o2` et `o3`). Leurs conclusions :

- **Aucune introduction n’existe** : ni règles, ni présentation du plateau, ni mémoire des notions déjà expliquées. Des informations sont calculées par le serveur sans être affichées : qui a lancé son dé d’ordre (`aAgi`), la valeur du dé (`deTire`), la règle et le podium de chaque Blink filant, les pseudos sur les pions hors du joueur actif.
- **Le budget de durée le permet** : `reglages.json` réserve 420 s hors tours, dont 2 min de règles. Le début de partie n’en consomme qu’environ 25 s, ce qui laisse environ 90 s d’introduction sans changer le nombre de tours.
- **Le contrat des mini-jeux n’est pas prêt pour des développeurs extérieurs.** Un `throw` dans un minuteur de mini-jeu n’est rattrapé nulle part (`partie.ts`, `planifier`), et les messages des téléphones ne sont pas validés. Les jeux qui déclarent des `besoins` ne sont jamais tirés au sort. Il n’existe ni mode « jouer seul », ni banc de conformité commun, ni guide pour une IA.

## Décisions de Rocma (19 décembre)

1. **Une introduction d’environ une minute** au début de la partie : un écran de règles, puis « Tous prêts ? », puis une visite guidée du plateau. **Elle doit pouvoir être passée.**
2. **Économie** : 0 pièce et 0 Blink au départ (`pieces_depart` : 0). Prix du Blink maintenu à 20, confirmé par Rocma (la simulation donne 1,91 Blink par joueur à 20, contre 2,07 à 15 : à surveiller pendant la partie de test).
3. **Blinks filants** : 15 s par catégorie (serveur et document 06). `DESIGN.md` est à corriger (8 s → 15 s).
4. **La ligne des réglages du lobby reste sur la télé.** Le bouton « Activer le son » quitte la télé pour les réglages du Capitaine.
5. **Mini-jeux** : chaque développeur choisit sa technologie, Next (React) ou Godot. Godot n’est possible que pour la télé, et sera rarement choisi. Pas d’isolation par processus pour l’instant ; le durcissement du serveur, oui.

## Les lots

### Lot P1 — Correctifs rapides (en parallèle, fichiers séparés)
- **P1-serveur** :
  - rattraper toute exception levée dans un minuteur ou un rappel de mini-jeu (`planifier`, `horloge.apres`), et journaliser les erreurs aujourd’hui avalées ;
  - libellés de route lisibles, sans identifiant de case : nature de la route (route principale, détour, navette n), quartier d’arrivée, nombre de cases, Blink sur la route.
- **P1-télé et téléphone** :
  - retirer le bouton du son de tous les écrans de la télé, ce qui supprime aussi le chevauchement du titre du podium ;
  - ajouter un interrupteur « Son de la télé » dans les réglages du Capitaine (la feuille du lobby et le menu). Le Capitaine commande le muet de la télé par un message. Le déblocage du son reste un geste sur la télé (navigateur), à documenter.
- **P1-Godot** :
  - Station réduite : échelle d’environ 0,9, rayon d’environ 1,4 m, enseigne plus basse, zoom de caméra à l’ouverture ;
  - pan vert opaque dans le quartier du Port, à identifier et corriger ;
  - cadrage du dé : arc d’environ 1 m, recul de caméra pendant le lancer ;
  - caméra lissée : l’orientation ne change plus à chaque case, seulement aux changements de quartier.

### Lot P2 — L’accueil (après P1)
- **Une phase d’introduction** côté serveur, juste après « Lancer la partie » :
  1. écran de règles d’environ 20 s, sur la télé et les téléphones ;
  2. « Tous prêts ? » sur chaque téléphone, avec un délai de secours de 30 s ;
  3. visite guidée du plateau par Godot, de 25 à 30 s, découpée en événements de moins de 12 s (plafond du lecteur), avec pour chaque type de case une légende de 36 px au moins et une pause.

  L’ensemble tient dans le budget des 420 s. Un réglage du Capitaine dans le lobby, « Introduction » (activée par défaut), permet de la passer, et un bouton « Passer » sur le téléphone du Capitaine l’interrompt. Les délais du serveur et l’acquittement `tele:fini` sont recalés sur ces durées.
- **Le dé d’ordre lisible** :
  - téléphone : une phrase « Le plus haut commence », un dé neutre avant le lancer, la valeur obtenue en grand, une barre de temps ;
  - télé : un calque Next « Qui joue en premier ? », avec une carte par joueur qui passe à « lancé » grâce à `aAgi`, et un compte à rebours ;
  - Godot : les pseudos et les couleurs sur les pions pendant la révélation ;
  - serveur : la durée prévue recalée sur le nombre de joueurs.
- **Principe « une notion, un moment »** : une notion est présentée en entier la première fois qu’elle sert (Blink, Station, navette, Chaos, objets), puis rappelée par une demi-phrase. Un registre des notions vues par partie. Jamais deux introductions en même temps. Durée de lecture de travail : 2 s plus 0,35 s par mot, à valider en test.
- **Les pseudos au-dessus de chaque pion**, comme le promet le PRD.

### Lot P3 — Les Blinks filants (après P2, ou en même temps si les fichiers le permettent)
- Réparer la séquence de fin :
  - vraie introduction de 4 s ;
  - phrase de règle de chaque catégorie (`ModuleBonus.statistique` envoyé au client) ;
  - podium des trois premiers affiché ;
  - 15 s par catégorie, alignées entre la télé et le serveur ;
  - son `blink_filant` ;
  - +1 Blink appliqué après l’animation.
- Les annoncer dans l’introduction commune.
- Les rappeler : un onglet du téléphone avec la liste et la position du joueur, et un rappel d’une phrase sur la télé à mi-partie, puis deux manches avant la fin.

### Lot P4 — Économie
- `pieces_depart` passe à 0 dans `apps/server/src/moteur/reglages.json`. Aligner le PRD, `mvp/00-decisions.md`, `game-design/02-economie.md`, `game-design/09-reglages-de-test.md`, `mvp/03-plan-de-test.md` et `game-design/simulation/reglages.json`.
- La Station du tour 1, où rien n’est achetable, est à traiter. Variante choisie par défaut : la fenêtre ne s’ouvre pas si le joueur ne peut rien acheter, avec le message bref « Rien à ta portée pour l’instant ».
- À valider pendant la partie de test du 27 ou du 28, en ne changeant qu’une valeur à la fois.

### Lot P5 — Contrat des mini-jeux (en parallèle de P1 à P4)
Ordre des étapes (rapport `o3`) :
1. **Durcissement** : appels protégés, journaux, documentation obsolète corrigée (`game-design/08` : gains et délais).
2. **Contrat v1 additif** :
   - manifeste avec `contrat: 1` et une politique d’absents déclarée ;
   - contexte enrichi : aléa, minuteurs annulables, `finJeuA`, présents, classement ;
   - stratégie de bot à plusieurs messages ;
   - `besoins` réellement gérés à la sélection.
3. **Schémas et garde-fous** : messages et vues validés, taille et débit maximum, fin de phase imposée par le cœur.
4. **Banc de conformité commun** : minuteurs, bots, déconnexions, fuzz des messages, règles de `DESIGN.md` vérifiables.
5. **Guide pour IA et humains** : un fichier d’instructions dédié, trois exemples complets, les erreurs fréquentes, le générateur mis à jour.
6. **Mode « jouer ce mini-jeu seul »** : une page de développement avec des bots, une graine fixe, une horloge accélérée et des déconnexions.
7. **Hôtes de rendu** : React par défaut, puis iframe isolée (HTML, canvas, Godot pour la télé seulement), avec un SDK JavaScript et un module GDScript sur le modèle du pont du plateau.
8. **Plus tard** : un dossier unique par jeu avec un registre généré, quand plusieurs développeurs travailleront en parallèle.

`compte-juste` doit rester fonctionnel à chaque étape.

## Vérification (pour chaque lot)
Typecheck, lint et tests (web, serveur, GUT), captures regardées, et les scénarios de bout en bout concernés, puis toute la série en fin de journée. Les écrans du téléphone respectent toujours les règles du jour : aucun défilement, aéré, trois niveaux, système de mise en page commun.
