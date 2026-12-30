# Mini-jeu « Passager clandestin » (déduction, un joueur sans mot)

19 décembre 2026. Remplace la fiche S1 « Mot de travers » de `catalogue-mini-jeux/02-familles/03-deduction-sociale.md` pour le développement.

## 1. Pourquoi

Titouan veut un mini-jeu de déduction de la famille d’Undercover, mais plus rapide et plus simple que la fiche « Mot de travers » : pas de mot voisin, un seul joueur sans mot, trois manches au plus. Le PRD cite Undercover parmi les jeux attendus pour le 31 (`Blink Party — PRD.md`, ligne 127). Aucun mini-jeu de ce type n’est codé : seul « Compte juste » est au registre.

## 1 bis. Changements après le premier essai (19 décembre, soir)

Décisions de Titouan, qui remplacent ce qui suit quand ils se contredisent :
- **Égalité au vote : second vote** entre les ex æquo seulement, 60 s au plus (il finit dès que tout le monde a voté). Nouvelle égalité : personne ne descend. Le jeu passe à `dureeJeuSecondes: 210` (plafond du moteur), exception assumée au 150 s du contrat.
- **Tout ou rien** (remplace le §7 pour les pièces) : la cagnotte, somme du barème par rang, va au passager seul s’il gagne ; sinon tout l’équipage se la partage à parts égales (arrondi à l’entier inférieur). Les perdants ne touchent rien. Le contrat gagne le champ facultatif `ResultatMiniJeu.partage`. Le classement reste rendu (objet gratuit du 1er, statistiques).
- **Télé : les indices de la manche apparaissent un par un** au moment du vote.

## 1 ter. Passage au contrat v1 de Rocma (28 décembre)

Le contrat v1 (`apps/server/src/mini-jeux/CLAUDE.md`) remplace ce qui précède quand ils se contredisent. Le second vote et les indices dévoilés un par un restent ; le « tout ou rien », le champ `partage` et les 210 s disparaissent.

- **Traversées.** Le jeu doit durer 5 minutes au moins (`finAuPlusTotA`) : il enchaîne des traversées. Chacune a un nouveau mot, un nouveau passager (tiré par `ctx.alea` ; personne ne l’est deux fois avant que tous les présents l’aient été) et trois manches au plus, avec les règles des §1 bis et §6. Le nombre de traversées n’est jamais annoncé.
- **Points au lieu du tout ou rien.** Le moteur ne paie plus que par rang. Traversée gagnée par le passager : +3 pour lui. Gagnée par l’équipage : +1 à chaque membre, éliminés compris. La dernière traversée compte double, annoncée « Dernière manche : points doublés ». Un joueur qui n’a rien envoyé pendant une traversée (ni indice, ni vote, ni mot) n’en marque pas les points : sans cette règle, un absent marquerait avec son équipe et le critère « un joueur muet finit dernier » échouerait. Classement : `ctx.classer(points)`, départage par le plus de votes contre le vrai passager, puis tirage au sort.
- **Dernière manche.** Au début de chaque manche, `estDerniereManche` (`manches.ts`) dit si elle est la dernière : oui dès que, jouée au plus vite (3 indices dévoilés en 3,4 s, révélation 3 s, bilan 5 s : 11,4 s), elle atteint les 5 minutes. Elle clôt sa traversée : le passager qui n’y est pas démasqué gagne.
- **Durées bornées par `ctx.finJeuA()`.** Durées normales : indices 20 s, vote 20 s, second vote 60 s, révélation 3 s, dernière chance 15 s, bilan 5 s. Chaque étape garde la place de ce qui peut encore suivre au plancher (indices, votes et dernière chance à 8 s : 40 s pour une manche entière), plus une manche entière si celle-ci n’est pas la dernière, plus 1 s ; elle se raccourcit d’autant, jamais sous 8 s. La pire manche (60 s de second vote) ne déborde donc jamais : déclaration de 390 s (`dureeJeuPour` en demande 370). Le second vote garde ses 60 s.
- **Fin d’étape.** Indices : 0,6 s après le dernier attendu. Vote : 1 s après le dernier, mais pas avant que la télé ait dévoilé tous les indices (1 s + 0,8 s par indice). Second vote : 1 s après le dernier. Dernière chance : dès le mot reçu.
- **Mesures** (simulation, 28/12) : tout le monde répond aussitôt, plus de 300 s ; personne ne répond, 359 s au calcul (vérifié par essai : entre 300 et 389 s, fin sur un bilan) ; joueurs au hasard (jusqu’à 70 s par réponse, seconds votes), de 337 à 389 s, jamais coupé par le moteur. Coupée quand même, la traversée en cours ne rapporte rien et le classement reste complet.
- **Mots.** Les 144 mots de `contenu/mot-de-travers.json` sont recopiés dans `apps/server/src/mini-jeux/passager-clandestin-mots.ts` (un mini-jeu ne lit aucun fichier), rangés par thème avec des indices pour les bots. Le téléphone du passager propose trois mots vagues pour bluffer.
- **Bonne réponse** (`bonneReponse`, pour les bots et les essais) : le vrai passager pendant les votes, le mot pendant la dernière chance, rien pendant les indices.

## 1 quater. Contrat des manches de Rocma (29 décembre)

Le contrat a encore changé (`apps/server/src/mini-jeux/CLAUDE.md`, `docs/superpowers/specs/2026-12-28-retours-soiree.md`) : plus de durée minimale, un nombre de manches fixe, 60 s au moins par action. Il remplace le §1 ter quand ils se contredisent.

- **Une seule traversée.** Un mot, un passager tiré par `ctx.alea` parmi les présents, `declaration.manches = 3` manches au plus (`derniereManche(ctx, numero)`). Fini les traversées enchaînées, la dernière manche « points doublés » et la file des passagers. Le passager qui n’est pas démasqué à la dernière manche gagne.
- **60 s par action** (`ACTION_MIN_MS`) : indices, vote, second vote après égalité et dernière chance. Chaque étape finit dès que tous les attendus ont joué (indices : 0,6 s après ; vote : 1 s après, pas avant le dévoilement des étiquettes ; dernière chance : dès le mot reçu). Fin affichée bornée par `ctx.finJeuA()`. Plus de planchers ni de place gardée pour la suite : `dureeJeuSecondes` vaut `dureeJeuManches(3, 248 s)` = 754 s, simple garde-fou. Personne ne répond : 374 s.
- **Compte à rebours discret** (`<Minuteur discret>`, les 10 dernières secondes) et **`BandeauTour`** sur chaque téléphone : « Tout le monde joue » pendant les indices et les votes, « Au tour de… » pendant la dernière chance, attente sinon. À la télé, les pions prennent une coche, et le bandeau ne paraît qu’à la dernière chance (30/12/2026).
- **Entraînement** (`ctx.entrainement`) : une manche, durées courtes (indices 20 s, vote 25 s, second vote 15 s, dernière chance 12 s : 80 s au pire), en-tête « Essai : rien ne compte », aucun point.
- **Points inchangés** : passager gagnant +3, chaque équipier +1 si l’équipage gagne, rien pour qui n’a rien envoyé.
- **Départage enrichi.** Avec une seule traversée, un joueur parfait de l’équipage finissait à égalité avec les équipiers bots qui avaient bien voté, et le muet à égalité avec le passager perdant : les critères « bots-credibles » (90 %) n’étaient plus tenables. Après le plus de votes contre le vrai passager vient maintenant **le temps total mis à répondre** (indices et votes ; une action sans réponse compte pour toute sa durée), puis le tirage au sort. Texte : « À égalité : le plus de votes contre le vrai passager, puis les réponses les plus rapides. »
- **Bot passager démasqué** : il trouve le mot de 3 à 13 % du temps (5 à 25 % avant), pour qu’un joueur parfait gagne encore 90 % des parties à quatre sur une seule traversée (mesuré : 92 %).

## 2. Décisions de Titouan

1. Tout le monde reçoit le même mot, sauf **un seul joueur qui n’a pas de mot** (le Mister White d’Undercover). Pas de rôle à mot voisin.
2. **Trois manches au plus.** À chaque manche : chacun donne un indice, puis on vote pour éliminer quelqu’un.
3. Les joueurs gagnent s’ils éliminent le joueur sans mot ; il gagne s’il survit aux trois manches.
4. **Dernière chance :** le joueur sans mot éliminé peut deviner le mot ; s’il trouve, il gagne quand même.
5. **Récompenses par le classement** (le contrat actuel, sans toucher au moteur) : le moteur paie selon le rang (`apps/server/src/moteur/recompenses.ts`). Titouan sait que personne ne finit à 0 pièce et que la nuance « trouvé à la 3e manche : moitié des points » n’existe pas dans ce modèle.
6. **Comparaison du mot deviné, version simple :** sans majuscules, accents, espaces ni « s » final. Pas de variantes ni de tolérance aux fautes.
7. Le jeu doit être **rapide**.

## 3. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- La règle tient en une phrase et se comprend sans démonstration la deuxième fois.
- Une partie complète (intro, jeu, résultats) tient en 3 minutes environ.
- La discussion à voix haute autour de la télé est le cœur du jeu ; l’écran ne fait que rythmer et montrer les indices et les votes.

**Non-objectifs**
- Le rôle à mot voisin (Undercover) et les variantes de rôles.
- Des gains de pièces fixés par le mini-jeu (option B écartée par Titouan).
- Les variantes ou la tolérance aux fautes pour le mot deviné.
- L’anglais (déclaration en français seulement, comme « Compte juste »).

**Anti-objectifs** (le jeu échoue même s’il fonctionne)
- Une partie qui traîne ou qui attend un joueur absent.
- Le mot secret visible sur la télé avant la fin, ou une vue téléphone qui trahit le rôle d’un autre.
- Un joueur sans mot qui perd parce qu’il a tapé « Éléphants » au lieu de « éléphant ».

## 4. Nom (décision de Claude, à valider)

« Mister White » et « Undercover » sont les noms d’un jeu existant. Le mini-jeu s’appelle **Passager clandestin**, identifiant `passager-clandestin`, en lien avec l’univers des navettes du plateau. Le rôle sans mot s’appelle **le passager clandestin** ; les autres sont **l’équipage**.

Règle en une phrase : « Tout l’équipage a le même mot, sauf le passager clandestin : donnez un indice, votez, démasquez-le en trois manches. »

## 5. Approches considérées

| Sujet | Options | Choix |
|---|---|---|
| Structure | Un seul module qui gère les manches en interne · une brique de vote réutilisable partagée | **Un seul module**, généré par `npm run nouveau-mini-jeu -- passager-clandestin "Passager clandestin"`. Le contrat ne connaît qu’une phase de jeu ; aucune autre brique n’utilise encore le vote |
| Récompenses | A. Classement · B. Gains imposés par le mini-jeu (nouveau champ de contrat) | **A**, décision de Titouan |
| Mot deviné | A. Comparaison normalisée · B. A + variantes par mot · C. A + une lettre d’écart | **A**, décision de Titouan |

## 6. Règles détaillées

### Joueurs et rôles
- **3 à 8 joueurs.** Un passager clandestin tiré au sort avec la graine ; tous les autres sont l’équipage et reçoivent le mot.
- Le mot est tiré dans `contenu/mot-de-travers.json` (tous les `motA` et `motB`, soit 144 mots), avec la graine. Pas de nouveau fichier de contenu.

### Déroulé et minutage

| Étape | Durée | Ce qui se passe |
|---|---:|---|
| Intro (hors phase jeu) | 15 s | Règle sur la télé ; chaque téléphone montre son rôle et le mot (ou « Tu n’as pas de mot ») |
| Manche n, indices | 20 s | Chaque joueur encore en jeu tape un indice d’un mot. Saisie simultanée ; rien n’est montré avant la fin |
| Manche n, vote | 20 s | La télé révèle tous les indices de la manche. On discute à voix haute ; chacun vote pour un autre joueur encore en jeu |
| Révélation | 3 s | Le joueur éliminé et son rôle s’affichent quelques secondes (décision : 3 s, étape propre entre le vote et la manche suivante ou la dernière chance) |
| Dernière chance | 15 s | Seulement si le passager clandestin vient d’être éliminé : il tape le mot |
| Résultats (hors phase jeu) | 15 s | Mot révélé, rôle révélé, classement |

Phase jeu au plus : 3 × (20 s d’indices + 20 s de vote + 3 s de révélation) + 15 s de dernière chance = 144 s, arrondi à **145 s** (`dureeJeuSecondes: 145`, décision de Claude : 144 s pile ne laisse aucune marge au moteur). Avec intro et résultats : 175 s (`dureeMaxSecondes: 180` pour la marge). Une étape se termine plus tôt quand tous les joueurs connectés et en jeu ont envoyé.

### Indices
- Un mot : pas d’espace, 1 à 24 caractères après avoir retiré les espaces autour.
- Un membre de l’équipage ne peut pas donner le mot lui-même (comparaison normalisée, §6 « Mot deviné ») : refus avec un message.
- Qui n’envoie rien n’a pas d’indice pour la manche (affiché « — » sur la télé).
- La télé garde les indices des manches précédentes visibles, joueur par joueur.

### Vote et élimination
- Chaque joueur en jeu vote pour un autre joueur en jeu (pas pour lui-même). Un vote peut être changé jusqu’à la fin de l’étape (décision de Claude : ça laisse vivre la discussion).
- Le joueur qui a le plus de voix est éliminé et son rôle est révélé.
- **Égalité ou aucun vote : personne n’est éliminé** à cette manche (décision de Claude : un tirage au sort éliminerait un innocent au hasard ; un second vote rallongerait le jeu).
- Un membre de l’équipage éliminé devient spectateur : il ne donne plus d’indice et ne vote plus.

### Fin du jeu
- Le passager clandestin est éliminé → dernière chance, puis fin.
- Il ne reste que deux joueurs en jeu (dont le passager) → il gagne tout de suite. Arrive vite à 3 joueurs.
- Fin de la 3e manche sans élimination du passager → il gagne.

### Mot deviné (dernière chance)
Normalisation appliquée aux deux mots : minuscules, accents retirés (NFD puis suppression des diacritiques), espaces et tirets retirés, un « s » ou « x » final retiré. Égal après normalisation = trouvé. Une seule proposition. Le mot proposé peut contenir des espaces intérieurs (« sac à dos ») ; un indice, lui, est un seul mot sans espace. Indices et propositions contiennent au moins une lettre.

### Déconnexions
- Un joueur déconnecté ne bloque aucune étape : les étapes attendent seulement les joueurs connectés et en jeu.
- Il reste en jeu et peut recevoir des voix.
- Passager clandestin déconnecté pendant sa dernière chance : l’étape se termine, le mot n’est pas trouvé.
- Un joueur qui revient reçoit la vue de l’étape en cours.

## 7. Classement (seule sortie du jeu)

Le moteur paie par rang ; le mini-jeu rend un classement complet sans ex æquo.

**Le passager clandestin gagne** (survit ou devine le mot) :
1. Le passager clandestin.
2. L’équipage : les joueurs encore en jeu, puis les éliminés du plus tard au plus tôt.
3. Départage : moins de voix reçues sur toute la partie, puis identifiant.

**L’équipage gagne :**
1. L’équipage, par nombre de votes contre le passager clandestin sur toute la partie (plus, c’est mieux).
2. Puis encore en jeu avant éliminé, puis éliminé plus tard avant éliminé plus tôt.
3. Puis identifiant.
4. Le passager clandestin, dernier.

Décision de Claude : être trouvé à la 1re ou à la 3e manche donne le même rang au passager (dernier). Facile à changer si Titouan veut récompenser une survie jusqu’à la 3e manche.

Statistiques renvoyées par joueur : `role`, `votesJustes`, `votesRecus`, `elimineManche` (0 si jamais éliminé). Faits marquants : le mot, qui était le passager clandestin, comment ça s’est fini.

## 8. Écrans

**Télé** (texte ≥ 36 px) : numéro de manche (1/3), minuteur, joueurs en jeu et éliminés, qui a envoyé (sans le contenu) pendant les indices ; indices de toutes les manches pendant le vote ; décompte des voix et rôle de l’éliminé à la révélation ; « S’il trouve le mot, il gagne » pendant que le passager tape ; jamais le mot avant les résultats.

**Téléphone** (cibles ≥ 48 px) : rôle et mot rappelés en haut, sauf une fois le vote donné (« Tu peux changer d’avis. ») ; champ d’indice ; boutons de vote, un par joueur en jeu ; écran spectateur une fois éliminé ; champ de dernière chance pour le passager clandestin, écran d’attente pour les autres.

```
Téléphone, équipage, manche 2       Télé, vote de la manche 2
┌───────────────────────┐          ┌──────────────────────────────────┐
│ Ton mot : PASTÈQUE    │          │ Manche 2/3              0:14     │
│ Manche 2/3 · vote     │          │ Léa     fruit   · été            │
│  [ Léa ]  [ Sam ]     │          │ Sam     rouge   · pépins         │
│  [ Noé ]              │          │ Noé     —       · sucré          │
└───────────────────────┘          │ Max     (éliminé, équipage)      │
                                   └──────────────────────────────────┘
```

## 9. Bots

**Problème trouvé à la relecture.** Aujourd’hui `messageBot(alea, joueur)` est sans état et `planifierMiniJeu` (`apps/server/src/bots/bots.ts`) ne programme qu’un seul envoi par bot, dans les 20 premières secondes. Ce jeu en demande jusqu’à 7 (3 indices, 3 votes, une dernière chance), et un vote valide exige de connaître les joueurs encore en jeu.

**Décision de Titouan : on fait évoluer les bots (option 1), pour tous les mini-jeux.**
- `messageBot` reçoit en plus la **dernière vue téléphone** du bot (celle que le serveur garde déjà) et peut renvoyer « rien » quand il n’a rien à faire dans cette vue.
- Le gestionnaire de bots **reprogramme un envoi à chaque nouvelle vue téléphone** d’un bot pendant la phase jeu, au lieu d’un seul envoi au début.
- Rétrocompatible : « Compte juste » ignore la vue et continue de fonctionner (une vue, un envoi ; un second envoi est refusé sans gravité).
- À mettre à jour en même temps : `contrat.ts`, `game-design/08-contrat-mini-jeu.md`, `docs/ajouter-un-mini-jeu.md`, le gabarit du générateur (`scripts/gabarits/mini-jeu/`), dont le test suppose un seul message par joueur.

Pour ce jeu, le bot lit sa vue : à l’étape indices, il envoie un indice tiré d’une petite liste neutre ; au vote, un vote pour un joueur en jeu au hasard ; à la dernière chance, un mot au hasard ; spectateur ou en attente, rien. Il n’envoie que ce qu’un vrai joueur pourrait envoyer ; le serveur valide comme pour un humain.

## 10. Ce qui reste au constructeur
- Le découpage exact des vues partagées (`packages/shared/src/mini-jeux/passager-clandestin.ts`) et leur nommage.
- Comment le serveur charge `contenu/mot-de-travers.json`.
- La liste d’indices des bots.
- Les scénarios d’aperçu (`apps/web/src/apercu/scenarios.ts`).
- Les tests au-delà de ceux générés : égalité de vote, fin à deux joueurs, dernière chance trouvée et ratée, normalisation, indice égal au mot refusé, déconnexion à chaque étape.
- La mise à jour de la fiche S1 du catalogue pour pointer vers ce document.
