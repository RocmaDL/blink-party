# 14 · Enseignements pour Blink Party

Recommandations de l’analyste, chacune rattachée au constat qui la justifie. Les valeurs cibles proposées sont des choix de conception à valider en test, pas des données.

## 1. À reprendre

| # | Recommandation | Constat chez Pummel Party | Mise en œuvre pour Blink Party |
|---|---|---|---|
| R1 | Une interaction directe sur le plateau, avec possibilité de revanche au tour suivant | Les objets qui blessent et volent sont le cœur des anecdotes et du ton (fichiers 02, 03) | Chaque tour doit offrir au moins une action contre un autre joueur ; l’ordre de jeu doit laisser une fenêtre de riposte. |
| R2 | 2 à 8 joueurs, local et en ligne, bots pour compléter | Atout distinctif de Pummel Party ; mais 8 mini-jeux sont restés bloqués à 4 joueurs pendant trois ans (04) | Exiger dès la conception que chaque mini-jeu fonctionne de 2 à 8 joueurs ; refuser tout mini-jeu qui ne passe pas le test à 8. |
| R3 | Un mini-jeu court | Cycle moyen observé de 86 s, dont environ 56 s de jeu actif (04/durees) | Viser 45 à 75 s de jeu actif et un cycle complet sous 90 s. |
| R4 | Des règles contrôlées par l’hôte | Rulesets, objets et mini-jeux désactivables, modificateurs : demandés dès la première semaine, très utilisés (06) | Prévoir dès le lancement : liste de mini-jeux activables, réglage du hasard (dé, objets), durée de partie, préréglages nommés partageables. |
| R5 | Des récompenses de fin configurables qui relancent la fin de partie | Pummel Awards : bonus sur 6 statistiques, au plus ou au moins, à mi-partie ou à la fin, aléatoires depuis 2023 (05) | Reprendre le principe en l’annonçant dès le début de partie pour orienter les stratégies. |
| R6 | Un mode Équipes qui réutilise tout le catalogue | Ajouté en 2024 sur les 54 mini-jeux, avec des règles adaptées pour 9 d’entre eux (04, 05) | Concevoir chaque mini-jeu avec une variante équipes documentée dès le départ (score cumulé, tir allié, rôle partagé). |
| R7 | La couleur du joueur appliquée à tout ce qu’il possède | Ajoutée progressivement (cactus, lapin, sapins, bornes, textes) pour se repérer à 8 (09) | Charte : couleur + forme + nom pour chaque joueur, sur le personnage et ses objets, dès le premier prototype. |
| R8 | Des notes de patch détaillées et une écoute visible | Listes « ajouté / modifié / corrigé » ; plusieurs suggestions de joueurs intégrées (06, 10, 12) | Publier un journal de modifications et créditer les suggestions retenues. |
| R9 | Un outil de création qui sert d’abord au studio | L’éditeur de mods a produit 4 mini-jeux et 1 plateau officiels avant de servir à 3 004 créations (10) | Construire les mini-jeux sur un cadre de règles commun (manches, fin par minuteur, score, survivants, arrivée), base d’un futur éditeur. |
| R10 | Un modèle premium simple, cosmétiques gagnés en jouant | Aucune critique sur le modèle économique ; 14,99 $ jugés bon marché (11, 12) | Si un modèle premium est retenu, garder les cosmétiques gagnables ; prévoir dès le départ de quoi dépenser la monnaie méta (Pummel Party a attendu 2024). |

## 2. À éviter

| # | Écueil | Constat | Parade proposée |
|---|---|---|---|
| E1 | Parties longues par défaut | 25 tours par défaut : ≈ 1 h 40 à 4 humains, ≈ 2 h 45 à 8 (04/durees) | Durée choisie en minutes, pas en tours : préréglages 20, 40 et 60 minutes, avec un nombre de tours calculé selon les joueurs. Afficher une estimation de fin dans le lobby. |
| E2 | Une phase plateau qui écrase le mini-jeu | Le mini-jeu ne représente qu’environ 23 à 38 % d’un tour (04/durees) | Actions simultanées quand c’est possible (choix d’objets, déplacements en parallèle), animations accélérables, limite de temps par tour activée par défaut. |
| E3 | Un lancement maigre | 14 mini-jeux, 2 plateaux, 4 joueurs, anglais seul : pic de 267 joueurs le premier mois, remboursements « tout vu en une heure » (11, 12) | Lancer avec assez de mini-jeux pour qu’une partie par défaut ne se répète pas et que deux soirées de suite restent variées : au moins 30 est une cible raisonnable. Traduire dès la sortie (le Japon était déjà le 2e marché de Pummel Party sans traduction). |
| E4 | Perdre son personnage de vue | Avis à 7-8 joueurs, daltoniens sans solution (07, 08) | Mode daltonien, halo ou contour du joueur, étiquettes, test systématique à 8 sur un téléviseur à 3 m. |
| E5 | Des mini-jeux qui finissent sur des égalités ou sans montée de tension | Breaking Blocks, Gift Grab, Grifting Gifts ; Elemental Escalation sans enjeu jusqu’à la fin (04) | Chaque mini-jeu doit garantir un vainqueur : accélération, mort subite, départage explicite. |
| E6 | Une seule carte par mini-jeu | Critique de rejouabilité dès 2019 ; une seule carte alternative ajoutée en six ans (04) | Prévoir deux à trois variantes de carte ou de motif par mini-jeu, ou une génération procédurale légère. |
| E7 | Des récompenses d’objets incohérentes | Premier récompensé par un objet faible, ex æquo traités différemment, corrigés en 2023 seulement (03) | Tables de récompense par rang, publiques ; ex æquo traités à l’identique. |
| E8 | Des asymétriques injustes | Sharky Swim jugé truqué, Thunderous Trench qui donne toujours le rôle au joueur 1 en local (04) | Rôle tiré au sort ou attribué au dernier du classement ; tests d’équilibrage par camp. |
| E9 | Des règles mal écrites et pas de tutoriel | Coquilles, descriptions confuses, joueurs qui désactivent ce qu’ils ne comprennent pas (08) | Règle en une phrase, démonstration animée de 5 s, essai libre pendant le chargement ; relecture par langue. |
| E10 | Un son plat | Seul avis détaillé sur l’audio : cause de remboursement (09) | Annonceur, signatures sonores de victoire et d’élimination, musique qui accélère en fin de minuteur. |
| E11 | Un silence de près de deux ans | 2021-2022 vécus comme un abandon (11, 12) | Calendrier public même modeste ; prévenir en cas de pause. |
| E12 | Dépendre des salons publics | Salons vides ou mal tenus ; jeu déconseillé aux joueurs seuls (08, 12) | Appariement rapide avec bots de remplacement, ou assumer un jeu entre amis et soigner l’invitation (lien, code de salon). |

## 3. Opportunités que Pummel Party laisse ouvertes

| # | Opportunité | Pourquoi elle est ouverte |
|---|---|---|
| O1 | **Crossplay** PC et consoles dès la sortie | Absent chez Pummel Party, cité comme frein au matchmaking (10). |
| O2 | **Sessions courtes** de 20 à 30 minutes | Aucun mode court officiel ; seul le réglage manuel des tours existe (04/durees). |
| O3 | **Jeu à regarder** : fonctions pour streamers (vote du public sur le prochain mini-jeu ou un événement, mode spectateur lisible, masquage des noms) | Audience Twitch forte (pic de 185 707 spectateurs) mais aucune fonction dédiée trouvée (11). |
| O4 | **Public familial** : version sans sang, classification basse | Pummel Party est ESRB M sans option pour retirer le sang (01). |
| O5 | **Accessibilité** comme argument | Pas de mode daltonien ni d’options motrices documentées (07). |
| O6 | **Variété des mini-jeux calmes** (mémoire, bluff, rythme) | 10 mini-jeux sur 54 seulement ; Selfish Stride est le seul mini-jeu de bluff (04). Ces mini-jeux égalisent les chances entre joueurs inégaux. |
| O7 | **Une économie de plateau qui a du sens jusqu’au bout** | Clés sans débouché en fin de partie, pas de boutique (06). Une boutique ou des enchères donneraient un usage aux ressources. |
| O8 | **Mini-jeux 2 contre 2 ou 1 contre 3 tirés au sort** | Absents de Pummel Party, structurants chez Mario Party (04). |

## 4. Cibles chiffrées proposées (à valider en test)

| Indicateur | Pummel Party (mesuré ou estimé) | Cible proposée pour Blink Party |
|---|---|---|
| Jeu actif par mini-jeu | ≈ 56 s en moyenne (estimation) | 45 à 75 s |
| Temps hors jeu par mini-jeu | 25 à 35 s (estimation) | 20 s au plus, explication passable dès que tous sont prêts |
| Cycle complet de mini-jeu | 86 s en moyenne (mesure) | 90 s au plus |
| Tour complet à 4 joueurs | ≈ 157 s en speedrun, ≈ 4 min estimées entre humains | 2 min 30 à 3 min entre humains |
| Partie standard | ≈ 1 h 40 à 4 joueurs (25 tours, estimation) | 30 à 45 min par défaut, préréglages de 20 à 60 min |
| Mini-jeux au lancement | 14 | Au moins 30 |
| Mini-jeux jouables à 8 | 46 sur 54 jusqu’en 2022, 54 depuis | 100 % |

## 5. Tests à mener avant de figer ces choix

1. Chronométrer dix cycles complets de mini-jeu dans Pummel Party (écran d’explication, compte à rebours, résultats) pour confirmer l’estimation de 25 à 35 s.
2. Jouer une partie de 10 tours à 4 et à 8 joueurs humains, mesurer la phase plateau par joueur et noter les moments d’attente.
3. Tester la lisibilité à 8 sur téléviseur, avec au moins un joueur daltonien.
4. Faire jouer cinq mini-jeux de Pummel Party à des joueurs occasionnels sans explication orale et noter ceux qu’ils ne comprennent pas.
