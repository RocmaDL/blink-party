# Protocole `blink-hote/1`

Protocole entre l’hôte de rendu (le site Blink Party) et un mini-jeu affiché dans une iframe : page HTML, canvas ou export web Godot. Vue d’ensemble des types de rendu : [README.md](README.md).

Sources de référence :

| Fichier | Rôle |
| --- | --- |
| `apps/web/src/mini-jeux/hotes/protocole-hote.ts` | Types des messages, limites, vérification des messages du jeu |
| `apps/web/src/mini-jeux/hotes/HoteIframe.tsx` | L’hôte : iframe, canal, délai de `pret`, repli |
| `apps/web/public/mini-jeux/sdk/blink-hote.js` | SDK JavaScript pour le jeu (servi à `/mini-jeux/sdk/blink-hote.js`) |
| `apps/web/public/mini-jeux/sdk/blink.css` | Polices, jetons et classes de la bibliothèque de composants, pour une page HTML (fichier généré) |
| `outils/mini-jeu-godot/addons/blink_mini_jeu/BlinkMiniJeu.gd` | Module GDScript pour un jeu Godot |

## 1. Principe

- Le jeu ne reçoit que **sa vue**, celle que son module serveur envoie avec `ctx.tele.afficher` ou `ctx.telephone(id).afficher`. Il ne parle jamais au serveur, ne voit ni l’état de la partie ni un jeton de connexion.
- Sur le téléphone, le jeu envoie des messages ; l’hôte les transmet au serveur, qui les valide (taille, débit, schéma `messages`) avant `recevoir`. La télé n’envoie rien au serveur.
- Toute règle reste dans le module serveur. Le jeu dessine et transmet les gestes du joueur.

## 2. Canal

1. L’hôte monte l’iframe (`sandbox="allow-scripts"`, sans `allow-same-origin`, `referrerPolicy="no-referrer"`), cachée tant que le jeu n’est pas prêt. Il affiche « Chargement du mini-jeu… ».
2. À chaque chargement de la page (événement `load`), l’hôte crée un `MessageChannel` et envoie le message `init` par `window.postMessage(init, "*", [port])`. C’est le seul message qui passe par `window.postMessage` ; l’origine `"*"` est obligatoire, car l’iframe sandbox n’a pas d’origine. `init` ne contient rien de secret.
3. Le jeu garde le port reçu avec `init`. Tous les échanges suivants passent par ce port, dans les deux sens. Le SDK et le module GDScript n’acceptent `init` que s’il vient de la fenêtre parente, porte un port, et seulement une fois par chargement.
4. Le jeu répond `pret` quand il peut recevoir sa première vue. L’hôte rend alors l’iframe visible et envoie la dernière vue et la phase en cours.

Chaque message, dans les deux sens, porte le champ `protocole: "blink-hote/1"`.

## 3. Messages hôte → jeu

| `type` | Champs | Quand |
| --- | --- | --- |
| `init` | voir ci-dessous | À chaque chargement de la page, par `window.postMessage` avec le port |
| `vue` | `seq` (entier croissant à partir de 1), `vue` (la vue du module serveur, telle quelle) | Après `pret`, puis à chaque nouvelle vue. Rien n’est envoyé tant que la vue est `null` |
| `phase` | `nom` : `"intro"`, `"jeu"` ou `"resultats"` ; `finA` : fin de la sous-phase (heure du serveur, ms) ou `null` | Après `pret`, puis à chaque changement de sous-phase ou de `finA` |
| `pause` | aucun | L’onglet passe en arrière-plan, ou il l’est déjà au moment de `pret` |
| `reprise` | aucun | L’onglet revient au premier plan |

Champs de `init` :

| Champ | Contenu |
| --- | --- |
| `contrat` | `1` |
| `surface` | `"tele"` ou `"telephone"` |
| `joueur` | Téléphone seulement : `{ id, pseudo, astre, couleur }` |
| `langue` | `"fr"` |
| `reduireMouvements` | `true` si le navigateur demande moins de mouvement (`prefers-reduced-motion: reduce`) |
| `taille` | `{ largeur, hauteur }` de l’iframe en pixels CSS, au moment de `init`. Télé : 1728 × 972, la zone sûre, sans barre (876 de haut à l’essai). Aucun message ne signale un redimensionnement |
| `decalageHorloge` | Heure du serveur moins `Date.now()`, en ms, au moment de `init` |
| `vitesseHorloge` | 1 en partie ; 2 ou 4 dans la page de développement « jouer seul » |
| `finA` | Fin de la sous-phase en cours (heure du serveur) ou `null` |
| `jetons` | Les valeurs du système de design (`apps/web/src/styles/tokens.css`), sans les deux tirets, prêtes à l’emploi : `{ "encre": "#0E1652", "papier": "#FFFFFF", "sol": "#94DAFF"… }` |

`pause` et `reprise` sont informatifs : le serveur continue. Le jeu peut suspendre ses animations et son rendu.

## 4. Messages jeu → hôte

| `type` | Champs | Effet |
| --- | --- | --- |
| `pret` | aucun | L’hôte rend le jeu visible, envoie la vue et la phase |
| `envoyer` | `message` : valeur JSON, 2 Ko au plus | Téléphone : transmis au module serveur comme message du joueur. Télé : ignoré |
| `son` | `id` : chaîne de 1 à 40 caractères | Télé : joue ce son du cœur s’il figure dans `sons` du manifeste. Téléphone : ignoré |
| `erreur` | `texte` : chaîne, tronquée à 200 caractères | L’hôte l’écrit dans la console et affiche l’écran de repli |

L’hôte vérifie chaque message (`lireMessageJeu`) et **ignore sans réponse** tout ce qui n’est pas conforme : mauvais `protocole`, type inconnu, champ manquant, valeur non sérialisable, trop gros.

## 5. Limites

| Limite | Valeur | Source |
| --- | --- | --- |
| Message `envoyer` | 2048 octets (JSON, UTF-8) : la même limite que le serveur | `MESSAGE_MAX_OCTETS` |
| Enveloppe jeu → hôte, `envoyer` compris | 4096 octets | `ENVELOPPE_MAX_OCTETS` |
| Débit | 10 messages par seconde, au-delà le surplus est ignoré. Une seule fenêtre d’une seconde, partagée entre `envoyer` et `son`, remise à zéro à chaque chargement de la page | `DEBIT_MAX_PAR_SECONDE` |
| Délai de `pret` | 10 s par défaut, réglable avec `delaiPretMs` dans le manifeste (l’exemple Godot met 30 s) | `DELAI_PRET_MS` |
| Texte d’`erreur` | 200 caractères | `TEXTE_ERREUR_MAX` |

Le serveur applique ensuite ses propres contrôles : 2 Ko, 10 messages par seconde et par joueur, schéma `messages`.

## 6. Repli

L’hôte remplace l’iframe par un écran de repli dans deux cas :

- pas de `pret` dans le délai, compté à partir du montage, puis de nouveau à chaque chargement de la page (y compris un rechargement fait par le jeu lui-même) ;
- message `erreur` reçu.

Textes du repli : « L’écran de ce mini-jeu ne répond pas. La partie continue. » sur la télé ; « Ce mini-jeu ne se charge pas » et « Regarde la télé : la partie continue. » sur le téléphone. Le repli reste affiché jusqu’à ce que l’adresse de l’iframe change. La partie n’est pas touchée : le module serveur continue, et le moteur coupe le jeu à la fin de la phase.

## 7. Isolation

- L’iframe tourne sans origine : pas de cookies, pas de `localStorage`, pas de `fetch` authentifié vers le site, pas d’accès à la page parente.
- L’`url` du manifeste est un chemin servi par le site, jamais une adresse fournie par un joueur.
- Un jeu Godot charge son `.wasm` et son `.pck` avec `fetch` depuis cette origine vide : il faut un en-tête `Access-Control-Allow-Origin`. La route de développement `/dev/exemples/…` (`apps/web/src/app/dev/exemples/[...chemin]/route.dev.ts`) le pose, avec `Content-Security-Policy: sandbox allow-scripts`, `X-Content-Type-Options: nosniff` et `Cache-Control: no-store`. En production, `next.config.ts` pose `Access-Control-Allow-Origin: *` sur les fichiers de `apps/web/public/mini-jeux/` (adresses `/mini-jeux/…`).

## 8. Horloge et vitesse

Toutes les heures du protocole (`finA` des messages `phase`, les heures que le module serveur met dans ses vues) sont des heures du serveur, en ms. Le jeu les compare à son estimation de l’heure du serveur :

```
heure du serveur = heureServeurAInit + (heure locale − heureLocaleAInit) × vitesseHorloge
heureServeurAInit = Date.now() à l’init + decalageHorloge
```

C’est ce que calculent `hote.maintenant()` (SDK) et `BlinkMiniJeu.maintenant_ms()` (GDScript). Ne pas compter avec `Date.now()` seul : le téléphone n’est pas à l’heure du serveur, et dans la page « jouer seul » le temps peut aller deux ou quatre fois plus vite.

## 9. SDK JavaScript

Un fichier, sans dépendance : `/mini-jeux/sdk/blink-hote.js`. Exemple complet : `apps/web/exemples/cibles/index.html`.

```html
<script src="/mini-jeux/sdk/blink-hote.js"></script>
<script>
  const hote = BlinkHote.demarrer({
    surInit(init) { /* surface, joueur, taille, langue, reduireMouvements… */ },
    surVue(vue, seq) { /* dessiner la vue */ },
    surPhase(nom, finA) { /* "intro" | "jeu" | "resultats" */ },
    surPause() {},
    surReprise() {},
  });
  // une fois les images et les sons chargés :
  hote.pret();
</script>
```

| Méthode | Effet |
| --- | --- |
| `pret()` | Envoie `pret`. Appelée avant `init`, elle attend `init` puis l’envoie. Un seul `pret` par chargement |
| `envoyer(message)` | Envoie `envoyer`. Renvoie `false` si le canal n’est pas encore ouvert |
| `jouerSon(id)` | Envoie `son` |
| `signalerErreur(texte)` | Envoie `erreur` : l’hôte passe au repli |
| `maintenant()` | Heure du serveur estimée (section 8) |
| `init()` | Le message `init` reçu, ou `null` avant |
| `jeton(nom)` | Valeur d’un jeton de design : `hote.jeton("encre")`. Chaîne vide avant `init` ou si le nom est inconnu |

Tous les rappels sont facultatifs. **Une exception dans un rappel est attrapée et envoyée comme `erreur`** (« nomDuRappel : message ») : l’hôte affiche alors le repli. Un `surVue` doit donc supporter toute vue que le module serveur peut envoyer.

## 10. Module GDScript

`outils/mini-jeu-godot/addons/blink_mini_jeu/BlinkMiniJeu.gd`, sur le modèle du pont du plateau (`apps/plateau-godot/scripts/pont/pont.gd`). Pour la **télé seulement**.

Installation : copier le dossier `addons/blink_mini_jeu/` dans le projet Godot et le déclarer en autoload sous le nom `BlinkMiniJeu` (voir `outils/mini-jeu-godot/project.godot`).

| Signal | Paramètres |
| --- | --- |
| `init_recu` | `init: Dictionary` |
| `vue_recue` | `vue: Variant`, `seq: int` |
| `phase_recue` | `nom: String`, `fin_a: float` (`-1.0` quand `finA` est `null`) |
| `pause_changee` | `en_pause: bool` |

| Méthode | Effet |
| --- | --- |
| `pret()` | Envoie `pret` (attend `init` s’il n’est pas encore arrivé) |
| `envoyer(message)` | Envoie `envoyer` (sans effet sur la télé, voir section 4) |
| `jouer_son(id)` | Envoie `son` |
| `signaler_erreur(texte)` | Envoie `erreur` |
| `maintenant_ms()` | Heure du serveur estimée (section 8) |
| `jeton(nom)` | Valeur d’un jeton de design, en chaîne : `jeton("r-carte")`. Vide avant `init` ou si le nom est inconnu |
| `couleur(nom, repli)` | Couleur d’un jeton : `couleur("encre")`. `repli` sert avant `init` et dans l’éditeur |
| `simuler_message(texte)` | Traite un message de l’hôte donné en JSON : pour les tests et l’éditeur |

Propriétés : `actif` (vrai dans un navigateur), `init` (dernier `init` reçu).

Seules des chaînes JSON traversent le pont JavaScript ; les vues arrivent comme des `Dictionary` et des `Array`, décodés par `JSON` de Godot (les nombres y sont des `float`). Hors navigateur (éditeur, tests), `actif` est faux : les messages sortants sont écrits dans la sortie (`[blink-hote] -> …`) au lieu d’être envoyés.

Usage, tiré de `outils/mini-jeu-godot/exemple-cibles-tele/principale.gd` :

```gdscript
func _ready() -> void:
	BlinkMiniJeu.init_recu.connect(_sur_init)
	BlinkMiniJeu.vue_recue.connect(_sur_vue)
	# « pret » seulement une fois la première image dessinée.
	await get_tree().process_frame
	await get_tree().process_frame
	BlinkMiniJeu.pret()
```

## 11. Couleurs, polices et composants

Un jeu en iframe suit le même système de design que les jeux React, sans recopier une seule valeur.

**Page HTML.** Liez la feuille générée :

```html
<link rel="stylesheet" href="/mini-jeux/sdk/blink.css">
```

Elle apporte les polices, les jetons (`var(--encre)`, `var(--papier)`, `var(--r-carte)`…) et les classes des composants : `<button type="button" class="bp-bouton">Envoyer</button>`. Les classes de chaque composant se lisent dans son dossier, `apps/web/src/composants/<composant>/`. À la réception d’`init`, le SDK pose la classe `bp-tele` ou `bp-tel` sur `<body>`, ce qui choisit les tailles de la télé ou du téléphone, et la couleur du joueur dans `var(--joueur)`.

**Couleurs.** Prenez un rôle, pas un pigment : `encre` pour écrire, `papier` et `creux` pour les blocs, `sol` pour le fond. L’iframe est transparente : sans fond à elle, elle laisse voir celui du site, le sol du jeu à la télé (`sol` dans le registre) et la couleur du joueur au téléphone. À la télé, le jeton `sol` arrive avec la couleur du jeu : `hote.jeton("sol")` dans un canvas, `BlinkMiniJeu.couleur("sol")` dans Godot. Au téléphone, il ne suit pas le joueur : laissez le fond transparent, ou prenez le jeton `j-<couleur du joueur>`.

**Le menu du téléphone.** Il reste en haut à droite, et la page du jeu commence sous lui : tout son cadre est à vous.

**Canvas.** `ctx.fillStyle = hote.jeton("encre")`, et `hote.jeton("police-texte")` pour la police.

**Godot.** Les couleurs arrivent avec `init` : dessinez après `init_recu`, avec `BlinkMiniJeu.couleur("encre")`. L’exemple `principale.gd` fait ainsi. Les polices sont à copier dans le projet Godot depuis `apps/web/public/mini-jeux/sdk/polices/` (`.woff2`, licence OFL jointe).

Une couleur, une police, une ombre ou un rayon écrit en dur dans une page HTML de jeu fait échouer `npm run test -w @blink/web`. Le code GDScript n’est pas contrôlé.

## Export Godot

Le projet d’outils `outils/mini-jeu-godot/` contient le module, l’exemple de télé « Cibles » et un préréglage d’export `Web` sans threads (`variant/thread_support=false` dans `export_presets.cfg`), rendu `gl_compatibility`. Sa fenêtre est réglée sur 1728 × 972, la zone sûre de la télé, et la scène s’étend toute seule si la place change (`window/stretch/aspect="expand"`).

```bash
bash outils/mini-jeu-godot/exporter.sh
```

Le script :

1. prend Godot dans `$GODOT`, sinon `godot` du `PATH`, sinon `~/.local/bin/godot` ;
2. crée `apps/web/exemples/godot-cibles/` et supprime les fichiers qui s’y trouvent (premier niveau) ;
3. importe le projet en mode sans fenêtre, puis exporte le préréglage `Web` vers `apps/web/exemples/godot-cibles/index.html` ;
4. affiche la taille de l’export.

Les modèles d’export web de Godot doivent être installés. Le dossier de sortie est ignoré par git ; la page « jouer seul » de `exemple-cibles-godot` charge `/dev/exemples/godot-cibles/index.html`. Pour un autre jeu Godot, reprendre le préréglage et changer `export_path`.
