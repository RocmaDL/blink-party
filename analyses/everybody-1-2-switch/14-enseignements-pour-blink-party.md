# 14. Enseignements pour Blink Party

[Sommaire du dossier](README.md)

Ce fichier traduit l’analyse en décisions de design. Les constats renvoient aux fichiers précédents ; les objectifs chiffrés proposés ici sont des recommandations de l’analyste, pas des données mesurées.

## Les cinq décisions à prendre en priorité

1. **Adopter la manette par navigateur**, avec une connexion en moins d’une minute par joueur et une reprise de place automatique.
2. **Concevoir des épreuves qui exigent le téléphone** (caméra, écran privé, saisie), plutôt que des épreuves à gestes que le téléphone imite moins bien qu’une manette.
3. **Faire du temps de jeu effectif la métrique de rythme** : viser au moins la moitié du cycle de chaque mini-jeu en action.
4. **Tester chaque mini-jeu à 3, 8 et 40 joueurs** avant de le valider ; Everybody 1-2-Switch! s’effondre sous quatre joueurs.
5. **Donner un enjeu au-delà du score de la manche**, sans réintroduire la longueur d’un plateau.

## À reprendre

### 1. Rejoindre par QR code, sans application ni compte

**Constat.** C’est la réussite la plus citée du jeu [PS-TEST] [MNN] [NTOWN-TEST] ([08-ux-ui.md](08-ux-ui.md)).

**Pour Blink Party.**
- Afficher en permanence un QR code et, à côté, une adresse courte avec un code de salle de 4 à 6 caractères, pour les téléphones dont l’appareil photo ne lit pas le QR code. Nintendo a dû publier un lecteur web dédié (12qr.com) [NIN-QA-MY].
- Détecter l’ouverture dans un navigateur intégré (Google Lens, scanner iOS, messageries) et proposer d’ouvrir la page dans le navigateur principal : c’est la cause de perte de profil documentée par Nintendo [NIN-FAQ-UK].
- Pseudo et photo en deux écrans au plus ; photo facultative.
- Reprise de place automatique après une mise en veille ou une coupure réseau, sans rescanner. Demander le maintien de l’écran allumé (API Screen Wake Lock) pendant les épreuves : la mise en veille est le premier incident cité par Digital Trends [DT].
- Objectif proposé : 90 % des joueurs connectés en moins de 60 s après l’affichage du QR code. Référence observée : 4 min 53 s pour connecter deux téléphones dans une vidéo de démonstration [YT-P1].

### 2. Des épreuves qui n’existent que grâce au téléphone

**Constat.** Les épreuves les mieux reçues utilisent la caméra (Photo couleur) ou l’écran privé (Enchères, Glacier) ; les moins bien reçues transposent des jeux de cour (bingo, statue, chaises musicales) [04-mini-jeux.md](04-mini-jeux.md#mini-jeux-les-mieux-et-les-moins-bien-reçus).

**Pour Blink Party.**
- Règle de sélection : chaque mini-jeu doit utiliser au moins une capacité que la télévision seule n’a pas (information secrète, caméra, saisie libre, vote, position dans la pièce).
- Familles à explorer, dans la lignée de ce qui a fonctionné : chasse à l’objet par la caméra avec des critères variés (forme, texture, nombre) ; épreuves à information asymétrique (valeurs secrètes par équipe, rôles cachés) ; mémoire et transmission entre coéquipiers.
- Ne pas copier un jeu de cour sans valeur ajoutée vérifiable en test : la presse juge la version réelle meilleure [MNN].

### 3. Un hôte qui organise la soirée

**Constat.** Horace demande la durée, compose la sélection, gère le rattrapage et adapte les jeux à la pièce [NIN-JP]. C’est utile ; sa mise en scène et sa répétition le sont moins ([09-direction-artistique-et-audio.md](09-direction-artistique-et-audio.md)).

**Pour Blink Party.**
- Garder les fonctions : durée cible, programme adapté, réglages d’environnement, conclusion par un vote.
- Choisir un personnage stylisé plutôt qu’un masque réaliste, pour éviter l’effet de vallée de l’étrange relevé par GamingTrend [GT].
- Tester le ton auprès d’adultes autant que d’enfants : la presse reproche à Horace un ton enfantin face à une publicité adulte [GT] [HG].

### 4. Les réglages de salon et la compensation d’effectif

**Constat.** Exclure les jeux bruyants ou qui font changer de place, compenser une équipe moins nombreuse [4GAMER] [GT] [MNN].

**Pour Blink Party.** Reprendre tels quels et ajouter : mode sans déplacement (personnes assises ou à mobilité réduite), mode silencieux, mode sans caméra (lieux où photographier pose problème).

### 5. Le rattrapage par le choix

**Constat.** L’équipe perdante choisit le jeu suivant ; une carte chance intervient en cas de gros écart [NTOWN-TEST] [4GAMER].

**Pour Blink Party.** Reprendre le choix par l’équipe en retard ; rendre la carte chance visible et prévisible (seuil annoncé), pour qu’elle crée du suspense plutôt qu’un sentiment d’arbitraire.

### 6. Occuper l’attente

**Constat.** Émojis, notes et balles virtuelles entre les jeux ; moqueries en direct pendant la corde à sauter, jugées très drôles [NIN-US-NEWS] [NTOWN-TEST].

**Pour Blink Party.** Donner un rôle aux joueurs inactifs pendant chaque épreuve : paris sur l’issue, perturbations légères envoyées depuis le téléphone, votes du public. Dans un duel à 40 joueurs, 38 personnes regardent.

## À éviter

### 1. Les explications répétées

**Constat.** Préambule souvent plus long que l’épreuve [DT] ; jeu effectif estimé à 1 ou 2 minutes sur un cycle d’environ 4 minutes [04-mini-jeux.md](04-mini-jeux.md#durées).

**Pour Blink Party.**
- Règles en une phrase et une démonstration de 10 secondes au maximum pour un mini-jeu nouveau.
- Pour un mini-jeu déjà joué par la majorité de la salle (mémorisé par profil navigateur), afficher seulement le rappel en une phrase.
- Entraînement facultatif, déclenché seulement si un joueur le demande depuis son téléphone.
- Objectif proposé : explication inférieure à 20 % du cycle ; jeu effectif supérieur à 50 % du cycle ; cycle médian de 2 à 3 minutes, contre 3 min 55 s mesurés sur Everybody 1-2-Switch! [YT-P1] [YT-P2].

### 2. Le contenu verrouillé par le hasard

**Constat.** Un mini-jeu n’est jouable seul qu’après avoir été tiré en tournoi ; un testeur n’en a vu qu’une poignée [MNN] [GT].

**Pour Blink Party.** Tout le catalogue accessible dès la première session. Si un déblocage existe, le lier à des actions choisies, jamais à la roulette.

### 3. Un jeu qui ne marche qu’à beaucoup

**Constat.** Expérience faible sous quatre joueurs ; Nintendo-Town recommande plus de dix [NL-TEST] [NTOWN-TEST].

**Pour Blink Party.** Fixer, pour chaque mini-jeu, un effectif minimal testé et l’afficher ; exclure automatiquement de la sélection les jeux qui ne tiennent pas à l’effectif présent (relais à deux joueurs, élimination à trois).

### 4. La répétition dans la rotation

**Constat.** Squats et ovni reviennent trop souvent ; les variantes remplacent les jeux déjà joués [GT].

**Pour Blink Party.** Pondérer la sélection contre les jeux récents ; interdire deux variantes du même jeu dans une même session courte.

### 5. Les points faibles du réseau

**Constat.** Une borne Wi-Fi grand public sature ; Nintendo renvoie aux données mobiles [NIN-QA-MY]. Les mises à jour d’OS et de navigateur peuvent casser la compatibilité [NIN-QA-MY].

**Pour Blink Party.**
- Tester la charge réelle à 100 téléphones sur une seule borne, puis en données mobiles.
- Limiter les messages : envoyer des événements plutôt que des flux continus de capteurs quand l’épreuve le permet.
- Prévoir un écran de diagnostic (capteurs, caméra, latence) au moment de rejoindre, pour éviter les découvertes en pleine épreuve.
- Programme de tests de non-régression à chaque version majeure d’iOS et de Chrome.

### 6. Des épreuves qui contredisent leur principe

**Constat.** Dans 1-2-3 statue, des invites s’affichent à l’écran alors que les joueurs se regardent [MNN].

**Pour Blink Party.** Pour toute épreuve « regardez les autres », envoyer les signaux par le son ou par le téléphone de chaque joueur, pas par la télévision.

## Opportunités laissées ouvertes

| Opportunité | Pourquoi elle est ouverte | Piste pour Blink Party |
|---|---|---|
| **Jeu à distance** | Everybody 1-2-Switch! passe par Internet mais impose la même pièce [NIN-JP-SOFT] ; GamingTrend a bricolé une diffusion vidéo [GT] | Concevoir certaines épreuves tolérantes au décalage (tour par tour, réponses écrites, photos) et proposer un mode à distance limité à ces épreuves |
| **Enjeu au-delà de la manche** | Pas de mode à objectifs ni de progression [NL-TEST] | Méta-structure courte : objectifs d’équipe sur la soirée, cartes à gagner et à jouer, trophées visibles en fin de session ; durée totale annoncée et tenue |
| **Contenu créé par les joueurs** | Seul le quiz est personnalisable [NIN-JP] [PS-TEST] | Étendre la personnalisation : listes d’objets à photographier, prompts, défis maison ; partage entre organisateurs |
| **Outils d’organisateur** | Verrouiller la salle et retirer un joueur seulement [NIN-QA-MY] | Modération des photos et pseudos, équipes nommées et colorées, mode présentateur, export des résultats pour un événement |
| **Rôles pour 40 à 100 personnes** | Tout le monde joue, ou regarde un duel | Rôles de public (votes, paris, perturbations), équipes multiples au-delà de deux |
| **Accessibilité** | Aucune option dédiée documentée ([07-controles-et-accessibilite.md](07-controles-et-accessibilite.md)) | Alternative non visuelle et alternative non auditive pour chaque épreuve, mode assis, palette adaptée au daltonisme pour les épreuves de couleur |
| **Pérennité** | Service en ligne sans engagement de durée annoncé | Communiquer une durée de maintien ; prévoir un mode local de secours |

## Spécifications cibles proposées

| Indicateur | Référence Everybody 1-2-Switch! | Cible proposée pour Blink Party |
|---|---|---|
| Temps pour rejoindre (par joueur) | 4 min 53 s pour deux téléphones dans une vidéo [YT-P1] | moins de 60 s pour 90 % des joueurs |
| Cycle complet d’un mini-jeu | médiane 3 min 55 s [YT-P1] [YT-P2] | 2 à 3 min |
| Part de jeu effectif | estimée entre 25 et 50 % | plus de 50 % |
| Explication d’un jeu déjà connu | souvent rejouée en entier [DT] [HG] | 5 s au maximum, ou rien |
| Effectif minimal jouable | 4, idéalement plus de 10 [NL-TEST] [NTOWN-TEST] | 3 pour tout le catalogue, sauf exceptions affichées |
| Catalogue accessible dès la première partie | partiel, dépend du hasard [MNN] | complet |
| Session courte | annoncée 20 min, jusqu’à environ 40 min constatées [NTOWN-TEST] | durée annoncée tenue à 10 % près |
