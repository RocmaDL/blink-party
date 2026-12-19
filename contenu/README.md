# Contenu des mini-jeux du 31 décembre

Les fichiers JSON sont des lots statiques en français. Chaque fichier porte
`version` (version du format) et `elements` (éléments munis d’un identifiant
stable, qui ne change pas si le texte est corrigé).

L’image Docker du serveur ne copie que `contenu/mot-de-travers.json` (voir
`.dockerignore`) : les autres lots ne sont pas embarqués dans l’image.

| Mini-jeu | Fichier | Format d’un élément | Sélection | Lot livré |
|---|---|---|---:|---:|
| Quiz éclair | `quiz-eclair.json` | `question`, `choix` (4 réponses), `bonneReponse` (index de 0 à 3), `source` (URL), `difficulte` (1 à 3), `theme`, `verifie` | 120 questions | 144 |
| Pont secret | Aucun | Aucun contenu à charger : ponts, clés et choix sont générés pendant la partie. | Aucun | Aucun |
| Faux fait | `faux-fait.json` | `question` à compléter, `reponse` vraie, `source` (URL), `difficulte` (1 à 3), `theme`, `verifie` | 40 questions | 48 |
| Mot de travers | `mot-de-travers.json` | `motA`, `motB` | 60 paires | 72 |
| Vente aux enchères | `vente-aux-encheres.json` | `objet` à mettre aux enchères | 40 objets | 48 |
| Légende truquée | `legende-truquee.json` | `consigne` de dessin | 40 consignes | 48 |

## Règles d’écriture

- Garder des phrases courtes, concrètes et compréhensibles en quelques secondes
  sur une télévision. Limites contrôlées par `verifier.mjs` : question 120
  caractères, choix du quiz 36, réponse du Faux fait 64, paire 24 caractères
  par mot, objet 64 et consigne 100.
- Employer une orthographe française soignée, les accents et l’apostrophe
  typographique `’`. Mettre une espace insécable U+00A0 avant `:`, `?` et `!`.
- Rester drôle et bienveillant pour des adultes et des familles. Exclure les
  contenus choquants, humiliants, politiques ou religieux ainsi que les marques
  au cœur d’une question.
- Quiz éclair : une seule réponse incontestable parmi quatre propositions
  courtes et distinctes. Ne choisir que des faits vérifiables et stables ; chaque
  question comporte une URL d’encyclopédie ou de source officielle et une
  difficulté de 1 à 3. Répartir les questions entre France (géographie, histoire,
  gastronomie et langue), cinéma et séries, musique, sport, jeux, cuisine du
  monde, sciences du quotidien, art, records amusants et expressions françaises.
  Chaque thème contient 14 ou 15 questions ; les questions d’espace ou
  d’animaux ne dépassent jamais 15 % du lot et les questions de classement des
  planètes ne dépassent pas trois.
- Faux fait : la phrase invite à trouver une réponse vraie, claire et concise ;
  garder la réponse et la source fiable avec l’élément. Utiliser les mêmes
  thèmes que le quiz, avec 4 ou 5 éléments par thème. Ne pas transformer une
  incertitude en fait.
- Vérification factuelle : `verifie` vaut `true` uniquement après avoir ouvert
  la page source et lu une confirmation explicite de la question et de sa
  réponse. Toute entrée dont la source ne confirme pas clairement le fait doit
  être corrigée ou supprimée ; ne jamais marquer une entrée vérifiée par simple
  supposition.
- Mot de travers : deux mots proches par catégorie ou par son, mais bien
  distincts et connus de tous (fruits, métiers, animaux, objets, etc.). Le
  mini-jeu Passager clandestin lit la même liste et tire un seul mot parmi les
  144 (`motA` et `motB` de chaque paire).
- Vente aux enchères : un objet singulier, drôle et facile à se représenter.
  La valeur est tirée par le serveur ; elle ne figure donc pas dans ce lot.
- Légende truquée : une chose simple à dessiner au doigt sur un téléphone, sans
  détail fin ni connaissance particulière.

Lancer `node contenu/verifier.mjs` depuis la racine du dépôt pour contrôler les
cinq fichiers JSON, les champs, les identifiants, les textes et les quantités.
Le vérificateur impose aussi `verifie: true`, les thèmes autorisés et leur
répartition dans les deux lots de culture générale.
