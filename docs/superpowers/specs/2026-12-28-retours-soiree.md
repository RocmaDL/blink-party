# Retours de soirée du 28/12/2026 : règles et contrat du chantier

Source : le message de Rocma du 28/12/2026. Ce fichier fait foi pour tous ceux qui codent ce chantier. En cas de conflit avec
un document plus ancien (DESIGN.md §pauses, normes « 5 minutes minimum », « pas de voix off »), c’est lui qui l’emporte.

## 0. Règles de travail (tout le monde)

- **Mémoire et disque comptés** (13 Go de RAM, 6 Go libres, moins de 10 Go de disque). Toute commande lourde (vitest complet, `tsc`,
  `next build`, `next dev`, Playwright, Godot, Blender, ffmpeg) passe par le verrou commun :
  `bash outils/lourd.sh <commande…>` (une seule à la fois sur la machine, attend son tour, refuse sous 1,2 Go de RAM libre).
  Un test ciblé (`npx vitest run tests/xxx.test.ts`) aussi. Pas de `npm run test` complet pendant l’écriture : seulement les fichiers
  touchés. Captures en JPEG, effacées après lecture. Rien de volumineux dans le dépôt.
- Ne modifier que les fichiers de son lot. Besoin d’un changement ailleurs : le dire dans le compte rendu, ne pas le faire.
- Pas de commit, pas de push, pas de conteneur touché, aucun processus arrêté sauf les siens. Le Chrome du port 9333 est à Rocma.
- Aucun son pendant les essais (`--mute-audio`). Ne rien télécharger d’Internet sans l’avoir fait valider (dire quoi, d’où, quelle taille).
- Français soigné : accents, ’ typographique, espace insécable (U+00A0) avant « : ; ! ? ». Phrases courtes, mots de tous les jours.
- Interface : `DESIGN.md`, `apps/web/src/composants/REGISTRE.md` (réutiliser avant de créer), pas de couleur en dur.
- Un essai par règle nouvelle ; un essai devenu faux parce que la règle a changé se réécrit, il ne se supprime pas en silence.

## 1. Les délais

- **Plateau : plus aucun délai pour une décision humaine** (dé, route, boutique, halte, Blink, attraction, duel, événement à choix, objet
  gratuit, dé d’ordre, « prêts »). `phaseFinA` est `null`, aucun compte à rebours n’est montré : c’est la table qui presse.
  Un joueur déconnecté joue toujours seul après 1,5 s ; les bots jouent à leur rythme.
- **Garde-fou** : le Capitaine peut jouer à la place d’un joueur endormi. `EtatPublic.attente = { joueurs, depuis }` dit qui l’on attend.
  Message `capitaine:passer`, accepté 30 s après `depuis` ; le téléphone du Capitaine montre le bouton à ce moment-là. Il joue le choix
  par défaut (celui de l’ancien délai).
- **Mini-jeux** : une action laissée au joueur dure au moins 60 s, et la manche s’arrête dès que tout le monde a répondu. Le compte à
  rebours ne se montre que dans les 10 dernières secondes. Exceptions, où le temps EST le jeu : la mèche de « Ça va sauter », l’extrait
  du Blind test, le bocal de Compte juste, le temps de dessin. Depuis le 29/12/2026, « Balade ministère » aussi, à la demande de
  Rocma : ses indices sont retirés et le temps restant s’affiche du début à la fin.
- Les écrans d’affichage (résultats, récompenses, annonces) gardent leur durée.

## 2. Le plateau évolue

Au premier tour il n’y a que des cases +4 et +2, le Blink et la Citerne. Le reste arrive par paliers (`packages/shared/src/evolution.ts`) :

| Nouveauté (`IdNouveaute`) | Ce qui s’ouvre | Place dans la partie |
|---|---|---|
| `rouges` | cases rouges | 0,15 |
| `paris` | paris sur les dés | 0,25 |
| `navettes` | navettes | 0,30 |
| `boutique` | Stations, cases cadeau, objets, objet gratuit du gagnant | 0,45 |
| `chaos` | cases Chaos, événements du plateau | 0,60 |
| `attractions` | Serre, Lunette, Cueillette, Pie, Tournesol payant, duels | 0,75 |
| `final` | boutique au complet, Crépuscule | 0,90 |

Tour d’ouverture : `tourNouveaute(id, toursTotal)`. Une case fermée est de type visible `petite` (+2 pièces) : `typeVisible(type, ouvertes)`.
`EtatPublic.plateau.nouveautes` donne la liste ouverte. À l’annonce du tour, un événement `nouveaute` par nouveauté : la télé promène la
caméra, les cases se retournent, la voix dit une phrase. La boutique vend 3 objets à l’ouverture (`de_double`, `bouclier`,
`peau_de_banane`), 6 au palier Chaos (+ `ancre`, `main_baladeuse`, `demi_tour`), les 9 au palier final. Avant la boutique, le gagnant du
mini-jeu ne reçoit que ses pièces. Une fonction pas encore ouverte ne se voit nulle part : ni téléphone, ni télé, ni carte.

## 3. Blink

- Prix fixe, le même pour tous et affiché partout : 20, puis 30 dès qu’un Blink a été acheté dans la partie, puis 40 à partir du deuxième
  (`reglages.json` : `prix_blink_paliers: [20, 30, 40]`, `prix_blink_portee: "table"`). La durée de la partie n’y change plus rien.
- **Achat au choix** : le pion s’arrête, `actionAttendue { type: "blink" }`, réponse `repondre_blink { acheter }`. Pas les moyens : le pion
  passe sans question. Absent : il n’achète pas. Un bot achète.
- Blinks filants : toujours 3, tirés au sort.

## 4. Haltes au choix

Station, Serre, Lunette, Cueillette et Pie : avant toute animation, étape `halte`, `actionAttendue { type: "halte" }`, réponse
`repondre_halte { entrer }`. « Passer » ne coûte ni animation ni caméra : le pion repart. Le Chaos, lui, ne se refuse pas.

## 5. Astuces (`notions.ts`)

Deux fois au plus chacune dans une partie : la phrase entière, puis le rappel, puis plus rien. L’annonce d’une nouveauté compte pour la
première. Une astuce dure le temps de sa voix (`voix.json`) + 0,4 s, sinon 1 s + 0,25 s par mot, 7 s au plus.

## 6. Case Chaos

Rouge, tête de mort, sirène, écran qui tremble : on doit la craindre. Tirage à 70 % mauvais, 30 % bon, soit 60 % de mauvais à la table. Montants forts. Liste et réglages :
`reglages.json` `chaos`. Les anciens événements trop doux (`dette_effacee`, `tournee`, `aubaine_dernier`, `pot_commun` à 1 pièce) disparaissent
ou montent.
Jamais deux mauvais tirages de suite pour le même joueur. Mauvais : `braquage` (la moitié de tes pièces, 25 au plus, file dans la Citerne), `retour_depart` (retour au départ), `blink_perdu` (tu perds un Blink, il
repart sur le plateau ; rare, seulement si tu en as un, jamais au dernier), `purge` (tous les objets de toute la table disparaissent), `impot`
(tout le monde perd un quart de ses pièces, vers la Citerne), `troc_total` (tu échanges toutes tes pièces avec un joueur au hasard),
`bombe` (toi et les joueurs à 5 cases perdez 10 pièces), `boulet` (ton prochain dé est divisé par deux), `prison` (tu passes ton prochain
tour), `recul` (10 cases en arrière), `blink_senvole`.
Bons : `jackpot` (+25), `robin` (tu prends 12 pièces au premier), `rejoue` (tu rejoues tout de suite), `blink_cadeau` (un Blink gratuit ; très
rare, jamais au premier du classement), `pluie` (+10 pour tout le monde), `teleport_blink` (tu réapparais 3 cases avant le Blink),
`cadeau_mystere` (un objet).

## 7. Boutique

Pas de délai. Chaque objet a une image, un nom, une phrase (« à quoi ça sert »), un moment (« quand le jouer »). Un film présente les
objets à toute la table quand la boutique ouvre (`presentation` « objets »). La télé montre l’étal et l’objet que l’acheteur regarde.

## 8. Présentations filmées et entraînement

- `packages/shared/src/presentations.json` : `{ id: { titre, dureeMs, resume } }`, fichier `apps/web/public/presentations/<id>.mp4`. Ids : `intro`,
  `objets`, et l’id de chaque mini-jeu. Voix comprise dans le film.
- `EtatPublic.presentation` non nul : la télé joue le film, les téléphones montrent le titre, le résumé et « Passer » avec le compte des votes.
  Tous les humains connectés ont voté : on passe. Le film fini, la télé envoie `tele:presentation { id, etat: "finie" }`. Fichier absent ou
  illisible : `etat: "absente"`, la télé montre titre et résumé pendant la durée prévue.
- Mini-jeu, première fois dans la partie : film (`sousPhase: "intro"`), puis entraînement (`"entrainement"`, une manche pour de faux, sans points),
  puis le jeu. Déjà joué : 7 s de rappel dit par la voix, puis le jeu. L’entraînement se passe aussi au vote unanime.
- Module de mini-jeu : `ctx.entrainement === true` pendant l’essai ; une seule manche courte et facile, puis `signaler.jeuTermine()`.
- Message commun `passer { cle }` : `cle` = `presentation:<id>` ou `entrainement:<numero>`, ignoré s’il ne correspond pas à l’écran en cours.
- Au lancement de la partie : film `intro` (30 s), puis le dé d’ordre. Plus d’étape « prêts » ni de visite guidée : les nouveautés s’en chargent.

## 9. Voix

`packages/shared/src/voix.json` (`{ id: { texte, ms } }`), fichiers `apps/web/public/voix/<id>.ogg`. Une seule voix, celle du film 2. Tout part de la page
télé : `direVoix(id)` (`apps/web/src/lib/voix.ts`), une à la fois, la musique baisse, rien si le Capitaine a coupé le son, silence si le fichier
manque. Textes : `outils/voix/repliques.json`, qui donne aussi la liste des ids à utiliser.

## 10. Mini-jeux

Plus de durée minimale. `declaration.manches` dit le nombre de manches ; `estDerniereManche(ctx, numero)` répond. Durée maximale 15 minutes,
simple garde-fou. À tout moment, la télé et chaque téléphone disent **à qui c’est de jouer** (composant `BandeauTour`).

1. **Ça va sauter** : une vie. Premier sauté, dernier classé ; le dernier debout gagne. Montée en folie : plus la mèche est courte et plus les
   mots s’enchaînent vite, plus l’écran devient fou (tremblement, sirène, rouge, compte à rebours nucléaire, fissures, voix qui panique,
   téléphones qui vibrent), puis explosion nucléaire. Les éliminés ont un bouton « Souffler » qui fait
   trembler l’écran. À l’explosion : image figée en négatif 0,4 s, puis le souffle, tous les téléphones vibrent en rafale.
2. **Tout pour ma pomme** : tout en secret, plus de promesse. Un coffre, chacun choisit partager ou rafler, puis révélation. Un seul rafle : il prend
   tout. Plusieurs raflent : ils perdent leur mise et le coffre va à ceux qui partagent. Personne ne rafle : partage égal. Montants bas. 5 manches.
3. **Roulette à tartes** : règle inchangée, `BandeauTour`, 60 s par choix, moins long.
4. **Balade ministère** : 4 lieux au lieu d’une dizaine. L’épingle posée compte même sans verrouiller. Carte pinçable, zoomable, déplaçable, avec noms
   des pays en français, villes (plus on zoome, plus il y en a), relief léger, grands axes de transport.
5. **Blind test** : une réponse libre qui reconnaît titre, artiste, ou les deux, avec des cases « Titre » et « Artiste » qui se cochent. La catégorie change à
   chaque extrait. Que des morceaux archi connus, vérifiés. Nouveaux thèmes : films, dessins animés, animés, séries, émissions, où l’on devine l’œuvre.
   Indices avec étiquettes (« Titre : 3 mots, commence par… », « Artiste : … », « Année », « Genre »). 12 extraits.
6. **Mème pas peur** : 120 s pour écrire, 60 s pour voter, mème affiché plus longtemps ; à la fin de chaque manche, tous les mèmes ensemble et un coup de
   cœur par joueur. 2 manches.
7. **Trait pour trait** : plus de thème ni de catégorie du mot. Chacun dessine une fois.
8. **Compte juste** : 5 manches, 60 s pour répondre.

## 11. Paris

Ouverts au palier `paris`. Un onglet « Paris » reste sur le téléphone pendant tout le parcours, sauf pendant son propre tour : les prochains dés de la manche et de
la suivante y sont listés dans l’ordre. On parie d’avance sur chacun ; on peut enchaîner 2 à 4 paris en **combiné** (tous justes, sinon
rien ; les gains se multiplient, mise de 10 au plus, 80 pièces gagnées au plus). La mise est retirée quand on parie et rendue si l’on annule ou si le dé n’a pas lieu. Voir `paris.ts`.

## 12. Téléphone

Une demande d’action couvre l’écran : couleur du joueur, la question en titre (« À toi ! » seulement pour mon tour, le dé d’ordre et le duel), un gros bouton, vibration et son. Textes de 16 px au moins,
boutons de 56 px, contraste AA. La carte du parcours se pince, se déplace, et chaque case se touche pour dire ce qu’elle fait, qui est dessus et à combien
de pas. Pas de fonction fermée visible.

## 13. Souvenirs

Dessins de Trait pour trait et mèmes de Mème pas peur : `ResultatMiniJeu.souvenirs`, enregistrés en base (`Souvenir`). Au podium, QR code vers
`/souvenirs/<jeton>` : la page montre et télécharge chaque image. Les images des mèmes sont gardées par le serveur.
