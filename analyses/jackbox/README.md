# Analyse de Jackbox Games, pour Blink Party

Dossier de game analyst, relevé au 2026-12-18. Référence directe de Blink Party pour le jeu de soirée où le téléphone sert de manette.

## Sommaire

- [01 Fiche d’identité](01-fiche-identite.md)
- [02 Concept et public](02-concept-et-public.md)
- [03 Boucle de jeu et durée](03-boucle-de-jeu.md)
- [04 Jeux : index et tableau récapitulatif](04-jeux/00-index.md) puis un fichier par pack dans `04-jeux/`
- [05 Packs et contenu, versions françaises](05-packs-et-contenu.md)
- [06 Progression et rétention](06-progression-et-retention.md)
- [07 Contrôles et accessibilité](07-controles-et-accessibilite.md)
- [08 UX et UI](08-ux-ui.md)
- [09 Direction artistique et audio](09-direction-artistique-et-audio.md)
- [10 Technique, système jackbox.tv](10-technique.md)
- [11 Business et marketing](11-business-et-marketing.md)
- [12 Réception](12-reception.md)
- [13 Forces et faiblesses](13-forces-faiblesses.md)
- [14 Enseignements pour Blink Party](14-enseignements-pour-blink-party.md)
- [Sources](sources.md)

## Résumé exécutif

Jackbox Games, studio de Chicago issu de Jellyvision (*You Don’t Know Jack*, 1995), vend depuis 2014 des jeux de soirée où l’écran partagé affiche le jeu et où chacun joue sur son téléphone via jackbox.tv, avec un code à 4 lettres, sans application ni compte. Le catalogue au 18 décembre 2026 compte 70 titres distincts : 12 Party Packs de cinq jeux, le Naughty Pack (3 jeux) et sept jeux vendus seuls.

Le cœur du produit est le contenu écrit, dessiné ou voté par les joueurs, avec un public qui peut voter sans jouer (jusqu’à 10 000 annoncés sur la plupart des jeux). Les parties sont courtes : 15 minutes annoncées pour 38 jeux sur 70, moyenne 16,9 minutes, médiane 15. Avec le temps hors jeu (estimation), un jeu prend 20 à 25 minutes et une soirée de trois jeux 1 h à 1 h 15.

Côté affaires, la marque a connu un pic pendant la pandémie (200 millions de joueurs revendiqués en 2020), puis un recul reconnu. Depuis 2024, le studio sort des jeux autonomes, a conclu un partenariat avec Netflix (avril 2026) et lance une activité d’édition tierce. La réception presse est solide mais inégale d’un pack à l’autre (OpenCritic de 68 à 80).

Faiblesses utiles à Blink Party : localisation partielle (français surtout depuis le Pack 9), pas de progression, pas de documentation publique de l’architecture, accessibilité en texte uniquement. Opportunités : parcours pour joueurs qui n’écrivent pas, rétention par profils, jeu à distance natif, français natif. Détail dans `14-enseignements-pour-blink-party.md`.

## Chiffres clés

| Chiffre | Valeur | Source |
|---|---|---|
| Titres distincts | 70 (74 entrées au catalogue officiel) | [04-jeux/00-index.md](04-jeux/00-index.md) |
| Packs numérotés | 12 (2014 à 2026), pas de pack numéroté en 2024 | [W-PP] |
| Durée annoncée d’un jeu | moyenne 16,9 min, médiane 15 min, mode 15 min | [03-boucle-de-jeu.md](03-boucle-de-jeu.md) |
| Public max annoncé | 10 000 (Quiplash 3 et la plupart des jeux récents) | [JG-Quiplash3] |
| Joueurs revendiqués | 200 millions en 2020 | [W-PP] |
| Connexions depuis déc. 2022 | plus de 826 millions (parties rejointes) | [Press 2026] |
| Prix Party Pack 12 | 29,99 $ | [Epic] [Deku] |
| Fondation de Jellyvision Games | 1995 (rebaptisée Jackbox Games en 2013) | [W-JG] |
| Effectif | environ 40 (2020) | [W-JG] |

## Limites du dossier

Sources : Wikipédia, pages jackboxgames.com, Steam, extraits de presse. Plusieurs pages (support Jackbox, Fandom, certains sites de presse) étaient inaccessibles : les réglages exacts par jeu, la reconnexion, l’architecture réseau, les noms français et l’adaptation de l’humour sont marqués « non trouvé ». Les fiches de jeux ont été rédigées en parallèle puis relues par échantillon seulement. Voir `sources.md`.
