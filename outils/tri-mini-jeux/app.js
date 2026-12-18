// Tri des mini-jeux façon Tinder : ← supprimer, ↑ à modifier, → garder.
// Les choix sont gardés dans le localStorage du navigateur.
(() => {
  "use strict";

  const JEUX = Array.isArray(window.MINI_JEUX) ? window.MINI_JEUX : [];
  const PAR_ID = new Map(JEUX.map((j) => [j.id, j]));
  const CLE = "blink-tri-mini-jeux-v1";
  const DUREE_SORTIE = 260;

  const CHOIX = {
    garder: { libelle: "Garder", verdict: "A" },
    modifier: { libelle: "À modifier", verdict: "B" },
    supprimer: { libelle: "Supprimer", verdict: "C" },
  };
  const VERDICT_VERS_CHOIX = { A: "garder", B: "modifier", C: "supprimer" };
  const VERDICT_LIBELLE = { A: "presque tel quel", B: "adaptable", C: "non retenu" };

  // Couleur de l’étiquette de chaque jeu source (texte foncé dessus).
  const COULEUR_JEU = {
    "Pummel Party": "#F7A8C4",
    "Super Mario Party Jamboree": "#FFC46B",
    "Everybody 1-2-Switch!": "#8FD3F7",
    "Jackbox": "#C9B3FF",
    "Plato": "#7FE0C2",
    "JKLM.fun": "#FFE27A",
    "skribbl.io": "#B5D4FF",
    "K-Games": "#FFAD8F",
  };
  const ORDRE_JEUX = Object.keys(COULEUR_JEU);

  const reduitMouvement = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- État ----------

  function etatVide() {
    return { decisions: {}, notes: {}, historique: [], filtre: "tous", voirClaude: false, prioritaire: null };
  }

  function charger() {
    try {
      const brut = localStorage.getItem(CLE);
      if (!brut) return etatVide();
      return Object.assign(etatVide(), JSON.parse(brut));
    } catch {
      return etatVide();
    }
  }

  let etat = charger();
  let enAnimation = false;
  let vue = "tri";

  function sauver() {
    localStorage.setItem(CLE, JSON.stringify(etat));
  }

  // ---------- Éléments ----------

  const $ = (id) => document.getElementById(id);
  const pile = $("pile");
  const modele = $("modele-carte");
  const vueTri = $("vue-tri");
  const vueResultats = $("vue-resultats");
  const filtreJeu = $("filtre-jeu");
  const voirClaude = $("voir-claude");

  // ---------- File d’attente ----------

  function file() {
    const restants = JEUX.filter(
      (j) => !etat.decisions[j.id] && (etat.filtre === "tous" || j.jeu === etat.filtre)
    );
    if (etat.prioritaire && !etat.decisions[etat.prioritaire]) {
      const i = restants.findIndex((j) => j.id === etat.prioritaire);
      if (i > 0) restants.unshift(restants.splice(i, 1)[0]);
      if (i === -1 && PAR_ID.has(etat.prioritaire)) restants.unshift(PAR_ID.get(etat.prioritaire));
    }
    return restants;
  }

  // ---------- Recherche vidéo et images ----------

  function nomPourRecherche(jeu) {
    // « Nom français (Nom anglais) » : on cherche plutôt le nom anglais.
    const m = /\(([^()]+)\)\s*$/.exec(jeu.nom_affiche || jeu.nom);
    return m ? m[1] : jeu.nom;
  }

  function requete(jeu) {
    const suffixe = ["Pummel Party", "Super Mario Party Jamboree", "Everybody 1-2-Switch!"].includes(jeu.jeu)
      ? " minigame"
      : "";
    return `${jeu.jeu} ${nomPourRecherche(jeu)}${suffixe}`;
  }

  const urlVideo = (jeu) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(requete(jeu));
  const urlImages = (jeu) => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(requete(jeu));

  // ---------- Cartes ----------

  function fabriquerCarte(jeu) {
    const carte = modele.content.firstElementChild.cloneNode(true);
    carte.dataset.id = jeu.id;
    const titre = jeu.nom_affiche || jeu.nom;

    const etiquetteJeu = carte.querySelector(".etiquette-jeu");
    etiquetteJeu.textContent = jeu.jeu;
    etiquetteJeu.style.background = COULEUR_JEU[jeu.jeu] || "#E4E6F2";
    carte.querySelector(".etiquette-type").textContent = jeu.type || "";
    carte.querySelector(".etiquette-joueurs").textContent = jeu.joueurs ? `${jeu.joueurs} joueurs` : "";

    carte.querySelector(".titre").textContent = titre;
    const resume = carte.querySelector(".resume");
    if (jeu.resume) {
      resume.textContent = jeu.resume;
    } else {
      resume.textContent = "Résumé pas encore disponible.";
      resume.classList.add("vide");
    }
    carte.querySelector(".detail-controles").textContent = jeu.controles || "Non documenté";
    carte.querySelector(".detail-duree").textContent = jeu.duree || "Non documentée";

    const avis = carte.querySelector(".avis-claude");
    const choixClaude = VERDICT_VERS_CHOIX[jeu.verdict_claude];
    avis.textContent = `Avis de Claude : ${CHOIX[choixClaude].libelle} (${VERDICT_LIBELLE[jeu.verdict_claude]}) · ${jeu.famille_ou_raison}`;
    avis.hidden = !etat.voirClaude;

    carte.querySelector(".lien-video").href = urlVideo(jeu);
    carte.querySelector(".lien-images").href = urlImages(jeu);
    const lienSource = carte.querySelector(".lien-source");
    if (jeu.image_page) lienSource.href = jeu.image_page;
    else lienSource.hidden = true;

    const visuel = carte.querySelector(".visuel");
    const img = visuel.querySelector("img");
    const videNom = visuel.querySelector(".visuel-vide-nom");
    videNom.textContent = jeu.jeu;
    videNom.style.color = COULEUR_JEU[jeu.jeu] || "";
    if (jeu.image) {
      img.addEventListener("error", () => visuel.classList.add("sans-image"), { once: true });
      img.src = jeu.image;
      img.alt = `Capture du mini-jeu ${titre}`;
    } else {
      visuel.classList.add("sans-image");
    }

    const note = carte.querySelector(".note-champ");
    note.value = etat.notes[jeu.id] || "";
    note.addEventListener("input", () => {
      const texte = note.value.trim();
      if (texte) etat.notes[jeu.id] = texte;
      else delete etat.notes[jeu.id];
      sauver();
    });

    return carte;
  }

  function carteDuDessus() {
    return pile.querySelector(".carte:not(.derriere):not(.part)");
  }

  function afficherPile() {
    pile.replaceChildren();
    const restants = file();
    if (restants.length === 0) {
      afficherFin();
      return;
    }
    document.querySelector(".decisions").hidden = false;
    if (restants[1]) {
      const derriere = fabriquerCarte(restants[1]);
      derriere.classList.add("derriere");
      derriere.setAttribute("aria-hidden", "true");
      pile.append(derriere);
    }
    const dessus = fabriquerCarte(restants[0]);
    brancherGlisser(dessus);
    pile.append(dessus);
  }

  function afficherFin() {
    document.querySelector(".decisions").hidden = true;
    const restantsAilleurs = JEUX.filter((j) => !etat.decisions[j.id]).length;
    const bloc = document.createElement("div");
    bloc.className = "fini";
    const h = document.createElement("h2");
    const p = document.createElement("p");
    if (restantsAilleurs === 0) {
      h.textContent = "Les 341 jeux sont triés.";
      p.textContent = "Tu peux comparer tes choix avec ceux de Claude dans les résultats.";
    } else {
      h.textContent = "Ce jeu est trié.";
      p.textContent = `Il reste ${restantsAilleurs} mini-jeux dans les autres jeux. Change de jeu dans le panneau, ou choisis « Tous les jeux ».`;
    }
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bouton bouton-plein";
    b.textContent = "Voir les résultats";
    b.addEventListener("click", () => basculerVue("resultats"));
    bloc.append(h, p, b);
    pile.append(bloc);
  }

  // ---------- Décider ----------

  function decider(choix) {
    if (enAnimation || vue !== "tri") return;
    const carte = carteDuDessus();
    if (!carte) return;
    enAnimation = true;
    const id = carte.dataset.id;

    const fin = () => {
      etat.decisions[id] = { choix, quand: new Date().toISOString() };
      etat.historique.push(id);
      if (etat.prioritaire === id) etat.prioritaire = null;
      sauver();
      enAnimation = false;
      rafraichir();
    };

    if (reduitMouvement) {
      fin();
      return;
    }
    const tampon = carte.querySelector(".tampon");
    tampon.className = `tampon ${choix}`;
    tampon.textContent = CHOIX[choix].libelle;
    tampon.style.opacity = "1";
    const sortie = {
      garder: "translate(130%, 30px) rotate(18deg)",
      supprimer: "translate(-130%, 30px) rotate(-18deg)",
      modifier: "translate(0, -120%)",
    }[choix];
    carte.classList.remove("revient");
    carte.classList.add("part");
    carte.style.transform = sortie;
    setTimeout(fin, DUREE_SORTIE);
  }

  function annuler() {
    if (enAnimation) return;
    const id = etat.historique.pop();
    if (!id) return;
    delete etat.decisions[id];
    etat.prioritaire = id;
    const jeu = PAR_ID.get(id);
    if (jeu && etat.filtre !== "tous" && jeu.jeu !== etat.filtre) etat.filtre = "tous";
    sauver();
    if (vue !== "tri") basculerVue("tri");
    else rafraichir();
  }

  // ---------- Glisser à la souris ou au doigt ----------

  function directionDe(dx, dy) {
    if (-dy > 90 && Math.abs(dy) > Math.abs(dx)) return "modifier";
    if (dx > 110) return "garder";
    if (dx < -110) return "supprimer";
    return null;
  }

  function brancherGlisser(carte) {
    let depart = null;
    const tampon = carte.querySelector(".tampon");

    carte.addEventListener("pointerdown", (e) => {
      if (e.target.closest("a, input, button, label")) return;
      if (enAnimation) return;
      depart = { x: e.clientX, y: e.clientY };
      carte.setPointerCapture(e.pointerId);
      carte.classList.remove("revient");
    });

    carte.addEventListener("pointermove", (e) => {
      if (!depart) return;
      const dx = e.clientX - depart.x;
      const dy = e.clientY - depart.y;
      carte.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 22}deg)`;
      const dir = directionDe(dx, dy);
      const force = Math.min(1, Math.max(Math.abs(dx), -dy) / 140);
      if (dir || force > 0.35) {
        const pressenti = dir || (Math.abs(dx) > -dy ? (dx > 0 ? "garder" : "supprimer") : "modifier");
        tampon.className = `tampon ${pressenti}`;
        tampon.textContent = CHOIX[pressenti].libelle;
        tampon.style.opacity = String(force);
      } else {
        tampon.style.opacity = "0";
      }
    });

    const relacher = (e) => {
      if (!depart) return;
      const dx = e.clientX - depart.x;
      const dy = e.clientY - depart.y;
      depart = null;
      const dir = directionDe(dx, dy);
      if (dir) {
        decider(dir);
      } else {
        carte.classList.add("revient");
        carte.style.transform = "";
        tampon.style.opacity = "0";
      }
    };
    carte.addEventListener("pointerup", relacher);
    carte.addEventListener("pointercancel", relacher);
  }

  // ---------- Panneau ----------

  function afficherPanneau() {
    const total = JEUX.length;
    const faits = Object.keys(etat.decisions).length;
    $("nb-faits").textContent = faits;
    $("nb-total").textContent = total;
    $("barre-remplie").style.width = total ? `${(faits / total) * 100}%` : "0";
    const barre = $("barre");
    barre.setAttribute("aria-valuemax", total);
    barre.setAttribute("aria-valuenow", faits);

    const compte = { garder: 0, modifier: 0, supprimer: 0 };
    Object.values(etat.decisions).forEach((d) => compte[d.choix]++);
    $("nb-garder").textContent = compte.garder;
    $("nb-modifier").textContent = compte.modifier;
    $("nb-supprimer").textContent = compte.supprimer;

    const restantsTous = JEUX.filter((j) => !etat.decisions[j.id]).length;
    const options = [["tous", `Tous les jeux (${restantsTous} restants)`]];
    ORDRE_JEUX.forEach((nom) => {
      const n = JEUX.filter((j) => j.jeu === nom && !etat.decisions[j.id]).length;
      const t = JEUX.filter((j) => j.jeu === nom).length;
      if (t) options.push([nom, `${nom} (${n} sur ${t})`]);
    });
    filtreJeu.replaceChildren(
      ...options.map(([v, l]) => {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = l;
        o.selected = v === etat.filtre;
        return o;
      })
    );
    voirClaude.checked = etat.voirClaude;
    $("btn-annuler").disabled = etat.historique.length === 0;
    $("btn-resultats").textContent = vue === "tri" ? "Voir les résultats" : "Revenir au tri";
  }

  function rafraichir() {
    afficherPanneau();
    if (vue === "tri") afficherPile();
    else afficherResultats();
  }

  function basculerVue(cible) {
    vue = cible;
    vueTri.hidden = vue !== "tri";
    vueResultats.hidden = vue !== "resultats";
    rafraichir();
    if (vue === "resultats") vueResultats.scrollIntoView({ block: "start" });
  }

  // ---------- Résultats ----------

  function el(tag, attrs = {}, ...enfants) {
    const n = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === "class") n.className = v;
      else n.setAttribute(k, v);
    });
    enfants.flat().forEach((c) => n.append(c instanceof Node ? c : document.createTextNode(String(c))));
    return n;
  }

  function lignesDecidees() {
    return JEUX.filter((j) => etat.decisions[j.id]).map((j) => ({
      jeu: j,
      choix: etat.decisions[j.id].choix,
      note: etat.notes[j.id] || "",
    }));
  }

  function afficherResultats() {
    const lignes = lignesDecidees();
    const n = lignes.length;
    const garde = (c) => c === "garder" || c === "modifier";
    const gardeClaude = (v) => v === "A" || v === "B";
    const strict = lignes.filter((l) => CHOIX[l.choix].verdict === l.jeu.verdict_claude).length;
    const large = lignes.filter((l) => garde(l.choix) === gardeClaude(l.jeu.verdict_claude)).length;
    const pct = (x) => (n ? Math.round((x / n) * 100) : 0);

    const compte = { garder: 0, modifier: 0, supprimer: 0 };
    lignes.forEach((l) => compte[l.choix]++);

    const vueR = vueResultats;
    vueR.replaceChildren();
    vueR.append(
      el("h2", {}, "Tes choix face à ceux de Claude"),
      el(
        "p",
        { class: "intro" },
        n === JEUX.length
          ? "Les 341 mini-jeux sont triés."
          : `${n} mini-jeux triés sur ${JEUX.length}. La comparaison porte sur ceux-là.`
      ),
      el(
        "div",
        { class: "chiffres-cles" },
        el("p", { class: "chiffre-cle" }, el("strong", {}, `${pct(large)} %`), el("span", {}, "d’accord sur garder ou jeter")),
        el("p", { class: "chiffre-cle" }, el("strong", {}, `${pct(strict)} %`), el("span", {}, "d’accord au même niveau")),
        el("p", { class: "chiffre-cle" }, el("strong", {}, compte.garder + compte.modifier), el("span", {}, "mini-jeux que tu gardes"))
      )
    );

    // Matrice : tes choix en lignes, Claude en colonnes.
    const tete = el("tr", {}, el("th", {}, "Toi \\ Claude"), ...["A", "B", "C"].map((v) => el("th", {}, `${CHOIX[VERDICT_VERS_CHOIX[v]].libelle} (${VERDICT_LIBELLE[v]})`)));
    const corps = Object.keys(CHOIX).map((c) =>
      el(
        "tr",
        {},
        el("th", {}, CHOIX[c].libelle),
        ...["A", "B", "C"].map((v) => {
          const x = lignes.filter((l) => l.choix === c && l.jeu.verdict_claude === v).length;
          return el("td", CHOIX[c].verdict === v ? { class: "accord" } : {}, x);
        })
      )
    );
    vueR.append(el("h3", {}, "Le détail"), el("table", { class: "matrice" }, el("thead", {}, tete), el("tbody", {}, corps)));

    // Par jeu source.
    const parJeu = ORDRE_JEUX.map((nom) => {
      const ls = lignes.filter((l) => l.jeu.jeu === nom);
      return el(
        "tr",
        {},
        el("th", {}, nom),
        ...["garder", "modifier", "supprimer"].map((c) => el("td", {}, ls.filter((l) => l.choix === c).length)),
        el("td", {}, `${ls.length} / ${JEUX.filter((j) => j.jeu === nom).length}`)
      );
    });
    vueR.append(
      el("h3", {}, "Par jeu d’origine"),
      el(
        "table",
        { class: "matrice" },
        el("thead", {}, el("tr", {}, el("th", {}, "Jeu"), el("th", {}, "Garder"), el("th", {}, "À modifier"), el("th", {}, "Supprimer"), el("th", {}, "Triés"))),
        el("tbody", {}, parJeu)
      )
    );

    // Désaccords.
    const groupes = [
      ["Tu gardes, Claude rejette", lignes.filter((l) => garde(l.choix) && !gardeClaude(l.jeu.verdict_claude))],
      ["Tu supprimes, Claude garde", lignes.filter((l) => !garde(l.choix) && gardeClaude(l.jeu.verdict_claude))],
      ["Gardés tous les deux, mais pas au même niveau", lignes.filter((l) => garde(l.choix) && gardeClaude(l.jeu.verdict_claude) && CHOIX[l.choix].verdict !== l.jeu.verdict_claude)],
      ["Tes « à modifier », avec tes notes", lignes.filter((l) => l.choix === "modifier")],
    ];
    const bloc = el("div", { class: "desaccords" });
    groupes.forEach(([titre, ls]) => {
      const liste = el(
        "ul",
        {},
        ls.map((l) => {
          const revoir = el("button", { type: "button" }, "Revoir");
          revoir.addEventListener("click", () => revoirJeu(l.jeu.id));
          const avisClaude = `Claude : ${CHOIX[VERDICT_VERS_CHOIX[l.jeu.verdict_claude]].libelle}, ${l.jeu.famille_ou_raison}`;
          return el(
            "li",
            {},
            el("div", {}, el("strong", {}, l.jeu.nom_affiche || l.jeu.nom), " ", el("span", { class: "jeu" }, `${l.jeu.jeu} · ${avisClaude}${l.note ? ` · ta note : ${l.note}` : ""}`)),
            revoir
          );
        })
      );
      bloc.append(el("details", {}, el("summary", {}, `${titre} (${ls.length})`), liste));
    });
    vueR.append(el("h3", {}, "Où vous n’êtes pas d’accord"), bloc);

    const exportJson = el("button", { type: "button", class: "bouton bouton-plein" }, "Télécharger mes choix (JSON)");
    exportJson.addEventListener("click", () => telecharger("choix-mini-jeux.json", JSON.stringify(exporter(), null, 1), "application/json"));
    const exportMd = el("button", { type: "button", class: "bouton" }, "Télécharger le résumé (Markdown)");
    exportMd.addEventListener("click", () => telecharger("choix-mini-jeux.md", exporterMarkdown(), "text/markdown"));
    const remise = el("button", { type: "button", class: "bouton" }, "Tout recommencer");
    remise.addEventListener("click", () => {
      if (confirm("Effacer tous tes choix et tes notes ?")) {
        etat = etatVide();
        sauver();
        basculerVue("tri");
      }
    });
    vueR.append(el("div", { class: "actions-resultats" }, exportJson, exportMd, remise));
  }

  function revoirJeu(id) {
    delete etat.decisions[id];
    etat.historique = etat.historique.filter((x) => x !== id);
    etat.prioritaire = id;
    etat.filtre = "tous";
    sauver();
    basculerVue("tri");
  }

  function exporter() {
    return lignesDecidees().map((l) => ({
      id: l.jeu.id,
      jeu: l.jeu.jeu,
      nom: l.jeu.nom_affiche || l.jeu.nom,
      choix: l.choix,
      note: l.note || null,
      verdict_claude: l.jeu.verdict_claude,
      famille_ou_raison_claude: l.jeu.famille_ou_raison,
    }));
  }

  function exporterMarkdown() {
    const lignes = lignesDecidees();
    let md = `# Tri des mini-jeux\n\n${lignes.length} mini-jeux triés sur ${JEUX.length}.\n`;
    Object.keys(CHOIX).forEach((c) => {
      const ls = lignes.filter((l) => l.choix === c);
      md += `\n## ${CHOIX[c].libelle} (${ls.length})\n\n`;
      ls.forEach((l) => {
        md += `- ${l.jeu.nom_affiche || l.jeu.nom} (${l.jeu.jeu}), Claude : ${l.jeu.verdict_claude}${l.note ? `. Note : ${l.note}` : ""}\n`;
      });
    });
    return md;
  }

  function telecharger(nom, contenu, type) {
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    const a = el("a", { href: url, download: nom });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Événements ----------

  document.querySelectorAll(".decision").forEach((b) => b.addEventListener("click", () => decider(b.dataset.choix)));
  $("btn-annuler").addEventListener("click", annuler);
  $("btn-resultats").addEventListener("click", () => basculerVue(vue === "tri" ? "resultats" : "tri"));
  filtreJeu.addEventListener("change", () => {
    etat.filtre = filtreJeu.value;
    etat.prioritaire = null;
    sauver();
    rafraichir();
  });
  voirClaude.addEventListener("change", () => {
    etat.voirClaude = voirClaude.checked;
    sauver();
    document.querySelectorAll(".avis-claude").forEach((a) => (a.hidden = !etat.voirClaude));
  });

  document.addEventListener("keydown", (e) => {
    const cible = e.target;
    if (cible.matches("input[type=text], select, textarea")) {
      if (e.key === "Escape") cible.blur();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const carte = carteDuDessus();
    const jeu = carte && PAR_ID.get(carte.dataset.id);
    switch (e.key) {
      case "ArrowLeft":
        e.preventDefault();
        decider("supprimer");
        break;
      case "ArrowRight":
        e.preventDefault();
        decider("garder");
        break;
      case "ArrowUp":
        e.preventDefault();
        decider("modifier");
        break;
      case "ArrowDown":
      case "Backspace":
      case "z":
      case "Z":
        e.preventDefault();
        annuler();
        break;
      case "n":
      case "N":
        if (carte && vue === "tri") {
          e.preventDefault();
          carte.querySelector(".note-champ").focus();
        }
        break;
      case "v":
      case "V":
        if (jeu && vue === "tri") window.open(urlVideo(jeu), "_blank", "noopener");
        break;
      case "i":
      case "I":
        if (jeu && vue === "tri") window.open(urlImages(jeu), "_blank", "noopener");
        break;
      default:
    }
  });

  if (JEUX.length === 0) {
    pile.textContent = "Aucune donnée : lance « python3 construire.py » dans ce dossier.";
    return;
  }
  rafraichir();
})();
