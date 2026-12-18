# Direction artistique de Blink Party

Livrables du 18 décembre 2026 pour une version jouable le 31. La référence opérationnelle des développeurs est `../DESIGN.md` ; ce dossier en donne les raisons, les variantes et les fichiers.

## Sommaire

| Fichier | Contenu |
| --- | --- |
| [01-inspirations.md](01-inspirations.md) | Références commentées, par thème, avec liens |
| [02-pistes.md](02-pistes.md) | Trois pistes comparées : Ciel de poche, Le Grand Clin, Les Zieux |
| [03-univers.md](03-univers.md) | Récit, lieu, Mira l’animatrice, ton, vocabulaire du jeu |
| [04-identite.md](04-identite.md) | Logo, Blink, palette et contrastes, typographies |
| [05-joueurs.md](05-joueurs.md) | Huit couleurs, huit astres, test daltonisme, pions à huit sur une case |
| [06-plateau-et-cases.md](06-plateau-et-cases.md) | Habillage du plateau, cases, trois décors |
| [07-ecrans.md](07-ecrans.md) | Écrans télé et téléphone |
| [08-motion-et-feedback.md](08-motion-et-feedback.md) | Animations et durées |
| [09-son.md](09-son.md) | Direction sonore et sources libres |
| [10-production.md](10-production.md) | Assets à produire d’ici le 31, par priorité |
| [planche.html](planche.html) | Planche visuelle autonome (s’ouvre dans un navigateur) |
| [maquettes/ecrans.html](maquettes/ecrans.html) | Maquettes des autres écrans clés |
| [sources.md](sources.md) | URL consultées |
| `system/` | Design system : `tokens.css`, `tokens.json`, `polices.css`, `composants.css`, `mouvement.css`, `fonts/` |
| `assets/` | SVG prêts à l’emploi : logo, Blink, 8 pions, 6 cases, Mira, pièce, dés, plateau d’exemple |
| `outils/` | Générateur Python, vérification des couleurs, scripts de capture |
| `captures/` | Captures de la planche et simulations de vision |

## Résumé

Blink Party a besoin d’une identité qui se lit sur une télé à 3 m, distingue huit joueurs d’un coup d’œil et se produit en quelques jours par des développeurs. Trois pistes ont été étudiées. **La piste recommandée, « Ciel de poche », est développée entièrement** et prête à l’emploi.

L’idée : un petit ciel où les étoiles font la fête et se reconnaissent à un clin d’œil. Le plateau est une constellation tracée autour d’une petite planète ; les cases sont les étoiles de la constellation, reliées en pointillés. Les joueurs sont huit petits astres à deux yeux (Anneau, Croissant, Comète, Caillou, Soleil, Nuage, Satellite, Fusée). Le Blink, monnaie de victoire, est un œil jaune qui fait un clin d’œil. Mira, une étoile variable, anime la soirée sans voix.

Trois règles portent tout le système :
- **Le jaune n’appartient qu’au Blink.** À 3 m, tout ce qui est jaune vaut une victoire. Les pièces sont argentées.
- **Une couleur et une forme par joueur.** Les huit silhouettes restent distinctes en niveaux de gris ; les couleurs ont été choisies par calcul (simulation de Machado 2009, écart minimal de 10 ΔE00 entre deux joueurs pour les trois daltonismes).
- **Rien sous 36 px à la télé**, zone sûre de 5 %, et des transitions « paupières » qui ferment l’écran comme un œil.

Le nom faisait penser le client à l’espace : il y a une raison. Le comparateur à clignotement (*blink comparator*) alternait deux photos du ciel pour repérer ce qui bougeait ; c’est avec lui que Clyde Tombaugh a trouvé Pluton en 1930. Les étoiles qui « clignotent » (scintillation, étoiles variables comme Mira ou Algol) donnent le reste du vocabulaire.

## Pourquoi cette piste

- Elle réunit les deux envies du client, le clin d’œil et l’espace, sans forcer : une constellation est déjà un chemin de plateau.
- Fond sombre uni : pas d’éblouissement dans un salon le soir, des couleurs de joueur qui ressortent, aucun dégradé coûteux pour une télé peu puissante.
- Tout est géométrique (cercles, croissants, polygones) : les assets sortent d’un script, et un développeur peut en ajouter sans illustrateur.
- Elle réutilise le travail d’Aperçu, autre projet du même client : palette de fond, étoile, ciel, police de texte, structure du design system et générateur. Ce sont des jours gagnés sur 13.
- Elle évite les ressemblances : pas d’étoile à visage (Mario Party), pas de mascotte qui cligne en guise de logo (Mailchimp), pas de trio rose, bleu, vert (Lovers in a Dangerous Spacetime).

## Ce qui vient d’Aperçu

Repris avec l’accord du client, copié ici sans rien modifier dans `/home/rocma/Dev/apercu/` :

| Élément | Tel quel ou adapté |
| --- | --- |
| Couleurs outremer, nuit, rue, ciel relevé, ciel trait, lampe, brume, store, vitrine | tel quel (rôles redéfinis : le store devient la case rouge) |
| Étoile à huit rais inégaux (`etoile_path`, `FORME`) | telle quelle, pour le ciel du plateau, la couronne de Mira et la gravure des pièces |
| Champ d’étoiles et scintillement (`champ_etoiles`, `.sc`) | adapté : rayons plus grands pour la télé |
| Atkinson Hyperlegible Next (fichiers woff2 et licence OFL) | tel quel |
| Structure `system/` (tokens CSS et JSON, polices, composants) et méthode du générateur Python | adaptée |
| Méthode du logo : mot vectorisé depuis une police, une lettre retravaillée, notes de construction | adaptée (Unbounded, point du i remplacé par le Blink) |
| Règles de mouvement (transform et opacity seulement, délais irréguliers, arrêt sous `prefers-reduced-motion`) et courbe « entrée-sortie » | telles quelles |

Ce qui n’est pas repris : Young Serif, l’étoile-cédille du logo, les vitrines, le ton calme. Blink Party reste plus festif et plus contrasté.

## Régénérer

```
cd direction-artistique
python3 outils/generer.py            # assets/, system/tokens.json, planche.html
python3 outils/couleurs.py           # contrastes et daltonisme
NODE_PATH=<node_modules contenant playwright> node outils/capture.js planche.html captures/planche.png 1440 900
```

Python 3 et fontTools ; Playwright seulement pour les captures.

## Reste à décider par le client

- Valider la piste (ou en choisir une autre dans `02-pistes.md`).
- Garder Mira ou s’en passer pour le 31 (elle n’est pas indispensable).
- Valider « la Station » pour la boutique et « Capitaine » pour le chef de partie.
- Choisir le décor du premier plateau parmi les trois proposés, avec le game designer.
- Une voix enregistrée par l’équipe pour Mira, ou aucune voix.
