// Mesures faites DANS la page par le navigateur (scripts/mini-jeu/navigateur.mjs les injecte). Une mesure décrit ce que
// l’œil voit : texte réellement affiché, coupé, recouvert, trop petit ; rien n’est propre à un mini-jeu.
(() => {
  const TOLERANCE = 1.5;

  const opaque = (el) => {
    if (["IMG", "VIDEO", "CANVAS", "IFRAME"].includes(el.tagName)) return true;
    const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
    return !!m && (m.length < 4 || Number(m[3]) > 0.5);
  };

  const visible = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });

  const inter = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
  const aire = (r) => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);

  /** Partie visible d’un rectangle, une fois rogné par ses ancêtres et par l’écran. */
  const rogner = (el, rect) => {
    let r = inter(rect, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX !== "visible" || s.overflowY !== "visible") r = inter(r, p.getBoundingClientRect());
    }
    return r;
  };

  const court = (t) => (t.length > 40 ? `${t.slice(0, 40)}…` : t);
  const px = (n) => Math.round(n * 10) / 10;

  /** Chaque texte affiché : son rectangle, sa taille réelle à l’écran, son élément. */
  function textes(racine) {
    const sortie = [];
    const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let n = marche.nextNode(); n; n = marche.nextNode()) {
      const texte = n.textContent.replace(/\s+/g, " ").trim();
      const el = n.parentElement;
      if (!texte || !el || ["STYLE", "SCRIPT", "OPTION"].includes(el.tagName) || !visible(el)) continue;
      const plage = document.createRange();
      plage.selectNodeContents(n);
      // Un rectangle par ligne, ramené à l’encre : la boîte du navigateur ajoute au-dessus et au-dessous des lettres un
      // blanc que l’œil ne voit pas (environ un cinquième de sa hauteur de chaque côté avec les polices du jeu).
      const rects = [...plage.getClientRects()]
        .filter((r) => r.width > 1 && r.height > 1)
        .map((r) => ({ left: r.left, right: r.right, top: r.top + r.height * 0.2, bottom: r.bottom - r.height * 0.2 }));
      if (rects.length === 0) continue;
      const rect = { left: Math.min(...rects.map((r) => r.left)), top: Math.min(...rects.map((r) => r.top)), right: Math.max(...rects.map((r) => r.right)), bottom: Math.max(...rects.map((r) => r.bottom)) };
      const vu = rogner(el, rect);
      if (aire(vu) < 4) continue; // caché exprès : texte des lecteurs d’écran, rideau levé
      const taille = parseFloat(getComputedStyle(el).fontSize);
      const echelle = el instanceof SVGElement ? Math.abs(el.getScreenCTM?.()?.a ?? 1) : el.offsetHeight ? Math.round((el.getBoundingClientRect().height / el.offsetHeight) * 50) / 50 : 1; // offsetHeight est arrondi au pixel
      sortie.push({ texte, el, rect, vu, lignes: rects.map((r) => rogner(el, r)), taille: taille * echelle });
    }
    return sortie;
  }

  /** Élément opaque posé par-dessus le centre de `rect`, ou `null`. */
  function couvert(el, rect) {
    const pile = document.elementsFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
    for (const dessus of pile) {
      if (dessus === el || dessus.contains(el) || el.contains(dessus)) return null;
      if (opaque(dessus) && visible(dessus)) return dessus;
    }
    return null;
  }

  /**
   * Seule exception aux 48 px (normes.md, `cibles-48`) : un clavier dessiné par le jeu, marqué `data-clavier-maison`, dont
   * chaque point répond par une touche. Au premier trou, il perd l’exception et la règle ordinaire s’applique.
   */
  function sansTrou(maison) {
    const r = [...maison.querySelectorAll("button")].map((b) => b.getBoundingClientRect());
    if (r.length === 0) return false;
    const [gauche, haut] = [Math.min(...r.map((b) => b.left)), Math.min(...r.map((b) => b.top))];
    const [droite, bas] = [Math.max(...r.map((b) => b.right)), Math.max(...r.map((b) => b.bottom))];
    for (let y = haut + 1; y < bas; y += 3) {
      for (let x = gauche + 1; x < droite; x += 3) {
        const touche = document.elementFromPoint(x, y)?.closest("button");
        if (!touche || !maison.contains(touche)) return false;
      }
    }
    return true;
  }

  const nom = (el) => `<${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className ? ` class="${el.className.split(" ")[0]}"` : ""}>`;

  function animations(reduites) {
    const p = [];
    // `progress` vaut null tant que l’animation attend son délai : la paupière d’un pion ne bouge pas entre deux clignements.
    const actives = document.getAnimations().filter((a) => a.playState === "running" && a.effect?.target && a.effect.getComputedTiming().progress !== null && visible(a.effect.target));
    const permises = new Set(["transform", "opacity", "scale", "rotate", "translate", "offset", "computedOffset", "easing", "composite"]);
    for (const a of actives) {
      const autres = Object.keys(a.effect.getKeyframes()[0] ?? {}).filter((k) => !permises.has(k));
      // Une transition de couleur sur un bouton est brève et locale : seules les animations sont jugées.
      if (autres.length > 0 && a instanceof CSSAnimation) p.push({ critere: "animations-legeres", detail: `l’animation « ${a.animationName} » anime ${autres.join(", ")}` });
    }
    if (actives.length > 40) p.push({ critere: "animations-legeres", detail: `${actives.length} animations en même temps (40 au plus)` });
    if (reduites) {
      const sansFin = actives.filter((a) => a.effect.getComputedTiming().iterations === Infinity);
      for (const n of new Set(sansFin.map((a) => a.animationName ?? "transition"))) p.push({ critere: "animations-reduites", detail: `« ${n} » tourne sans fin alors que les animations sont réduites` });
    }
    return p;
  }

  window.mesurerEcran = ({ surface, reduites, clavier, resultats }) => {
    // Un voile qui laisse passer le doigt cache quand même l’œil : on le voit, le temps de la mesure.
    const style = document.createElement("style");
    style.textContent = "*{pointer-events:auto!important}";
    document.head.append(style);
    const p = [];
    const racine = document.getElementById("racine");
    const tele = surface === "tele";
    const liste = textes(racine);
    /** Sous le titre de l’hôte. Un classement trop haut remonte dessus sans quitter l’écran : seule cette zone le montre. */
    const cadre = tele && resultats ? racine.querySelector(".hote-jeu__zone") : null;
    try {
      for (const t of liste) {
        const quoi = `« ${court(t.texte)} »`;
        const min = tele ? 36 : 16;
        if (t.taille < min - 0.1) p.push({ critere: tele ? "texte-tele" : "texte-telephone", detail: `${quoi} : ${px(t.taille)} px (${min} au moins)` });
        if (tele && (t.rect.left < 96 - TOLERANCE || t.rect.right > 1824 + TOLERANCE || t.rect.top < 54 - TOLERANCE || t.rect.bottom > 1026 + TOLERANCE)) {
          p.push({ critere: "zone-sure", detail: `${quoi} sort de la zone sûre (${Math.round(t.rect.left)}, ${Math.round(t.rect.top)} → ${Math.round(t.rect.right)}, ${Math.round(t.rect.bottom)})` });
        }
        else if (cadre?.contains(t.el)) {
          const z = cadre.getBoundingClientRect();
          if (t.rect.top < z.top - TOLERANCE || t.rect.bottom > z.bottom + TOLERANCE) p.push({ critere: "zone-sure", detail: `${quoi} déborde de la place des résultats, sous le titre (${Math.round(t.rect.top)} → ${Math.round(t.rect.bottom)}, permis ${Math.round(z.top)} → ${Math.round(z.bottom)})` });
        }
        if (aire(t.vu) < aire(t.rect) * 0.9) p.push({ critere: "rien-coupe", detail: `${quoi} est coupé (${Math.round((aire(t.vu) / aire(t.rect)) * 100)} % visible)` });
        else if (getComputedStyle(t.el).textOverflow === "ellipsis" && t.el.scrollWidth > t.el.clientWidth + 1) p.push({ critere: "rien-coupe", detail: `${quoi} finit par « … »` });
        const dessus = couvert(t.el, t.lignes.find((r) => aire(r) > 4) ?? t.vu);
        if (dessus) p.push({ critere: "rien-coupe", detail: `${quoi} est caché par ${nom(dessus)}` });
      }
      for (let i = 0; i < liste.length; i++) {
        for (const b of liste.slice(i + 1)) {
          const a = liste[i];
          const touche = a.lignes.some((x) => b.lignes.some((y) => aire(inter(x, y)) > 40));
          if (touche) p.push({ critere: "rien-coupe", detail: `« ${court(a.texte)} » et « ${court(b.texte)} » se chevauchent` });
        }
      }
      for (const img of racine.querySelectorAll("img")) {
        if (visible(img) && img.complete && img.naturalWidth === 0) p.push({ critere: "contenu-externe", detail: "une image ne se charge pas et rien ne la remplace" });
      }
      if (!tele) {
        const cibles = [...racine.querySelectorAll("button, a[href], input, select, textarea, [role=button], [role=radio], [role=slider]")].filter((el) => visible(el) && el.getBoundingClientRect().width > 0);
        const maisons = [...racine.querySelectorAll("[data-clavier-maison]")].filter(sansTrou);
        const maisonDe = (el) => maisons.find((m) => m.contains(el));
        for (const el of cibles) {
          const r = el.getBoundingClientRect();
          const quoi = `« ${court((el.getAttribute("aria-label") ?? el.textContent ?? "").trim() || el.tagName.toLowerCase())} »`;
          const lettre = maisonDe(el) && /^\p{L}$/u.test((el.textContent ?? "").trim());
          const [large, haute] = lettre && r.width < 48 - 0.5 ? [36, 60] : [48, 48];
          if (r.width < large - 0.5 || r.height < haute - 0.5) p.push({ critere: "cibles-48", detail: `${quoi} : ${px(r.width)} × ${px(r.height)} px (${large} × ${haute} au moins)` });
          for (const autre of cibles) {
            if (autre === el || autre.contains(el) || el.contains(autre)) continue;
            const a = autre.getBoundingClientRect();
            const ecart = Math.max(a.left - r.right, r.left - a.right, a.top - r.bottom, r.top - a.bottom);
            // Les touches d’un clavier maison sont jointives : l’appui va toujours à la plus proche.
            if (maisonDe(el) && maisonDe(el) === maisonDe(autre) && ecart > -0.5) continue;
            // 8 px entre deux cibles (DESIGN.md, § 4) ; chaque paire n’est dite qu’une fois.
            if (ecart < 8 - 0.5 && cibles.indexOf(el) < cibles.indexOf(autre)) p.push({ critere: ecart < 0 ? "rien-coupe" : "cibles-48", detail: `${quoi} ${ecart < 0 ? "est recouvert en partie par" : `est à ${px(ecart)} px de`} ${nom(autre)}${ecart < 0 ? "" : " (8 au moins)"}` });
          }
          const vu = rogner(el, r);
          if (aire(vu) < aire(r) * 0.98) p.push({ critere: clavier ? "clavier-ouvert" : "telephone-sans-defilement", detail: `${quoi} dépasse de l’écran${clavier ? " quand le clavier est ouvert" : ""}` });
          else {
            const dessus = couvert(el, vu);
            if (dessus) p.push({ critere: "rien-coupe", detail: `${quoi} est caché par ${nom(dessus)}` });
          }
        }
        for (const el of [document.documentElement, ...racine.querySelectorAll("*")]) {
          const defile = el === document.documentElement || ["auto", "scroll"].includes(getComputedStyle(el).overflowY);
          if (defile && el.scrollHeight > el.clientHeight + 1 && visible(el)) p.push({ critere: clavier ? "clavier-ouvert" : "telephone-sans-defilement", detail: `il faut faire défiler ${nom(el)}${clavier ? " quand le clavier est ouvert" : ""} (${el.scrollHeight - el.clientHeight} px de trop)` });
        }
      }
      p.push(...animations(reduites));

      let remplissage = null;
      if (tele) {
        const zone = racine.querySelector(".hote-jeu__zone, .clin__cadre");
        if (zone) {
          const z = zone.getBoundingClientRect();
          const boites = [];
          for (const el of zone.querySelectorAll("*")) {
            if (!visible(el)) continue;
            const r = rogner(el, el.getBoundingClientRect());
            if (aire(r) < 4) continue;
            if (["svg", "IMG", "VIDEO", "CANVAS", "IFRAME"].includes(el.tagName) || (el instanceof HTMLElement && opaque(el))) boites.push(inter(r, z));
          }
          for (const t of liste) if (zone.contains(t.el)) boites.push(t.vu);
          if (boites.length > 0) {
            remplissage = {
              hauteur: (Math.max(...boites.map((b) => b.bottom)) - Math.min(...boites.map((b) => b.top))) / z.height,
              largeur: (Math.max(...boites.map((b) => b.right)) - Math.min(...boites.map((b) => b.left))) / z.width,
            };
          }
        }
      }
      const replis = [...racine.querySelectorAll("[data-repli]")].filter((el) => visible(el) && aire(rogner(el, el.getBoundingClientRect())) > 4 && el.textContent.trim().length >= 10).length;
      const champs = racine.querySelectorAll("input:not([type=checkbox]):not([type=radio]), textarea").length;
      return { problemes: p, remplissage, replis, champs };
    } finally {
      style.remove();
    }
  };
})();
