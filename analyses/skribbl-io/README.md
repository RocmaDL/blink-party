# skribbl.io : dossier d’analyse

Dossier préparé pour l’équipe de « Blink Party ». Sources consultées le 2026-12-18.

## Sommaire
- [01 Fiche d’identité](01-fiche-identite.md)
- [02 Concept et public](02-concept-et-public.md)
- [03 Boucle de jeu et durée](03-boucle-de-jeu.md)
- [04 Jeux et modes](04-jeux-et-modes.md)
- [05 Fonctions sociales](05-fonctions-sociales.md)
- [06 Progression et rétention](06-progression-et-retention.md)
- [07 Contrôles et accessibilité](07-controles-et-accessibilite.md)
- [08 UX/UI](08-ux-ui.md)
- [09 Direction artistique et audio](09-direction-artistique-et-audio.md)
- [10 Technique](10-technique.md)
- [11 Business et marketing](11-business-et-marketing.md)
- [12 Réception](12-reception.md)
- [13 Forces et faiblesses](13-forces-faiblesses.md)
- [14 Enseignements pour Blink Party](14-enseignements-pour-blink-party.md)
- [Sources](sources.md)

## Vérification du nom
Le client a écrit « scribble.io ». Le jeu analysé est bien **skribbl.io** (avec « k » et « bb »). Le domaine `scribble.io` ne se résout pas en DNS depuis notre poste au 2026-12-18 ; `scribbl.io` (sans « e » final) existe en DNS mais n’a pas répondu en HTTPS ; un annuaire le décrit comme un domaine enregistré le 2015-11-11 et sans lien avec skribbl.io [S9]. Ne pas confondre avec les clones **Scribble.rs** (open source) et **Scribble It!** (appli payante), tous deux distincts [S8].

## Résumé exécutif
skribbl.io est un Pictionary en ligne gratuit, sans compte : un joueur dessine un mot parmi plusieurs propositions, les autres le devinent dans le chat, plus vite on trouve, plus on marque. Il est lancé en 2017 par un développeur connu sous l’alias « ticedev », la page signant ses actualités « Mel » (lien entre les deux non établi). Salles de 2 à 20 joueurs, 28 langues d’interface et de mots, réglages poussés en salle privée (durée de dessin 15 à 240 s, 2 à 10 manches, 1 à 5 propositions de mots, 0 à 5 indices, mots personnalisés, trois modes de mot).

C’est un jeu unique avec **3 modes de mot** (Normal, Hidden, Combination) et **2 types de salle** (publique, privée). Le trafic estimé par Semrush est de 7,16 millions de visites en novembre 2025 et 9,3 millions en mars 2026 : estimations tierces. Durée d’une partie : environ 25 à 30 minutes dans un réglage courant (estimation, voir 03). Points faibles : modération des pseudos et des dessins jugée faible, publicités, pas de profil persistant.

## Chiffres clés
| Donnée | Valeur | Source |
|---|---|---|
| Lancement | février ou mars 2017 (CrazyGames) | [S5] |
| Développeur | alias « ticedev » (CrazyGames) ; actualités signées « Mel » | [S5], [S1] |
| Joueurs par salle | 2 à 20 | [S1] |
| Langues | 28 | [S1] |
| Temps de dessin | 15 à 240 s | [S1] |
| Manches | 2 à 10 | [S1] |
| Modes de mot | 3 | [S1] |
| Défauts salle publique (source faible) | 8 joueurs, 80 s, 3 manches | [S3] |
| Visites mensuelles (estimation Semrush) | 7,16 M (nov. 2025), 9,3 M (mars 2026) | [S6] |
| Note CrazyGames | 8,8 sur 27 799 votes | [S5] |
| Durée d’une partie (estimation) | médiane 23 min, moyenne 28 min sur 12 scénarios | calcul, voir 03 |
