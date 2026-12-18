# 07. Contrôles et accessibilité

[Sommaire du dossier](README.md)

## Joy-Con

| Aspect | Ce qui est documenté | Sources |
|---|---|---|
| Prise en main | un Joy-Con par joueur, tenu à la verticale ; manette Pro et Joy-Con en paire non listés comme compatibles | [NIN-JP-SOFT] |
| Gestes demandés | pomper de haut en bas (Ballons), secouer pour courir (Relais), frapper comme un sabre (Duel, Ninjas), pousser les hanches avec la manette dans le dos (Hanches), lever ou balayer le bras en rythme (Ovni), s’accroupir (Squats, Chaises musicales), marcher sur place et se figer (Statue), sauter (Corde), bouger au bon moment (Minuteur) | [NL-TEST] [SIL] [NIN-JP] [4GAMER] [NL-HANDS] |
| Vibration HD | mise en avant dans un seul jeu, Cache-cache Joy-Con : la manette cachée vibre et se repère au bruit | [HG] [SIL] [NIN-JP] |
| Caméra infrarouge | aucun usage trouvé ; Press Start et cubed3 notent l’abandon des fonctions spéciales du premier épisode | [PS-TEST] [CUBED3] |
| Précision | les gestes demandent rarement de la précision | [PS-TEST] |
| Switch 2 | les Joy-Con 2 vibrent plus silencieusement, ce qui gêne Cache-cache Joy-Con | [NIN-JP-SOFT] |

Le premier 1-2-Switch avait été conçu comme vitrine de la vibration HD et de la caméra infrarouge [WIKI-12S]. La suite simplifie : la plupart des jeux se jouent en secouant [CUBED3], ce qui facilite la prise en main mais retire l’effet de surprise technique.

## Smartphone

| Fonction | Usage | Sources |
|---|---|---|
| Accéléromètre et gyroscope | jeux de geste en mode téléphone ; un appareil sans ces deux capteurs ne peut pas y jouer | [NIN-QA-MY] [NIN-FR] |
| Caméra | Photo couleur ; l’autorisation caméra du navigateur est nécessaire | [NL-TEST] [NIN-FAQ-UK] |
| Écran tactile | prise de notes manuscrite (Glacier), enchères (Enchères), carte de bingo, buzzer du quiz, deux doigts posés pendant le saut (Corde) | [NL-TEST] [NIN-JP] [NTOWN-TEST] |
| Saisie de texte | pseudo, notes et émojis entre les jeux, questions de quiz envoyées en direct | [NIN-US-NEWS] [NIN-JP] |
| Écran privé | valeurs secrètes et discussion d’équipe dans Enchères | [PS-TEST] |

Shacknews trouve le jeu sur iPhone presque aussi agréable qu’avec les manettes natives [SHACK]. My Nintendo News ne relève quasiment pas de décalage [MNN].

## Joueurs sans manette

Le mode téléphone règle la question du nombre de manettes : n’importe quel invité équipé d’un smartphone récent peut jouer [NIN-FR] [NL-TEST]. Siliconera conclut qu’il suffit de deux Joy-Con dans le foyer puisque les autres joueurs peuvent utiliser leur téléphone [SIL]. Les limites :

- les deux modes ne se mélangent pas : en mode téléphone, tout le monde est au téléphone (hors exceptions décrites dans [05-modes-et-contenu.md](05-modes-et-contenu.md)) ;
- les cinq jeux réservés au Joy-Con disparaissent en mode téléphone ;
- un invité sans smartphone compatible (iOS 14.8 minimum, capteurs de mouvement) ne joue pas à tous les jeux [NIN-QA-MY] ;
- les tablettes ne sont pas garanties [NIN-QA-MY].

## Prise en main pour les non-joueurs

Points favorables relevés par la presse :

- aucune application à installer, aucun compte pour les invités [NTOWN-TEST] [NIN-FR] ;
- Mumsnet juge le téléphone plus accessible qu’une manette pour les personnes peu familières des jeux vidéo [MUMS] ;
- Horace explique chaque épreuve, ce qui aide les enfants selon Mumsnet [MUMS] ;
- vidéos d’acteurs qui montrent le geste à reproduire [PS-TEST] [CUBED3] ;
- le jeu est entièrement traduit et doublé en français [NTOWN-TEST].

Points défavorables :

- Digital Trends trouve trop compliqué, pour un jeu destiné aussi aux enfants, de demander de modifier plusieurs réglages du téléphone [DT] ;
- un téléphone qui se met en veille en pleine partie doit se reconnecter [DT] ;
- certaines règles restent peu claires malgré les explications (École des Ninjas) [NTOWN-TEST].

## Accessibilité

Nintendo ne publie pas de liste d’options d’accessibilité pour ce jeu (non trouvé). Nintendo Life signale deux fonctions dans ses étiquettes d’accessibilité : zone d’entraînement et tutoriels [NL-TEST]. Les options d’environnement du tournoi servent aussi l’accessibilité [4GAMER] [GT] :

- exclure les jeux qui font du bruit de pas ou vibrer (voisins, enfant qui dort) ;
- exclure les jeux qui obligent à changer de place (mobilité réduite, petite pièce) ;
- compenser l’écart d’effectif entre équipes.

Risques relevés dans l’analyse du contenu (aucune source ne les teste ; ce sont des déductions à vérifier) :

| Profil | Risque | Jeux concernés |
|---|---|---|
| Daltonisme | épreuve fondée sur la reconnaissance d’une teinte | Photo couleur |
| Surdité, malentendance | indices sonores pour parer les shurikens ; ordres oraux du coach ; commandes énoncées par les clients | École des Ninjas [GT], Squats, Glacier |
| Mobilité réduite, fauteuil | s’accroupir, sauter, marcher sur place, courir | Squats, Chaises musicales, Corde, Statue, Relais |
| Endurance | gestes répétés jugés épuisants | Bonjour, ovni ! [GT] |
| Lecture lente | quiz chronométré au dixième de seconde | Quiz Show [NIN-JP] |

Aucune source ne décrit de rôle passif (spectateur, arbitre, votant) pour les personnes qui ne peuvent pas faire le geste, hormis le vote MVP de fin de partie [NIN-JP].
