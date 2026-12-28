/*
 * SDK « blink-hote/1 » pour un mini-jeu Blink Party embarqué dans une iframe (HTML, canvas, PixiJS, export web…).
 * Un seul fichier, aucune dépendance. Documentation : docs/mini-jeux/protocole-blink-hote.md
 *
 *   <script src="/mini-jeux/sdk/blink-hote.js"></script>
 *   <script>
 *     const hote = BlinkHote.demarrer({
 *       surInit(init) { … },              // surface ("tele" | "telephone"), joueur, taille, langue, reduireMouvements…
 *       surVue(vue, seq) { … },           // dernière vue envoyée par le serveur (à dessiner)
 *       surPhase(nom, finA) { … },        // "intro" | "jeu" | "resultats", fin de la phase (heure serveur)
 *       surPause() {}, surReprise() {},   // onglet masqué ou de retour
 *     });
 *     // … une fois les images et les sons chargés :
 *     hote.pret();
 *     hote.envoyer({ cible: 3 });         // téléphone seulement : message vers le module serveur
 *     hote.jouerSon("piece_gain");        // télé seulement : son du cœur déclaré dans le manifeste
 *     ctx.fillStyle = hote.jeton("c-lampe"); // canvas : une valeur du système de design
 *   </script>
 *
 * Design : lier <link rel="stylesheet" href="/mini-jeux/sdk/blink.css"> pour les polices, les jetons (var(--c-nuit)) et
 * les classes de la bibliothèque (bp-bouton, bp-panneau…). À l’init, le SDK pose les jetons sur la page, la classe
 * `bp-tele` ou `bp-tel` sur <body> et la couleur du joueur dans var(--joueur).
 *
 * Le jeu ne reçoit que sa vue : jamais le serveur, ni l’état de la partie, ni un jeton. Il tourne sans origine
 * (sandbox) : pas de cookies, pas de localStorage, pas de fetch vers le site.
 */
(function (global) {
  "use strict";

  var PROTOCOLE = "blink-hote/1";

  function demarrer(rappels) {
    rappels = rappels || {};
    var port = null;
    var init = null;
    var pretDemande = false;
    var pretEnvoye = false;
    var heureServeurAInit = 0;
    var heureLocaleAInit = 0;
    var vitesse = 1;

    function poster(message) {
      if (!port) return false;
      message.protocole = PROTOCOLE;
      try {
        port.postMessage(message);
        return true;
      } catch {
        return false;
      }
    }

    function appeler(nom, a, b) {
      var f = rappels[nom];
      if (typeof f !== "function") return;
      try {
        f(a, b);
      } catch (e) {
        poster({ type: "erreur", texte: nom + " : " + (e && e.message ? e.message : String(e)) });
      }
    }

    function envoyerPret() {
      if (pretEnvoye) return;
      pretEnvoye = true;
      poster({ type: "pret" });
    }

    function surPort(evenement) {
      var d = evenement.data;
      if (!d || d.protocole !== PROTOCOLE) return;
      if (d.type === "vue") appeler("surVue", d.vue, d.seq);
      else if (d.type === "phase") appeler("surPhase", d.nom, d.finA);
      else if (d.type === "pause") appeler("surPause");
      else if (d.type === "reprise") appeler("surReprise");
    }

    /** Pose les jetons de design, la classe de la surface et la couleur du joueur, avant le premier dessin. */
    function habiller(d) {
      var racine = global.document.documentElement;
      var jetons = d.jetons && typeof d.jetons === "object" ? d.jetons : {};
      Object.keys(jetons).forEach(function (nom) {
        racine.style.setProperty("--" + nom, String(jetons[nom]));
      });
      if (d.joueur && jetons["j-" + d.joueur.couleur]) racine.style.setProperty("--joueur", jetons["j-" + d.joueur.couleur]);
      if (global.document.body) global.document.body.classList.add(d.surface === "tele" ? "bp-tele" : "bp-tel");
    }

    global.addEventListener("message", function (evenement) {
      if (port) return; // une seule init par chargement
      var d = evenement.data;
      if (evenement.source !== global.parent) return;
      if (!d || d.protocole !== PROTOCOLE || d.type !== "init") return;
      if (!evenement.ports || !evenement.ports[0]) return;
      port = evenement.ports[0];
      port.onmessage = surPort;
      init = d;
      vitesse = typeof d.vitesseHorloge === "number" && d.vitesseHorloge > 0 ? d.vitesseHorloge : 1;
      heureLocaleAInit = Date.now();
      heureServeurAInit = heureLocaleAInit + (typeof d.decalageHorloge === "number" ? d.decalageHorloge : 0);
      habiller(d);
      appeler("surInit", d);
      if (pretDemande) envoyerPret();
    });

    return {
      /** À appeler quand le jeu est prêt à recevoir sa première vue (ressources chargées). */
      pret: function () {
        pretDemande = true;
        if (port) envoyerPret();
      },
      /** Message vers le module serveur (téléphone seulement ; 2 Ko et 10 messages par seconde au plus). */
      envoyer: function (message) {
        return poster({ type: "envoyer", message: message });
      },
      /** Demande un son du cœur (télé seulement, et seulement ceux que le manifeste déclare). */
      jouerSon: function (id) {
        return poster({ type: "son", id: String(id) });
      },
      /** Signale une erreur fatale : l’hôte affiche son écran de repli. */
      signalerErreur: function (texte) {
        return poster({ type: "erreur", texte: String(texte) });
      },
      /** Heure du serveur, en ms : la même horloge que `finA` dans les vues. */
      maintenant: function () {
        return heureServeurAInit + (Date.now() - heureLocaleAInit) * vitesse;
      },
      /** Valeur d’un jeton de design, pour un canvas : jeton("c-nuit") → "#0E1652". Vide avant `init` ou si inconnu. */
      jeton: function (nom) {
        return (init && init.jetons && init.jetons[nom]) || "";
      },
      /** Message `init` reçu, ou null avant. */
      init: function () {
        return init;
      },
    };
  }

  global.BlinkHote = { PROTOCOLE: PROTOCOLE, demarrer: demarrer };
})(window);
