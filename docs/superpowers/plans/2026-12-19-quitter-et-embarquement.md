# Plan — Quitter la partie, et « à bord » seulement après « Embarquer » (19 décembre)

**Statut au 19 décembre : livré, avec les écarts suivants : (1) le bouton plein écran n’apparaît dans la barre que dans le lobby ; (2) en partie, la confirmation de départ ajoute « Un bot jouera à ta place. » ; (3) la solution de repli (joueur marqué parti) n’a pas été nécessaire : le joueur devient bien un bot ; (4) le Capitaine suit la règle du premier arrivé parmi les humains, avec un délai de grâce de 60 s et le retour du rôle ; (5) le départ volontaire a son propre code de fermeture, 4003 (4002 pour le retrait).**

## Pourquoi

Retours de Rocma après un essai :

1. **Un joueur doit pouvoir quitter la partie**, grâce à un petit menu tout en haut à droite, dans le bandeau de couleur du téléphone.
2. **Un bug** : une personne apparaît dans le lobby, avec son pion sur la télé, dès qu’elle scanne le QR code, avant d’avoir appuyé sur « Embarquer ». Elle ne doit être à bord, et visible, qu’après « Embarquer ».
3. **Un bug** : après avoir ajouté un bot puis rejoint la partie, le pion affiché n’avait pas l’astre choisi dans le profil. Cause probable : le serveur crée le joueur dès la connexion avec un astre par défaut, le pion de la télé naît à ce moment-là, et il n’est jamais remis à jour quand le profil change. Le point 2 supprime la naissance trop tôt. La mise à jour du pion côté Godot, quand un joueur change de profil dans le lobby, est traitée à part dans le lot du quai.

On ne touche pas aux mini-jeux.

## Décisions

### « À bord » seulement après « Embarquer »
- Un joueur dont le profil n’est pas validé (`profilValide == false`) **n’existe pas pour les autres**. Il n’apparaît ni sur la télé (quai, ligne d’état, liste accessible, repli), ni dans les listes et compteurs des autres téléphones (« À bord · N sur 8 »). Il ne compte pas non plus dans le calcul des tours et de l’heure de fin, ni dans le minimum de joueurs.
- **Il ne bloque pas le lancement.** Aujourd’hui, `lancer` refuse la partie avec « Certains joueurs n’ont pas encore choisi leur profil ». Désormais, le lancement l’écarte comme un absent : il pourra rejoindre en retard, selon la règle existante (jusqu’au tour 3).
- **Mise en œuvre recommandée** : filtrer côté serveur, à un seul endroit. La vue publique (`apps/server/src/moteur/vues.ts`) ne liste que les joueurs validés, et les calculs du lobby (réglages, minimum, lancement) ne comptent que ceux-là. Le téléphone du joueur en train de choisir son profil continue de fonctionner avec sa vue privée (`EtatPrive`, `profilPropose`, `astresPris`) : vérifier chaque usage de `moi` (`etat.joueurs.find(…)` dans `EcranTelephone.tsx`), qui vaudra `null` pendant le profil.
- **Les astres et couleurs pris** pendant le choix du profil restent ceux des joueurs validés. L’unicité reste vérifiée par le serveur au moment d’« Embarquer », comme aujourd’hui.

### Quitter la partie
- **Le menu** : un bouton rond de 48 × 48 px, tout à droite du bandeau de couleur (`Entete`), avec une icône de menu en SVG (trois points, trait `--c-nuit`, jamais d’émoji) et `aria-label` « Menu ». Il ouvre un petit menu accessible (`role="menu"`, fermeture par Échap ou par un appui à côté), qui contient :
  - « Changer mon profil », pendant le lobby seulement ;
  - « Quitter la partie ».

  Le profil s’ouvre donc depuis le menu : si l’appui sur l’en-tête ouvre encore le profil (lot précédent), le retirer, pour garder un seul chemin. Le bouton de menu ne doit jamais chevaucher la casquette ou le pseudo.
- **Confirmation** : « Quitter la partie ? », avec les boutons « Quitter » et « Annuler ». « Annuler » reçoit le focus.
- **Dans le lobby** : le joueur est retiré de la partie, avec le même mécanisme que le retrait par le Capitaine (lot `2026-12-19-lobby-telephone.md`), mais à son initiative. Son téléphone affiche « Tu as quitté la partie », avec le bouton « Rejoindre à nouveau », qui garde son profil. Pas de reconnexion automatique.
- **Pendant la partie** : **un bot prend sa place**. Son pion, ses pièces, ses Blinks, ses objets, sa position et son rang sont conservés, pour que la partie continue sans attendre ni perdre l’équilibre. Il garde son pseudo, avec la mention « bot » partout où les bots en ont une. Son téléphone affiche « Tu as quitté la partie. Un bot joue à ta place. », sans bouton pour revenir. Si changer le joueur en bot se révèle trop risqué dans le moteur, solution de repli : le joueur est marqué parti et le serveur joue aussitôt l’action par défaut à son tour, sans attendre la fin du chrono. Dans ce cas, expliquer le choix.
- **Si le Capitaine quitte** : le rôle passe au joueur humain présent qui est arrivé le plus tôt. S’il ne reste aucun humain, le premier humain qui embarque devient Capitaine (vérifier que c’est déjà le cas, sinon le faire).
- **Sur la télé** : rien de spécial. Dans le lobby, le joueur disparaît de l’état et le quai fait partir son pion. En partie, sa carte affiche la mention « bot ».

### Inviter quelqu’un (demande de Rocma)
Pendant le lobby, tant que les joueurs attendent, chacun peut inviter quelqu’un, Capitaine comme joueur.

- **Où** : une pastille « + Inviter » à la fin de la grille des joueurs, à côté de « + Bot » chez le Capitaine, de la même taille que les autres pastilles. Le menu du bandeau propose aussi « Inviter quelqu’un » pendant le lobby.
- **Le lien** : `${location.origin}/j/${code}`, l’adresse que le téléphone utilise déjà. Le texte partagé est : « Rejoins ma partie de Blink Party ! Code FFHA, sur le même Wi-Fi que la télé : <lien> ». Aucune autre donnée.
- **Si `navigator.share` existe**, on l’appelle avec ce titre, ce texte et ce lien. Attention : l’API de partage, comme le presse-papiers, n’existe que dans un contexte sécurisé (HTTPS ou localhost). Sur le réseau local en HTTP, cas normal d’une soirée, elle est absente.
- **Sinon**, une feuille « Inviter quelqu’un » s’ouvre depuis le bas, avec :
  - le QR code du lien, d’au moins 220 px, noir sur blanc avec sa marge de 4 modules, pour une personne à côté de soi ;
  - l’adresse et le code en grand ;
  - trois boutons :
    - « WhatsApp » (`https://wa.me/?text=<texte encodé>`) ;
    - « SMS » (`sms:?&body=<texte encodé>`) ;
    - « Copier le lien », qui passe par `navigator.clipboard` s’il existe, sinon par la méthode de repli d’un champ texte et de `document.execCommand("copy")`, avec le message « Lien copié » ;
  - une ligne discrète : « Il faut être sur le même Wi-Fi que la télé. » ;
  - « Fermer ».

  Feuille accessible : focus piégé, Échap pour fermer, focus rendu à la pastille. Aucun défilement, même ouverte en 360 × 640.
- Une fonction pure, par exemple `apps/web/src/lib/invitation.ts`, construit le lien et le texte, et des tests la vérifient (encodage, code, lien).

### Un Capitaine stable (bug signalé par Rocma)
Rocma a vu le rôle de Capitaine changer de main après un rechargement de page. La règle actuelle (`verifierCapitaine` dans `partie.ts` : « s’il part, le rôle passe au joueur connecté depuis le plus longtemps, et lui reste ») fait basculer le rôle **dès la moindre déconnexion**. Le rôle ne revient jamais, puisque `connecteDepuis` repart de zéro à la reconnexion. En soirée, cela arrive tout le temps, sans aucune modification de code : écran en veille, passage par une autre application, raté du Wi-Fi, rechargement.

Nouvelle règle :
- **Le Capitaine est le premier arrivé (`arriveeSeq`) parmi les humains encore dans la partie** (ni retirés, ni partis volontairement).
- **Délai de grâce de 60 s** : un Capitaine déconnecté depuis moins de 60 s reste Capitaine, et le rôle ne bouge pas. Pendant ce temps, les actions réservées au Capitaine attendent son retour.
- **Au-delà de 60 s**, le rôle passe au premier arrivé parmi les humains connectés, pour ne pas bloquer la partie.
- **Dès que le Capitaine d’origine revient**, le rôle lui revient, avec le message « <pseudo> redevient Capitaine ».
- **Départ volontaire** (« Quitter la partie ») : passation immédiate au suivant, sans retour.
- La partie entièrement déconnectée continue comme aujourd’hui : le rôle sera réattribué au premier retour.
- Tests Vitest avec de faux minuteurs : déconnexion de 10 s (le rôle ne bouge pas) ; déconnexion de 70 s (passation, puis retour du rôle à la reconnexion) ; départ volontaire (passation sans retour) ; rechargement du téléphone (le rôle ne bouge pas).

### Plein écran et PWA
Intégrer les composants du lot `2026-12-19-pwa-plein-ecran.md` : le bouton plein écran dans le bandeau, à gauche du menu ; l’entrée « Plein écran » du menu ; l’affichage unique de la feuille environ 5 s après « Embarquer », pendant le lobby seulement.

## Contrat

- Protocole (`packages/shared/src/protocole.ts`) : un message client `quitter` (sans données), et un code de fermeture partagé pour « a quitté », sur le modèle de celui du joueur retiré (lot précédent). Ne pas réutiliser `4001`, ni le code du retrait.
- Serveur : `Partie.quitter(joueurId)`, qui retire le joueur dans le lobby ou le change en bot en partie. Le rôle de Capitaine est réattribué, l’état signalé et persisté. `PartieRoom` ferme la connexion avec le code « a quitté ».
- Téléphone (`apps/web/src/lib/salle.ts`) : sur ce code, pas de reconnexion automatique, mais un statut « parti » qui affiche l’écran de départ.

## Vérification

1. Serveur, tests Vitest :
   - un joueur non validé est absent de la vue publique et des comptes, et il ne bloque pas `lancer` ;
   - quitter dans le lobby ;
   - quitter en partie : il devient bot, garde son pion, ses pièces, ses Blinks et ses objets, et la partie avance ;
   - le Capitaine quitte : le rôle est réattribué ;
   - la connexion est fermée avec le bon code.

   Lancer `npm run test --workspace @blink/server` et le typecheck du serveur et de `@blink/shared`.
2. Web : `npm run typecheck --workspace @blink/web`, `npm run lint --workspace @blink/web`, `npm run test --workspace @blink/web`.
3. De bout en bout, nouveau scénario `tests/e2e/scenarios/quitter-et-embarquer.mjs` :
   - un téléphone ouvre `/j/<CODE>` sans embarquer : la télé ne le compte pas, et `window.__plateauTele.etat.joueurs` ne le contient pas ;
   - il embarque avec un astre précis après qu’un bot a été ajouté : la télé le compte, avec le bon astre dans l’état ;
   - un joueur quitte dans le lobby ;
   - un joueur quitte en partie, et la partie continue jusqu’au tour suivant.

   Relancer aussi tous les scénarios existants : `node tests/e2e/lancer.mjs`.
4. Captures du téléphone avec le menu ouvert et avec la confirmation, aux tailles 360 × 640 et 412 × 915. Aucun défilement, rien ne chevauche le bandeau. Regarder chaque capture.
