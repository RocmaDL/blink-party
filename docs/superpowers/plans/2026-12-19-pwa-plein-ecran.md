# Plan — Téléphone en PWA et plein écran (19 décembre)

**Statut au 19 décembre : livré, avec les écarts suivants : (1) le manifeste est un fichier statique, `apps/web/public/manifest.webmanifest`, et non `app/manifest.ts` ; (2) la couleur de thème est fixe (`#0E1652`) et ne suit pas la couleur du joueur ; (3) le bouton plein écran n’apparaît dans la barre que dans le lobby, et la feuille est proposée une fois, environ 5 s après « Embarquer », pendant le lobby.**

## Pourquoi

Rocma veut que le jeu sur téléphone **prenne tout l’écran** :

- **installable en PWA**, sur l’écran d’accueil, en plein écran ;
- pour qui ne l’installe pas, **un petit bouton qui passe le site en plein écran** ;
- **une incitation à l’installer**, adaptée au système du téléphone, avec un tuto très simple.

## Contraintes techniques (à respecter, pas à contourner)

- **Contexte non sécurisé.** En soirée, le site est servi en HTTP sur une IP locale (`http://192.168.1.18:3000`). Dans ce cas, le service worker ne s’enregistre pas, l’invite d’installation de Chrome (`beforeinstallprompt`) ne se déclenche jamais et `navigator.share` est absent. Tout ce qui en dépend doit fonctionner sur `localhost` ou en HTTPS, sans jamais casser sur l’IP locale.
- **Sur Android, en HTTP**, « Ajouter à l’écran d’accueil » (menu ⋮) crée un raccourci. **L’API Fullscreen fonctionne**, elle, sans contexte sécurisé, mais uniquement après un geste de l’utilisateur. Elle s’arrête au rechargement complet de la page ; une navigation interne de Next la conserve.
- **Sur iPhone**, l’API Fullscreen n’existe pas pour la page (seulement pour les vidéos). Le seul moyen d’avoir tout l’écran est d’ajouter le site à l’écran d’accueil depuis Safari (« Partager », puis « Sur l’écran d’accueil »), avec `apple-mobile-web-app-capable`. Le bouton plein écran n’y apparaît donc pas : on propose le tuto.
- **Dans le navigateur intégré d’une autre application** (lecteur de QR code, Instagram, WhatsApp…), on ne peut ni installer, ni passer en plein écran. On invite d’abord à ouvrir la page dans le vrai navigateur, en réutilisant la détection de `apps/web/src/telephone/BandeauNavigateur.tsx`.
- **Déjà installé** (`display-mode: fullscreen` ou `standalone`, ou `navigator.standalone` sur iOS) : on ne propose rien.
- La télé (`/`, `/tele/…`) n’est pas concernée : manifeste et incitations seulement sur les pages du téléphone (`/j…`).

## Ce qu’il faut construire

1. **Manifeste** (`/manifest.webmanifest`, ou `app/manifest.ts` si on peut le limiter aux pages `/j`) :
   - `name` et `short_name` « Blink Party », `start_url` `/j`, `scope` `/j` ;
   - `display` `fullscreen` avec `display_override` `["fullscreen", "standalone"]`, `orientation` `portrait` ;
   - `background_color` et `theme_color` `#0E1652` (`--c-nuit`) ;
   - icônes 192 et 512, une icône `maskable` de 512, et `apple-touch-icon` de 180.

   Les icônes sont générées avec ImageMagick (`magick`, déjà installé) à partir de `apps/web/public/da/logo-symbole.svg`, sur fond `--c-nuit`, avec la marge de sécurité de l’icône `maskable`.
2. **Métadonnées des pages du téléphone** (`apps/web/src/app/j/layout.tsx`) : lien vers le manifeste, `appleWebApp` (`capable`, titre, barre d’état `black-translucent`), `viewport-fit=cover`, couleur de thème. La couleur de thème peut suivre la couleur du joueur une fois son profil choisi.
3. **Service worker minimal** (`apps/web/public/sw.js`), enregistré seulement si `window.isSecureContext`. Il ne met **rien** en cache, sauf une page hors ligne : « Pas de connexion. Vérifie que tu es sur le même Wi-Fi que la télé. ». Jamais l’API, le WebSocket ni les pages du jeu.
4. **Détection** (`apps/web/src/lib/plein-ecran.ts`, fonctions pures testées) :
   - la plateforme, d’après `userAgent` et `userAgentData` : `ios-safari`, `ios-autre` (Chrome, Firefox ou Edge sur iOS), `android-chrome` (Chrome, Edge, Brave), `android-samsung`, `android-firefox`, `integre`, `bureau` ;
   - si l’application est déjà installée ;
   - si le plein écran est disponible (`document.fullscreenEnabled` ou son préfixe `webkit`) ;
   - le contenu du tuto pour chaque plateforme.
5. **Composants** (`apps/web/src/telephone/PleinEcran.tsx`, styles dans `apps/web/src/styles/plein-ecran.css`, importés par le composant) :
   - `usePleinEcran()` : installé ou non, plein écran actif ou non, disponible ou non, plateforme, proposition déjà vue (mémorisée dans `localStorage`, par appareil), invite `beforeinstallprompt` capturée si elle arrive. Actions : `entrerPleinEcran()` (avec `navigationUI: "hide"`, puis `screen.orientation.lock("portrait")` si possible, sans erreur sinon), `installer()` (si l’invite a été capturée), `marquerVue()` ;
   - `BoutonPleinEcran` : petit bouton rond de 48 × 48 px, icône « agrandir » en SVG (jamais d’émoji), `aria-label` « Plein écran ». Visible seulement si le plein écran est disponible, inactif, et l’application non installée ;
   - `FeuillePleinEcran` : une feuille qui monte du bas, titrée « Joue en plein écran ». Une phrase de motivation vraie partout : « Plus de place pour jouer, et tu retrouves la partie en un geste. » Puis, selon la plateforme :
     - **Android et autres navigateurs qui le permettent** : bouton principal « Passer en plein écran ». En secondaire, « L’ajouter à l’écran d’accueil » ouvre le tuto en trois étapes (menu ⋮, « Ajouter à l’écran d’accueil » ou « Installer l’application », confirmer). Si l’invite d’installation a été capturée, le bouton secondaire l’appelle directement ;
     - **iPhone et iPad avec Safari** : le tuto en trois étapes illustrées par de petits SVG. 1) « Touche Partager » (carré avec une flèche vers le haut ; sur les iOS récents, il peut être dans le menu « ⋯ »). 2) « Choisis Sur l’écran d’accueil ». 3) « Touche Ajouter, puis ouvre Blink Party depuis ton écran d’accueil » ;
     - **iOS avec un autre navigateur** : le même tuto par le bouton Partager du navigateur, avec la mention « ou ouvre cette page dans Safari » ;
     - **navigateur intégré** : « Ouvre d’abord cette page dans ton navigateur », en réutilisant ce que propose `BandeauNavigateur` ;
     - un bouton « Plus tard », qui ferme la feuille et la marque comme vue.

     Feuille accessible : focus piégé, Échap pour fermer, focus rendu à l’élément d’origine. Aucun défilement, même en 360 × 640.
6. **Page d’aperçu pour vérifier** (développement seulement, comme le reste de `/apercu`) : `/apercu/plein-ecran?plateforme=…`, qui affiche la feuille et le bouton pour une plateforme forcée.

## Intégration (faite par le lot E, pas ici)

Ce lot **ne modifie pas** les écrans du téléphone (`EcranTelephone.tsx`, `Ecrans.tsx`, `telephone.css`), sur lesquels d’autres lots travaillent. Le lot E intégrera :
- `BoutonPleinEcran` dans le bandeau, à gauche du menu ;
- l’entrée « Plein écran » du menu, qui ouvre la feuille ;
- l’affichage unique de la feuille environ 5 s après « Embarquer », pendant le lobby, jamais pendant un tour.

Le lot D adaptera le bandeau aux zones sûres (`env(safe-area-inset-top)`) pour le mode installé.

## Vérification

1. `npm run typecheck --workspace @blink/web`, `npm run lint --workspace @blink/web` et `npm run test --workspace @blink/web`, avec les nouveaux tests de détection : chaînes `userAgent` réelles pour iPhone Safari, iPhone Chrome, Android Chrome, Samsung Internet, Firefox Android, Instagram et WhatsApp (navigateurs intégrés), et bureau.
2. `http://localhost:3000/manifest.webmanifest` (ou l’adresse choisie) renvoie un JSON valide, et chaque icône existe.
3. Avec Playwright et le protocole Chrome (CDP `Page.getInstallabilityErrors`) sur `http://localhost:3000/j` : aucune erreur d’installabilité. Sur `http://192.168.1.18:3000/j`, noter les erreurs attendues (origine non sécurisée) sans les traiter.
4. Captures de `/apercu/plein-ecran` pour chaque plateforme, en émulant les appareils Playwright (« iPhone 13 », « Pixel 7 ») aux tailles 360 × 640 et 412 × 915. Vérifier `document.scrollingElement.scrollHeight <= window.innerHeight`, et regarder chaque capture.
