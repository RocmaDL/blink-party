# Normes de qualité d’un mini-jeu

Un mini-jeu se livre quand cette commande répond « Livrable », et pas avant :

```bash
npm run verifier-mini-jeu -- <id>            # tout, avec les captures d’écran
npm run verifier-mini-jeu -- <id> --rapide   # pendant l’écriture : les essais, sans navigateur
npm run verifier-mini-jeu -- --tous          # chaque jeu du registre
```

Elle donne pour chaque critère ci-dessous « ok », « ÉCHEC » avec la cause et la correction, ou « À FAIRE » quand une personne doit juger. Les règles de dessin (couleurs, polices, mouvement) sont dans `DESIGN.md` ; le contrat technique, dans [le guide du développeur](README.md).

## Le bot

Un bot joue à la place d’un ami absent. **C’est l’auteur du mini-jeu qui écrit son comportement** : le serveur ne sait pas y jouer. Un module sans `bot` est refusé au démarrage du serveur, avec un message qui donne la forme attendue.

```ts
const bot: BotMiniJeu<VueTelephoneMonJeu, MessageMonJeu, string> = {
  // Un repère quand cette vue du téléphone demande un geste, sinon null (intro, attente, déjà répondu).
  question: (vue) => (vue.etape === "ecoute" && !vue.trouve ? `manche-${vue.manche}` : null),
  // Pour cette question : quels messages envoyer, et quand. Appelé une seule fois par repère.
  repondre: ({ vue, reponse, niveau, alea }) => [{ apresMs: alea.entier(4_000, 15_000), message: { texte: "…" } }],
};
```

| Le bot reçoit | Contenu |
| --- | --- |
| `vue` | La dernière vue de son téléphone : ce que verrait un joueur à sa place |
| `reponse` | La `bonneReponse()` du jeu, ou `undefined` (le jeu n’en a pas, ou le bot joue depuis le simulateur, à travers le réseau) |
| `niveau` | Sa force, de 0 à 1, tirée au début et gardée jusqu’à la fin du mini-jeu |
| `alea` | Son hasard, reproductible. Jamais `Math.random` |
| `maintenant`, `finJeuA` | L’heure du jeu et la fin de la phase, pour viser le bon moment |
| `joueur`, `joueurs` | Lui-même et les autres : pseudo, astre, couleur |

- **Il renvoie** une liste de `{ apresMs, message }`. Le message a exactement la forme de celui d’un téléphone : un texte, un nombre, un choix, une position… Il passe par le même schéma `messages`. Le délai part de l’apparition de la question.
- **Il a le droit** de se servir de `reponse` pour simuler un joueur : trouver parfois, se tromper de peu, sécher (liste vide).
- **Il n’a pas le droit** de trouver à chaque fois, ni de connaître les choix des autres : ils ne lui sont pas donnés.
- **Il a l’air d’un joueur** : délais étalés sur plusieurs secondes, erreurs crédibles (une autre ville, un titre voisin, pas un point en pleine mer), des bots forts et des bots faibles.

La commande joue 200 parties simulées pour le mesurer. Un bot qui lève une exception se tait jusqu’à la fin du mini-jeu ; la partie continue.

Trois jeux montrent trois façons de faire : `compte-juste.ts` (un nombre au hasard, la réponse n’aide pas), `blind-test.ts` (trouve parfois le titre ou l’artiste, avec des fautes), `balade-mystere.ts` (vise une ville plus ou moins proche).

## Le déroulement

- **Peu de manches.** `declaration.manches` fixe la longueur ; le jeu s’arrête de lui-même après la dernière. Aucune durée minimale (Rocma, 28/12/2026).
- **60 s au moins par action**, et la manche s’arrête dès que tout le monde a répondu. Le compte à rebours n’apparaît que dans les 10 dernières secondes. Un jeu où le temps EST le jeu (une mèche, un extrait, un bocal, un dessin) l’écrit dans `delaisCourts`.
- **Un entraînement** la première fois, après le film : `ctx.entrainement`, une manche facile, moins de 90 s, rien n’y compte.
- **À qui c’est de jouer** se lit à tout moment. Sur chaque téléphone, avec `BandeauTour`. Sur la télé, avec `Colline` quand tout le monde joue (qui a fini) et `BandeauTour`, ou le pion du joueur en grand, quand un joueur joue seul.
- **La voix** passe par `direVoix(id)`, depuis la télé, avec les textes de `outils/voix/repliques.json`. Le jeu se comprend sans elle.

## Les critères

La liste vient de `scripts/mini-jeu/criteres.json`, la seule source : la modifier là, puis lancer `node scripts/mini-jeu/normes.mjs`. « Tests » : essais du serveur, lancés aussi par `npm run test -w @blink/server`. « Navigateur » : les vrais écrans dans un Chromium sans fenêtre et sans son, télé de 1920 × 1080 à 3 et 10 joueurs, iPhone SE et Android de 360 px. « Œil » : une personne, qui écrit son constat dans la fiche.

<!-- criteres-debut (tableau écrit par node scripts/mini-jeu/normes.mjs) -->

### Contrat

| Critère | Règle | Vérifié par | Comment |
| --- | --- | --- | --- |
| **Module accepté à l’enregistrement**<br>`module-complet` | Déclaration valide, `bot` écrit, `messages` décrit. Sinon le serveur refuse de démarrer. | Tests | `verifierModule`, au démarrage du serveur et dans les tests. |
| **Conforme au contrat**<br>`contrat` | Le jeu va au bout de 3 à 10 joueurs, avec des départs et des retours à chaque moment, des messages hostiles et une exception dans un minuteur ; même graine, même partie. | Tests | Banc de conformité, par le vrai moteur. |
| **Règles de DESIGN.md dans le code**<br>`design` | Jetons de couleur et de police, composants de la bibliothèque, mouvement en `transform` (ou `translate`, `scale`, `rotate`) et `opacity`. | Tests | Lecture du code web du jeu (`design.ts`). |
| **Types et lint**<br>`types` | Aucune erreur de TypeScript ni d’ESLint. | Commande | `tsc` sur le serveur et le web, `eslint` sur le dossier du jeu. |
| **Registre des composants à jour**<br>`bibliotheque` | Le registre dit quels composants le jeu utilise. | Commande | `npm run composants -- --verifier`. |
| **Plus rien du squelette**<br>`squelette-rempli` | Aucun « TODO » dans les fichiers du jeu. | Commande | Recherche dans les fichiers du jeu. |

### Bot

| Critère | Règle | Vérifié par | Comment |
| --- | --- | --- | --- |
| **Des délais et des messages de joueur**<br>`bots-gestes` | Un bot attend au moins 1 s après la question, n’envoie que des messages acceptés, joue dans au moins 95 % des parties, et moins de 20 % des bots répondent dans les mêmes 50 ms. | Tests | 200 parties simulées. |
| **Ni imbattable, ni inutile**<br>`bots-credibles` | Un joueur parfait gagne au moins 90 % des parties (jeu sans bonne réponse, bluff ou dilemme, raison écrite dans `sansBonneReponse` : qui lit la table gagne au moins 1,5 fois sa part et bat un joueur au hasard dans 55 % des duels) ; un joueur muet finit dernier au moins 90 % des fois ; contre un joueur moyen, un bot passe devant dans 10 % à 90 % des cas ; aucune place ne gagne moins de la moitié ni plus du double de sa part. | Tests | 200 parties simulées contre un joueur parfait, un moyen et un muet. |

### Jeu

| Critère | Règle | Vérifié par | Comment |
| --- | --- | --- | --- |
| **Règle en une phrase**<br>`regle-une-phrase` | Une seule phrase, 110 caractères au plus ; le rappel, 80 au plus. | Tests | Longueur et ponctuation de la déclaration. |
| **Réponse à chaque appui**<br>`retour-immediat` | Tout message accepté change aussitôt l’écran de celui qui l’envoie. | Tests | Un joueur parfait joue une partie ; chaque envoi doit donner une nouvelle vue. |
| **Pas de temps mort**<br>`rythme` | Personne n’attend plus de 15 s sans rien pouvoir faire, même s’il répond aussitôt. | Tests | Plus longue attente d’un joueur qui répond dès qu’il le peut. |
| **Peu de manches, un vrai bout**<br>`manches` | `declaration.manches` fixe la longueur du jeu. Il s’arrête de lui-même après la dernière, même si personne ne répond : `dureeJeuSecondes` (900 s au plus) est un garde-fou qui ne le coupe jamais. | Tests | Parties simulées au minimum et au maximum de joueurs, qui répondent tous dès qu’ils le peuvent, puis qui ne répondent jamais. |
| **Soixante secondes pour jouer**<br>`temps-de-jouer` | Une action laissée au joueur dure 60 s au moins, et la manche s’arrête dès que tout le monde a répondu. Jeu où le temps est le jeu (mèche, extrait, bocal) : raison écrite dans `delaisCourts`. | Tests | Parties où personne ne répond : la question restée le moins longtemps ouverte sur un téléphone. |
| **Un entraînement qui finit seul**<br>`entrainement` | Avec `ctx.entrainement`, le jeu joue une seule manche, courte et facile, puis s’arrête de lui-même en moins de 90 s, sans rien lever. | Tests | Entraînements joués par des muets, par des joueurs qui répondent aussitôt, par des bots, et avec un joueur qui part puis revient. |
| **Une fin qui s’explique**<br>`fin-expliquee` | Si personne n’a marqué, l’écran final ne couronne personne et le dit. Quand deux joueurs ont marqué autant, et seulement là, il montre la règle de départage. | Tests | Une partie sans aucun geste, une partie à égalité, lues sur le vrai écran. |
| **Contenu renouvelé**<br>`contenu-renouvele` | Deux parties commencent par la même question dans 2 % des cas au plus, soit 50 contenus au moins. | Tests | 200 parties à graines différentes. |
| **Le secret reste secret**<br>`sans-fuite` | Ni la bonne réponse ni le choix d’un joueur ne se voient avant la fin de la question, dans les vues comme sur la télé. | Tests | On cherche `bonneReponse()` et chaque choix dans toutes les vues envoyées et sur l’écran de la télé. |
| **Peu de messages**<br>`vues-legeres` | 10 vues par seconde au plus vers un même appareil, à nombre maximal de joueurs. | Tests | Comptage sur des parties de bots. |
| **Jouable sans le son**<br>`son-coupe` | Le jeu se joue télé muette, ou déclare `audioTele` et n’est alors pas tiré. | Tests | Une partie avec `sonTele: false`. |

### Écrans

| Critère | Règle | Vérifié par | Comment |
| --- | --- | --- | --- |
| **Rien de cassé à l’écran**<br>`ecrans-justes` | Ni « undefined », ni « NaN », ni écran vide ; typographie française. | Tests | Vrais écrans React, de la première à la dernière étape. |
| **Un seul compte à rebours**<br>`un-seul-chrono` | Pendant une question, la télé montre le temps restant de la question, et lui seul, dans les dix dernières secondes (`<Minuteur discret>`). Un jeu dont l’heure de fin est secrète n’en montre aucun, et sa fiche dit pourquoi. | Tests | Comptage des minuteurs sur chaque écran de la télé ; aucun n’est accepté que si la fiche a une ligne « Sans chrono : » suivie de la raison. |
| **Arrivée en cours de jeu**<br>`arrivee-tardive` | Un joueur arrivé pendant le mini-jeu n’est pas attendu à l’écran : il jouera au suivant. | Tests | Un nouveau venu dans `etat.joueurs`, absent du mini-jeu. |
| **Texte lisible à la télé**<br>`texte-tele` | 36 px au moins, mesuré à l’écran. | Navigateur | Taille réelle de chaque texte, à 3 et à 10 joueurs. |
| **Texte lisible au téléphone**<br>`texte-telephone` | 16 px au moins, mesuré à l’écran. | Navigateur | Taille réelle de chaque texte sur iPhone SE et Android étroit. |
| **Zone sûre de la télé**<br>`zone-sure` | Aucun texte à moins de 96 px des côtés ni de 54 px du haut et du bas. À dix joueurs, les résultats tiennent sous le titre, règle de départage comprise. | Navigateur | Position de chaque texte. L’écran final est mesuré deux fois : tel que joué, puis comme si deux scores étaient égaux. |
| **Rien de coupé ni de caché**<br>`rien-coupe` | Aucun texte ni bouton coupé, recouvert ou fini par « … », même avec des pseudos de 12 caractères. | Navigateur | Rectangle visible de chaque texte et de chaque bouton. |
| **Une télé bien remplie**<br>`ecran-rempli` | Le contenu occupe au moins les deux tiers de la hauteur et de la largeur de sa zone. | Navigateur | Encombrement du contenu, à 3 et à 10 joueurs. |
| **Des boutons pour le pouce**<br>`cibles-48` | 48 × 48 px au moins, 8 px entre deux.<br>Seule exception, un clavier dessiné par le jeu (`data-clavier-maison`) : ses touches de lettre peuvent faire 36 px de large, à deux conditions : 60 px de haut au moins, et aucun trou entre deux touches, pour que l’appui aille toujours à la plus proche. | Navigateur | Taille et écart de chaque cible tactile. |
| **Rien à faire défiler pour jouer**<br>`telephone-sans-defilement` | Tout tient sur un iPhone SE avec les barres de Safari, et sur un Android de 360 × 640 px. | Navigateur | Hauteur du contenu à ces deux tailles. |
| **Utilisable clavier ouvert**<br>`clavier-ouvert` | Le champ et son bouton restent visibles quand le clavier prend 260 px. | Navigateur | Clavier simulé sous le champ actif. |
| **Animations fluides**<br>`animations-legeres` | `transform` (ou `translate`, `scale`, `rotate`) et `opacity` seulement, 40 animations à la fois au plus. | Navigateur | Animations en cours sur chaque écran. |
| **Animations réduites respectées**<br>`animations-reduites` | Rien ne bouge sans fin quand l’appareil demande moins de mouvement. | Navigateur | Parcours avec `prefers-reduced-motion`. |
| **Un repli quand Internet manque**<br>`contenu-externe` | Un son, une vidéo ou une image qui ne se charge pas ne bloque ni la manche ni la compréhension : la télé le dit et donne de quoi jouer. | Navigateur | La partie se joue réseau coupé ; un élément `data-repli` avec une phrase doit apparaître pendant la question. |
| **Console sans erreur**<br>`console-propre` | Aucune erreur dans la console du navigateur. | Navigateur | Écoute de la console pendant tout le parcours. |

### Essais

| Critère | Règle | Vérifié par | Comment |
| --- | --- | --- | --- |
| **La règle**<br>`essais-regle` | 3 essais au moins : le cas normal, le cas limite et le cas où personne ne réussit. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Le score**<br>`essais-score` | 2 essais au moins : un ordre, et un score exact affiché à la fin. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Le départage**<br>`essais-departage` | 1 essai au moins : une égalité parfaite, tranchée comme l’écrit regleDepartage. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Les messages invalides**<br>`essais-messages` | 3 essais au moins : mal formé, hors bornes, et hors moment (en double ou trop tard). | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Les bots**<br>`essais-bots` | 2 essais au moins : ce que contient leur message, et leur variété. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Les absences**<br>`essais-absences` | 2 essais au moins : un joueur part, et le dernier attendu part. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **La reconnexion**<br>`essais-reconnexion` | 2 essais au moins : revenir pendant la question, et revenir après avoir répondu. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Le nombre de joueurs**<br>`essais-bornes` | 2 essais au moins : joueursMin et joueursMax. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Le temps**<br>`essais-temps` | 2 essais au moins : personne ne joue, et la phase est raccourcie par le moteur. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Le secret**<br>`essais-secret` | 2 essais au moins : la bonne réponse, et les choix des autres. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Les écrans**<br>`essais-rendu` | 3 essais au moins : la télé en jeu, le téléphone en jeu, les résultats. | Tests | Chaque essai est rejoué sur des copies cassées du jeu : il doit échouer. |
| **Tes autres essais**<br>`essais-autres` | Les essais écrits en dehors des familles réussissent aussi. Aucun n’est ignoré (`skip`, `todo`). | Tests | Suite de tests du jeu. |

### À l’œil

| Critère | Règle | Vérifié par | Comment |
| --- | --- | --- | --- |
| **Les captures relues une par une**<br>`oeil-captures` | Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Œil | Ouvrir le dossier de captures donné par la commande. |
| **Les textes relus**<br>`oeil-textes` | Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Œil | `/slop-check`, puis lecture à voix haute. |
| **Sur une vraie télé, à 3 m**<br>`oeil-tele` | Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | Œil | Une partie sur la télé du salon, avec un spectateur. |
| **Sur un vrai iPhone et un vrai Android**<br>`oeil-telephones` | Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | Œil | Une partie sur chaque téléphone. |
| **Compris du premier coup**<br>`oeil-premiere-fois` | Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | Œil | Une partie avec un débutant, sans rien lui dire. |
| **On veut recommencer**<br>`oeil-plaisir` | Au moins un moment fait réagir la tablée ; noter lequel. | Œil | Une partie entière à trois personnes ou plus. |
| **Les bots ont l’air de joueurs**<br>`oeil-bots` | Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | Œil | Une partie seul contre trois bots, sur /dev/mini-jeu/<id> ou en vrai. |
| **Wi-Fi coupé en pleine manche**<br>`oeil-reseau` | La manche continue avec le repli, et la suivante repart au retour du réseau. | Œil | Couper le Wi-Fi de la télé pendant une question. Sans contenu externe : « Non applicable : aucun contenu externe ». |
| **Avec et sans le son**<br>`oeil-son` | Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | Œil | Une partie avec le son, une partie muette. |
| **Contenu relu**<br>`oeil-contenu` | Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Œil | Lecture de la liste entière, ou d’un échantillon dont on écrit la taille. |

<!-- criteres-fin -->

## Écrire les essais

Le fichier `apps/server/tests/mini-jeu-<id>.test.ts` appelle `verifierMiniJeu(module, { parfait, regle, score, … })`. Les critères « Contrat », « Bot », « Jeu » et « Écrans » sont ajoutés tout seuls ; l’auteur écrit les essais de sa règle, rangés par famille.

- `parfait` rend le message d’un joueur qui ne se trompe jamais. Il sert à mesurer les bots, le rythme et les fuites.
- `delaisCourts`, facultatif, dit pourquoi une action peut durer moins de 60 s dans ce jeu : le temps y est le jeu.
- `saitLaReponse`, facultatif, désigne la vue du seul joueur qui connaît la réponse par règle. `sans-fuite` ignore alors son téléphone ; la télé et tous les autres restent contrôlés, et deux téléphones au courant en même temps sont refusés. Un seul jeu s’en sert : dans « Trait pour trait », le dessinateur voit son mot, sinon il ne saurait pas quoi dessiner.
- `t.partie(nombre, options)` lance une vraie partie. Les joueurs s’appellent `j1`, `j2`… `humains: 0` les confie tous aux bots ; `entrainement: true` joue la manche d’essai ; `dureeJeuMs` raccourcit la phase ; `sonTele: false` coupe le son ; `graine` change le tirage.
- `p.envoyer("j1", message)` rend le texte du refus, ou `null`. `p.avancer(ms)`, `p.jusquaQuestion()`, `p.finDeQuestion()`, `p.deconnecter("j1")`, `p.reconnecter("j1")` et `p.finir()` font avancer la partie.
- `p.vue("tele")`, `p.vues`, `p.messages`, `p.classement`, `p.reponse()` et `await p.ecran("tele")` disent ce qui s’est passé.

**Un essai doit pouvoir échouer.** Chaque famille est rejouée sur des copies du jeu cassées exprès : classement à l’envers, départage ignoré, joueur absent attendu, réponse glissée dans une vue, écran vide. Une famille dont aucun essai ne voit la casse est refusée, quel que soit leur nombre.

## Changer une norme

Ne jamais assouplir une borne pour faire passer un jeu. Une borne vient d’une mesure ou d’une raison écrite, à côté de sa valeur (`apps/server/tests/conformite/mesures.ts`, `scripts/mini-jeu/mesures-page.js`). Un défaut vu en partie et qui peut toucher d’autres jeux devient un critère : une ligne dans `criteres.json`, et son contrôle dans `tests/conformite/verifier.ts` ou `scripts/mini-jeu/`. Une nouvelle mesure d’écran se prouve sur une page volontairement ratée, dans `scripts/mini-jeu-ecrans.test.mjs`.

Deux exceptions, acceptées par Rocma le 22/12/2026 : les lettres d’un clavier maison (`cibles-48`) et les jeux sans bonne réponse (`bots-credibles`). Toute autre exception se demande avant, avec sa raison.
