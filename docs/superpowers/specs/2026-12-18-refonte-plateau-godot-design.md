# Refonte du plateau et de l’écran télé (Godot, tour par tour)

18 décembre 2026. Remplace le plateau React Three Fiber (`packages/plateau3d`) et la boucle de tour simultanée du serveur.

## 1. Pourquoi

Rocma a joué le socle et rejette le plateau : trop petit pour être lu sur un grand écran, animations trop rapides (on ne sait plus où on est), écran télé trop chargé, rendu « vite fait », pas assez « jeu ». Sa référence est Mario Party : c’est ce ressenti qu’il veut, avec l’univers « Ciel de poche » de Blink Party.

Constats chiffrés qui confirment son retour : les plateaux de Super Mario Party Jamboree comptent 63 à 104 cases (`analyses/super-mario-party-jamboree/05a-plateaux.md`), avec une caméra qui suit le joueur actif ; Pummel Party aussi (`analyses/pummel-party/09-direction-artistique-et-audio.md`). Notre plateau a 30 cases, toujours entièrement visible, 8 pions qui bougent en même temps à 180 ms par case.

## 2. Décisions de Rocma

1. **Tour par tour, comme Mario Party** : chaque joueur lance son dé à son tour ; la caméra le suit pendant qu’il avance. Les autres regardent.
2. **Plateau de 60 à 70 cases**, qu’on ne voit pas en entier : la caméra suit l’action.
3. **Décor en modèles 3D libres de droits (CC0) et en code.**
4. **Écran télé : plateau en plein écran**, une rangée de cartes joueurs en bas, le tour en haut, des messages brefs près de l’action.
5. **Moteur de rendu : Godot** (version web), au lieu de React Three Fiber.

## 3. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- On comprend toujours qui joue, où il est, où il va et ce qui lui arrive, depuis un canapé à 3 m d’un grand écran.
- Le rythme laisse le temps de suivre : une chose à la fois, chaque saut de case visible.
- Le plateau ressemble à un plateau de jeu vidéo : décor dense et thématique, relief, lumière, pions animés, mise en scène des gros moments.
- L’écran télé ne montre que l’essentiel.

**Non-objectifs (pour cette refonte)**
- Les mini-jeux (hors périmètre, décision du 18/12).
- Plusieurs plateaux : un seul pour le 31, mais le format doit en permettre d’autres.
- Le jeu à distance, les versions natives de Godot (Windows, mobile).
- Refaire le lobby, les mini-jeux, l’écran des Blinks filants et le podium : ils restent dans Next.js pour l’instant.

**Anti-objectifs (échec même si ça marche)**
- Reprendre l’apparence de Mario Party ou un élément de Nintendo (personnages, cases, sons, musiques) : on reprend le ressenti, pas le look.
- Un écran où plusieurs choses bougent en même temps et où l’on ne sait pas où regarder.
- Un tour complet qui dépasse 9 minutes à 8 joueurs.
- Un plateau qui met plus de 20 secondes à charger sur la télé.

## 4. Contraintes

- Livraison le 31 décembre 2026 ; partie de test le 27 ou le 28.
- La pile existante reste : Next.js 16 (télé et téléphones), Colyseus 0.18 (serveur faisant autorité), PostgreSQL et Prisma, Docker. Le serveur reste la seule source de vérité.
- Réseau local en HTTP : pas d’en-têtes COOP/COEP, donc **export web de Godot sans threads** (variante « nothreads »), et rendu **Compatibility** (WebGL 2), seul disponible sur le web.
- `DESIGN.md` et la direction artistique « Ciel de poche » font foi (palette, astres, Blink jaune, typographies).
- Licences : uniquement des modèles CC0 ou créés par nous, listés avec leur source.
- Outillage installé le 18/12 : Godot 4.8 (`~/.local/bin/godot`), modèles d’export web, serveur MCP Godot (`Coding-Solo/godot-mcp`, actif à la prochaine session de Claude Code).

## 5. Approches envisagées

| Approche | Pour | Contre |
|---|---|---|
| A. Plateau dans le code (React Three Fiber), décor CC0, caméra qui suit | Même pile que le reste, modifiable par les agents | Décor long à régler à la main pour être beau |
| B. Plateau modélisé dans Blender, exporté en GLB | Beau à soin égal | Personne ne pilote Blender ; chaque retouche repasse par l’export |
| **C. Godot exporté en web (choix de Rocma)** | Caméras, animations, éclairage, import des modèles et éditeur de scène pensés pour le jeu ; serveur MCP pour piloter l’éditeur | Deuxième pile (GDScript), poids du moteur web (environ 40 Mo), pont à construire avec Next et Colyseus |

Rocma a choisi C. Les risques de C sont traités ci-dessous (pont simple, export sans threads, poids mis en cache, maquette jouable avant le gros du travail).

## 6. Architecture

```
Téléphones ──WebSocket──▶ Serveur Colyseus (moteur tour par tour) ◀──WebSocket── Page Next /tele/<CODE>
                                                                          │ postMessage
                                                                          ▼
                                                            <iframe> Godot (plateau + cartes joueurs)
```

- **Projet Godot** dans `apps/plateau-godot/` (Godot 4.8, GDScript, rendu Compatibility). Export web sans threads vers `apps/web/public/plateau/` par un script `npm run plateau:exporter` (Godot en ligne de commande). Les fichiers exportés ne sont pas versionnés ; le mode production les produit avant de construire l’image web.
- **Intégration** : la page télé de Next garde la seule connexion Colyseus. Pendant les phases de plateau, elle affiche Godot en plein écran dans une `<iframe>` (chargée une fois au lobby, jamais détruite) et lui transmet ce qu’elle reçoit. Lobby, mini-jeux, récompenses, Blinks filants et podium restent des écrans Next ; l’iframe est masquée pendant ce temps.
- **Pont** (`postMessage`, messages versionnés `{ type, version, donnees }`) :
  - Next → Godot : `config` (chemins, qualité), `etat` (état public), `evenements` (suite d’événements du joueur en cours).
  - Godot → Next : `pret` (moteur et plateau chargés), `fini` (identifiants des événements joués), `erreur`.
- **Synchronisation du rythme** : le serveur découpe le tour d’un joueur en étapes. Pour chaque étape à montrer, il attend que la télé renvoie `fini` (relayé par Next, message client `tele:fini`), avec un délai de secours égal à la durée prévue de l’étape plus 3 s. Sans télé connectée, il utilise directement les durées prévues. Ainsi l’animation n’est jamais coupée et une télé déconnectée ne bloque pas la partie.
- **Table de rythme** partagée dans `@blink/shared` (`RYTHME`) : durées de chaque animation, utilisées par Godot pour jouer et par le serveur pour ses délais de secours.

## 7. Tour par tour : déroulé et minutage

**Début de partie** : scène « ordre de passage » (chaque joueur frappe un dé sur son téléphone, l’ordre est fixé pour toute la partie, en cas d’égalité on relance).

**Début de chaque tour** (environ 8 s) : « Tour 3 / 8 », vue d’ensemble du plateau en survol, la caméra montre où est le Blink, puis rejoint le premier joueur.

**Tour d’un joueur** (cible : 20 à 30 s) :

| Étape | Télé | Téléphone du joueur | Durée cible |
|---|---|---|---|
| 1. « Au tour de Léa » | caméra qui rejoint son pion, sa carte s’allume | vibration, « À toi de jouer » | 1,5 s |
| 2. Objet ou dé | le pion attend, bulle « … » | utiliser un objet (facultatif) puis frapper le dé ; dé automatique après 20 s | 3 à 20 s |
| 3. Dé | dé 3D au-dessus du pion, il tourne puis s’arrête | valeur affichée | 1,5 s |
| 4. Déplacement | le pion saute case par case, compteur au-dessus de sa tête, caméra qui suit | — | 0,45 s par case |
| 4 bis. Embranchement | flèches sur le plateau | choix de la route, défaut après 8 s | jusqu’à 8 s |
| 4 ter. Passage sur le Blink ou la Station | le pion s’arrête, scène courte | acheter ou passer | jusqu’à 8 s |
| 5. Case d’arrivée | effet de la case près du pion (« +3 »), scène pour les gros événements | résumé | 1,5 s, scènes 8 s au plus |
| 6. Fin | la carte du joueur se met à jour | retour à l’attente | 0,5 s |

**Fin du tour** : transition vers le mini-jeu (Next), puis récompenses.

**Les autres joueurs** voient sur leur téléphone « Au tour de Léa », leurs propres compteurs, leurs objets, et le joueur suivant.

**Durée estimée d’un tour complet** : 8 s + N × 25 s + mini-jeu (environ 200 s) ≈ 5 min 20 à 4 joueurs, 7 min à 8 joueurs. Le nombre de tours par durée de partie est recalculé en conséquence (environ 8 tours en 60 minutes à 8 joueurs, 10 à 4), et l’économie est re-simulée.

**Règles touchées par le passage au tour par tour** (à reprendre dans `game-design/` et dans le moteur) : suppression de la fenêtre commune objets et dé et des règles de conflits simultanés ; objets utilisés au début de son propre tour ; Blink acheté en passant, puis déplacé immédiatement (plus « à la fin du tour ») ; la Station garde sa règle actuelle d’accès ; un joueur déconnecté joue automatiquement son tour (dé automatique, choix par défaut) sans attendre.

## 8. Le plateau (60 à 70 cases)

- **Thème** : le Potager de Saturne vu de près. Une grande île-jardin posée dans l’espace, que le chemin traverse en quatre quartiers : le Potager (serres, légumes géants), l’Observatoire (télescopes, coupoles), le Port spatial (navettes, rampes), le Verger d’astéroïdes (rochers flottants, ponts). Les navettes restent la mécanique du plateau : raccourcis entre quartiers, une seule ouverte par tour.
- **Tracé** : environ 64 cases, une boucle principale et 4 à 5 embranchements, du relief (montées, ponts, plateformes), des emplacements du Blink répartis dans les quatre quartiers. Répartition des types reprise du game design actuel, proportionnellement : bleues, rouges, Station (3 ou 4), Chaos, Cadeau, Vol de Blink.
- **Données** : un fichier `packages/shared/src/plateaux/potager-saturne.json` décrit les cases (identifiant, type, position 3D, quartier), les liens, les navettes et les emplacements du Blink. Le serveur l’utilise pour les règles, Godot pour placer les cases. Le décor est assemblé dans la scène Godot, quartier par quartier.

## 9. Rendu et direction artistique

- **Style** : low-poly en aplats (ombrage « toon » à deux ou trois tons, contours sombres), palette de `DESIGN.md`, ciel étoilé, lumière chaude sur le plateau. Lisible avant d’être réaliste.
- **Modèles CC0** : packs de Kenney (kenney.nl) et de Quaternius pour le décor (vaisseaux, planètes, rochers, plantes, bâtiments). Liste précise, sources et tailles proposées à Rocma avant tout téléchargement.
- **Cases** : disques épais en relief, symbole du type sur le dessus (repris des pictos de la DA), visibles à 3 m.
- **Pions** : les 8 astres de la DA modélisés dans Godot (silhouette propre à chaque astre, deux yeux qui clignent, couleur du joueur), animations de repos, de saut et de réaction.
- **Caméra** : trois quarts arrière au-dessus du joueur actif, suivi amorti ; à cette distance, une case mesure au moins 120 px de diamètre à l’écran en 1080p. Survol du plateau au début du tour, gros plans pour l’achat du Blink et les vols.
- **Écran** (géré dans Godot) :

```
┌──────────────────────────────────────────────────────────────┐
│ Tour 3 / 8                                                   │
│                                                              │
│                 [ plateau en plein écran ]                   │
│                      « +3 » près du pion                     │
│                                                              │
│ ┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐┌──────┐
│ │ Léa  ││ Tom  ││ Inès ││ ...  ││      ││      ││      ││      │
│ │B2 P14││B1 P9 ││      ││      ││      ││      ││      ││      │
└──────────────────────────────────────────────────────────────┘
```
Chaque carte : astre, pseudo, Blinks (B), pièces (P). La carte du joueur actif est mise en avant ; aucune autre information permanente. Un seul message à la fois, près de l’action, qui disparaît seul.

## 10. Qualité attendue et vérification

- Images par seconde : 60 visé sur le navigateur du PC, 30 au minimum.
- Chargement du plateau : moins de 15 s sur le réseau local, puis mis en cache.
- Lisibilité : captures 1920 × 1080 relues à chaque étape (taille des cases et des textes, une seule chose en mouvement).
- Serveur : tests du nouveau moteur tour par tour (ordre de passage, tour d’un joueur, embranchements, Blink, Station, objets, déconnexion pendant son tour, télé absente) ; suite de bout en bout adaptée.

## 11. Étapes proposées

1. **Maquette jouable Godot** (jetable) : une vingtaine de cases dans un quartier décoré, un pion, le dé, la caméra qui suit, la carte joueur en bas, le rythme de la table. Rocma la regarde sur sa télé et valide rythme, taille et style avant la suite.
2. **Game design** : tracé de 64 cases, règles tour par tour, re-simulation de l’économie.
3. **Moteur serveur tour par tour**, protocole et tests.
4. **Plateau Godot complet** et pont avec Next.
5. **Téléphones** : écrans « À toi de jouer » et « Au tour de … ».
6. **Intégration**, tests de bout en bout, performances sur la télé, export Godot dans le mode production.

## 12. Laissé au constructeur

Organisation des scènes et scripts Godot, technique d’ombrage et de contours, choix précis des modèles dans la liste validée, réglages fins de caméra dans les limites de la section 9, découpage interne du moteur serveur, format exact des messages du pont dans le cadre de la section 6.

## 13. Arbitrages complémentaires (relecture du 18/12)

Décisions prises par Claude après la relecture ; Rocma peut les corriger.

- **Mini-jeu** : un par manche, après le tour de tous les joueurs, comme aujourd’hui. L’iframe Godot est masquée une fois par manche.
- **Ordre de passage** : fixé au début de la partie par le dé d’ordre, inchangé ensuite ; le mini-jeu ne rapporte que des pièces et l’objet gratuit, comme dans Mario Party.
- **Pas de double moteur** : la refonte se fait sur une branche Git (`refonte/plateau-godot`). `main` garde le socle actuel (moteur simultané et plateau React Three Fiber) jusqu’à ce que la nouvelle version passe la partie de test ; c’est la solution de repli. Une fois la refonte fusionnée, `packages/plateau3d` et l’ancienne boucle sont supprimés.
- **Chemin critique** : le moteur serveur tour par tour (étapes 2 et 3) démarre en parallèle de la maquette Godot, puisque le tour par tour est décidé quel que soit le rendu. Si la maquette est refusée, on la reprend jusqu’à validation ; le moteur n’en dépend pas.
- **Ordre des coupes si le temps manque** : 1) scènes spéciales et gros plans, 2) décor secondaire des quartiers, 3) animations de réaction des pions. Ne sont jamais coupés : la caméra qui suit, le rythme de la table, la lisibilité, les cartes joueurs.
- **Modèles 3D** : la maquette démarre avec des formes simples si les packs CC0 ne sont pas encore validés ; aucune étape n’est bloquée par leur téléchargement.
- **Qualité graphique** : un réglage « haute » ou « basse » est transmis par le pont (`config`) ; « basse » coupe ombres, contours et une partie du décor pour un appareil faible.
- **Appareil du 31** (réponse de Rocma : pas encore décidé) : on vise un PC branché à la télé en HDMI, avec le réglage « basse » prêt pour un navigateur de télé connectée.
- **Modèles CC0 validés par Rocma** : Kenney Space Kit, Nature Kit et Platformer Kit (kenney.nl), Quaternius Ultimate Space Kit (quaternius.com), rangés dans `apps/plateau-godot/assets/tiers/` avec leurs licences ; taille vérifiée avant chaque téléchargement, arrêt au-delà de 300 Mo par pack.
