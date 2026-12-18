# Décisions prises pour le MVP

18 décembre 2026. Rocma a délégué les choix restants (« choisis le plus logique »). Chaque décision peut être revue ; elle s’applique au code tant qu’elle n’est pas changée ici.

## Produit

| Sujet | Décision | Appui |
|---|---|---|
| Direction artistique | Piste « Ciel de poche » validée. `DESIGN.md` fait foi pour toute l’interface | `direction-artistique/README.md` |
| Mira, l’animatrice | Gardée, discrète : entrée en coin, 2 s au plus, jamais au centre. Pas de voix, seulement des effets sonores | `direction-artistique/03-univers.md`, `09-son.md` |
| Vocabulaire | « Capitaine » pour le chef de partie, « la Station » pour la boutique, « Blinks filants » pour les bonus de fin, « Clin d’œil n° X » pour annoncer un mini-jeu | DA |
| Plateau | « Anneau et navettes » (30 cases, 3 navettes), habillé en « Potager de Saturne » (décor déjà dessiné par la DA) | `game-design/05-plateaux.md`, `plateaux/anneau-navettes.json` |
| Économie | Valeurs de `game-design/simulation/reglages.json`. Prix du Blink variable selon le nombre de tours (10 à 30 pièces). Gains de mini-jeu de 8 à 2 pièces selon le rang ; la maquette de résultats de la DA s’aligne sur ces valeurs | `game-design/02-economie.md` |
| Nombre de tours | Calculé à partir de la durée choisie et du nombre de joueurs (formule du game design) : 60 min donnent 12 tours à 3 ou 4 joueurs, 10 à 8 | `game-design/07-regles-generales.md` |
| Phase objets et dé | Une fenêtre commune de 15 s (objets jusqu’à 10 s), résolution en trois couches | `game-design/01-boucle-de-tour.md` |
| Objets | Les 9 objets du 31 | `game-design/04-objets-et-boutique.md` |
| Case Vol de Blink | Gardée (une seule sur le plateau, immunité de 2 tours) | `game-design/03-cases.md` |
| Blinks filants | 2 catégories tirées parmi celles annoncées au lobby, 1 Blink chacune | `game-design/06-bonus-de-fin.md` |
| Arrivée en cours de partie | Permise jusqu’au tour 3 ; un absent est retiré après 4 tours | `game-design/07-regles-generales.md` |
| Mini-jeux | Hors du MVP, sauf un **mini-jeu de démonstration** (« Compte juste », l’exemple du contrat) qui sert à tester la boucle complète | `game-design/08-contrat-mini-jeu.md` |
| Mode test | Le Capitaine peut ajouter des bots dans le lobby, pour tester seul avec un téléphone | besoin de test |

## Technique

| Sujet | Décision |
|---|---|
| Conteneurs | Docker Compose : `db` (PostgreSQL), `server` (moteur de jeu), `web` (Next.js) |
| Interface | Next.js (App Router, TypeScript) pour la télé et les téléphones |
| Plateau sur la télé | Three.js via React Three Fiber, au lieu de la 2D recommandée au départ : choix de Rocma pour un plateau plus beau. Le style reste celui de la DA (aplats, contours, ciel étoilé) |
| Temps réel | Colyseus, serveur faisant autorité sur l’état |
| Base de données | PostgreSQL, accès par Prisma |
| Réseau | Pour l’instant en local : la télé et les téléphones passent par l’adresse IP du PC sur le réseau local |
| Délégation | Copilot CLI pour l’infrastructure Docker. Agy n’est plus installé (rangé le 17/12 dans `~/.claude/backups/`) : pas utilisé tant que Rocma ne le réinstalle pas |
