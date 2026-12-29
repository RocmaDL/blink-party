# Grand quiz : vérification des questions écrites

Relecture une à une des questions écrites (Task 8) : réponse juste et unique, leurres vraiment faux, fait stable, niveau honnête, longueurs ≤ 140 / ≤ 40. Chaque section liste ce qui a été corrigé ou remplacé, et pourquoi.

## Lots A et B

Catégories relues : Culture générale, Histoire, Géographie, Sciences, Nature et animaux, Langue française, Cinéma et séries, Musique, Sport (360 questions). Géographie, Langue française, Musique et Sport : aucune correction nécessaire.

### Corrections

| Catégorie | Question | Changement | Pourquoi |
|---|---|---|---|
| Nature | Plante carnivore (dionée) | Énoncé réécrit : « … capture ses proies en refermant brusquement ses feuilles comme une mâchoire ? » | Le rossolis enroule aussi ses feuilles sur ses proies : l’ancien énoncé avait deux réponses défendables. Le piège à mâchoire rapide n’est que la dionée. |
| Sciences | Zéro absolu | Leurre « −459,67 °C » remplacé par « −200 °C » | −459,67 est la valeur du zéro absolu en °F : un joueur qui le reconnaît pouvait le croire juste. |
| Culture générale | Monnaie de la France depuis 2002 | « utilisée » devient « en circulation » | L’euro est la monnaie de compte dès 1999 ; c’est sa mise en circulation qui date de 2002. |
| Cinéma et séries | Série « Sherlock » | « à notre époque » devient « au XXIe siècle » | Formule datée, qui vieillit mal. |

### Niveaux revus

| Catégorie | Question | Avant | Après |
|---|---|---|---|
| Histoire | Bataille de Marignan (1515) | difficile | facile |
| Culture générale | Monnaie de l’Inde (roupie) | difficile | moyen |
| Sciences | Os le plus long (fémur) | difficile | moyen |
| Culture générale | Auteur du « Petit Prince » | moyen | (remplacée, voir plus bas) |

### Questions remplacées ou ajoutées

| Catégorie | Retirée | Ajoutée | Pourquoi |
|---|---|---|---|
| Culture générale | « Qui a écrit Le Petit Prince ? » | « Combien de côtés compte un hexagone ? » (facile, 6) | Doublon de fond avec Art et littérature (même question). |
| Culture générale | « Dans quel musée est exposée La Joconde ? » | « Quelle couleur obtient-on en mélangeant du bleu et du jaune ? » (facile, le vert) | Doublon de fond avec Art et littérature. |
| Culture générale | « Combien d’anneaux compte le symbole des Jeux olympiques ? » | « Combien de cartes compte un jeu de tarot ? » (difficile, 78) | Doublon de fond avec Sport (anneaux du drapeau olympique) ; la question ajoutée remplace le difficile perdu par la roupie. |
| Histoire | (aucune) | « Quel traité a partagé l’empire carolingien en 843 ? » (difficile, traité de Verdun) | Remplace le difficile perdu par Marignan. |
| Sciences | (aucune) | « Quel est le métal le plus abondant dans la croûte terrestre ? » (difficile, l’aluminium) | Remplace le difficile perdu par le fémur. Le fer est deuxième, donc le leurre est faux sans ambiguïté. |

Comptes après correction : Culture générale 15/15/10, Histoire 16/15/10, Sciences 15/16/10, les autres inchangées (15/15/10).

### Test

`grand-quiz-ecrites.test.ts` : la recherche de doublons est maintenant globale, sur toutes les catégories (`Object.values(ECRITES).flat()`), et « aujourd’hui » et « récemment » rejoignent les mots datés. Ce test ne voit que les doublons d’énoncé : les doublons de fond (même question formulée autrement) ont été trouvés à la main.

### Points relus et gardés

- La peau, plus grand organe : réponse standard des manuels, gardée.
- Séquoia, record de hauteur : vrai (Hyperion, séquoia à feuilles d’if).
- Gestation de l’éléphante, environ 22 mois ; estomac de la vache, 4 compartiments ; albatros hurleur, plus grande envergure : vrais.
- Clovis baptisé à Reims : la date est discutée, le lieu ne l’est pas.
- Pompéi et le Vésuve : Herculanum aurait aussi été juste, mais il n’est pas parmi les leurres.
- Hertz, pancréas et adagio restent en difficile : c’est discutable, mais défendable.

## Lot C et base libre

Relu une à une : Jeux vidéo, Art et littérature, Cuisine, Marques (160 questions). 7 questions touchées (4 corrigées, 3 remplacées) ; chaque catégorie garde 15/15/10.

### Corrections et remplacements

| Catégorie | Avant | Après | Pourquoi |
|---|---|---|---|
| Jeux vidéo | « Quel studio suédois a créé Minecraft ? » | « … développe Minecraft ? » | Markus Persson a lancé le jeu seul, avant la fondation de Mojang : « développe » est exact. |
| Jeux vidéo | « Quel ingénieur soviétique a inventé Tetris… » | « Quel informaticien soviétique… » | Pajitnov était chercheur en informatique, pas ingénieur. |
| Art et littérature | Van Gogh « s’est tranché une partie de l’oreille » | « Quel peintre néerlandais a peint La Nuit étoilée ? » (mêmes leurres) | Une thèse minoritaire attribue la blessure à Gauguin : remplacé par un fait indiscutable. |
| Art et littérature | Fontaine (1917), Marcel Duchamp | « Qui a peint Le Jardin des délices ? » Jérôme Bosch (leurres Bruegel l’Ancien, Memling, van Eyck) | Même raison que l’oreille : une thèse minoritaire attribue l’urinoir à Elsa von Freytag-Loringhoven. |
| Cuisine | « Quel légume donne sa couleur rouge au bortsch ? », leurres chou rouge, tomate, radis | « Quelle racine donne sa couleur rouge au bortsch ? », leurres radis, navet, panais | La tomate entre souvent dans le bortsch et y ajoute du rouge, et le chou rouge colore aussi : ces deux leurres pouvaient se défendre. |
| Cuisine | Brunoise « en tout petits dés de 1 à 2 mm » | « en tout petits dés réguliers » | La taille varie selon les sources (1 à 3 mm) ; les leurres (julienne, chiffonnade, émincé) ne sont pas des dés, donc la question reste discriminante. |
| Marques | « Quel groupe allemand possède Audi, Porsche et Škoda ? » | « Quel ingénieur a conçu la Coccinelle de Volkswagen ? » Ferdinand Porsche (leurres Daimler, Benz, Horch) | La possession d’une marque change (Porsche AG est cotée depuis 2022) : on remplace par un fait historique. |

### Questions signalées et gardées

- **Docteur Eggman et le leurre Docteur Wily** : l’énoncé dit « ennemi juré de Sonic » ; Wily est l’ennemi de Mega Man. La question est donc discriminante, gardée.
- **Perrault (1697) et le leurre Madame d’Aulnoy** : elle a publié des contes en 1697, dont une variante de Cendrillon (« Finette Cendron »), mais ni « Cendrillon » sous ce titre ni « Le Petit Chaperon rouge ». Gardée.
- **Première génération Pokémon (151, leurre 150)** : le chiffre officiel compte Mew, soit 151. Gardée.
- **Marques** : aucune question sur un dirigeant ou un rachat récent. « Originaire de » porte sur le pays d’origine (Volvo, IKEA), qui reste vrai même si le propriétaire a changé.

### Base libre : aucune retenue

Ce qui a été vérifié (29/12/2026) :
- **OpenQuizzDB** (https://www.openquizzdb.org/, https://www.openquizzdb.org/faq.php) : le site se dit « fournisseur de contenu libre » et « gratuit », mais aucune page ne nomme de licence (ni Creative Commons, ni conditions écrites de réutilisation). Licence floue, donc rien n’est repris.
- **laculturegenerale.com** (https://www.laculturegenerale.com/open-questions/) : aucune licence indiquée ; le contenu est éditorial, donc tous droits réservés par défaut.
- Recherche web « base de questions quiz français CC0 / CC BY-SA » : aucun dépôt français trouvé sous licence claire. Les résultats étaient des sites commerciaux (letudiant.fr, digischool.fr, ahaslides.com, jotform.com) ou un jeu de données Hugging Face sans licence visible.

Aucune question externe ajoutée ; `CREDITS.md` n’a pas été modifié.
