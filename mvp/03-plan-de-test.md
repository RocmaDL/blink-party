# Plan de test — Blink Party, 27 ou 28 décembre 2026

**But.** Vérifier le parcours complet sur la télé prévue pour le 31 et jusqu’à huit téléphones réels, repérer les blocages et recueillir des mesures comparables. Deux manches courtes, de 4 tours chacune (`BLINK_TOURS_MAX=4`, environ 40 minutes), sont prévues : une à quatre joueurs et une à huit. Une partie courte ne valide pas à elle seule l’équilibrage d’une partie complète.

**Mis à jour le 28 décembre 2026**, après la soirée : plus de limite de temps sur le plateau, achat du Blink au choix, haltes au choix, plateau qui s’ouvre peu à peu, films et entraînement. `docs/superpowers/specs/2026-12-28-retours-soiree.md` fait foi. Une partie de 4 tours ouvre tout très vite : elle ne montre pas le vrai rythme des nouveautés.

**Règle de conduite.** Noter les faits et les verbatims sans corriger le jeu en cours de séance. Pour chaque décision de réglage, ne changer qu’une valeur à la fois, puis refaire le scénario concerné. Si une fonctionnalité n’est pas livrée ou si un incident empêche le test, inscrire **KO** et préciser pourquoi plutôt que de la considérer validée.

## Préparation

### Matériel

- La télé du 31, son navigateur, sa télécommande, câble/connexion prévue et alimentation.
- Un ordinateur pour lancer le projet et accéder au terminal ; Docker et les dépendances nécessaires installés.
- Huit téléphones réels, chargés, avec leurs navigateurs à jour ; chargeurs ou batterie externe.
- Le téléphone de l’animateur ou un appareil distinct pour afficher l’heure, si possible.
- Un chronomètre indépendant, cette grille imprimée ou un document de prise de notes, stylos.
- Le réseau Wi-Fi de la maison, identifiants disponibles, adresse IP locale du PC vérifiée. Ne pas utiliser un réseau invité qui isole les appareils.
- Un accès au terminal pour contrôler les journaux et provoquer le redémarrage du serveur ; une sauvegarde ou des données de test réinitialisables.

### La veille

1. Confirmer l’horaire du 27 ou du 28, la disponibilité de la télé, des huit personnes et du réseau.
2. Mettre à jour le navigateur de la télé et des téléphones ; charger les appareils et retrouver les mots de passe Wi-Fi.
3. Lancer `npm run soiree` (le mode du 31, pas le mode développement) et vérifier Docker, les migrations de base, l’adresse IP locale, le QR code et l’accès HTTP depuis un téléphone.
4. Préparer une partie de test distincte des données à conserver. Vérifier qu’on sait consulter les journaux et redémarrer le seul serveur de jeu sans effacer la base.
5. Préparer huit profils de test aux pseudos courts et distincts, sans réserver les mêmes astres ou couleurs. Prévenir les participants qu’il faudra verrouiller un écran, fermer un onglet et couper le Wi-Fi de quelques téléphones, sur demande.
6. Imprimer les grilles ci-dessous ; attribuer les rôles et noter le modèle de chaque téléphone, le navigateur et les éventuels problèmes de vision des couleurs signalés volontairement.

### Le jour même

- **Avant l’arrivée** : lancer le projet, ouvrir la page Télé sur la télé, vérifier le son, le volume, la lisibilité à environ 3 m et la stabilité du Wi-Fi. Préparer le chronomètre et vérifier que les journaux sont accessibles.
- **Avant chaque manche** : annoncer une partie courte de 4 tours (environ 40 minutes), vérifier les participants et leurs batteries, faire scanner le QR code, contrôler que tous sont dans la bonne partie. Ne pas aider spontanément : noter chaque demande d’aide.
- **À la fin** : sauvegarder les notes, les réponses et les heures réelles ; conserver les journaux utiles sans données personnelles superflues.

### Rôles

| Rôle | Responsabilités |
|---|---|
| Animateur | Explique les consignes, ouvre les parties, fait respecter le déroulé sans guider les choix, annonce les incidents à provoquer et recueille le retour à chaud. |
| Chronométreur | Lance un chronomètre par étape, relève les durées réelles et les écarts dans la grille ; signale discrètement les dépassements à l’observateur. |
| Observateur | Observe la télé et les téléphones, coche les user stories, note erreurs, questions de règles, actions manquées, réactions et résultats des incidents. Ne dépanne qu’en cas de blocage qui met la séance en danger. |

Une personne peut cumuler animateur et chronométreur si nécessaire ; garder l’observateur libre de jouer les huit téléphones du regard.

## Déroulé — 120 minutes

Les indications de la colonne « minute par minute » correspondent à la minute écoulée depuis le début. Ajuster les minutes de départ selon l’heure réelle, mais ne pas prolonger la séance au-delà de 120 minutes. Les incidents se font sur des appareils consentants, un à la fois, sans couper le routeur ni effacer la base.

| Temps | Minute par minute |
|---|---|
| 00–09 | 00 accueil et rôles ; 01 expliquer le but ; 02 rappeler qu’on observe, sans souffler les réponses ; 03 vérifier batterie ; 04 vérifier Wi-Fi ; 05 noter modèles/navigateurs ; 06 connecter la télé ; 07 contrôler l’image à 3 m ; 08 contrôler le son ; 09 démarrer le chronomètre de séance. |
| 10–19 | 10 lancer le projet en une commande ; 11 noter l’adresse affichée ; 12 ouvrir la Télé ; 13 vérifier QR/code ; 14 faire rejoindre les quatre premiers ; 15 chronométrer le profil ; 16 vérifier couleurs/astres pris ; 17 constater l’arrivée en direct et le Capitaine ; 18 choisir 60 min (la partie s’arrête quand même au tour 4) ; 19 relever nombre de tours et heure de fin estimée. |
| 20–29 | 20 lancer la manche à 4 ; 21 annoncer le tour 1 ; 22 observer lancer/objets ; 23 révélation ; 24 routes ; 25 déplacement ; 26 Blink/cases ; 27 boutique/récap ; 28 mini-jeu ; 29 noter récompenses et durée du tour. |
| 30–39 | 30 observer le tour 2 ; 31 noter les questions de règles ; 32 vérifier inventaires privés ; 33 observer routes et délais ; 34 relever les achats ; 35 observer mini-jeu et classement ; 36 noter pièces/Blinks ; 37 relever les temps du tour ; 38 vérifier que l’ordre et la partie continuent ; 39 noter tout temps mort. |
| 40–49 | 40 observer le tour suivant ; 41 relever effets de cases ; 42 vérifier l’écran de classement ; 43 observer l’usage d’objets ; 44 chronométrer une résolution ; 45 relever la réaction au rattrapage ; 46 noter le mini-jeu ; 47 vérifier récompenses ; 48 noter durée et incident éventuel ; 49 terminer la manche, ou consigner le dépassement. |
| 50–59 | 50 capturer les résultats à 4 ; 51 demander un commentaire bref ; 52 quitter/rejouer si prévu ; 53 créer la partie à 8 ; 54 régler les places ; 55 faire rejoindre les sept premiers ; 56 confirmer le Capitaine et le nombre de participants ; 57 choisir 60 min ; 58 relever l’estimation de fin ; 59 vérifier les sept profils à la télé. |
| 60–69 | 60 vérifier le huitième téléphone, mais le garder hors partie pour l’arrivée tardive ; 61 démarrer la manche à 7 ; 62 commencer le tour 1 ; 63 observer annonce et classement ; 64 chronométrer objets/dés ; 65 chronométrer révélation ; 66 observer choix de route ; 67 observer déplacement et cases ; 68 faire verrouiller l’écran d’un joueur ; 69 déverrouiller et relever le retour, puis faire rejoindre le huitième au tour 2 si l’état le permet. |
| 70–79 | 70 noter l’arrivée au tour 2 et son rattrapage ; 71 observer les huit pions à 3 m ; 72 faire fermer puis rouvrir l’onglet d’un joueur ; 73 vérifier son profil et son état ; 74 faire couper le Wi-Fi d’un autre téléphone ; 75 le rétablir et vérifier la reprise ; 76 chronométrer le tour à 8 ; 77 vérifier que les dés des absents sont automatiques ; 78 observer mini-jeu/rang des absents si possible ; 79 noter les états et les questions. |
| 80–89 | 80 observer le tour et l’inventaire ; 81 faire quitter le Capitaine volontairement ; 82 vérifier que le rang passe tout de suite au premier arrivé encore présent ; 83 faire mettre en pause par le nouveau Capitaine, puis relancer ; 84 vérifier les actions de boutique ; 85 relever les scènes/récap ; 86 noter le temps réel ; 87 annoncer le test de redémarrage et prévenir les joueurs ; 88 redémarrer le serveur de jeu seulement ; 89 relever le retour au début de la phase en cours, ou noter l’échec sans relancer en boucle. |
| 90–99 | 90 vérifier que les téléphones et la Télé se reconnectent ; 91 vérifier pièces, Blinks, objets et positions ; 92 noter toute perte ou doublon ; 93 poursuivre le tour ; 94 chronométrer le mini-jeu ; 95 relever les récompenses ; 96 observer le classement ; 97 noter le nombre de tours écoulés ; 98 finir la manche si possible ; 99 consigner la durée et les écarts. |
| 100–109 | 100 vérifier l’historique et les réglages enregistrés ; 101 vérifier fin/classement si la manche est finie ; 102 demander aux joueurs de noter leur première impression en silence ; 103 distribuer le questionnaire ; 104 répondre sans discussion ; 105 recueillir les réponses ; 106 demander les deux irritants principaux ; 107 demander le meilleur moment ; 108 compter questions de règles et moments d’ennui ; 109 photographier ou recopier les grilles. |
| 110–119 | 110 comparer les manches à 4 et à 8 ; 111 signaler les KO bloquants ; 112 classer les problèmes par gravité ; 113 comparer les réglages mesurés aux seuils ; 114 choisir au plus un changement de réglage ; 115 noter sa valeur actuelle et sa valeur proposée ; 116 choisir le scénario de re-test ; 117 noter propriétaire et échéance avant le 31 ; 118 sauvegarder notes et journaux utiles ; 119 clôture à 120 minutes. |

Si une panne empêche de poursuivre, noter l’heure, le symptôme et la dernière phase confirmée. Ne pas sacrifier le questionnaire ou la sauvegarde des observations pour « finir » à tout prix.

## Grille de chronométrage d’une manche

À remplir pour les trois premières manches à huit joueurs, et au moins une manche à quatre joueurs. Le budget reprend la formule de `game-design/01-boucle-de-tour.md` : `18 + 35 × N + 330` secondes. Les joueurs jouent à la suite ; la Station et les scènes font partie du tour du joueur concerné.

| Étape | Cible à 4 joueurs | Réel à 4 | Cible à 8 joueurs | Réel à 8 | Écart / remarque |
|---|---:|---|---:|---|---|
| 1. Annonce de la manche (`debut_tour`), événement compris | 18 s | | 18 s | | |
| 2. Tours des joueurs (35 s en moyenne chacun : choix, dé, déplacement, effet de case, Station, attraction ou duel éventuels) | 140 s | | 280 s | | |
| 3. Mini-jeu, présentation et résultats compris (film et entraînement en plus la première fois) | 330 s | | 330 s | | |
| **Total cible de la manche** | **488 s** | | **628 s** | | |

Pour chaque joueur, relever aussi le temps pris pour chaque décision (dé, route, Blink, halte, Station : aucune n’a de limite) et les scènes qui dépassent leur durée de référence : achat du Blink (8,2 s), case Chaos (7 s), autre scène (8 s au plus). La transition vers le mini-jeu (5 s) et les récompenses (8 s) ne sont pas budgétées à part : noter leur durée réelle.

Noter le numéro du tour : ____  Date : ____  Nombre de joueurs : ____  
Temps total observé : ____  Questions de règles : ____  Moments d’ennui : ____  
Blinks avant bonus : ____  Écart premier/dernier : ____  Pièces restantes : ____

## Liste de contrôle des user stories

Pour chaque ligne, cocher une seule case de résultat et ajouter un détail utile dans « Remarque ». **N/A** ou non livré ne vaut pas OK : le signaler dans la remarque et laisser OK/KO non cochés jusqu’à décision de suivi. Les histoires de développement se contrôlent avant ou après les manches sur la branche de test, sans perturber la partie.

| US | Vérification prévue | OK | KO | Remarque |
|---|---|:---:|:---:|---|
| 01 | Prévol : démarrer base, serveur et site en une commande ; vérifier migration, relance sans perte et adresse IP dans le terminal. | ☐ | ☐ | |
| 02 | Scanner depuis le Wi-Fi de la maison, y compris si la Télé a été ouverte en localhost ; vérifier HTTP et consulter l’aide pare-feu si nécessaire. | ☐ | ☐ | |
| 03 | Ouvrir la page Télé ; vérifier création d’une partie et code de quatre caractères sans ambiguïté. | ☐ | ☐ | |
| 04 | Observer le lobby : QR, code, adresse courte, durée/heure de fin et places libres/occupées sont visibles. | ☐ | ☐ | |
| 05 | Faire rejoindre plusieurs joueurs ; vérifier apparition en direct avec astre/couleur et badge Capitaine au premier arrivé. | ☐ | ☐ | |
| 06 | Recharger la Télé en lobby ; vérifier même partie et même moment, sans créer une nouvelle partie. | ☐ | ☐ | |
| 07 | Scanner le QR et rejoindre directement le profil ; refaire avec l’adresse courte et le code à quatre cases. | ☐ | ☐ | |
| 08 | Choisir pseudo, astre, couleur ; vérifier options prises grisées, valeurs libres proposées par défaut et validation en un bouton. | ☐ | ☐ | |
| 09 | Revenir avec un téléphone déjà utilisé ; vérifier le préremplissage du profil et sa conservation. | ☐ | ☐ | |
| 10 | Ouvrir le lien depuis un navigateur intégré si disponible ; vérifier le bandeau et l’ouverture dans le navigateur normal. | ☐ | ☐ | |
| 11 | Vérifier sur le téléphone « Tu es à bord », sa couleur et le nombre de joueurs à bord. | ☐ | ☐ | |
| 12 | Comme Capitaine, choisir 60, 90, puis 120 min ; comparer nombre de tours et heure de fin sur téléphone et Télé. | ☐ | ☐ | |
| 13 | En mode test, ajouter puis retirer un bot ; vérifier qu’il joue seul au dé, au choix, à la Station et au mini-jeu. | ☐ | ☐ | |
| 14 | À moins de trois participants, vérifier que le lancement est inactif ; à trois, vérifier le film « Le but du jeu », le vote « Passer » (tous les humains connectés), puis l’ordre et les positions fixés. | ☐ | ☐ | |
| 15 | Faire quitter la partie au Capitaine : le rang passe au premier arrivé encore présent, sans retour. Couper le Wi-Fi d’un autre Capitaine : il garde son rang 60 s, le perd ensuite, et le retrouve en revenant. | ☐ | ☐ | |
| 16 | En début de tour, vérifier annonce du numéro, navette ouverte, emplacement du Blink et classement. Au premier tour, il n’y a que des cases +4 et +2, le Blink et la Citerne ; chaque nouveauté est montrée, puis expliquée en une phrase. Rien de fermé ne se voit, ni à la télé ni au téléphone. | ☐ | ☐ | |
| 17 | Le joueur actif utilise ou non ses objets (2 au plus) avant le dé ; vérifier qu’aucun compte à rebours ne s’affiche et que rien ne part tout seul. Après 30 s, le Capitaine voit le bouton pour jouer à sa place ; l’essayer. | ☐ | ☐ | |
| 18 | Vérifier que la Télé montre les objets utilisés, puis le dé, avant le déplacement. | ☐ | ☐ | |
| 19 | À un embranchement, choisir une route sans se presser ; à un autre, laisser le Capitaine passer et vérifier la route par défaut. | ☐ | ☐ | |
| 20 | Vérifier le déplacement case par case du joueur actif, la lisibilité et le décalage des pions partageant une case. | ☐ | ☐ | |
| 21 | Au premier tour, le Blink est sur P11. Passer dessus avec assez de pièces : le pion s’arrête, le téléphone propose d’acheter ou de laisser. Essayer les deux. Acheté, la télé joue la scène, le pion finit ses pas, et le prix passe de 20 à 30, puis 40, pour tout le monde. Vérifier que le Blink se repose à 5 cases au moins devant chaque joueur, jamais sur un pion. Passer dessus sans assez de pièces : rien ne s’arrête. | ☐ | ☐ | |
| 22 | Déclencher des effets de cases ; vérifier application dans l’ordre, récap des petits effets et scènes de 8 s au plus. | ☐ | ☐ | |
| 23 | Une fois la boutique ouverte (film des objets), passer devant une Station avec de quoi acheter ; choisir « Passer » (rien à la télé), puis « Entrer » à la suivante. Vérifier la halte, les objets, le prix et la remise, la fermeture avec « Rien pour moi », puis la fin des pas. Refaire en s’arrêtant dessus. Avec 0 pièce ou l’inventaire plein, vérifier que le pion passe sans halte. | ☐ | ☐ | |
| 24 | Quand le rattrapage s’applique, vérifier annonce à l’écran et respect du plafond configuré. | ☐ | ☐ | |
| 25 | Vérifier inventaire de trois objets au plus sur le seul téléphone du joueur, jamais sur les autres. | ☐ | ☐ | |
| 26 | Utiliser les dix objets au fil des tours (la Graine s’achète à la Serre), dont le Bouclier contre un objet ciblé ; comparer chaque effet à `04-objets-et-boutique.md`. | ☐ | ☐ | |
| 27 | Utiliser un objet ciblé ; vérifier choix parmi les joueurs avec astre et couleur. | ☐ | ☐ | |
| 28 | Prévol développeur : ajouter un objet puis une case de démonstration par fichier et déclaration, sans modifier le moteur ; retirer les ajouts temporaires. | ☐ | ☐ | |
| 29 | Prévol développeur : copier le modèle de mini-jeu, fournir serveur et deux vues, sans modifier plateau ni autre mini-jeu. | ☐ | ☐ | |
| 30 | Vérifier annonce « Clin d’œil n° X », nom, film et entraînement la première fois, rappel de 7 s ensuite, règle comprise avant le 3, 2, 1. Une action laisse 60 s au moins, et la manche s’arrête dès que tous ont répondu. On sait toujours à qui c’est de jouer. | ☐ | ☐ | |
| 31 | Comparer les pièces par rang et l’objet gratuit du gagnant (une fois la boutique ouverte) au classement rendu ; vérifier que le mini-jeu ne modifie pas directement pièces/Blinks/objets. | ☐ | ☐ | |
| 32 | Jouer le plus possible des huit mini-jeux ; cocher pour chacun les contrôles « à l’œil » de sa fiche (`docs/mini-jeux/fiches/`). | ☐ | ☐ | |
| 33 | Vérifier que deux tours de suite ne donnent jamais le même mini-jeu. | ☐ | ☐ | |
| 34 | Terminer une partie ; vérifier que 3 catégories sont tirées, quel que soit le nombre de joueurs, et un Blink par gagnant de catégorie, à trois joueurs différents quand c’est possible. | ☐ | ☐ | |
| 35 | Vérifier podium (Blinks, pièces, tirage en cas d’égalité), autres rangs et rang personnel sur chaque téléphone. | ☐ | ☐ | |
| 36 | Après la fin, faire relancer par le Capitaine avec les mêmes joueurs sans rescanner. | ☐ | ☐ | |
| 37 | Prévol et fin : comparer en base réglages, participants et résultat final à la partie affichée. | ☐ | ☐ | |
| 38 | Provoquer verrouillage, fermeture d’onglet et reconnexion ; vérifier profil, place, pièces, Blinks et objets intacts. | ☐ | ☐ | |
| 39 | Laisser un téléphone déconnecté : partie continue, dé automatique après 1,5 s ; vérifier retrait après quatre tours d’absence si le délai de séance le permet. | ☐ | ☐ | |
| 40 | Faire rejoindre un téléphone au tour 2 ; vérifier admission jusqu’au tour 3 et mécanisme de rattrapage. | ☐ | ☐ | |
| 41 | Redémarrer le serveur en séance contrôlée ; vérifier reprise au début de la phase en cours et état persistant. | ☐ | ☐ | |
| 42 | Laisser un téléphone allumé durant la manche ; vérifier Wake Lock ou repli HTTP compatible après verrouillage/absence d’interaction. | ☐ | ☐ | |
| 43 | Observer le plateau à 3 m : composition « Ciel de poche », plateau entier, animation fluide et Blink reconnaissable. | ☐ | ☐ | |
| 44 | Vérifier que le classement reste visible sur la Télé avec rang, astre, pseudo, Blinks et pièces. | ☐ | ☐ | |
| 45 | Observer gains/pertes, achat/vol de Blink et transitions ; comparer le rythme aux durées de la DA. | ☐ | ☐ | |
| 46 | Vérifier effets sonores sur la Télé, bouton couper le son et absence de son obligatoire sur les téléphones. Volume de départ : 75 % (à 100 %, c’était trop fort le 22 décembre). | ☐ | ☐ | |
| Paris | Parier sur le dé d’un autre : presque sûr, une chance sur deux, bon chiffre, puis tout miser. Parier d’avance sur les dés suivants, puis tenter un combiné. Vérifier les pièces, la série et l’annonce à la télé. Demander si c’est amusant et si l’attente passe bien. | ☐ | ☐ | |
| Pause | Le Capitaine met en pause, relance, puis donne son rang à un autre joueur. | ☐ | ☐ | |
| Chaos | Tomber sur une case Chaos : la craint-on ? Vérifier la sirène, l’événement compris en une phrase, et jamais deux mauvais de suite pour le même joueur. | ☐ | ☐ | |
| Clairière | Aller à la Clairière et aux attractions ; vérifier que chacun comprend ce que son téléphone lui demande. | ☐ | ☐ | |
| Regard | Noter chaque moment où il faut regarder la télé et le téléphone en même temps. | ☐ | ☐ | |

## Scénarios de robustesse à provoquer

Prévenir le joueur concerné, ne pas provoquer deux incidents simultanément, noter l’heure et l’état juste avant/après. Le résultat attendu est le comportement de la story correspondante.

| Incident provoqué | Procédure | Résultat attendu / à relever |
|---|---|---|
| Téléphone verrouillé | Pendant un tour, verrouiller l’écran d’un téléphone au moins 30 s, puis le déverrouiller. | La partie continue ; le joueur revient à sa place et retrouve profil, pièces, Blinks et inventaire. Wake Lock ou méthode de repli constaté ; l’absence ne bloque pas la phase et son dé part seul après 1,5 s. |
| Onglet fermé | Fermer complètement l’onglet d’un autre téléphone puis rouvrir le lien de la partie. | Reconnexion au même joueur et à la phase courante, sans doublon ni perte d’état ; pas de retour aux étapes déjà résolues. |
| Wi-Fi coupé | Couper le Wi-Fi sur un téléphone seulement, attendre 15 s, le réactiver et rouvrir si besoin. | Les autres continuent ; le dé absent est automatique ; le joueur récupère son état au retour. Noter délai de reconnexion et éventuelle action perdue. |
| Capitaine qui part | Fermer l’onglet ou couper le Wi-Fi du Capitaine ; le reconnecter ensuite. | Moins de 60 s : il garde son rang. Au-delà : le premier arrivé encore connecté le remplace, et l’ancien le retrouve à son retour. Aucun arrêt de partie. |
| Arrivée au tour 2 | Garder le huitième téléphone hors partie au lancement de la manche à 7, puis le faire rejoindre au tour 2 avec le code/QR. | Admission avant la fin du tour 3, profil utilisable et rattrapage annoncé/appliqué ; il rejoint la phase en cours sans bloquer les autres. |
| Redémarrage du serveur | L’observateur annonce l’essai ; redémarrer uniquement le service serveur, sans toucher à la base ni au conteneur de données. | Clients reconnectés et partie reprise au début de la phase interrompue ; positions, ressources, joueurs et phase cohérents, sans double récompense ni perte. Si échec, conserver journaux et ne pas répéter au détriment de la séance. |

## Les 37 réglages à observer

Valeurs initiales reprises de `game-design/09-reglages-de-test.md`. Un seuil ci-dessous déclenche une **proposition**, pas un changement automatique : confirmer par les notes et les réponses, puis modifier une seule valeur avant le 31. Un seuil d’échantillon insuffisant est indiqué ; ne pas surinterpréter une seule manche courte.

| # | Paramètre et valeur de départ | Ce qu’on observe pendant la séance | Seuil déclencheur d’un changement |
|---:|---|---|---|
| 1 | Durée d’une manche : `18 + 35 × N + 330 s` (`duree.*`) | Chronométrer séparément plateau et mini-jeu, surtout les trois premières manches à 8 (628 s attendues). | Moyenne des trois manches à plus de 10 % de la formule : revoir `plateau_par_joueur_s` ou `mini_jeu_nominal_s`, puis recalculer les tours. |
| 2 | À 90 min et 8 joueurs : 8 tours (`duree`) | Comparer l’heure de fin estimée à la durée réelle observée et aux tours annoncés. | Écart projeté >5 min ou >10 % : corriger les durées ; valider sur une nouvelle partie complète. |
| 3 | Aucune limite de temps sur le plateau ; le Capitaine passe pour un endormi après 30 s | Attentes longues, joueurs pressés par la table, nombre de fois où le Capitaine passe. | ≥3 attentes de plus d’une minute dans la partie : montrer le bouton du Capitaine après 20 s. Ne pas remettre de compte à rebours. |
| 4 | Ouverture du plateau par paliers (`packages/shared/src/evolution.ts`) | Nouveautés comprises, début trop calme, trop de nouveautés le même tour. | ≥2 joueurs ne savent pas ce qu’une nouveauté change : reculer la suivante d’un tour. |
| 5 | Pièces de départ : 0 (`pieces_depart`, décision du 19 décembre 2026) | Tour du premier achat de Blink et joueurs qui ne peuvent jamais envisager d’achat. | Aucun achat possible avant le tour 4, ou achat de tous dès le tour 1 : en cas de besoin, essayer respectivement 10–12 ou 6–7 pièces (le réglage de départ est 0 : ne changer qu’une valeur à la fois). |
| 6 | Prix du Blink : 20, puis 30, puis 40, le même pour toute la table (`prix_blink_paliers`, `prix_blink_portee`) | Nombre de Blinks achetés, pièces qui dorment à la fin, joueurs à 0 Blink. | Moins de 2 Blinks achetés dans la partie, ou plus de 40 pièces par joueur à la fin : baisser les paliers. |
| 7 | Case Bleue : +4 (`cases.bleue`) | Les joueurs visent-ils les Bleues ? richesse et achats après leur activation. | Au moins la moitié des joueurs finissent une manche complète avec >20 pièces non dépensées et signalent un excès : essayer +3 ; s’ils manquent tous d’argent pour acheter, essayer +5. |
| 8 | Case Rouge : −2 (`cases.rouge`) | Les pertes sont-elles comprises et ressenties comme justes ? Effet sur la capacité d’achat. | Au moins 2 joueurs rapportent une perte disproportionnée ou sont empêchés d’acheter après une seule Rouge : essayer −1 ; si les pertes n’ont aucun effet ressenti, essayer −3. |
| 9 | Gains du mini-jeu par rang : 15 à 4 (`gains_mini_jeu_par_rang`) | Pièces restantes, équité des rangs et prime de rattrapage. | ≥20 pièces restantes par joueur en moyenne en fin de partie complète, ou au moins 2 joueurs contestent l’équité : ajuster de 1 pièce le premier et/ou le dernier rang, pas toute la grille. |
| 10 | Objet gratuit du gagnant : oui, 3 propositions (`mini_jeu.objet_gratuit_gagnant`) | Objet choisi et avantage du gagnant par rapport aux autres. | Au moins 2 joueurs disent que le gain décide trop souvent la partie : réduire à 2 propositions ; garder si le choix reste significatif sans renversement injuste. |
| 11 | Prix des objets : 11 à 22 (`objets.*.prix`) | Objets choisis/refusés, prix affiché, objets jamais achetés. | Un objet offert au moins 3 fois n’est jamais choisi, ou ≥50 % des refus sont explicitement dus au prix : ajuster uniquement le prix de cet objet. |
| 12 | Cases Station : 6 sur 78, ouvertes au passage | Visites par joueur (cible ≥1,5 par partie complète) et possibilités d’achat. | Moyenne <1,5 visite par joueur sur partie complète : passer à 8 Stations ; ne pas conclure à partir des deux manches courtes seules. |
| 13 | Station : 3, 6 puis 9 objets proposés, 2 exemplaires, 3 achats par passage, sans limite de temps | Refus dus à rupture de stock et attente des joueurs. | Au moins 2 achats refusés pour rupture dans une partie : essayer 3 exemplaires. |
| 14 | Remise de rattrapage : −30 % (`rattrapage.remise_boutique`) | Le dernier profite-t-il de la remise ? Les autres comprennent-ils et protestent-ils ? | ≥2 protestations de joueurs hors rattrapage, ou remise sans effet sur aucun achat pendant partie complète : essayer −20 % ou −40 % selon le sens observé. |
| 15 | Prime de mini-jeu de rattrapage : +2 (`rattrapage.prime_mini_jeu`) | Effet sur les rangs inférieurs et perception de l’équité. | Sur au moins 3 mini-jeux, dernier toujours dernier sans rapprocher l’écart, ou ≥2 plaintes de prime excessive : essayer +3 ou +1 respectivement. |
| 16 | Poids Chaos de rattrapage : bon ×1,4, mauvais ×0,6 (`chaos_bon_x`, `chaos_mauvais_x`) | Effet visible sur les joueurs en retard, sans annuler leur choix. | Après ≥2 Chaos, aucun effet de rapprochement ou avantage jugé excessif par ≥2 joueurs : essayer des valeurs plus proches de 1, dans la plage ×1,2 à ×1,6. |
| 17 | Plafond/seuil de rattrapage : 6 pièces par tour, écart d’1 Blink (`plafond_pieces_par_tour`, `condition_ecart_blinks`) | Nombre d’activations et plafond atteint. | Activé dans ≥4 tours sur 6 : essayer seuil de 2 Blinks ; jamais activé sur une partie complète alors que l’écart dépasse 1 : réexaminer le seuil, sans dépasser le plafond de 6. |
| 18 | Les 18 événements Chaos, 60 % de mauvais : valeurs de `03-cases.md` | Occurrences, rires, frustrations et répétitions. | Un événement apparaît ≥3 fois en 6 tours ou suscite ≥2 réactions négatives : rééquilibrer son poids ou le retirer ; ne pas changer les autres poids sans raison. |
| 19 | Braquage du Chaos : la moitié des pièces, 25 au plus (`chaos[braquage].*`) | Crainte, frustration et effet des pertes. | ≥2 joueurs le trouvent punitif plutôt que drôle : essayer 20 au plus. |
| 20 | Vol de Blink : actif, immunité de 2 tours (`cases.vol_blink`) | Cible, réactions du premier et fréquence d’activation. | ≥2 joueurs dénoncent une frustration forte après un vol, ou le cas ne s’active pas durant une partie complète malgré des passages : essayer immunité de 3 tours ou désactivation selon le problème. |
| 21 | Cases Cadeau : 6 | Fréquence d’arrivée et valeur perçue. | ≥2 joueurs les trouvent trop fréquentes : essayer 3 cases. |
| 22 | Navettes : deux ouvertes par tour sur trois (`navettes_ouvertes`) | Les joueurs anticipent-ils l’ouverture et comprennent-ils la carte ? | ≥2 joueurs se trompent deux fois sur les navettes accessibles : essayer une seule ouverte. |
| 23 | Réapparition du Blink : proche de ceux qui en ont le moins, `parmi` = 1 (`blink.reapparition`), à 5 cases au moins devant chaque joueur (`blink.distance_min`) | Prévisibilité et accès des joueurs en retard. | Même joueur profite de deux apparitions consécutives, ou ≥2 joueurs jugent le placement trop prévisible : essayer `parmi` = 2 ou le hasard. |
| 24 | Emplacements du Blink : les 36 cases bleues, premier Blink sur P11 | Distance de déplacement et tours nécessaires pour l’atteindre. | ≥2 joueurs signalent une marche excessive et les chronos confirment des tours hors cible : essayer un autre emplacement de départ. |
| 25 | Catégories de bonus tirées : toujours 3 (`bonus_fin.categories_tirees`, demande de Rocma) | Renversements de classement et compréhension des catégories. | Le bonus inverse le vainqueur et ≥2 joueurs jugent le résultat injuste : baisser d’abord le prix du Blink (ligne 6). |
| 26 | Valeur du bonus : 1 Blink par catégorie (`bonus_fin.blinks_par_categorie`) | Contribution du bonus au classement et caractère décisif. | Un bonus seul crée un vainqueur jugé injuste par ≥2 joueurs : essayer 0 Blink ; s’il ne change jamais aucun rang et ≥2 joueurs le trouvent insignifiant : essayer 2. |
| 27 | Liste des catégories : 12 (`06-bonus-de-fin.md`) | Catégories incomprises, impossibles à suivre ou ressenties comme injustes. | ≥2 joueurs ne comprennent pas une catégorie après lecture, ou celle-ci suscite une contestation : retirer/reformuler ; vérifier en particulier « Sans faute » et « Chasseur de Blink ». |
| 28 | Inventaire max. : 3 (`inventaire_max`) | Fréquence d’inventaire plein et occasions ratées d’achat. | Au moins 3 occasions où un objet souhaité est bloqué et les joueurs le regrettent : essayer 4 emplacements. |
| 29 | Objets utilisables par tour : 2 | Durée du récap et décisions d’utilisation. | ≥2 joueurs souhaitent un troisième objet et récap <20 s : essayer 3 ; récap >30 s ou confusion répétée : essayer 1. |
| 30 | Scènes : 8 s au plus chacune, pas de plafond de nombre (`scene_max`) | Nombre de scènes, durée totale et lisibilité à huit. | Durée cumulée des scènes >20 s sur ≥2 tours : essayer 6 s ; noter si les scènes deviennent incompréhensibles. |
| 31 | Un joueur déconnecté joue seul après 1,5 s (`auto_absent`) | Tours joués tout seuls à cause d’un téléphone en veille. | ≥2 tours perdus sans que le joueur soit parti : essayer 3 s. |
| 32 | Arrivée en partie : jusqu’au tour 3 | Admission au tour 2, état initial et écart avec les autres. | Écart du nouvel arrivant >2,5 Blinks à cause de l’absence de rattrapage, ou ≥2 joueurs jugent son arrivée trop tardive : limiter au tour 2 ou interdire ensuite. |
| 33 | Longueur des mini-jeux : nombre de manches de chacun (`declaration.manches`), aucune durée minimale, 15 min au plus | Temps d’intro, jeu, résultats et temps total. | Un mini-jeu est coupé avant sa fin, ou lasse ≥2 joueurs : revoir le nombre de ses manches. |
| 34 | Annulation mini-jeu : prime au rang médian `⌈N/2⌉` | Si annulation, rang attribué et contestation des joueurs. | Si l’annulation place un joueur à un rang incohérent ou si ≥2 joueurs contestent la prime : corriger la règle ; sans annulation, conserver le réglage et marquer « non observé ». |
| 35 | Lisibilité à 8 : huit pions décalés | À 3 m, identifier pion, pseudo, couleur et rang ; vérifier en niveaux de gris/émulations de daltonisme si possible. | Un joueur ne repère pas son pion ou son rang en 3 s, ou ≥2 demandent de l’aide : corriger taille/contraste/étiquette avec la DA ; la silhouette doit rester distincte sans couleur. |
| 36 | Attente du dé quand on peut parier : 5 s au moins (`paris_min`) | Joueurs qui n’ont pas le temps de choisir ; joueur actif qui s’impatiente. | ≥2 joueurs ratent leur pari faute de temps : essayer 6 s ; ≥2 trouvent l’attente longue : essayer 4 s. |
| 37 | Gains des paris (`paris.*`) | Pièces gagnées ou perdues aux paris, usage de « Tout miser », joueurs ruinés. | ≥2 joueurs ruinés qui s’ennuient, ou ≥2 qui jugent que les paris décident la partie : revoir une seule valeur. |

### Mesures de synthèse à reporter

| Mesure | Cible de départ | Résultat |
|---|---|---|
| Durée réelle d’une manche | 7 min 33 à 3 joueurs, 10 min 28 à 8 | |
| Blinks par joueur avant bonus | 1 à 4 joueurs, 0,5 à 8 | |
| Écart premier/dernier avant bonus | 1 à 2,5 | |
| Pièces non dépensées en fin de partie complète | Moins de 20 | |
| Part des pièces dépensées en objets | 12 à 20 % | |
| Changements de leader | 3 à 5 sur une partie complète | |
| Parties renversées par bonus de fin | Une sur trois au plus | |
| Questions de règles | Moins de 3 par tour | |
| Moments d’ennui | Aucun | |

## Questionnaire de fin

Réponses individuelles avant discussion ; échelle de 1 (pas du tout) à 5 (tout à fait), sauf question ouverte.

1. Le but et les règles étaient-ils clairs ?
2. Le rythme vous a-t-il paru bon, sans temps mort ?
3. Avez-vous toujours su quoi faire sur votre téléphone ?
4. Les informations de la télé étaient-elles lisibles à votre place ?
5. À huit, avez-vous distingué votre pion et ceux des autres, sans vous fier uniquement à la couleur ?
6. La reconnexion ou les incidents ont-ils été compréhensibles et sans perte de progression ?
7. Les pièces, achats, objets et récompenses vous ont-ils semblé équitables ?
8. Quel moment vous a le plus amusé ? (réponse libre)
9. Quel a été le problème ou le moment le plus frustrant ? (réponse libre)
10. Si l’on ne changeait qu’une chose avant le 31, laquelle choisiriez-vous ? (réponse libre)

## Décider des changements avant le 31

1. Regrouper les observations par cause ; distinguer bug bloquant, problème de lisibilité, problème de rythme et préférence d’équilibrage.
2. **Priorité immédiate** : toute perte de partie/progression, impossibilité de rejoindre ou continuer, résultat incohérent, ou problème d’identification des joueurs. Corriger avant les réglages de confort et re-tester le scénario précis.
3. Pour un réglage, le changer seulement si son seuil de la grille est atteint **et** qu’il est confirmé par une mesure ou par au moins deux joueurs. Une seule valeur change à la fois ; écrire valeur précédente, valeur proposée, raison et responsable.
4. Rejouer le scénario concerné sur les huit téléphones, puis contrôler que le changement ne casse pas l’autre manche. Ne pas remplacer un résultat objectif par un vote de préférence.
5. Si un seuil n’est pas atteint, si les avis sont partagés ou si la séance n’a pas donné assez de données, garder la valeur de départ et marquer le point « à re-tester » ; une seule séance courte ne tranche pas l’équilibrage d’une partie complète.
6. Arrêter les changements assez tôt pour stabiliser la version du 31 : toute correction non re-testée est identifiée comme risque, pas déclarée validée.
