# Famille 3 · Déduction sociale et rôles cachés

Mécanique commune : chaque téléphone reçoit une information secrète différente ; un ou plusieurs joueurs n’ont pas la bonne information ; le groupe discute à voix haute puis vote. Le téléphone joue le rôle de la carte cachée, ce qui est exactement ce qu’il fait de mieux. Cette famille se renouvelle par ses mots et ses lieux.

Durées et efforts : estimations de design (échelle S, M, L définie dans la famille 1).

## Jeux sources

| Fiche | Jeu source | Dossier | Verdict |
|---|---|---|---|
| S1 · Mot de travers | Hypnotorious (Pack 10) | Jackbox | B |
| S1 · Mot de travers | Imposteur | K-Games | A |
| S2 · Où sommes-nous ? | Spyfall | K-Games | B |
| S3 · Le faussaire | Fakin’ It (Pack 3) | Jackbox | B |
| S3 · Le faussaire | Fakin’ It All Night Long (Naughty Pack) | Jackbox | B |
| S3 · Le faussaire | Fakin’ It XL (Jeu seul) | Jackbox | B |
| S4 · Le sosie | L’infiltré | K-Games | B |
| S5 · Aliens à bord | Push the Button (Pack 6) | Jackbox | B |
| S5 · Aliens à bord | Conspiracy | Plato | B |
| S5 · Aliens à bord | Werewolf | Plato | B |

## Fiche S1 · Mot de travers (clin d’œil à Undercover, via Imposteur)

| Champ | Contenu |
|---|---|
| Jeux sources | Imposteur (K-Games), Hypnotorious (Pack 10) |
| Principe affiché | « Tout le monde a le même mot, sauf un joueur qui a un mot voisin. Donnez un indice, trouvez-le. » |
| Télé | Étape en cours, indices de tous les joueurs une fois envoyés, minuteur de discussion, décompte du vote |
| Téléphone | Le mot secret (ou l’absence de mot pour un joueur « Mister White » à partir de 6 joueurs), champ d’indice en un mot, bouton de vote nominatif |
| Déroulé et minutage | Explication 15 s. Mot secret 10 s. Premier tour d’indices (saisie simultanée) 20 s. Discussion 30 s. Second tour d’indices 20 s. Discussion 45 s. Vote 15 s. Révélation 15 s. Résultats 15 s. Total : 15 + 10 + 20 + 30 + 20 + 45 + 15 + 15 + 15 = **185 s (3 min 05)** |
| Joueurs | Minimum 4 (3 citoyens, 1 imposteur), maximum 8. De 6 à 8 joueurs, on ajoute le rôle sans mot. À 4, un seul tour d’indices pour garder du suspense |
| Classement | Citoyen qui vote pour l’imposteur : +2. Imposteur non désigné : +4. Rôle sans mot qui devine le mot : +3. Départage : nombre de votes justes, puis nombre de votes reçus (moins c’est mieux), puis tirage |
| Interactions | Lecture des indices, accusations, défense : la discussion orale est tout le jeu |
| Contenu | Paires de mots proches : 60 pour le 31 (estimation, une par partie). Se renouvelle fortement |
| Dépendances | Saisie de texte courte, attribution de rôles secrets. Aucune API |
| Effort | **M** : rôles, vote, deux tours d’indices |
| Risques | Paire de mots trop éloignée ou trop proche ; joueur silencieux qu’on accuse par défaut ; indices tapés qui trahissent par leur lenteur (laisser envoyer tous ensemble) |

Développé sous le nom Passager clandestin, voir `docs/superpowers/specs/2026-12-19-passager-clandestin-design.md`.

## Fiche S2 · Où sommes-nous ? (clin d’œil à Spyfall)

| Champ | Contenu |
|---|---|
| Jeux sources | Spyfall (K-Games) |
| Principe affiché | « Tout le monde connaît le lieu, sauf l’espion. Posez-vous des questions à voix haute. » |
| Télé | Minuteur, nom du joueur qui interroge et du joueur interrogé (tirage visible), liste des lieux possibles |
| Téléphone | Lieu et rôle, ou « Espion » avec la liste de tous les lieux ; bouton d’accusation, bouton « je sais où on est » pour l’espion |
| Déroulé et minutage | Explication 15 s. Distribution 10 s. Questions 120 s. Vote 20 s. Révélation 15 s. Résultats 15 s. Total : 15 + 10 + 120 + 20 + 15 + 15 = **195 s (3 min 15)** |
| Joueurs | Minimum 4, maximum 8 |
| Classement | Espion trouvé : +2 à chaque accusateur juste. Espion non démasqué : +4. Espion qui devine le lieu : +4. Départage : bons votes, puis tirage |
| Interactions | Interrogatoire croisé, bluff de l’espion ; la télé distribue la parole pour éviter que le jeu ne se fige |
| Contenu | 20 lieux avec 6 rôles chacun (estimation) |
| Dépendances | Aucune API |
| Effort | **M** |
| Risques | Spyfall est un jeu de société existant : renommer et réécrire les lieux ; partie qui s’éteint si les questions sont timides |

## Fiche S3 · Le faussaire (clin d’œil à Fakin’ It)

| Champ | Contenu |
|---|---|
| Jeux sources | Fakin’ It (Pack 3), Fakin’ It XL (jeu seul), Fakin’ It All Night Long (Naughty Pack) |
| Principe affiché | « Tous reçoivent la même consigne, sauf le faussaire. Montrez-la sans que le faussaire se repère. » |
| Télé | Catégorie de la manche, décompte, puis le vote |
| Téléphone | Consigne (par exemple « montre avec tes doigts ton niveau de faim ») ou « tu n’as pas la consigne » pour le faussaire |
| Déroulé et minutage | Explication 15 s. Trois manches : consigne 10 s, geste en même temps 5 s, vote 12 s, révélation 8 s, soit 35 s. Résultats 15 s. Total : 15 + 3 × 35 + 15 = **135 s (2 min 15)** |
| Joueurs | Minimum 4, maximum 8 |
| Classement | Vote juste : +2. Faussaire non désigné : +3. Départage : nombre de votes justes, puis tirage |
| Interactions | Les joueurs se regardent dans la pièce, c’est un jeu de visages ; la télé est presque inutile, ce qui convient |
| Contenu | 40 consignes à geste simultané (estimation). Les versions adultes de la source restent hors du lot de départ |
| Dépendances | Aucune |
| Effort | **S** |
| Risques | Consignes qui obligent à des gestes difficiles à voir à 8 dans un salon ; joueur à mobilité réduite : prévoir des consignes à réponse orale |

## Fiche S4 · Le sosie (clin d’œil à L’infiltré)

| Champ | Contenu |
|---|---|
| Jeux sources | L’infiltré (K-Games) |
| Principe affiché | « Le mot secret est connu du maître et de l’infiltré. Les autres le devinent par questions. » |
| Télé | Minuteur, historique « oui / non / je ne sais pas » des questions, décompte du vote final |
| Téléphone | Maître : le mot et trois boutons de réponse. Infiltré : le mot. Citoyens : rien. Vote final nominatif |
| Déroulé et minutage | Explication 15 s. Distribution 10 s. Questions 120 s. Vote 30 s. Révélation 15 s. Résultats 15 s. Total **205 s (3 min 25)** |
| Joueurs | Minimum 4 (source : 4 à 8), maximum 8 |
| Classement | Citoyens : +2 si le mot est trouvé, +2 pour le vote juste sur l’infiltré. Infiltré non démasqué : +4. Maître : +1 si le mot est trouvé. Départage : points d’infiltration, puis tirage |
| Interactions | Questions orales, soupçon sur celui qui oriente trop |
| Contenu | 80 mots à deviner |
| Dépendances | Aucune |
| Effort | **M**, plus un équilibrage de points à tester |
| Risques | Le maître est un rôle passif qui s’ennuie ; chevauchement avec S1 |

## Fiche S5 · Aliens à bord (clin d’œil à Loup-Garou et à Push the Button)

| Champ | Contenu |
|---|---|
| Jeux sources | Push the Button (Pack 6), Werewolf (Plato), Conspiracy (Plato) |
| Principe affiché | « Un ou deux aliens se cachent parmi les humains. Une nuit, un débat, un vote. » |
| Télé | Phase nuit/jour, débat minuté, résultat du vote |
| Téléphone | Rôle secret ; la nuit, choix de la victime (aliens) ou de la personne à vérifier (rôle de vigie) |
| Déroulé et minutage | Explication 15 s. Rôles 10 s. Nuit 20 s. Débat 60 s. Vote 15 s. Révélation 15 s. Résultats 15 s. Total : **150 s (2 min 30)**, une seule manche |
| Joueurs | Minimum 5, maximum 8 (Werewolf annonce 7 ou 9, Conspiracy 6) |
| Classement | Camp gagnant : +3, vote juste : +1, survivant à la fin : +1. Départage : points puis tirage. Un éliminé en nuit reste spectateur 60 s et vote quand même |
| Interactions | Débat libre, accusations |
| Contenu | Aucun renouvellement par le contenu, uniquement par les rôles tirés |
| Dépendances | Aucune |
| Effort | **L** : plusieurs rôles à équilibrer |
| Risques | Un joueur éliminé s’ennuie (d’où une seule manche et un vote maintenu) ; ressemble à S1 |
