# Grand quiz : un quiz de culture générale à catégories

Date : 29 décembre 2026. Demandé par Titouan. Inspiration : le mode « Drapeaux » d’un site de quiz en duel, testé le 29/12. On reprend
ses mécaniques (quatre réponses, points de vitesse, difficulté qui monte), jamais son nom, ses textes ni son apparence : le jeu a le
style Blink Party (`DESIGN.md`).

## Intention

Titouan veut un vrai quiz général, rapide et accessible à tous, où la culture et la vitesse comptent. Au départ, c’était deux idées :
« reconnaître des drapeaux sur trois niveaux » et « un pays allumé sur une carte, lequel est-ce ? ». Elles deviennent des catégories
d’un même jeu, à côté de l’histoire, des maths, de la géographie, etc.

## Ce que voit la tablée

- **Télé** : la question (un texte, un drapeau, un pays allumé sur une carte, un calcul, ou un nom de pays avec quatre drapeaux), sa
  catégorie, le temps en chiffres, qui a déjà répondu (sans dire quoi). Puis la révélation : la bonne réponse, qui l’avait,
  les points de chacun, le plus rapide marqué.
- **Téléphone** : les quatre réponses en gros boutons (texte ou drapeau), la sienne reste marquée, puis juste ou faux avec ses points.
- **Fin** : classement. Le tableau question par question a quitté la télé le 30 décembre 2026, avec la refonte de l’interface : trop
  de chiffres pour un écran de fin. La vue l’envoie toujours (`tableau`).

## Décisions de Titouan

- Un seul mini-jeu avec des catégories (approche 1 ci-dessous).
- **Quatre réponses** au choix sur le téléphone (pas de saisie).
- **Catégorie tirée au hasard à chaque question**.
- **15 s par question**, exception à la règle des 60 s (le temps est le jeu, comme l’extrait du Blind test), déclarée dans
  `delaisCourts`. La question se ferme dès que tous les présents ont répondu.
- **10 questions** par partie (`declaration.manches = 10`).
- **Points** : bonne réponse = 100, plus un bonus de rapidité jusqu’à 50 ; mauvaise réponse ou pas de réponse = 0. (Sa demande
  d’origine : le plus rapide gagne un peu plus, le plus lent un peu moins, faux ou rien = 0.)
- **Difficulté qui monte** sur trois niveaux : facile, moyen, difficile.
- Les catégories : celles de la liste ci-dessous, « un vrai quiz général ».
- **Pays** : les 193 membres de l’ONU, plus Vatican, Palestine, Kosovo et Taïwan. Pas de territoires (Groenland, Porto Rico,
  Polynésie…). Un pays dont la capitale prête à débat (Bolivie, Afrique du Sud, Israël, Palestine…) n’apparaît pas dans les
  questions « Capitales », mais reste pour les drapeaux et la carte.
- **Contenu écrit livré en entier dès la première version** : environ 40 questions par catégorie écrite (≈ 15 faciles, 15 moyennes,
  10 difficiles), soit environ 500, rédigées puis vérifiées.
- Les questions écrites viennent d’agents (rédaction puis vérification) **et** d’une base libre si on en trouve une dont la licence
  est claire.

## Catégories

Générées à partir de données (questions en nombre presque illimité) :

| Catégorie | Question | Réponses |
| --- | --- | --- |
| Drapeaux (sens 1) | Un drapeau : « À quel pays est ce drapeau ? » | 4 noms de pays |
| Drapeaux (sens 2) | « Quel est le drapeau du Sénégal ? » | 4 drapeaux |
| Capitales | « Quelle est la capitale de l’Australie ? » (et parfois l’inverse) | 4 villes (ou 4 pays) |
| Carte | Un pays allumé sur une carte du monde : « Quel est ce pays ? » | 4 noms de pays |
| Maths | Un calcul de tête | 4 nombres |

Écrites (fichiers de questions) : Culture générale, Histoire, Géographie, Sciences, Nature et animaux, Langue française, Cinéma et
séries, Musique, Sport, Jeux vidéo, Art et littérature, Cuisine, Marques.

Dans un tirage, « Drapeaux » compte comme une catégorie (sens 1 ou 2 au hasard).

## Approches considérées

1. **Un mini-jeu « Grand quiz » et un dossier de catégories** (choisie). Chaque catégorie est un fichier : un générateur pour les
   catégories de données, une liste de questions pour les autres. Ajouter une catégorie ou des questions = un fichier.
2. Un mini-jeu par catégorie : incompatible avec une catégorie au hasard à chaque question, et autant de jeux à maintenir.
3. Questions en base de données avec une page d’administration : beaucoup plus de travail ; le projet garde son contenu dans des
   fichiers.

## Règle détaillée

- **Déroulé d’une question** : annonce de la catégorie et du niveau (environ 2 s), question ouverte 15 s (fermée plus tôt si tous les
  présents ont répondu), révélation (environ 5 s). Le compte à rebours de la barre est visible tout du long : le temps est le jeu.
- **Une seule réponse** par joueur et par question, définitive.
- **Bonus de rapidité** : proportionnel au temps restant au moment de la réponse, de 50 (réponse immédiate) à 0 (à la fin des 15 s),
  arrondi à l’entier. Le temps est celui du serveur (`ctx.horloge`) à la réception du message.
- **Niveaux** : questions 1 à 3 faciles, 4 à 7 moyennes, 8 à 10 difficiles (`avancementManche`).
- **Tirage des catégories** : uniforme parmi les catégories qui ont une question du niveau voulu, jamais la même deux fois de suite,
  jamais la même question deux fois dans une partie.
- **Classement** : au total des points (bonus de rapidité compris). (Choix du rédacteur.)
- **Dernière question** : elle ne compte pas double, pour garder le barème lisible. (Choix du rédacteur.)
- **Départage** (`regleDepartage`) : le plus de bonnes réponses, puis le temps total de réponse le plus court (une question sans
  réponse compte pour 15 s), puis le tirage au sort de `ctx.classer`.
- **Entraînement** (`ctx.entrainement`) : une seule question facile, sans points, en moins de 90 s.
- **Anti-triche** : la vue du téléphone ne contient jamais la bonne réponse avant la révélation ; l’ordre des quatre réponses est mélangé
  par `ctx.alea`. Le web n’importe aucune liste de questions.
- **Bot** : répond juste avec une probabilité qui baisse avec le niveau (de l’ordre de 85 %, 60 %, 35 %), après un délai au hasard dans
  la fenêtre ; sinon une des trois mauvaises réponses. Il doit respecter les critères obligatoires des bots (`docs/mini-jeux/normes.md`).

## Contenu

### Catégories générées

- **Données des pays** : code ISO, nom français, capitale française, continent, et le code de `world-atlas` pour la carte. `world-atlas`
  (contours issus de Natural Earth) et `d3-geo` sont déjà installés dans `apps/web` (la Balade mystère s’en sert). Les noms des pays de
  la Balade (`apps/web/src/mini-jeux/balade-mystere/noms-pays.ts`) peuvent servir de point de départ.
- **Drapeaux** : SVG de la bibliothèque `flag-icons` (licence MIT), copiés dans `apps/web/public/mini-jeux/grand-quiz/drapeaux/` ou
  ajoutés en dépendance ; le serveur n’envoie que le code ISO.
- **Niveaux** : facile = pays très connus (liste tenue à la main) avec des leurres d’autres continents ; moyen = tous les pays, leurres
  du même continent ; difficile = leurres qui se ressemblent (groupes de drapeaux voisins tenus à la main : Tchad, Roumanie, Andorre,
  Moldavie ; Indonésie, Monaco, Pologne ; Venezuela, Colombie, Équateur…).
- **Leurres introuvables** : si le niveau ne fournit pas trois leurres valables (petit continent, groupe de drapeaux trop court), on
  élargit d’un cran (même continent → continents voisins → monde), jamais au point de donner la réponse ; une question qui n’a pas trois
  leurres crédibles n’est pas posée. (Choix du rédacteur.)
- **Carte** : seulement les pays assez grands pour se voir sur la carte affichée ; les micro-États en sont exclus.
- **Maths** : facile = addition ou soustraction à deux chiffres ; moyen = tables, multiplication à deux chiffres par un, pourcentages
  simples ; difficile = deux opérations, carrés, pourcentages moins ronds. Leurres proches de la bonne valeur (erreurs typiques).

### Catégories écrites

- Environ 40 questions par catégorie et par jeu de niveaux (de l’ordre de 15 faciles, 15 moyennes, 10 difficiles), soit environ 500.
- Chaque question : énoncé, bonne réponse, trois leurres plausibles, niveau, et éventuellement la source d’une base libre.
- Écrites par des agents, puis relues par un autre agent qui vérifie chaque réponse et écarte l’ambigu et le daté (« le record actuel »,
  « l’actuel président »). Titouan peut tout relire et compléter : un fichier par catégorie.
- **Marques** : en texte seulement, sans logo (marques déposées) ni slogan recopié : origine, fondateur, produit phare, année.
- **Base libre** : seulement avec une licence claire et compatible (CC0, CC BY, CC BY-SA) ; la source et la licence sont notées dans un
  fichier de crédits. Sans base de ce genre, on s’en passe.

## Contraintes

- Contrat des mini-jeux v1 : `apps/server/src/mini-jeux/CLAUDE.md`, `docs/mini-jeux/normes.md`. Squelette par
  `npm run nouveau-mini-jeu`, `BandeauTour` sur chaque téléphone, composants de la bibliothèque, vues ≤ 16 Ko, textes français
  typographiés (espace insécable avant « : ; ! ? »).
- Le mini-jeu ne lit aucun fichier : les questions sont des modules TypeScript importés par le module serveur.
- Vitrine (`DESIGN.md` §10) : fiches des nouveaux assets (drapeaux, carte) et un scénario `/apercu` pour chaque écran nouveau.
- Pas de nouvelle réplique de voix inventée ; le jeu reste jouable sans voix.
- Tout se lance dans Docker sur le Mac de Titouan (jamais npm sur l’hôte).

## Buts, non-buts, anti-buts

- **Buts** : rythme vif, tout le monde peut jouer, la vitesse compte, beaucoup de variété ; ajouter des questions doit être facile.
- **Non-buts** (pour l’instant) : saisie libre des réponses, catégories choisies ou votées, page d’administration, questions en
  base de données, images autres que drapeaux et carte.
- **Anti-buts** : une question fausse ou ambiguë (une seule suffit à gâcher la confiance) ; un jeu qui ressemble au site d’origine ;
  des leurres absurdes qui donnent la réponse ; la bonne réponse visible dans le réseau du téléphone.

## Laissé au constructeur

- Le nom affiché (proposition : « Grand quiz ») et l’id (`grand-quiz`), à faire valider par Titouan.
- La mise en page exacte des écrans, avec les composants existants (`Choix` variante `reponses` ou `vignettes`, `Colonnes`,
  `ListeJoueurs`, `Minuteur`, `Classement`, `CadreMedia`).
- Le dessin de la carte (réutiliser la projection de la Balade si elle s’y prête), la structure des fichiers de données.
