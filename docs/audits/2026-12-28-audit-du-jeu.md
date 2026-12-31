# Audit de Blink Party, 28 décembre 2026

Trois audits à la suite : le jeu entier, puis la soirée vue par un adulte qui joue de temps en temps, puis la même soirée vue par un jeune habitué aux jeux rapides. Rien n’a été modifié dans le jeu.

## Le verdict

Le jeu est beau et tient bien techniquement, à un défaut près : la reprise après une coupure. Son vrai point faible est l’attente. Dans tes deux parties du 27 décembre, chaque joueur a lancé le dé une fois toutes les 8 à 9 minutes, et n’a presque jamais acheté de Blink : 4 achats en 18 manches, pour trois joueurs.

Cinq choses à traiter avant le 31, dans cet ordre :

1. **La reprise après une coupure.** Elle a annulé le dernier mini-jeu d’une vraie partie hier soir.
2. **L’accueil d’un débutant.** Le but du jeu n’est vraiment expliqué qu’après 18 à 27 minutes, et il y a beaucoup à lire.
3. **Ça va sauter à huit joueurs.** Jusqu’à 84 secondes d’affilée sans rien à faire au téléphone.
4. **L’écran de pari.** Neuf choix à comprendre, et le dé peut partir au bout de 5 secondes.
5. **Le Blind test.** Une de ses quatre listes contient 49 chansons de Noël sur 100.

## Ce que j’ai fait, et ce que ça vaut

| Source | Ce qu’elle prouve | Sa limite |
|---|---|---|
| Journaux de deux vraies parties du 27 décembre | Durées, achats, paris, objets, coupure | Trois joueurs à chaque fois, dont un bot dans la partie de 11 manches |
| Les 8 mini-jeux joués en entier à trois, 4 d’entre eux à huit | Temps sans action, écrans, erreurs | Joueurs simulés, vitesse ×4 |
| Une partie simulée sur le plateau (2 manches complètes) | Écrans du plateau et attentes | Mini-jeux sautés, pas de podium atteint |
| Lecture des règles, du code et du contenu | Règles réelles, listes, délais | Pas de lecture ligne à ligne de tout le code |
| Lint, types et 2 125 tests | Pas de régression connue | Les essais complets de bout en bout du dépôt n’ont pas été relancés |

Les deux audits d’expérience sont **mes lectures à partir de ces mesures**. Aucun adulte ni aucun jeune n’a été observé. Ils disent où regarder pendant la partie de test, ils ne la remplacent pas.

---

# 1. Audit global

## Ce qui marche, à ne pas toucher

- **Solidité.** Lint et types sans erreur, 2 125 tests au vert, aucune erreur de navigateur pendant les mini-jeux ni sur le plateau.
- **La télé.** Le plateau est clair sur les captures, à confirmer à 3 m : +4 et −2 écrits sur les cases, nombre de pas restants au-dessus du pion, nom du joueur et de son action en bas.
- **Le téléphone pendant son tour.** Un sujet par écran, de gros boutons, deux routes nommées A et B.
- **La reprise des données.** Après la coupure du PC, la partie est revenue sans perdre une pièce.
- **L’humour.** Les phrases de la Roulette à tartes et de Tout pour ma pomme sont drôles et courtes.

![Le plateau à la télé](images/plateau-tele.jpg)

## Accessible à quelqu’un qui découvre ?

**Pas encore tout seul.** Rocma a dû expliquer pendant les vraies parties, et c’est la meilleure preuve disponible. Les mesures montrent pourquoi.

- **Le but arrive tard.** L’accueil le cite en une phrase. L’explication complète (« Le Blink s’achète en passant dessus… ») n’est apparue que 27 minutes après le premier tour dans une partie, 18 dans l’autre. Sept règles secondaires sont passées avant, dont la navette, les paris et la Citerne.
- **Deux textes en même temps.** À l’accueil, la télé affiche 46 mots pendant que le téléphone en affiche 37 autres, sur le même sujet mais avec d’autres phrases. On ne sait pas où regarder.
- **Beaucoup de lecture ensuite.** 16 explications et 251 mots dans une partie, 13 et 208 mots dans l’autre. Chacune reste 6 à 9 secondes, souvent pendant que les gens parlent.
- **Rien n’est dit à voix haute.** Qui rate une phrase n’en revoit ensuite qu’un rappel plus court.

Chaque texte pris seul est court et clair. C’est leur nombre, et leur ordre, qui posent problème.

## Le rythme de la soirée

| | Partie de 11 manches (2 humains, 1 bot) | Partie de 7 manches (3 humains) |
|---|---|---|
| Temps en mini-jeu | 69 min | 38 min |
| Temps sur le plateau | 22 min | 14 min |
| Temps médian entre deux lancers d’un même joueur | 8,2 à 8,5 min | 8,9 à 9,1 min |
| Blinks achetés | 2 | 2 |
| Blinks donnés à la fin (Blinks filants) | 2 | 2 |
| Pièces non dépensées à la fin | 58, 84 et 62 | 67, 56 et 59 |

Blink Party est donc une suite de mini-jeux reliés par un plateau, avec environ trois quarts du temps en mini-jeu. C’est un choix valable. Il a deux conséquences :

- **On perd le fil du plateau.** Après 5 min 30 à 7 min 20 de mini-jeu, il faut se rappeler où on allait et pourquoi.
- **À huit, l’écart grandit.** Un tour humain dure environ 37 secondes. Huit tours font près de 5 minutes de plateau par manche, contre 1 min 10 à 2 min 40 mesurées à trois. C’est un calcul, pas une mesure : aucune partie à huit personnes n’a encore eu lieu.

## Le plateau, les règles, l’économie

**L’argent dort.** Chaque joueur finit avec 56 à 84 pièces en main. Le premier Blink coûte 20 pièces, le deuxième 40. Ce n’est pas le prix qui bloque, c’est la distance : avec 3,64 au dé en moyenne et onze lancers, on parcourt une quarantaine de cases sur un plateau qui en compte 78.

**On gagne peu de Blinks en jouant.** Dans chaque vraie partie, la moitié des Blinks du podium vient des Blinks filants, distribués à la fin. Les 300 à 900 parties de bots mesurées par le projet vont dans le même sens : en 90 minutes à huit, 56 % des joueurs n’ont aucun Blink avant ce bonus, et encore 20 % après. Le bonus change le vainqueur dans 22 à 34 % des parties selon la durée et le nombre de joueurs, pour une limite fixée à une sur trois. Le souci n’est donc pas le bonus, c’est la rareté des achats avant lui.

**Beaucoup de règles pour peu de tours.** 10 objets, 14 événements chaos, 11 événements de plateau, 5 attractions, le Tournesol, la Citerne, les Pousses, les navettes, les duels, les paris. Les deux vraies parties ont affiché 16 et 13 explications, alors que chacun n’y a lancé le dé que 7 à 11 fois.

**Le Grand arrosage tombe trop tard.** Il a été annoncé au tour 4 et appliqué 9 min 30 plus tard, après un mini-jeu entier. Chacun avait un seul lancer pour quitter la zone. Les trois joueurs y étaient encore et ont tous perdu 5 pièces. La règle garantit une sortie possible, mais personne ne l’a prise.

**Les objets offensifs servent peu.** Dans la partie de 11 manches, aucun des 10 objets utilisés ne visait un joueur. Dans celle de 7 manches, entre trois humains, 4 sur 9.

## Les huit mini-jeux

La colonne « sans action » donne la part du temps de jeu où le téléphone ne propose rien à faire. Ce n’est pas forcément de l’ennui : à Compte juste, on observe la télé, et c’est le jeu.

| Mini-jeu | On y fait quoi | Durée | Sans action, à trois | À huit | Avis |
|---|---|---|---|---|---|
| Trait pour trait | Dessiner, faire deviner | 6 min 28 | 15 % | 17 à 19 % | Le plus solide. Tout le monde agit presque tout le temps. |
| Blind test | Reconnaître un titre | 5 min 27 | 25 % | non mesuré | Très bon rythme, contenu à corriger. |
| Mème pas peur | Écrire une légende, voter | 5 min 37 | 37 % | 45 % | Tient à huit. Dépend de l’inspiration du groupe. |
| Tout pour ma pomme | Promettre, puis partager ou trahir | 5 min 41 | 43 % | non mesuré | Idéal pour parler fort. Le hasard y pèse lourd. |
| Balade ministère | Situer une vidéo sur la carte | 5 min 33 | 45 % | non mesuré | Calme et accessible. Dépend de YouTube. |
| Roulette à tartes | Choisir une cible, bluffer | 5 min 01 | 54 % | 50 % | Drôle à regarder. Éliminé tôt, on attend. |
| Compte juste | Observer, compter | 5 min 14 | 68 à 87 % | non mesuré | Peu d’action, mais l’attention est prise. |
| Ça va sauter | Trouver un mot avant la bombe | 5 min 54 | 70 % | **86 à 92 %** | À revoir à partir de six joueurs. |

**Ça va sauter** : à huit, chacun a eu le clavier 26 à 48 secondes sur près de 6 minutes. Mes joueurs simulés trouvent moins de mots qu’un humain, donc la vraie proportion sera un peu meilleure. Le problème de fond reste : un seul joueur agit à la fois.

**Blind test** : la partie tire deux listes sur quatre.

- « Top 100 monde » a été relevé le 21 décembre : 49 titres sur 100 sont des chansons de Noël.
- « Top 100 France » est très concentré : 17 titres de Bouss, 10 de Jul, 9 de Ninho.
- Une partie sur six tombe sur les deux listes récentes, une sur six sur les deux listes anciennes. Dans les deux cas, une génération entière est hors jeu.

**Tout pour ma pomme** : la télé affiche « 0 main vise le coffre », qui se lit « O main ». À remplacer par « Aucune main ne vise le coffre » ([tele.tsx:95](../../apps/web/src/mini-jeux/tout-pour-ma-pomme/tele.tsx)).

**Les fiches qualité** des huit jeux ont leurs critères humains encore vides : vraie télé à 3 m, vrais téléphones, compris du premier coup, plaisir. C’est la partie de test qui doit les remplir.

## La solidité

**Reprise après coupure : le défaut le plus grave trouvé.** Hier à 20 h 08, le PC s’est coupé. À 20 h 15, la partie est repartie dès le retour du *premier* joueur. À 20 h 16, le mini-jeu a constaté qu’il manquait du monde et s’est annulé : « Trop de joueurs ont quitté ». Tous les mini-jeux exigent trois présents, donc une partie à trois n’a aucune marge ([partie.ts:359](../../apps/server/src/moteur/partie.ts), [mini-jeu-moteur.ts:283](../../apps/server/src/moteur/mini-jeu-moteur.ts)).

**Dépendances à Internet.** Une panne le 31 toucherait trois jeux sur huit. Le Blind test a besoin des extraits d’Apple. La Balade a besoin de YouTube, avec un repli sur des indices écrits. Mème pas peur prend ses modèles sur Imgflip, avec des images de secours.

**Capitaine.** Le premier téléphone qui *ouvre* la page de profil devient Capitaine, même si quelqu’un d’autre termine son profil avant. Le rôle se transmet ensuite. Gênant, pas bloquant.

## Les documents qui se contredisent

- Le PRD et les user stories disent que la partie ne se met jamais en pause. La pause existe, et elle a servi hier.
- Les documents donnent 12 s pour la Station et les attractions. Le jeu applique 18 s et 16 s.
- Le PRD annonce « aucun jeu nerveux ». Le Blind test et Ça va sauter récompensent la vitesse.

---

# 2. L’adulte qui joue de temps en temps

**Le profil.** Connaît les jeux de société et Mario Party de nom. Lit les consignes, prend son temps, n’aime pas se sentir en retard devant les autres. Dans mes essais, ce profil répond en 5 secondes.

## Sa soirée, moment par moment

| Moment | Ce qui se passe | Ressenti probable |
|---|---|---|
| Rejoindre | Un QR code, un prénom, un pion | Facile |
| Les règles | 5 phrases à la télé, 3 au téléphone, visite du plateau | Rassurant, mais trop court pour tout retenir |
| Premier tour | Un gros bouton « Lancer », puis deux routes A et B | Bien guidé |
| Le dé d’un autre | Neuf boutons, une mise, une série, 5 secondes minimum | **Perdu, laisse passer** |
| La carte | Une dizaine d’icônes, légende visible seulement après agrandissement | Regarde sa jauge, ignore le reste |
| La Station | Nom et prix des objets, l’effet s’affiche au toucher | Correct, avec 18 s pour choisir |
| Les mini-jeux | Une consigne d’une phrase, environ 15 s d’introduction | Bon, sauf quand il faut taper vite |
| La fin | Des Blinks tombent pour des raisons découvertes sur le moment | Surprise, pas toujours comprise |

![Pari, choix de route, Station et carte au téléphone](images/telephones.jpg)

## Ce qui l’accroche

- Le téléphone dit toujours à qui est le tour et combien de joueurs passent avant.
- La jauge vers le prochain Blink donne un but clair.
- Trait pour trait, la Balade et Tout pour ma pomme se jouent sans réflexes. Ils font parler le groupe.

## Ce qui le décroche

1. **Les paris.** L’écran compte 35 à 45 mots. La règle de lecture du jeu lui-même (2 s, plus 0,35 s par mot) demanderait environ 14 secondes, et le dé peut partir après 5. Dans la partie de 11 manches, l’un des deux humains n’a jamais parié.
2. **Trop de mots à soi.** Blink, Blink filant, clin d’œil, Citerne, Pousse, Tournesol, navette, Crépuscule. Chacun est joli, l’ensemble se mélange.
3. **Le clavier sous pression.** À Ça va sauter, c’est chercher un mot, le taper et être regardé, tout ça à la fois. C’est le jeu qui risque le plus de le mettre mal à l’aise.
4. **Un Blind test tout récent.** Avec les deux listes du moment, il ne reconnaît presque rien pendant cinq minutes.

## Mon pronostic

Il passe une bonne soirée si quelqu’un connaît déjà le jeu dans la pièce, comme pendant les parties du 27. Sans personne pour expliquer, il joue aux mini-jeux avec plaisir et subit le plateau.

**Ce qui l’aiderait le plus :** un écran de pari à trois boutons (« 1, 2, 3 », « 4, 5, 6 », « Je passe ») et les autres choix derrière « Plus ».

---

# 3. Le jeune habitué aux jeux rapides

**Le profil.** Joue tous les jours, comprend une interface d’un coup d’œil, ne lit pas les règles, sort son téléphone dès que ça ralentit. Dans mes essais, ce profil répond en 0,8 seconde.

## Sa soirée, moment par moment

| Moment | Ce qui se passe | Ressenti probable |
|---|---|---|
| Rejoindre | Quelques secondes | Parfait |
| Règles et visite | 90 secondes avant le premier tour dans mon essai, et seul le Capitaine peut passer | **Déjà long** |
| Son tour | Un appui, une route, terminé | Trop court |
| Le dé des autres | Un pari, réglé en 1 à 2 secondes | Bien, c’est fait pour lui |
| Le reste du plateau | « Regarde la télé » | **Prend une autre application** |
| Les mini-jeux | Dessin, musique, trahison, vannes | Le meilleur du jeu |
| Éliminé | Regarde les autres finir | Décroche |

Sur les deux manches simulées, son téléphone n’avait rien d’utile à proposer 90 % du temps, avec une attente de 51 secondes au plus long. L’essai sautait les mini-jeux : ce chiffre décrit le plateau, pas la soirée.

## Ce qui l’accroche

- Les paris, avec leur série à tenir et le « Tout miser ».
- Les coups bas : Main baladeuse, Peau de banane, voler un Blink.
- Le plateau 3D, animé et coloré comme un jeu console.
- Mème pas peur, Tout pour ma pomme et la Roulette à tartes, faits pour se moquer des copains.

## Ce qui le décroche

1. **L’attente entre deux lancers.** 8 à 9 minutes, c’est le plus gros risque pour ce profil.
2. **Ça va sauter à huit.** Le jeu le plus nerveux sur le papier est celui où il agit le moins.
3. **L’élimination.** À la Roulette, le premier éliminé sort dans la première moitié 55 % du temps à trois, 44 % à huit (parties de bots du projet).
4. **Peu de moyens de rattraper quelqu’un.** Un mini-jeu paie seulement le rang (15, 9 et 4 pièces à trois). Gagner de très peu ou écraser tout le monde rapporte pareil.
5. **Une fin qui peut tout renverser.** Une partie sur quatre à une sur trois change de vainqueur au moment des Blinks filants. Le total reste raisonnable, mais celui qui perd sa première place à la dernière minute s’en souviendra.

## Mon pronostic

Il adore cinq mini-jeux sur huit, et passe une partie du plateau sur son téléphone personnel. S’il est éliminé deux fois tôt dans la même soirée, il décroche.

**Ce qui l’aiderait le plus :** toujours avoir quelque chose à toucher. Parier sur le prochain éliminé, envoyer une réaction à la télé, gêner les survivants.

---

# 4. Là où les deux se rejoignent

| Sujet | L’adulte | Le jeune | Ce que j’en conclus |
|---|---|---|---|
| Les paris | Trop chargé, trop vite | Son moment préféré du plateau | Simplifier l’entrée, garder le reste derrière « Plus » |
| Ça va sauter | Stressant | Trop d’attente | Premier mini-jeu à revoir |
| Le Blind test | Perdu sur le récent | Perdu sur l’ancien | Toujours tirer une liste récente et une ancienne |
| Les règles | Trop courtes pour tout retenir | Trop longues à regarder | Garder l’accueil court, expliquer au moment utile |
| Les Blinks filants | Ne sait pas d’où ils viennent | Peut trouver ça injuste | Ils se consultent déjà au téléphone, derrière un bouton. Les montrer une fois à la télé à mi-partie |

# 5. Que faire, et quand

## Avant le 31 : petit et sûr

| Quoi | Pour qui | Risque |
|---|---|---|
| Expliquer le Blink dès le premier tour, avant la navette, les paris et les duels | Tous | Faible |
| Pendant les règles, laisser les téléphones sur « Regarde la télé » | Tous | Faible |
| Faire dire à voix haute les règles d’accueil et la consigne des 8 mini-jeux | Tous | Moyen : la direction artistique avait écarté la voix off pour le 31 |
| Après une coupure, attendre tous les humains, ou l’accord du Capitaine | Tous | Faible, à tester en coupant le serveur |
| Retirer les chansons de Noël et limiter chaque artiste à 3 titres | Tous | Faible |
| Tirer toujours une liste récente et une liste ancienne | Tous | Faible |
| Réduire l’écran de pari à trois boutons, plus « Plus » | L’adulte | Moyen, c’est un écran très utilisé |
| Corriger « 0 main vise le coffre » | Tous | Aucun |
| Écarter Ça va sauter du tirage à partir de six joueurs (seuil à ajuster : je n’ai mesuré qu’à trois et à huit) | Le jeune | Faible |

## À vérifier pendant la partie de test

- Les paris sont-ils utilisés par tout le monde, ou par les mêmes ?
- Qui sort une autre application, et à quel moment ?
- Le texte se lit-il à 3 m de la vraie télé ?
- À six ou plus, combien de temps dure une manche entière ?

## Après le 31 : les vrais choix de jeu

- **La durée des mini-jeux.** Le PRD impose 5 minutes au moins. Descendre vers 3 ou 4 minutes rapprocherait les lancers de dé plus que tout autre réglage.
- **La rareté des Blinks.** Le projet a déjà constaté que le frein est la distance, pas l’argent. Faire avancer plus vite, ou rapprocher le Blink, compterait plus que baisser le prix.
- **L’élimination.** Donner un rôle à ceux qui sont sortis.
