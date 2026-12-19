# Plan — Lobby du téléphone : tout sur un écran, moins de texte, retirer un joueur (19 décembre)

**Statut au 19 décembre : livré, avec les écarts suivants : (1) la pastille entière est le bouton de retrait : la croix est un pictogramme de 16 px dans une carte de 64 px, et non une cible de 48 × 48 px sur une pastille de 32 px ; (2) l’appui sur l’en-tête n’ouvre plus le profil : « Changer mon profil » est dans le menu du bandeau (lot `2026-12-19-quitter-et-embarquement.md`) ; (3) une pastille « + Inviter » s’ajoute à la fin de la grille ; (4) la mise en page suit ensuite le système commun du lot `2026-12-19-telephone-en-jeu.md`. Le message `bot:retirer` reste accepté, comme prévu.**

## Pourquoi

Rocma a testé le lobby sur son téléphone, côté Capitaine :

1. **Il faut faire défiler.** Le bouton « Lancer la partie » sort de l’écran.
2. **Trop de texte**, avec trois couples étiquette et phrase d’explication : « Durée de la partie », « 2 tours, fin vers 12 h 07 », « Esprit de la partie », « Avec rattrapage : les derniers sont aidés », « Il faut 3 participants au moins (1 de plus) », « Le Capitaine lance la partie quand tout le monde est là ».
3. **On ne peut pas retirer un joueur.** Par exemple quand quelqu’un a rejoint deux fois (« Rocma » et « Rocma 2 »), ou quand un téléphone est parti. Aujourd’hui, seul « Retirer un bot » existe, et il retire le dernier bot ajouté.

On ne touche pas aux mini-jeux.

## Décisions

### Retirer un joueur
- **Seul le Capitaine** peut retirer un joueur, **seulement pendant le lobby** (y compris après un retour au lobby depuis le podium), et jamais lui-même.
- **Une humaine ou un humain** : un appui sur la croix de sa pastille ouvre une confirmation, « Retirer <pseudo> de la partie ? », avec les boutons « Retirer » et « Annuler ». **Un bot** est retiré sans confirmation, car on le remet en un geste.
- **Le joueur retiré** voit un écran simple : « Le Capitaine t’a retiré de la partie », avec un bouton « Rejoindre à nouveau ». Son profil (pseudo, astre, couleur) est conservé. Son téléphone **ne se reconnecte pas tout seul**. Il peut revenir en appuyant sur le bouton : c’est voulu, pour qu’une erreur du Capitaine se rattrape en un geste.
- **La télé** n’a rien de spécial à faire : le joueur disparaît de l’état, et le quai fait partir son pion (lot A du plan `2026-12-19-lobby-tele-quai.md`).
- Le bouton « Retirer un bot » disparaît, puisqu’on retire chaque bot depuis sa pastille. Le message `bot:retirer` reste accepté par le serveur, pour la compatibilité.
- Pendant la partie, retirer un joueur reste hors périmètre aujourd’hui : les absents sont déjà écartés au lancement, et un joueur déconnecté reste « en orbite ».

### Principe : aéré, hiérarchisé, sans défilement (deuxième retour de Rocma)

Rocma trouve les écrans du téléphone trop chargés et mal hiérarchisés. **Nulle part sur le téléphone** on ne doit faire défiler, et tout doit rester aéré. On obtient donc la place **en retirant ou en repliant des éléments, jamais en serrant les espaces ni en rapetissant les textes**.

Chaque écran a trois niveaux, et rien d’autre :
1. **Une seule chose principale**, nettement plus grande que le reste : l’action à faire (dans la moitié basse) ou l’information à retenir.
2. **Le contexte** : un titre court, ou une ligne, en haut.
3. **Le secondaire** : petit et discret (`--c-brume`), voire replié derrière un appui.

### Écran du lobby, côté Capitaine
De haut en bas :
1. **En-tête** existant (pion, pseudo, casquette). Un appui sur l’en-tête ouvre le profil : le bouton « Changer mon profil » disparaît.
2. **« À bord · 2 sur 8 »**, une seule ligne (contexte).
3. **La grille des joueurs**, sur deux colonnes : pastilles pion 32 px et pseudo, une croix de retrait sur chaque pastille sauf la sienne (cible tactile de 48 × 48 px), la mention « bot » sur les bots. Elle se termine par une pastille « + Bot » tant qu’il reste de la place.
4. **Les réglages, repliés** sur une seule ligne qu’on touche : « 60 min · Fête », suivie d’un chevron. Elle ouvre une feuille, une boîte de dialogue qui monte du bas, avec :
   - les trois segments « 30 min · 60 min · 90 min » et la ligne « 2 tours · fin vers 12 h 07 » ;
   - les deux segments « Fête / avec rattrapage » et « Compétition / sans rattrapage », chacun avec ce sous-titre court dans le bouton ;
   - un bouton « OK ».

   Plus d’étiquette « Durée de la partie », « Esprit de la partie », ni de phrase d’explication.
5. **Le bouton principal** (niveau 1), en bas : « Lancer la partie », ou, s’il manque des joueurs, désactivé avec le texte « Encore 1 joueur » ou « Encore 2 joueurs » (pluriel exact). La phrase « Il faut 3 participants au moins… » disparaît.

### Écran du lobby, côté joueur
L’en-tête, son pion de 120 px (niveau 1), « À bord · 2 sur 8 », la grille des joueurs sans croix, puis une seule ligne discrète en bas : « <pseudo du Capitaine> lance la partie ». L’en-tête ouvre le profil.

### Tenir sur un écran
Aucun défilement vertical pendant le lobby, côté Capitaine **avec 8 joueurs** comme côté joueur, aux tailles 360 × 640, 375 × 667, 390 × 844 et 412 × 915. Utiliser `100dvh`. S’il manque de la place, replier ou retirer un élément de niveau 3 ; ne jamais resserrer jusqu’à l’étouffement. Les minimums de `DESIGN.md` restent : texte courant 17 px (15 px au plus petit), cibles de 48 × 48 px avec 8 px d’écart, bouton principal de 64 px de haut. Les actions restent dans la moitié basse autant que possible ; le premier quart ne contient que l’en-tête et la ligne « À bord ».

## Contrat

- `packages/shared/src/protocole.ts` : nouveau message client `"joueur:retirer": { joueurId: IdJoueur }` (Capitaine, lobby seulement), et une constante partagée pour le code de fermeture du joueur retiré (choisir un code libre, `4001` sert déjà à « Reconnecté depuis un autre onglet »).
- Serveur : `Partie.retirerJoueur(capitaineId, joueurId)`, sur le modèle de `retirerBot`, avec `exigerCapitaine` et `exigerLobby`. Refus explicites (`ErreurJeu`) quand le Capitaine se vise lui-même ou que l’identifiant est inconnu. Les réglages du lobby sont recalculés, puis l’état est signalé et persisté. `PartieRoom` ferme la connexion du joueur retiré avec le nouveau code.
- Téléphone (`apps/web/src/lib/salle.ts`) : sur ce code de fermeture, pas de reconnexion automatique, mais un statut « retiré » qui affiche l’écran du joueur retiré. « Rejoindre à nouveau » relance la connexion normale.

## Vérification

1. Serveur : tests Vitest (Capitaine seul, lobby seul, pas soi-même, identifiant inconnu, bot, humain, réglages recalculés, connexion fermée avec le bon code) ; `npm run test --workspace` du serveur, et le typecheck.
2. Web : `npm run typecheck --workspace @blink/web`, `npm run lint --workspace @blink/web`, `npm run test --workspace @blink/web`.
3. Nouveau scénario de bout en bout `tests/e2e/scenarios/retirer-joueur.mjs` : le Capitaine retire un joueur humain et un bot ; le téléphone retiré affiche son écran et ne revient pas tout seul ; la télé ne le compte plus ; il revient avec « Rejoindre à nouveau ». Plus les scénarios existants `rechargement-tele` et `reconnexion-telephone`.
4. Captures Playwright du lobby, côté Capitaine avec 8 joueurs (bots compris) et côté joueur, aux quatre tailles ci-dessus, avec la vérification `document.scrollingElement.scrollHeight <= window.innerHeight`. Regarder chaque capture.
