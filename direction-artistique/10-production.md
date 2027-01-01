# 10. Production d’ici le 31

**État au 30 décembre 2026.** C’est le plan du 18 décembre, gardé pour l’histoire. Il était écrit pour un plateau plat en PixiJS ; le jeu est passé à Godot et à la 3D le même jour, et l’interface a changé le 30 décembre. Les colonnes « État » et « Effort » ne disent donc plus où on en est. Ce qui sert encore : les sources libres et leurs licences, et la marche à suivre pour ajouter un asset, à la fin.

Hypothèse : pas d’illustrateur. Les assets sortent du générateur (`outils/generer.py`) ou sont dessinés en SVG simple par un développeur front. Les priorités suivent l’ordre de construction du PRD ; P0 correspond à la version minimale garantie (étapes 1 à 3, 3 mini-jeux, boutique à 3 objets).

Légende : **fait** = livré dans `assets/` ou `system/` ; effort en heures pour une personne ; « front » = n’importe quel développeur front de l’équipe.

## P0 : version minimale garantie

| Asset | État | Effort restant | Qui |
| --- | --- | --- | --- |
| Tokens CSS et JSON, polices locales, composants de base | fait (`system/`) | 1 h d’intégration dans Next.js | Rocma |
| Logo (empilé, horizontal, petit, mono, symbole, favicon) | fait | aucun | personne |
| Blink ouvert, fermé, animation CSS | fait | 2 h pour l’animation en Pixi | front |
| 10 pions (SVG à `currentColor` + 10 paires colorées) | fait | 2 h : feuille de sprites et clignement en Pixi | front |
| 6 cases (bleue, rouge, Blink, Station, Chaos, générique) | fait | 1 h : feuille de sprites | front |
| Pièce, dés de 1 à 6 | fait | aucun | personne |
| Ciel (tuile raccordable) | fait | aucun | personne |
| Plateau 1 : habillage du tracé du game designer | exemple fait (Potager de Saturne) | 4 h : décor final sur le vrai tracé | front + game designer |
| HUD télé : tour, classement, bandeau | maquetté (planche) | 4 h | front |
| Lobby télé avec vrai QR code | maquetté (`maquettes/ecrans.html`) | 3 h (bibliothèque de QR code à choisir, vérifier sa licence) | Rocma |
| Téléphone : rejoindre, profil, attente, dé, objets | maquettés | 8 h | Rocma |
| Transition paupières | CSS fait (`mouvement.css`) | 2 h en Pixi | front |
| Gain et perte de pièces au récap | CSS fait | 2 h en Pixi | front |
| Intro, interface type et résultats de mini-jeu (gabarit commun) | maquettés | 6 h, dans le modèle de mini-jeu | Rocma |
| 10 sons de base (clin d’œil, pas, gain, perte, transition, embarquement, minuteur, achat, fin, clic) | à faire | 3 h (Kenney + jsfxr) | n’importe qui |
| Boucle musicale de plateau | à choisir | 1 h | n’importe qui |

Total P0 restant : environ 39 h, réparties sur plusieurs personnes.

## P1 : boutique, Blinks bonus, fin (étapes 4 et 5)

| Asset | État | Effort | Qui |
| --- | --- | --- | --- |
| La Station (écran téléphone) | maquettée | 3 h | front |
| Icônes des objets du 31 (3 à 6, style des maquettes : formes simples, contour nuit) | 2 exemples dessinés | 1 h par objet | front |
| Achat d’un Blink (télé et téléphone) | décrit (`08`) | 4 h | front |
| Le Blink change de place | décrit | 2 h | front |
| Scène « chiper des pièces » | décrite | 4 h | front |
| Case Chaos : scène de roue | décrite | 4 h | front |
| Blinks filants et classement final, podium | maquettés | 6 h | front |
| États des pions (en orbite, Capitaine) | décrits | 2 h | front |

## P2 : si le temps le permet

| Asset | Effort | Qui |
| --- | --- | --- |
| Mira (fichier fait) : apparitions et bulles | 4 h | front |
| Plateaux 2 et 3 (Laverie orbitale, Fête foraine de la Petite Ourse) | 6 h chacun | front + game designer |
| Expressions des pions (joie, surprise, orbite) | 4 h | front |
| Animation de décor (une par plateau) | 2 h chacune | front |
| Voix maison ou babillage de Mira | 3 h | n’importe qui |
| Musique propre à chaque mini-jeu | 1 h chacun | n’importe qui |

## Ce qu’on prend en bibliothèque libre

| Besoin | Source | Licence | Remarque |
| --- | --- | --- | --- |
| Polices | Google Fonts / dépôt google/fonts : Lilita One, Winky Sans et trois signes de Grandstander depuis le 30 décembre ; Unbounded et Atkinson Hyperlegible Next et Mono avant | SIL OFL 1.1 | les nouvelles dans `apps/web/src/styles/fonts/`, les anciennes aussi dans `system/fonts/` ; chaque licence est à côté de sa police (`*-OFL.txt`) |
| Icônes d’interface (réglages, son, retour, partager) | [Phosphor](https://github.com/phosphor-icons/homepage) (graisse Bold, proche de nos contours épais) | MIT | ou [Lucide](https://lucide.dev/license) (ISC) ou [Tabler](https://github.com/tabler/tabler-icons/blob/main/LICENSE) (MIT) ; une seule famille dans tout le jeu |
| Icônes de jeu (objets, effets de Chaos) | [game-icons.net](https://game-icons.net/about.html) | CC BY 3.0 : créditer l’auteur | à redessiner au contour nuit épais pour rester dans le style ; sinon [Kenney Board Game Icons](https://kenney.nl/assets/board-game-icons) (CC0) |
| Planètes de décor (dépannage) | [Kenney Planets](https://kenney.nl/assets/planets) | CC0 | style différent du nôtre : à recolorer et recouvrir d’un contour nuit |
| Sons et musiques | voir `09-son.md` | CC0, CC BY, licences propres | noter chaque fichier dans `CREDITS.md` |

À ne pas utiliser : images de jeux existants, captures de Game UI Database, illustrations Dribbble, sons extraits de jeux ou de vidéos.

## Comment ajouter un asset

1. Dessiner dans la boîte standard (120 × 120 pour pions et cases, 24 × 24 pour les icônes d’interface), trait d’encre, aplats, couleurs de `apps/web/src/styles/tokens.css`.
2. Si c’est une forme récurrente, l’ajouter à `outils/formes.py` et relancer `python3 outils/generer.py --dessins`. Une icône d’interface va dans le composant `Icone`.
3. La vérifier à 40 px, en niveaux de gris, sur du papier et sur les cinq sols clairs.
4. Une couleur nouvelle passe par `outils/couleurs.py` avant d’être utilisée.
5. Lui écrire sa fiche dans la vitrine : `DESIGN.md` § 10. Un test échoue tant qu’elle manque.
