# Famille 10 · Photo, micro et sons

Mécanique commune : le jeu utilise un capteur du téléphone (caméra, micro) ou de la télé (son). C’est la famille qui exploite le mieux le téléphone et celle qui porte le plus de risques techniques (permissions, navigateur intégré, formats). Aucun de ces jeux n’est proposé pour la version minimale.

Durées et efforts : estimations de design.

## Jeux sources

| Fiche | Jeu source | Dossier | Verdict |
|---|---|---|---|
| H1 · Chasse à la couleur | Photo couleur (Color Shoot) | Everybody 1-2-Switch! | B |
| H2 · Retouche de visages | Hyperface (Pack 12) | Jackbox | B |
| H3 · Bruitage | Earwax (Pack 2) | Jackbox | B |
| H3 · Bruitage | Hear Say (Pack 11) | Jackbox | B |

## Fiche H1 · Chasse à la couleur (clin d’œil à Photo couleur)

| Champ | Contenu |
|---|---|
| Jeux sources | Photo couleur (Color Shoot, Everybody 1-2-Switch!) |
| Principe affiché | « La télé affiche une couleur. Photographie un objet de cette couleur dans la pièce. » |
| Télé | Un grand aplat de couleur, un minuteur de 20 s, puis les couleurs capturées de chacun à côté de la cible |
| Téléphone | Viseur de caméra avec un rectangle central ; un bouton de capture |
| Déroulé et minutage | Explication 15 s. 5 couleurs de 20 s de recherche et 6 s de révélation. Résultats 15 s. Total : 15 + 5 × 26 + 15 = **160 s (2 min 40)** |
| Joueurs | Minimum 3, maximum 8 |
| Classement | Distance entre la couleur capturée (moyenne du rectangle central) et la cible ; départage : distance cumulée, puis tirage. Seule la valeur de couleur quitte le téléphone, la photo reste locale |
| Interactions | Les joueurs se déplacent dans la pièce, se prennent des objets, s’entraident |
| Contenu | 30 couleurs cibles |
| Dépendances | **Caméra** (permission, HTTPS), calcul de couleur dans le navigateur ; lumière de la pièce |
| Effort | **M** |
| Risques | Permission refusée ou navigateur intégré qui bloque la caméra ; balance des blancs qui fausse la couleur ; daltonisme (nommer la couleur sur la télé) ; vie privée (ne rien envoyer d’autre que la valeur) |

## Fiche H2 · Retouche de visages (clin d’œil à Hyperface)

| Champ | Contenu |
|---|---|
| Jeux sources | Hyperface (Pack 12) |
| Principe affiché | « Déforme un visage pour qu’il réponde à la consigne. Le groupe vote. » |
| Télé | Le visage retouché et la consigne |
| Téléphone | Selfie ou visage fourni, outils de déformation |
| Déroulé et minutage | 15 + 40 + 5 duels × 12 + 15 = **130 s (2 min 10)** à partir de 3 duels ; à ajuster |
| Joueurs | Minimum 4, maximum 8 |
| Classement | Duels gagnés ; départage par votes bruts |
| Interactions | Fortes |
| Contenu | Consignes de retouche à écrire |
| Dépendances | **Caméra et traitement d’image**, droit à l’image des joueurs |
| Effort | **L** |
| Risques | Droit à l’image, moqueries, performance du traitement sur vieux téléphones : hors périmètre du 31 |

## Fiche H3 · Bruitage (clin d’œil à Hear Say et Earwax)

| Champ | Contenu |
|---|---|
| Jeux sources | Hear Say (Pack 11), Earwax (Pack 2) |
| Principe affiché | « Joue la scène avec ta voix et des bruits. Le groupe désigne le plus convaincant. » |
| Télé | Une scène décrite, puis les enregistrements joués dans un ordre mélangé |
| Téléphone | Bouton d’enregistrement de 8 s, écoute de contrôle |
| Déroulé et minutage | 15 + 3 × (8 + 25 + 6) + 15 = **147 s (2 min 27)** |
| Joueurs | Minimum 4, maximum 8 |
| Classement | Votes reçus ; départage : votes uniques, puis tirage |
| Interactions | Fortes (on rit des voix) |
| Contenu | 30 scènes ; Earwax demande une **bibliothèque de sons** libres de droits à constituer |
| Dépendances | **Micro** (permission), enregistrement dans le navigateur, transfert audio, audio de la télé |
| Effort | **L** |
| Risques | Format d’enregistrement selon le navigateur du téléphone, volume, permission refusée |
