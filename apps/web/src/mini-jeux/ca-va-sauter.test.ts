// « Ça va sauter » : le clavier, les lettres mises en valeur, le débit des messages, les paliers de tension, la place des
// joueurs, et ce que dit la voix.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import type { FaitSauter, VueTeleCaVaSauter } from "@blink/shared";

const m = (await import(new URL("./ca-va-sauter/logique.ts", import.meta.url).href)) as typeof import("./ca-va-sauter/logique");
const { voixSauter } = (await import(new URL("./ca-va-sauter/voix.ts", import.meta.url).href)) as typeof import("./ca-va-sauter/voix");
const repliques = JSON.parse(await readFile(new URL("../../../../outils/voix/repliques.json", import.meta.url), "utf8")) as Record<string, unknown>;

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

describe("Ça va sauter : les paliers de la tension", () => {
  it("quatre paliers, aux seuils annoncés", () => {
    assert.deepEqual([0, 0.29, 0.3, 0.54, 0.55, 0.79, 0.8, 1].map((t) => m.palierDe(t)), ["calme", "calme", "inquiet", "inquiet", "alerte", "alerte", "panique", "panique"]);
  });

  it("monte tout de suite, ne redescend qu’une fois le seuil franchement repassé", () => {
    assert.equal(m.palierDe(0.78, "panique"), "panique");
    assert.equal(m.palierDe(0.73, "panique"), "alerte");
    assert.equal(m.palierDe(0.5, "alerte"), "alerte");
    assert.equal(m.palierDe(0.48, "alerte"), "inquiet");
    assert.equal(m.palierDe(0.1, "panique"), "calme");
    assert.equal(m.palierDe(0.9, "calme"), "panique");
  });

  it("une tension brouillée autour d’un seuil ne fait pas clignoter l’écran", () => {
    let palier = m.palierDe(0.56);
    const vus = [0.53, 0.56, 0.51, 0.55, 0.52].map((t) => (palier = m.palierDe(t, palier)));
    assert.deepEqual(new Set(vus), new Set(["alerte"]));
  });

  it("une valeur aberrante ne casse rien", () => {
    assert.deepEqual([Number.NaN, -3, 7].map((t) => m.palierDe(t)), ["calme", "calme", "panique"]);
    assert.deepEqual([Number.NaN, -3, 7].map(m.borner), [0, 0, 1]);
  });

  const montee = Array.from({ length: 101 }, (_, i) => i / 100);
  const jamaisCroissant = (x: number[]) => x.every((v, i) => i === 0 || v <= (x[i - 1] as number));
  const jamaisDecroissant = (x: number[]) => x.every((v, i) => i === 0 || v >= (x[i - 1] as number));

  it("le tic-tac accélère sans cesse, d’une seconde au roulement", () => {
    const tics = montee.map(m.entreDeuxTics);
    assert.ok(jamaisCroissant(tics));
    assert.ok((tics[0] as number) >= 900 && (tics[100] as number) <= 70, `${tics[0]} → ${tics[100]}`);
  });

  it("le cœur vient avec l’inquiétude, le Geiger avec l’alerte, et tous deux s’emballent", () => {
    assert.equal(m.entreDeuxCoeurs(0.29), null);
    assert.equal(m.entreDeuxRafales(0.54), null);
    const coeur = montee.slice(30).map((t) => m.entreDeuxCoeurs(t) as number);
    const rafales = montee.slice(55).map((t) => m.entreDeuxRafales(t) as number);
    assert.ok(jamaisCroissant(coeur) && jamaisCroissant(rafales));
    assert.ok(Math.min(...coeur) >= 400, "un cœur, pas une mitraillette");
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
    assert.equal(m.vibration(0.2), null);
    const bats = montee.slice(30).map((t) => m.vibration(t)!);
    assert.ok(jamaisCroissant(bats.map((b) => b.toutesLesMs)));
    for (const b of bats) assert.ok(b.motif.reduce((x, y) => x + y, 0) < b.toutesLesMs);
    // La rafale commence par le silence de l’image figée.
    assert.deepEqual([m.RAFALE[0], m.RAFALE[1]], [0, m.FIGE_MS]);
  });
});

describe("Ça va sauter : le cercle", () => {
  const NOMBRES = [3, 4, 5, 6, 7, 8];
  /** Le nom le plus large (12 lettres et un rang) et sa hauteur, sous le pion. */
  const NOM = { demi: 150, haut: 34, bas: 82 };
  const pionDe = (n: number) => (n <= 4 ? 132 : n <= 6 ? 124 : 112);

  it("tourne dans le sens des aiguilles d’une montre, sans personne juste au-dessus de la bombe", () => {
    for (const n of NOMBRES) {
      const places = m.placesDuCercle(n);
      assert.equal(places.length, n);
      const angles = places.map((p) => (p.angle + 360) % 360);
      assert.ok(angles.every((a, i) => i === 0 || a > (angles[i - 1] as number)), `${n} joueurs : ${angles.map(Math.round).join(", ")}`);
      assert.ok(places.every((p) => p.y > m.BOMBE.y || Math.abs(p.x - m.BOMBE.x) > 300));
    }
  });

  it("de 3 à 8 joueurs, tout le monde tient sous le bandeau et dans la zone sûre, même en gros plan", () => {
    for (const n of NOMBRES) for (const p of m.placesDuCercle(n)) {
      const plan = m.grosPlan(p, pionDe(n));
      assert.ok(plan >= 1 && plan <= 1.8);
      assert.ok(p.y + m.PIED - pionDe(n) * plan >= m.HAUT, `${n} joueurs : un pion touche le bandeau`);
      assert.ok(p.y + NOM.bas <= 972 && p.x - NOM.demi >= 0 && p.x + NOM.demi <= 1728, `${n} joueurs : un nom sort de l’image`);
    }
  });

  it("deux noms ne se touchent jamais, et aucun nom ne passe sur le mot tapé", () => {
    for (const n of NOMBRES) {
      const places = m.placesDuCercle(n);
      places.forEach((p, i) => {
        for (const q of places.slice(i + 1)) assert.ok(Math.abs(p.x - q.x) >= 2 * NOM.demi - 24 || Math.abs(p.y - q.y) >= NOM.bas - NOM.haut, `${n} joueurs : ${JSON.stringify([p, q])}`);
        const surLeMot = Math.abs(p.x - m.CERCLE.x) < m.MOT.large / 2 + NOM.demi - 12 && p.y + NOM.bas > m.MOT.haut && p.y + NOM.haut < m.MOT.bas;
        assert.ok(!surLeMot, `${n} joueurs : ${JSON.stringify(p)}`);
      });
    }
  });

  it("le gros plan de la panique ne couvre jamais le mot tapé", () => {
    for (const n of NOMBRES) for (const p of m.placesDuCercle(n)) {
      const plan = m.grosPlan(p, pionDe(n));
      if (plan === 1) continue;
      const demi = (pionDe(n) * plan) / 2;
      const [haut, bas] = [p.y + m.PIED - pionDe(n) * plan, p.y + m.PIED];
      assert.ok(Math.abs(p.x - m.CERCLE.x) - demi >= m.MOT.large / 2 || bas <= m.MOT.haut || haut >= m.MOT.bas, `${n} joueurs : ${JSON.stringify({ p, plan })}`);
    }
  });

  it("laisse voir l’aiguille entre la bombe et le joueur", () => {
    for (const n of NOMBRES) for (const p of m.placesDuCercle(n)) {
      const bond = m.bondVers(p);
      const loin = Math.hypot(p.x - m.BOMBE.x - bond.x, p.y - m.BOMBE.y - bond.y);
      if (p.y < 800) assert.ok(loin - m.rayonAiguille(p.angle) > 40, `${n} joueurs : ${Math.round(loin)}`);
    }
  });

  it("les lettres les plus larges restent entre les deux mains de la pancarte", () => {
    assert.equal(m.tailleDesLettres("TRI"), 112);
    assert.ok(m.tailleDesLettres("MMM") < m.tailleDesLettres("MON"));
    for (const l of ["MMM", "MON", "OUR", "ILL", "ST"]) assert.ok(m.tailleDesLettres(l) >= 80, l);
  });

  it("en duel, les deux derniers se font face, le plus à gauche reste à gauche, les autres regardent", () => {
    const places = m.placesDuCercle(8);
    const duel = m.placesDuDuel(places, [1, 6]);
    assert.equal(duel[1]!.x - m.CERCLE.x, m.DUEL.ecart);
    assert.equal(duel[6]!.x - m.CERCLE.x, -m.DUEL.ecart);
    assert.equal(duel[1]!.y, duel[6]!.y);
    const autres = duel.filter((_, i) => i !== 1 && i !== 6);
    assert.ok(autres.every((p) => p.y === m.DUEL.spectateurs));
    assert.equal(new Set(autres.map((p) => p.x)).size, 6);
  });

  it("l’aiguille avance toujours, même en repassant par le haut", () => {
    assert.equal(m.angleSuivant(350, 10), 370);
    assert.equal(m.angleSuivant(370, 100), 460);
    assert.equal(m.angleSuivant(460, 100), 460);
    assert.equal(m.angleSuivant(90, 89.8), 90);
  });

  it("garde le mot tapé lisible et dans son cartouche, même à 25 lettres", () => {
    // Largeur moyenne d’une capitale en gras : 0,68 fois la taille, mesurée large.
    for (let n = 1; n <= 25; n++) assert.ok(m.tailleDuMot(n) >= 46 && n * m.tailleDuMot(n) * 0.68 <= m.MOT.large, `${n} lettres`);
  });

  it("dit pourquoi un mot est refusé, à la télé et au téléphone", () => {
    assert.equal(m.raisonCourte("lettres", "OUR"), "il manque OUR");
    assert.equal(m.raisonCourte("deja_dit", "OUR"), "déjà dit");
    assert.equal(m.raisonCourte("inconnu", "OUR"), "pas dans le dictionnaire");
    assert.match(m.raisonLongue("lettres", "OUR"), /OUR/);
  });
});

describe("Ça va sauter : la voix off", () => {
  type Jeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;
  const jeu = (x: Partial<Jeu> = {}): Jeu => ({ etape: "jeu", mode: "tour", tour: 3, joueurs: [], actifId: "a", lettres: "TAB", frappe: "", fait: null, tension: 0.1, sommet: x.tension ?? 0.1, combo: 0, duel: false, entrainement: false, souffle: null, ...x });
  const joueur = (joueurId: string, place: number | null) => ({ joueurId, place, mots: 0 });
  const intro: VueTeleCaVaSauter = { etape: "intro", regle: "", exemple: { lettres: "TAB", mot: "TABLEAU" } };
  const resultats = (gagnant: boolean): VueTeleCaVaSauter => ({ etape: "resultats", classement: [], issue: { gagnant, departage: null } });
  const saute: FaitSauter = { n: 4, type: "boum", joueurId: "a", elimine: true, exemple: "TABLEAU" };
  const ids = (vue: unknown, avant: unknown) => voixSauter(vue, avant).map((r) => r.id);

  it("se tait à la première vue reçue, et devant une vue illisible", () => {
    for (const v of [intro, jeu({ tension: 0.95 }), jeu({ mode: "boum", fait: saute }), jeu({ mode: "depart", duel: true }), resultats(true)]) assert.deepEqual(voixSauter(v, null), []);
    for (const v of [null, undefined, 3, "jeu", {}, { etape: "autre" }]) assert.deepEqual(voixSauter(v, jeu()), []);
  });

  it("chaque nouveau palier de la bombe a sa réplique ; redescendre, puis remonter, ne dit rien", () => {
    assert.deepEqual(ids(jeu({ tension: 0.6 }), jeu({ tension: 0.5 })), ["sauter.critique"]);
    assert.deepEqual(voixSauter(jeu({ tension: 0.85 }), jeu({ tension: 0.7 })), [{ id: "sauter.panique", urgente: true }]);
    assert.deepEqual(ids(jeu({ tension: 0.7, sommet: 0.85 }), jeu({ tension: 0.85 })), []);
    assert.deepEqual(ids(jeu({ tension: 0.84, sommet: 0.85 }), jeu({ tension: 0.7, sommet: 0.85 })), []);
    assert.deepEqual(ids(jeu({ tension: 0.7, frappe: "ET" }), jeu({ tension: 0.68 })), []);
  });

  it("d’une bombe à l’autre, « Alerte nucléaire » et « Ça chauffe » alternent ; à l’essai, on entend les deux", () => {
    const [deux, trois] = [[joueur("a", null), joueur("b", null)], [joueur("a", null), joueur("b", null), joueur("c", 3)]];
    const monter = (x: Partial<Jeu>) => [ids(jeu({ ...x, tension: 0.31 }), jeu(x)), ids(jeu({ ...x, tension: 0.6 }), jeu({ ...x, tension: 0.5 }))];
    assert.deepEqual(monter({ joueurs: deux }), [[], ["sauter.critique"]]);
    assert.deepEqual(monter({ joueurs: trois }), [["sauter.chaud"], []]);
    assert.deepEqual(monter({ joueurs: deux, entrainement: true }), [["sauter.chaud"], ["sauter.critique"]]);
  });

  it("un combo la fait s’exciter une fois, sauf en pleine panique", () => {
    assert.deepEqual(ids(jeu({ combo: 3 }), jeu({ combo: 2 })), ["sauter.vite"]);
    assert.deepEqual(ids(jeu({ combo: 4 }), jeu({ combo: 3 })), []);
    assert.deepEqual(ids(jeu({ combo: 3, tension: 0.9 }), jeu({ combo: 2, tension: 0.9 })), []);
  });

  it("l’explosion coupe la parole après le silence, et ne se dit qu’une fois", () => {
    const boum = jeu({ mode: "boum", fait: saute });
    const dites = voixSauter(boum, jeu({ tension: 0.95 }));
    assert.deepEqual(dites.map((r) => r.id), ["sauter.boum", "sauter.elimine"]);
    assert.equal(dites[0]!.dansMs, m.FIGE_MS);
    assert.equal(dites[0]!.urgente, true);
    assert.deepEqual(voixSauter(boum, boum), []);
    assert.deepEqual(ids({ ...boum, entrainement: true }, jeu()), ["sauter.boum"], "à l’essai, personne n’est éliminé");
  });

  it("annonce le duel et le gagnant, jamais un gagnant qui n’existe pas", () => {
    const annonce = jeu({ mode: "depart", duel: true });
    assert.deepEqual(ids(annonce, jeu({ mode: "boum", fait: saute })), ["sauter.duel"]);
    assert.deepEqual(ids(annonce, annonce), []);
    assert.deepEqual(ids(jeu({ mode: "depart" }), intro), []);
    assert.deepEqual(ids(resultats(true), jeu({ mode: "boum", fait: saute })), ["sauter.gagne"]);
    assert.deepEqual(ids(resultats(true), resultats(true)), []);
    assert.deepEqual(ids(resultats(false), jeu()), []);
  });

  it("ne dit que des répliques enregistrées", () => {
    const dites = [ids(jeu({ tension: 0.31, entrainement: true }), jeu()), ids(jeu({ tension: 0.6 }), jeu()), ids(jeu({ tension: 0.9 }), jeu()), ids(jeu({ combo: 3 }), jeu()), ids(jeu({ mode: "boum", fait: saute }), jeu()), ids(jeu({ mode: "depart", duel: true }), jeu()), ids(resultats(true), jeu())].flat();
    assert.equal(new Set(dites).size, 8);
    for (const id of dites) assert.ok(id in repliques, id);
  });
});
