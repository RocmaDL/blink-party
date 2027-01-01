// « Ça va sauter » : le clavier, les lettres mises en valeur, le débit des messages, les paliers de tension, la place des
// joueurs autour de la bombe.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const m = (await import(new URL("./ca-va-sauter/logique.ts", import.meta.url).href)) as typeof import("./ca-va-sauter/logique");
const { SAUTER_PANIQUE } = (await import(new URL("../../../../packages/shared/src/mini-jeux/ca-va-sauter.ts", import.meta.url).href)) as typeof import("@blink/shared");

describe("Ça va sauter : le clavier", () => {
  it("lit un clavier d’ordinateur sans accent, et ignore les autres touches", () => {
    assert.deepEqual(["a", "É", "ç", "ù", "Z"].map(m.lettreDeTouche), ["A", "E", "C", "U", "Z"]);
    assert.deepEqual(["Shift", "1", "-", " ", "œ", "Dead", ""].map(m.lettreDeTouche), [null, null, null, null, null, null, null]);
  });

  it("s’arrête à la longueur maximale et efface la dernière lettre", () => {
    assert.equal(m.ajouterLettre("TAB", "L", 4), "TABL");
    assert.equal(m.ajouterLettre("TABL", "E", 4), "TABL");
    assert.equal(m.effacerLettre("TAB"), "TA");
    assert.equal(m.effacerLettre(""), "");
  });
});

describe("Ça va sauter : les lettres mises en valeur", () => {
  const ecrire = (mot: string, lettres: string) => m.mettreEnValeur(mot, lettres).map((x) => (x.cle ? `[${x.texte}]` : x.texte)).join("");

  it("au début, au milieu, à la fin, ou tout le mot", () => {
    assert.equal(ecrire("TABLEAU", "TAB"), "[TAB]LEAU");
    assert.equal(ecrire("ETABLIR", "TAB"), "E[TAB]LIR");
    assert.equal(ecrire("PLAGE", "GE"), "PLA[GE]");
    assert.equal(ecrire("OUI", "OUI"), "[OUI]");
  });

  it("une seule fois, dans l’ordre et à la suite seulement", () => {
    assert.equal(ecrire("TENTENTE", "TEN"), "[TEN]TENTE");
    assert.equal(ecrire("BATEAU", "TAB"), "BATEAU");
    assert.deepEqual(m.mettreEnValeur("", "TAB"), []);
    assert.deepEqual(m.mettreEnValeur("MOT", ""), [{ texte: "MOT", cle: false }]);
  });
});

/** Une horloge à la main : `avancer` lance ce qui est dû. */
function fausseHorloge() {
  let t = 0;
  let taches: { a: number; action: () => void }[] = [];
  return {
    maintenant: () => t,
    apres: (ms: number, action: () => void) => {
      const tache = { a: t + ms, action };
      taches.push(tache);
      return () => {
        taches = taches.filter((x) => x !== tache);
      };
    },
    avancer(ms: number) {
      const fin = t + ms;
      for (;;) {
        const prochaine = taches.filter((x) => x.a <= fin).sort((a, b) => a.a - b.a)[0];
        if (!prochaine) break;
        t = prochaine.a;
        taches = taches.filter((x) => x !== prochaine);
        prochaine.action();
      }
      t = fin;
    },
  };
}

describe("Ça va sauter : le débit des messages", () => {
  const monter = () => {
    const h = fausseHorloge();
    const envois: { t: number; valeur: string }[] = [];
    return { h, envois, debit: m.creerDebit((valeur) => envois.push({ t: h.maintenant(), valeur }), 170, h) };
  };

  it("envoie la première frappe tout de suite, et toujours la dernière", () => {
    const { h, envois, debit } = monter();
    for (const f of ["T", "TA", "TAB"]) {
      debit.pousser(f);
      h.avancer(40);
    }
    assert.deepEqual(envois.map((e) => e.valeur), ["T"]);
    h.avancer(500);
    assert.deepEqual(envois, [{ t: 0, valeur: "T" }, { t: 170, valeur: "TAB" }]);
  });

  it("ne dépasse jamais six messages par seconde, même en tapant sans arrêt", () => {
    const { h, envois, debit } = monter();
    for (let i = 0; i < 200; i++) {
      debit.pousser("A".repeat(i % 25));
      h.avancer(23);
    }
    h.avancer(1000);
    for (const e of envois) assert.ok(envois.filter((x) => x.t >= e.t && x.t < e.t + 1000).length <= 6);
    assert.equal(envois.at(-1)?.valeur, "A".repeat(199 % 25));
  });

  it("vide la frappe retenue avant le mot, sans la renvoyer ensuite", () => {
    const { h, envois, debit } = monter();
    debit.pousser("T");
    debit.pousser("TA");
    debit.vider();
    debit.vider();
    h.avancer(1000);
    assert.deepEqual(envois.map((e) => e.valeur), ["T", "TA"]);
  });

  it("n’envoie plus rien une fois arrêté", () => {
    const { h, envois, debit } = monter();
    debit.pousser("T");
    debit.pousser("TA");
    debit.arreter();
    h.avancer(1000);
    assert.deepEqual(envois.map((e) => e.valeur), ["T"]);
  });
});

describe("Ça va sauter : les images d’impact", () => {
  it("claquent : cinq images au plus, chacune trop courte pour être regardée, et tout est fini avant que la bête sorte", () => {
    assert.ok(m.IMPACTS.length >= 3 && m.IMPACTS.length <= 5);
    assert.ok(m.IMPACT_MS >= 60 && m.IMPACT_MS <= 100);
    assert.ok(m.IMPACTS.length * m.IMPACT_MS < 500);
  });

  it("ne font jamais plus de deux éclairs, boule de feu comprise : trois en une seconde peuvent déclencher une crise", () => {
    // L’image figée d’avant est sombre, la fumée d’après aussi : on compte chaque passage du sombre au clair.
    const suite = ["noir", ...m.IMPACTS, "noir"];
    assert.equal(suite.filter((fond, i) => fond === "blanc" && suite[i - 1] === "noir").length, 2);
  });

  it("l’explosion se répète : quatre départs collés, puis des salves assez espacées pour s’entendre une à une", () => {
    assert.equal(m.DEPARTS_S.length, 4);
    assert.ok(m.DEPARTS_S.every((d, i) => i === 0 ? d === 0 : d - m.DEPARTS_S[i - 1]! >= 0.005 && d - m.DEPARTS_S[i - 1]! <= 0.015));
    assert.equal(m.salves(0.3).length, 1);
    for (const p of [0.6, 1]) {
      const s = m.salves(p);
      assert.ok(s.length >= 3);
      assert.ok(s.every((t, i) => t - (s[i - 1] ?? 0) >= 0.25));
    }
  });
});

describe("Ça va sauter : la bombe se change en ogive", () => {
  it("se voit : près de deux secondes, et jamais de quoi gêner la lecture des lettres", () => {
    assert.ok(m.MUE_MS >= 1500 && m.MUE_MS <= 2200);
  });

  it("chaque bruit tombe sur son geste : la coque craque, puis le trèfle se plaque, dans cet ordre et avant la fin", () => {
    const temps = m.SONS_MUE.map((s) => s.a);
    assert.deepEqual(temps, [...temps].sort((a, b) => a - b));
    assert.equal(m.SONS_MUE.find((s) => s.cle === "bombe_fissure_1")?.a, m.MUE.ouvre);
    assert.equal(m.SONS_MUE.find((s) => s.cle === "bombe_coup")?.a, m.MUE.plaque);
    assert.ok(temps.every((a) => a >= 0 && a < 1));
  });

  it("ne se joue qu’en passant de la ronde à l’ogive : ni à l’ouverture en pleine alerte, ni de l’alerte à la panique", () => {
    const suite = (...paliers: import("./ca-va-sauter/logique").Palier[]) => {
      let e = m.mueDepart(paliers[0]!);
      return paliers.map((p) => (e = m.mueSuivante(e, p)).mue);
    };
    assert.deepEqual(suite("calme", "inquiet", "alerte", "panique"), [false, false, true, true]);
    assert.deepEqual(suite("alerte", "panique"), [false, false]);
    assert.deepEqual(suite("inquiet", "panique", "calme", "inquiet", "alerte"), [false, true, false, false, true]);
  });
});

describe("Ça va sauter : les paliers de la tension", () => {
  it("quatre paliers, aux seuils annoncés, et la panique commence au point de non-retour du serveur", () => {
    assert.deepEqual([0, 0.29, 0.3, 0.54, 0.55, 0.79, 0.8, 1].map((t) => m.palierDe(t)), ["calme", "calme", "inquiet", "inquiet", "alerte", "alerte", "panique", "panique"]);
    assert.equal(m.SEUILS.panique, SAUTER_PANIQUE);
  });

  it("la folie ne commence qu’au point de non-retour, et finit à 1", () => {
    assert.deepEqual([0, 0.5, 0.79, 0.8, 0.9, 1].map(m.folieDe), [0, 0, 0, 0, 0.5, 1]);
  });

  it("une valeur aberrante ne casse rien", () => {
    assert.deepEqual([Number.NaN, -3, 7].map((t) => m.palierDe(t)), ["calme", "calme", "panique"]);
    assert.deepEqual([Number.NaN, -3, 7].map(m.borner), [0, 0, 1]);
  });

  const montee = Array.from({ length: 101 }, (_, i) => i / 100);
  const jamaisCroissant = (x: number[]) => x.every((v, i) => i === 0 || v <= (x[i - 1] as number));
  const jamaisDecroissant = (x: number[]) => x.every((v, i) => i === 0 || v >= (x[i - 1] as number));

  /** Muet d’abord, puis de plus en plus serré jusqu’au bout : rien ne ralentit ni ne se tait en route. */
  const emballe = (f: (t: number) => number | null, debut: number) => {
    assert.ok(montee.filter((t) => t < debut).every((t) => f(t) === null), `muet sous ${debut}`);
    const x = montee.filter((t) => t >= debut).map((t) => f(t) as number);
    assert.ok(x.every((v) => Number.isFinite(v)) && jamaisCroissant(x));
    assert.ok((x.at(-1) as number) < (x[0] as number) / 2, `${x[0]} → ${x.at(-1)}`);
    return x.at(-1) as number;
  };

  it("le tic-tac accélère sans cesse, d’une seconde au roulement", () => {
    const tics = montee.map(m.entreDeuxTics);
    assert.ok(jamaisCroissant(tics));
    assert.ok((tics[0] as number) >= 900 && (tics[100] as number) <= 70, `${tics[0]} → ${tics[100]}`);
  });

  it("chaque bruit de danger arrive à son tour, puis s’emballe jusqu’à l’explosion", () => {
    assert.ok(emballe(m.entreDeuxCoeurs, 0.3) >= 334, "un cœur, trois battements par seconde au plus : l’image sursaute avec lui");
    assert.ok(emballe(m.entreDeuxMetaux, 0.36) >= 1000);
    assert.ok(emballe(m.entreDeuxBips, 0.42) <= 85, "le bip dure 85 ms : à la fin, un seul cri");
    emballe(m.entreDeuxRafales, 0.55);
    assert.ok(emballe(m.entreDeuxPas, 0.5) >= 334, "l’image saute avec chaque pas : trois fois par seconde au plus");
    assert.ok(emballe(m.entreDeuxGrognements, 0.7) >= 1800, "un grognement ne coupe pas le précédent");
    emballe(m.entreDeuxCordes, 0.8);
    assert.ok(emballe(m.entreDeuxAlarmes, 0.8) >= 1000, "l’alarme ne se superpose pas à elle-même");
  });

  it("le son monte jusqu’au bout, et l’explosion passe encore au-dessus", () => {
    const force = montee.map(m.forceDuSon);
    assert.ok(jamaisDecroissant(force));
    assert.ok((force[100] as number) >= 2.5 * (force[0] as number));
    assert.ok(m.FORCE_EXPLOSION >= 1.5 * (force[100] as number));
  });

  it("l’essaim grossit, le compteur Geiger s’emballe, et chaque téléphone a sa note", () => {
    for (const f of [m.essaim, m.crepitement]) assert.ok(jamaisDecroissant(montee.map(f)));
    assert.deepEqual([m.essaim(0.5), m.essaim(1), m.crepitement(0.2)], [0, 1, 0]);
    assert.ok(m.crepitement(1) >= 30);
    assert.equal(new Set(Array.from({ length: 8 }, (_, i) => m.noteDuTelephone(i))).size, 8);
    assert.ok(Number.isFinite(m.noteDuTelephone(-1)));
  });

  it("la fausse fin ne vient pas à chaque bombe, ni au même moment, et jamais collée au point de non-retour", () => {
    const suite = (...x: number[]) => () => x.shift() as number;
    assert.equal(m.tirerFeinte(suite(0.9)), null);
    const [tot, tard] = [m.tirerFeinte(suite(0, 0)) as number, m.tirerFeinte(suite(0, 0.999)) as number];
    assert.ok(tot >= 0.2 && tard <= 0.7 && tard - tot >= 0.3);
    assert.ok(m.FEINTE_MS > m.FIGE_MS, "le silence dure un peu plus que le vrai : on croit que c’est fini");
  });

  it("l’explosion est à la hauteur de la tension, et chaque bombe frappe plus fort que la précédente", () => {
    assert.ok(jamaisDecroissant(montee.map((t) => m.puissance(t, 1, 4, false))));
    const partie = [1, 2, 3].map((sautes) => m.puissance(1, sautes, 4, false));
    assert.ok((partie[0] as number) >= 0.75, "la première fait déjà peur");
    assert.ok((partie[1] as number) > (partie[0] as number));
    assert.equal(partie[2], 1, "la dernière arrache tout");
    assert.ok(m.puissance(1, 0, 4, true) < 0.5, "à l’essai, c’est pour de faux");
    assert.equal(m.puissance(0, 1, 4, false), 0);
    assert.ok(Number.isFinite(m.puissance(1, 1, 1, false)));
  });

  it("la vitre garde ses impacts d’une bombe à l’autre", () => {
    assert.deepEqual([0, 1, 2, 6].map(m.impacts), [0, 2, 3, 7]);
  });

  it("moins de deux pannes d’image par seconde, même à la fin : personne ne doit faire de malaise", () => {
    assert.ok(emballe(m.entreDeuxPannes, 0.62) > 500);
  });

  it("pas et pannes se partagent deux secousses par seconde : la troisième reste à l’explosion", () => {
    let passees: number[] = [];
    const jouees = Array.from({ length: 80 }, (_, i) => i * 50).filter((t) => {
      const suite = m.compterSecousse(passees, t);
      if (suite) passees = suite;
      return suite !== null;
    });
    assert.ok(jouees.every((t) => jouees.filter((x) => x >= t && x < t + 1000).length <= 2));
    assert.deepEqual(jouees.slice(0, 4), [0, 50, 1000, 1050], "la place se libère une seconde après");
    // Un grand moment prend toutes les places, jusqu’à une seconde après lui.
    assert.equal(m.compterSecousse(Array.from({ length: m.SECOUSSES_MAX }, () => 700), 1650), null);
    assert.ok(m.compterSecousse(Array.from({ length: m.SECOUSSES_MAX }, () => 700), 1700));
  });

  it("la bombe se fend cran par cran, et ne se répare jamais", () => {
    const crans = montee.map(m.cassures);
    assert.ok(jamaisDecroissant(crans));
    assert.deepEqual([crans[0], crans[44], crans[45], crans[100]], [0, 0, 1, m.CASSURES.length]);
  });

  it("la bombe gonfle et les aiguilles montent, sans jamais atteindre minuit", () => {
    for (const f of [m.gonfle, m.aiguilleMinuit, m.aiguilleGeiger]) assert.ok(jamaisDecroissant(montee.map(f)));
    assert.ok(m.aiguilleMinuit(1) < 0);
  });

  it("les mots qui s’enchaînent font grimper la musique et la vitesse de passage", () => {
    const combos = Array.from({ length: 12 }, (_, i) => i);
    assert.ok(jamaisDecroissant(combos.map((c) => m.vitesseMusique(0.5, c))));
    assert.ok(m.vitesseMusique(0.5, 6) > m.vitesseMusique(0.5, 0));
    assert.ok(m.vitesseMusique(1, 99) < 1.5, "la musique reste une musique");
    assert.ok(jamaisCroissant(combos.map(m.dureeDuVol)));
    assert.ok(m.dureeDuVol(99) >= 150);
  });

  it("le téléphone vibre de plus en plus vite, et chaque motif se termine avant le suivant", () => {
    assert.equal(m.vibration(0.2, true), null);
    const bats = montee.slice(30).map((t) => m.vibration(t, true)!);
    assert.ok(jamaisCroissant(bats.map((b) => b.toutesLesMs)));
    for (const b of bats) assert.ok(b.motif.reduce((x, y) => x + y, 0) < b.toutesLesMs);
    // Au point de non-retour, tous les téléphones battent, pas seulement celui qui a la bombe.
    assert.equal(m.vibration(0.79, false), null);
    assert.ok(m.vibration(0.8, false)!.toutesLesMs > m.vibration(1, false)!.toutesLesMs);
    // La rafale commence par le silence de l’image figée.
    assert.deepEqual([m.RAFALE[0], m.RAFALE[1]], [0, m.FIGE_MS]);
  });
});

describe("Ça va sauter : la scène", () => {
  /** Ceux qui attendent : de 2 (trois joueurs, dont un porte la bombe) à 10 (le départ, où personne ne l’a). */
  const NOMBRES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  type Boite = readonly [number, number, number, number];
  /** Un pion, et le nom de douze lettres sous ses pieds : gauche, haut, droite, bas. */
  const pion = (p: { x: number; y: number; taille: number }): Boite => [p.x - p.taille / 2, p.y - p.taille, p.x + p.taille / 2, p.y];
  const nom = (p: { x: number; y: number }): Boite => [p.x - 125, p.y + 2, p.x + 125, p.y + 46];
  const seTouchent = (a: Boite, b: Boite) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const CARTE: Boite = [m.MOT.gauche, m.MOT.haut, m.MOT.gauche + m.MOT.large, 972];

  it("le prochain est tout contre la bombe, et celui qui vient de s’en débarrasser est en face", () => {
    for (const n of NOMBRES) {
      const places = m.placesDeLaFile(n);
      assert.equal(places.length, n);
      const loin = (p: { x: number; y: number }) => Math.hypot(p.x - m.PORTEUR.x, p.y - m.PORTEUR.y);
      const [gauche, droite] = [places.filter((p) => p.x < m.PORTEUR.x), places.filter((p) => p.x > m.PORTEUR.x)];
      assert.equal(places[0], gauche.sort((a, b) => loin(a) - loin(b))[0], `${n}`);
      assert.equal(places[n - 1], droite.sort((a, b) => loin(a) - loin(b))[0], `${n}`);
    }
  });

  it("de 2 à 10, tout le monde tient sous le bandeau et dans l’image, sans qu’un nom se perde", () => {
    for (const n of NOMBRES) {
      const places = m.placesDeLaFile(n);
      places.forEach((p, i) => {
        const [boite, texte] = [pion(p), nom(p)];
        assert.ok(boite[1] >= m.HAUT && p.x >= m.BORD && p.x <= m.LARGE - m.BORD && texte[3] <= 972, `${n} : ${JSON.stringify(p)}`);
        assert.ok(!seTouchent(texte, CARTE), `${n} : un nom sous la carte du mot`);
        places.forEach((q, k) => assert.ok(i === k || (!seTouchent(texte, nom(q)) && !seTouchent(texte, pion(q))), `${n} : ${JSON.stringify([p, q])}`));
      });
    }
  });

  it("en duel, les deux derniers se font face, aussi grands l’un que l’autre", () => {
    const [a, b] = [m.placeDuDuel(true), m.placeDuDuel(false)];
    assert.equal(a.x + b.x, m.LARGE);
    assert.deepEqual([a.y, a.taille], [b.y, b.taille]);
    assert.ok(pion(a)[0] >= 0 && !seTouchent(nom(a), CARTE));
  });

  it("les sautés se couchent de part et d’autre du mot, sans s’empiler ni toucher un nom", () => {
    // Un porte la bombe : ceux qui attendent et les sautés se partagent les autres places. Couché, un pion tourne sur lui-même et
    // descend de 10 px.
    const duel = [m.placeDuDuel(true), m.placeDuDuel(false)];
    for (const [table, ecart] of [[8, 100], [10, 80]] as const) {
      const couches = Array.from({ length: table - 2 }, (_, i) => pion(m.placeCouche(i, table)));
      couches.forEach((p, i) => {
        assert.ok(p[0] >= -62 && p[2] <= m.LARGE + 62 && !seTouchent(p, CARTE), `${table} : ${JSON.stringify(p)}`);
        for (const q of couches.slice(i + 1)) assert.ok(Math.abs(p[0] - q[0]) >= ecart);
      });
      for (const [places, sautes] of [[duel, table - 2], ...NOMBRES.map((n) => [m.placesDeLaFile(n), Math.max(0, table - 1 - n)] as const)] as const) {
        for (const p of places) for (const [g, h, d, b] of couches.slice(0, sautes)) assert.ok(!seTouchent(nom(p), [g, h + 10, d, b + 10]), `${table} : ${JSON.stringify(p)}`);
      }
    }
  });

  it("les lettres les plus larges restent entre les deux mains de la pancarte", () => {
    assert.equal(m.tailleDesLettres("TRI"), m.LETTRES_MAX);
    assert.ok(m.tailleDesLettres("MMM") < m.tailleDesLettres("MON"));
    for (const l of ["MMM", "MON", "OUR", "ILL", "ST"]) assert.ok(m.tailleDesLettres(l) >= 100, l);
  });

  it("à l’essai, la scène laisse la place du mot « Entraînement »", async () => {
    const { teleEntiere } = (await import(new URL("./ca-va-sauter/entiere.ts", import.meta.url).href)) as typeof import("./ca-va-sauter/entiere");
    assert.deepEqual([{ etape: "jeu", entrainement: false }, { etape: "jeu", entrainement: true }, { etape: "intro" }, null].map(teleEntiere), [true, false, false, false]);
  });

  it("garde le mot tapé lisible et sur sa carte, même à 25 lettres", () => {
    // Largeur moyenne d’une capitale : 0,6 fois la taille, mesurée large.
    for (let n = 1; n <= 25; n++) assert.ok(m.tailleDuMot(n) >= 42 && n * m.tailleDuMot(n) * 0.66 <= m.MOT.large - 48, `${n} lettres`);
  });

  it("dit pourquoi un mot est refusé, à la télé et au téléphone", () => {
    assert.equal(m.raisonCourte("lettres", "OUR"), "il manque OUR");
    assert.equal(m.raisonCourte("deja_dit", "OUR"), "déjà dit");
    assert.equal(m.raisonCourte("inconnu", "OUR"), "pas dans le dictionnaire");
    assert.match(m.raisonLongue("lettres", "OUR"), /OUR/);
  });
});
