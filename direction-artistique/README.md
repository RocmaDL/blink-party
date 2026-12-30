# Direction artistique de Blink Party

Livrables du 18 décembre 2026 pour une version jouable le 31, mis à jour le 30 décembre. La référence opérationnelle des développeurs est `../DESIGN.md` ; ce dossier en donne les raisons, les variantes et les fichiers.

## 30 décembre 2026 : « Clin d’œil »

L’univers reste le même : le petit ciel, les huit astres, le Blink, le logo, les couleurs de joueur. C’est l’interface qui change. **Ce qui joue est ouvert, ce qui change cligne, ce qui compte est regardé.**

- Des sols clairs et du papier à la place du fond de nuit. La nuit reste au ciel du plateau, et au podium du film « Le but du jeu ».
- L’encre partout pour le texte, à la place du crème.
- Lilita One pour tout ce qui est court, Winky Sans pour les phrases, à la place d’Unbounded et d’Atkinson Hyperlegible.
- Un seul arc, celui de la paupière, pour tout ce qu’on touche ou qu’on lit. Plus de liseré ni de relief.
- Une annonce est un œil qui s’ouvre, se lit d’un coup et se referme. Les pions regardent ce qui compte.

[planche.html](planche.html) montre cette direction ; les règles sont dans `../DESIGN.md`. Dans les autres fichiers, ce qui date du 18 décembre et n’a plus cours est daté.

## Sommaire

| Fichier | Contenu |
| --- | --- |
| [01-inspirations.md](01-inspirations.md) | Références commentées, par thème, avec liens |
| [02-pistes.md](02-pistes.md) | Trois pistes comparées : Ciel de poche, Le Grand Clin, Les Zieux |
| [03-univers.md](03-univers.md) | Récit, lieu, Mira l’animatrice, ton, vocabulaire du jeu |
| [04-identite.md](04-identite.md) | Logo, Blink, palette et contrastes, typographies |
| [05-joueurs.md](05-joueurs.md) | Huit couleurs, huit astres, leurs regards, test daltonisme |
| [06-plateau-et-cases.md](06-plateau-et-cases.md) | Les cases, et le plateau plat d’avant la 3D |
| [07-ecrans.md](07-ecrans.md) | Ce que montre chaque écran, télé et téléphone |
| [08-motion-et-feedback.md](08-motion-et-feedback.md) | Animations et durées |
| [09-son.md](09-son.md) | Direction sonore et sources libres |
| [10-production.md](10-production.md) | Le plan du 18 décembre ; comment ajouter un asset |
| [planche.html](planche.html) | La planche de la direction, avec les vrais composants du jeu (s’ouvre dans un navigateur, sans réseau) |
| [maquettes/ecrans.html](maquettes/ecrans.html) | Premières maquettes, du 18 décembre, figées |
| [sources.md](sources.md) | URL consultées |
| `system/` | `tokens.css` et `polices.css` renvoient à ceux du site, `tokens.json` en est tiré. `composants.css` et `mouvement.css` : la première version, figée. `fonts/` : les polices d’avant |
| `assets/` | SVG d’origine : logo, Blink, 8 pions, 6 cases, Mira, pièce, dés, plateau d’exemple. Le jeu lit sa copie, `apps/web/public/da/` |
| `outils/` | Générateur de la planche et des dessins, vérification des couleurs, recette des polices, scripts de capture |
| `captures/` | `planche.png` : la planche d’aujourd’hui. Les autres datent du 18 décembre |

## Résumé

Blink Party a besoin d’une identité qui se lit sur une télé à 3 m, distingue huit joueurs d’un coup d’œil et se produit en quelques jours par des développeurs. Trois pistes ont été étudiées. **La piste recommandée, « Ciel de poche », a été validée** et développée entièrement.

L’idée : un petit ciel où les étoiles font la fête et se reconnaissent à un clin d’œil. Le plateau est une constellation tracée autour d’une petite planète ; les cases sont les étoiles de la constellation, reliées en pointillés. Les joueurs sont huit petits astres à deux yeux (Anneau, Croissant, Comète, Caillou, Soleil, Nuage, Satellite, Fusée). Le Blink, monnaie de victoire, est un œil jaune qui fait un clin d’œil. Mira, une étoile variable, anime la soirée ; depuis le 28 décembre, une voix dit les annonces.

Trois règles portent tout le système :
- **Le jaune n’appartient qu’au Blink.** À 3 m, tout ce qui est jaune vaut une victoire. Les pièces sont argentées.
- **Une couleur et une forme par joueur.** Les huit silhouettes restent distinctes en niveaux de gris ; les couleurs ont été choisies par calcul (simulation de Machado 2009, écart minimal de 10 ΔE00 entre deux joueurs pour les trois daltonismes).
- **Rien sous 36 px à la télé**, zone sûre de 5 %, et tout s’ouvre et se ferme comme un œil.

Le nom faisait penser le client à l’espace : il y a une raison. Le comparateur à clignotement (*blink comparator*) alternait deux photos du ciel pour repérer ce qui bougeait ; c’est avec lui que Clyde Tombaugh a trouvé Pluton en 1930. Les étoiles qui « clignotent » (scintillation, étoiles variables comme Mira ou Algol) donnent le reste du vocabulaire.

## Pourquoi cette piste

- Elle réunit les deux envies du client, le clin d’œil et l’espace, sans forcer : une constellation est déjà un chemin de plateau.
- Des aplats : aucun dégradé coûteux pour une télé peu puissante. Au 18 décembre, le fond était sombre pour ne pas éblouir un salon le soir. Les sols clairs du 30 décembre rouvrent cette question, à juger sur une vraie télé (`../DESIGN.md` § 2).
- Tout est géométrique (cercles, croissants, polygones) : les assets sortent d’un script, et un développeur peut en ajouter sans illustrateur.
- Elle réutilise le travail d’Aperçu, autre projet du même client : couleurs de nuit, étoile, ciel, structure du design system et générateur. Ce sont des jours gagnés sur 13.
- Elle évite les ressemblances : pas d’étoile à visage (Mario Party), pas de mascotte qui cligne en guise de logo (Mailchimp), pas de trio rose, bleu, vert (Lovers in a Dangerous Spacetime).

## Ce qui vient d’Aperçu

Repris avec l’accord du client, copié ici sans rien modifier dans `/home/rocma/Dev/apercu/` :

| Élément | Tel quel ou adapté |
| --- | --- |
| Couleurs outremer, nuit, rue, ciel relevé, ciel trait, lampe, brume, store, vitrine | tel quel (rôles redéfinis : le store devient la case rouge) |
| Étoile à huit rais inégaux (`etoile_path`, `FORME`) | telle quelle, pour le ciel du plateau, la couronne de Mira et la gravure des pièces |
| Champ d’étoiles et scintillement (`champ_etoiles`, `.sc`) | adapté : rayons plus grands pour la télé |
| Atkinson Hyperlegible Next (fichiers woff2 et licence OFL) | tel quel, jusqu’au 30 décembre |
| Structure `system/` (tokens CSS et JSON, polices, composants) et méthode du générateur Python | adaptée |
| Méthode du logo : mot vectorisé depuis une police, une lettre retravaillée, notes de construction | adaptée (Unbounded, point du i remplacé par le Blink) |
| Règles de mouvement (place, taille, inclinaison et opacité seulement, délais irréguliers, arrêt sous `prefers-reduced-motion`) et courbe « entrée-sortie » | telles quelles |

Ce qui n’est pas repris : Young Serif, l’étoile-cédille du logo, les vitrines, le ton calme. Blink Party reste plus festif et plus contrasté.

## Régénérer

```
cd direction-artistique
python3 outils/generer.py            # system/tokens.json et planche.html, d’après les fichiers du site
python3 outils/generer.py --dessins  # en plus, les SVG de assets/ (demande fontTools)
python3 outils/couleurs.py           # contrastes et daltonisme
NODE_PATH=<node_modules contenant playwright> node outils/capture.js planche.html captures/planche.png 1440 900
```

Relancer la première ligne quand un jeton ou un composant du site change (après `npm run composants`). Playwright sert seulement aux captures.

## Décidé depuis

Les questions laissées ouvertes le 18 décembre ont leur réponse dans `../mvp/00-decisions.md` : la piste est validée, Mira est gardée, le chef de partie s’appelle le Capitaine, le premier plateau est le Potager de Saturne, une voix dit les annonces. À l’écran, un seul nom pour la boutique : « la boutique ».

Le jeu reste compréhensible sans le son : chaque son double une image (PRD et principe d’accessibilité de la synthèse).
