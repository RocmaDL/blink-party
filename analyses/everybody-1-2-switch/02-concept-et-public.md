# 02. Concept et public

[Sommaire du dossier](README.md)

## Pitch

Deux équipes s’affrontent dans des mini-jeux courts et physiques, présentés par un animateur à tête de cheval. On joue avec un Joy-Con par personne jusqu’à 8, ou avec son propre téléphone jusqu’à 100, sans application ni compte. Le site japonais le vend comme l’outil de l’organisateur de soirée (幹事さん御用達, littéralement « recommandé aux organisateurs ») [NIN-JP].

## Piliers de design

Les piliers ci-dessous sont reconstitués à partir du discours officiel et du contenu du jeu ; Nintendo n’a pas publié de document de design ni d’interview de développeurs sur ce titre (non trouvé).

### 1. Le jeu en équipe comme unité de base

Tous les mini-jeux alimentent un score d’équipe, même ceux qui se jouent seul (quiz, squats, statues) [NIN-JP] [WIKI]. Le premier 1-2-Switch était surtout un jeu à deux joueurs face à face [WIKI-12S]. Ce changement permet d’absorber n’importe quel effectif : l’équipe la moins nombreuse peut recevoir des points de compensation [MNN] [4GAMER].

### 2. Un animateur qui tient la soirée

Horace remplace l’organisateur humain : il demande le temps disponible, compose la sélection, lance la roulette, déclenche la carte chance, organise le vote MVP et adapte le programme à la pièce [NIN-JP] [NIN-US-NEWS]. Le pari : personne n’a besoin de connaître les règles avant de commencer. Le revers : il explique tout, à chaque fois (voir [08-ux-ui.md](08-ux-ui.md)).

### 3. Regarder les autres, pas l’écran

Le premier épisode reposait déjà sur ce principe : les joueurs se fient au son et aux vibrations et se regardent [WIKI-12S]. La suite le prolonge par la disposition physique plus que par la technologie :

- épreuves dos à dos (Combat de hanches) ou face à face (Duel au sabre) [NL-TEST] [NIN-JP] ;
- épreuves qui envoient les joueurs dans la pièce : cacher une manette, photographier un objet de la bonne couleur [SIL] [NL-TEST] ;
- épreuves de synchronisation où l’on observe ses coéquipiers (ovni, corde à sauter) [NL-TEST] [NIN-JP] ;
- moqueries en direct de l’équipe adverse par émojis et messages pendant qu’on saute [NTOWN-TEST].

Le principe connaît des ratés : dans 1-2-3 statue, des invites photo s’affichent à l’écran alors que les joueurs se regardent entre eux [MNN].

### 4. Zéro manette obligatoire

Le smartphone du joueur sert de manette par le navigateur, après lecture d’un QR code, sans installation ni compte pour les invités [NTOWN-TEST] [PS-TEST] [NIN-FR]. Ce pilier lève la principale limite matérielle des party games sur console (le nombre de manettes) et ouvre des mécaniques propres au téléphone : caméra, écran privé, saisie manuscrite [NL-TEST].

### 5. Petit prix, petit format

17 mini-jeux au lieu de 28, pour 29,99 $ au lieu de 49,99 $ [NL-TEST] [NL-HANDS]. Le format est pensé pour être sorti ponctuellement lors d’un événement plutôt que joué chaque semaine (constat de Nintendo Life et de My Nintendo News) [NL-TEST] [MNN].

## Public visé

| Public | Indices | Sources |
|---|---|---|
| Organisateurs d’événements : secondes parties de mariage, fêtes à la maison, soirées d’entreprise ou d’association | Trois scènes d’usage illustrées sur le site japonais | [NIN-JP] [DENFAMI] |
| Familles, enfants dès 3 ans | PEGI 3 ; Mumsnet le recommande aux groupes multigénérationnels ; les tests de 2022 ciblaient les familles avec enfants | [NIN-FR] [MUMS] [VGC-2022] |
| Groupes scolaires, mouvements de jeunesse, grandes fêtes | Digital Trends juge le mode 100 joueurs idéal pour ces publics | [DT] [WIKI] |
| Animateurs de flux en direct, enseignants | Siliconera y voit un intérêt pour eux | [SIL] |
| Joueurs occasionnels qui ne savent pas tenir une manette | Le téléphone remplace la manette | [MUMS] |

La communication occidentale met en scène des adultes, alors que le ton d’Horace vise plutôt de jeunes enfants selon GamingTrend [GT]. Cet écart entre promesse et ton revient dans plusieurs tests.

## Positionnement

| Critère | Everybody 1-2-Switch! (2023) | Mario Party (série, NDcube) | WarioWare: Move It! (novembre 2023) | Jackbox Party Packs |
|---|---|---|---|---|
| Structure | Course à 3, 5 ou 7 victoires entre deux équipes | Plateau et mini-jeux, compétition individuelle | Enchaînement de micro-jeux à gestes | Recueils de jeux de groupe sur téléphone |
| Joueurs | 2 à 8 (Joy-Con), 2 à 100 (téléphone) | voir le dossier Super Mario Party Jamboree | jusqu’à 4 en mode fête | grands groupes jouant sur téléphone, tablette ou clavier |
| Contrôles | gestes, caméra, tactile | voir le dossier dédié | gestes avec Joy-Con, caméra infrarouge sur certains jeux | téléphone ; connexion par code de salle, comparable selon Press Start |
| Contenu | 17 mini-jeux, plus de 40 variantes | voir le dossier dédié | plus de 200 micro-jeux | non étudié |
| Metacritic | 54 | voir les dossiers dédiés | 75 | non étudié |
| Sources | [MC] [NL-TEST] | [NDCUBE] | [WARIO] | [VGC-2022] [PS-TEST] |

Remarques :

- **Face à Mario Party.** NDcube développe les deux. Everybody 1-2-Switch! retire tout ce qui fait la longueur d’un Mario Party (plateau, dés, étoiles) pour ne garder que la boucle mini-jeu plus score. Nintendo Life regrette justement l’absence d’un mode à objectifs de ce type [NL-TEST].
- **Face à WarioWare.** Le registre comique est proche : Nintendo Life associe les meilleures épreuves (hanches, ovni) à l’esprit WarioWare [NL-TEST]. WarioWare: Move It!, sorti quatre mois plus tard sur la même console avec des gestes au Joy-Con, propose plus de 200 micro-jeux et obtient 75 sur Metacritic [WARIO].
- **Face à Jackbox.** Le rapport Fanbyte de juin 2022 cite les Jackbox Party Packs comme inspiration directe du jeu à 100 joueurs par téléphone [VGC-2022]. Press Start compare la connexion par QR code à celle de Jackbox [PS-TEST]. La différence visible tient au geste : Everybody 1-2-Switch! fait bouger les corps, alors que le téléphone y sert aussi de capteur de mouvement.


## Évolution par rapport à 1-2-Switch (2017)

| Point | 1-2-Switch (2017) | Everybody 1-2-Switch! (2023) | Sources |
|---|---|---|---|
| Statut | Titre de lancement de la Switch | Sortie estivale annoncée un mois avant | [WIKI-12S] [WIKI] |
| Mini-jeux | 28, surtout à deux | 17, en équipe, plus de 40 variantes | [WIKI-12S] [NL-TEST] [SIL] |
| Joueurs | 2 en général | 2 à 8 (Joy-Con), 2 à 100 (téléphone) | [WIKI-12S] [NIN-US] |
| Vitrine technique | vibration HD, caméra infrarouge du Joy-Con | téléphone ; vibration HD dans un seul jeu ; caméra infrarouge non utilisée d’après Press Start | [WIKI-12S] [PS-TEST] [HG] |
| Animateur | aucun | Horace | [WIKI] |
| Prix | 49,99 $ / 39,99 £ | 29,99 $ / 24,99 £ | [NL-HANDS] |
| Metacritic | 58 | 54 | [WIKI-12S] [MC] |
| OpenCritic (critiques qui recommandent) | 10 % | 26 % | [WIKI-12S] [OC] |
| Ventes | 3,74 millions au 31/12/2022 | non publiées ; 3 320 boîtes au Japon la première semaine | [WIKI-12S] [GEMATSU-FAMITSU] |

Lecture : le premier épisode était une démonstration des Joy-Con vendue au prix fort ; la presse l’aurait préféré offert avec la console, à la manière de Wii Sports [WIKI-12S]. La suite abandonne l’argument technique au profit de l’argument social (plus de joueurs, moins cher, sans manette). Nintendo Life résume le problème : la Switch n’a plus rien à prouver, les mini-jeux doivent donc tenir seuls [NL-TEST].
