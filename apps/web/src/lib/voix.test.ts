import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import type { Evenement } from "@blink/shared";
import type { MomentVoix, SuiviVoix } from "./voix-regles";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const R = (await importer("./voix-regles.ts")) as typeof import("./voix-regles");
const { baisserFond, abonnerFond } = (await importer("./sons.ts")) as typeof import("./sons");
const repliques = JSON.parse(await readFile(new URL("../../../../outils/voix/repliques.json", import.meta.url), "utf8")) as Record<string, unknown>;

/** Un lecteur sans son : on finit les répliques à la main. `absents` : fichiers manquants. */
function scene(absents: string[] = []) {
  const s = { heure: 0, peut: true, dites: [] as string[], coupees: [] as string[], demandes: [] as string[], fond: [] as boolean[], finir: () => undefined as void };
  const file = R.creerFileVoix<string>({
    peutParler: () => s.peut,
    charger: async (id) => {
      s.demandes.push(id);
      return absents.includes(id) ? null : id;
    },
    jouer: (id, fini) => {
      s.dites.push(id);
      s.finir = fini;
      return () => {
        s.coupees.push(id);
        fini(); // comme le navigateur : `ended` arrive aussi quand on arrête
      };
    },
    surActive: (a) => s.fond.push(a),
    maintenant: () => s.heure,
  });
  const calme = () => new Promise((r) => setImmediate(r));
  return { s, file, calme };
}

describe("voix : une réplique à la fois", () => {
  it("l’une après l’autre, et la musique ne remonte qu’à la fin", async () => {
    const { s, file, calme } = scene();
    file.dire("a");
    file.dire("b");
    await calme();
    assert.deepEqual(s.dites, ["a"]);
    s.finir();
    await calme();
    assert.deepEqual([s.dites, s.fond], [["a", "b"], [true]]);
    s.finir();
    await calme();
    assert.deepEqual(s.fond, [true, false]);
  });

  it("deux en attente au plus : la plus ancienne laisse sa place, et rien ne se dit deux fois", async () => {
    const { s, file, calme } = scene();
    for (const id of ["a", "a", "b", "c", "c", "d"]) file.dire(id);
    await calme();
    for (let i = 0; i < 4; i++) {
      s.finir();
      await calme();
    }
    assert.deepEqual(s.dites, ["a", "c", "d"]);
  });

  it("une réplique urgente coupe celle en cours et vide la file", async () => {
    const { s, file, calme } = scene();
    file.dire("a");
    file.dire("b");
    await calme();
    file.dire("vite", { urgente: true });
    await calme();
    assert.deepEqual([s.dites, s.coupees, s.fond], [["a", "vite"], ["a"], [true]]);
    s.finir();
    await calme();
    assert.equal(file.active(), false);
  });

  it("urgente pendant le chargement de la précédente : seule la dernière parle", async () => {
    const { s, file, calme } = scene();
    file.dire("a");
    file.dire("vite", { urgente: true });
    await calme();
    assert.deepEqual(s.dites, ["vite"]);
  });

  it("son coupé ou pas encore débloqué : rien, et rien ne sort plus tard", async () => {
    const { s, file, calme } = scene();
    s.peut = false;
    file.dire("a");
    s.peut = true;
    await calme();
    assert.deepEqual([s.dites, s.demandes, s.fond], [[], [], []]);
  });

  it("fichier absent : silence, la suite passe, et on ne le redemande pas", async () => {
    const { s, file, calme } = scene(["absente"]);
    file.dire("absente");
    file.dire("b");
    await calme();
    file.dire("absente");
    s.finir();
    await calme();
    file.dire("absente");
    await calme();
    assert.deepEqual([s.dites, s.demandes, s.fond], [["b"], ["absente", "b"], [true, false]]);
  });

  it("une réplique qui a trop attendu est sautée", async () => {
    const { s, file, calme } = scene();
    file.dire("a");
    file.dire("vieille");
    await calme();
    s.heure = 9_000;
    file.dire("fraiche");
    s.finir();
    await calme();
    assert.deepEqual(s.dites, ["a", "fraiche"]);
  });

  it("couper : tout, ou seulement une famille de répliques", async () => {
    const { s, file, calme } = scene();
    file.dire("notion.station");
    file.dire("objet.ancre");
    await calme();
    file.couper("objet.");
    assert.equal(file.active(), true);
    file.couper();
    await calme();
    assert.deepEqual([s.dites, file.active(), s.fond], [["notion.station"], false, [true, false]]);
  });
});

describe("voix : ce qui se passe", () => {
  const e = (x: object) => ({ id: "1", tour: 1, ...x }) as unknown as Evenement;
  it("nouveauté, astuce et son rappel, Chaos annoncé sans malheur puis nommé ; le reste se tait", () => {
    assert.deepEqual(R.voixDeLEvenement(e({ type: "nouveaute", nouveaute: "boutique" })), ["nouveaute.boutique"]);
    assert.deepEqual(R.voixDeLEvenement(e({ type: "notion", notion: "citerne", premiere: true })), ["notion.citerne"]);
    assert.deepEqual(R.voixDeLEvenement(e({ type: "notion", notion: "citerne", premiere: false })), ["notion.citerne.rappel"]);
    assert.deepEqual(R.voixDeLEvenement(e({ type: "chaos", evenementChaos: "bombe" })), ["notion.chaos", "chaos.bombe"]);
    // l’astuce s’affiche mais ne se dit pas : la case la dit juste après
    assert.deepEqual(R.voixDeLEvenement(e({ type: "notion", notion: "chaos", premiere: true })), []);
    assert.deepEqual(R.voixDeLEvenement(e({ type: "notion", notion: "chaos", premiere: false })), []);
    assert.deepEqual(R.voixDeLEvenement(e({ type: "message", texte: "x" })), []);
  });

  const jeu = (sousPhase: string, numero = 2) => ({ id: "blind-test", numero, sousPhase });
  const m = (x: Partial<MomentVoix> = {}): MomentVoix => ({ ecran: "jeu", miniJeu: null, presentation: false, souvenirs: false, finEn3D: true, ...x });
  /** Les répliques d’une suite de moments, le premier servant de départ. */
  const raconter = (...moments: Partial<MomentVoix>[]) => {
    let suivi: SuiviVoix = R.SUIVI_VOIX;
    return moments.map((x) => {
      const pas = R.suivreVoix(suivi, m(x));
      suivi = pas.suivi;
      return pas.repliques.map((r) => r.id).join(" ");
    });
  };

  it("mini-jeu nouveau : le film parle, puis l’essai, puis le vrai", () => {
    assert.deepEqual(
      raconter({}, { ecran: "clin", miniJeu: jeu("intro") }, { ecran: "mini_jeu", miniJeu: jeu("intro"), presentation: true }, { ecran: "mini_jeu", miniJeu: jeu("intro") }, { ecran: "mini_jeu", miniJeu: jeu("entrainement") }, { ecran: "mini_jeu", miniJeu: jeu("entrainement") }, { ecran: "mini_jeu", miniJeu: jeu("jeu") }, { ecran: "mini_jeu", miniJeu: jeu("resultats") }),
      ["", "commun.mini_jeu", "", "", "commun.entrainement", "", "commun.cette_fois", "commun.resultats"],
    );
  });
  it("mini-jeu déjà joué : un rappel, et pas de « cette fois »", () => {
    assert.deepEqual(raconter({}, { ecran: "clin", miniJeu: jeu("intro") }, { ecran: "mini_jeu", miniJeu: jeu("intro") }, { ecran: "mini_jeu", miniJeu: jeu("jeu") }), ["", "commun.mini_jeu", "rappel.blind-test", ""]);
  });
  it("un jeu dont le rappel n’est pas enregistré se tait : la télé ne demande pas un fichier absent", () => {
    const sansVoix = { ...jeu("intro"), id: "jeu-sans-voix" };
    assert.deepEqual(raconter({}, { ecran: "clin", miniJeu: sansVoix }, { ecran: "mini_jeu", miniJeu: sansVoix }), ["", "commun.mini_jeu", ""]);
  });
  it("une télé rechargée ne raconte pas l’écran déjà là", () => {
    assert.deepEqual(raconter({ ecran: "mini_jeu", miniJeu: jeu("jeu") }), [""]);
    assert.deepEqual(raconter({ ecran: "podium" }), [""]);
  });
  it("la victoire se dit pendant le suspense du plateau, l’album après, et seulement s’il existe", () => {
    const podium = (x: Partial<MomentVoix>) => R.suivreVoix({ ...R.SUIVI_VOIX, avant: m({ ecran: "filants" }) }, m({ ecran: "podium", ...x })).repliques.map((r) => [r.id, r.dansMs]);
    assert.deepEqual(podium({ souvenirs: true }), [["commun.podium", R.VICTOIRE_MS], ["commun.souvenirs", R.ALBUM_MS]]);
    assert.deepEqual(podium({ finEn3D: false }), [["commun.podium", 0]]);
    assert.deepEqual(raconter({}, { ecran: "filants" }), ["", "commun.filants"]);
  });

  it("tout ce que la télé peut dire a son texte dans outils/voix/repliques.json", async () => {
    const { NOUVEAUTES, PRESENTATIONS } = (await import("@blink/shared")) as typeof import("@blink/shared");
    const miniJeux = Object.keys(PRESENTATIONS).filter((id) => id !== "intro" && id !== "objets");
    const { NOTIONS } = (await importer("../../../server/src/moteur/notions.ts")) as { NOTIONS: object };
    const attendues = [
      ...NOUVEAUTES.map((n) => `nouveaute.${n}`),
      ...miniJeux.map((j) => `rappel.${j}`),
      ...Object.keys(NOTIONS).flatMap((n) => [`notion.${n}`, `notion.${n}.rappel`]),
      ...["mini_jeu", "entrainement", "cette_fois", "resultats", "filants", "podium", "souvenirs"].map((c) => `commun.${c}`),
      "notion.chaos",
    ];
    assert.deepEqual(attendues.filter((id) => !(id in repliques)), []);
  });
  it("aucun objet ne se dit : l’achat est secret, et la table entend la télé", () => {
    assert.deepEqual(R.voixAPrecharger(["objet.ancre", "commun.podium"], null), ["commun.podium"]);
  });
  it("une réplique sans voix juste ne se charge pas : la télé affiche son texte et se tait", async () => {
    const { VOIX, dureeVoixMs } = (await import("@blink/shared")) as typeof import("@blink/shared");
    assert.deepEqual(R.voixAPrecharger(["notion.sans_voix", "commun.podium"], null), ["commun.podium"]);
    assert.deepEqual(R.voixAPrecharger(Object.keys(VOIX), null).filter((id) => dureeVoixMs(id) === null), []);
  });
  it("on charge d’abord le rappel du mini-jeu qui vient, et jamais les répliques propres aux jeux", () => {
    const ids = R.voixAPrecharger(["sauter.boum", "notion.blink", "objet.ancre", "commun.podium", "rappel.blind-test", "rappel.compte-juste", "notion.chaos", "chaos.bombe"], "blind-test");
    assert.deepEqual(ids, ["rappel.blind-test", "commun.podium", "notion.chaos", "notion.blink"]);
  });
});

describe("voix d’un mini-jeu : ce que son registre raconte, vue après vue", () => {
  type Vue = { dit?: { id: string; dansMs?: number; urgente?: boolean }[] };
  /** Une horloge à la main, et un jeu qui dit ce que chaque vue demande. `avants` : ce qu’il a reçu comme vue précédente. */
  function jeu() {
    let heure = 0;
    let n = 0;
    const minuteurs = new Map<number, { a: number; faire: () => void }>();
    const dites: string[] = [];
    const avants: unknown[] = [];
    const suivi = R.creerSuiviMiniJeu({
      dire: (r) => dites.push(r.id),
      apres: (ms, faire) => {
        const cle = ++n;
        minuteurs.set(cle, { a: heure + ms, faire });
        return () => minuteurs.delete(cle);
      },
    });
    const passer = (ms: number) => {
      const fin = heure + ms;
      for (;;) {
        const [cle, m] = [...minuteurs].filter(([, x]) => x.a <= fin).sort((x, y) => x[1].a - y[1].a)[0] ?? [];
        if (cle === undefined || !m) break;
        heure = m.a;
        minuteurs.delete(cle);
        m.faire();
      }
      heure = fin;
    };
    const voix = (vue: unknown, avant: unknown) => {
      avants.push(avant);
      return (vue as Vue).dit ?? [];
    };
    const montrer = (sousPhase: string, vue: Vue | null, x: Partial<import("./voix-regles").MomentMiniJeu> = {}) => suivi.suivre({ id: "pomme", numero: 1, sousPhase, vue, voix, silence: false, ...x });
    return { suivi, dites, avants, passer, montrer };
  }
  const choix: Vue = { dit: [{ id: "choix" }, { id: "temps", dansMs: 50_000 }] };

  it("chaque vue une fois, avec la précédente ; `null` à la première", () => {
    const j = jeu();
    const [a, b]: Vue[] = [{ dit: [{ id: "a" }] }, {}];
    j.montrer("jeu", a!);
    j.passer(500);
    j.montrer("jeu", a!); // l’état change (un joueur part), pas la vue
    j.passer(500);
    j.montrer("jeu", b!);
    j.passer(500);
    assert.deepEqual([j.dites, j.avants], [["a"], [null, a]]);
  });
  it("« Plus que quelques secondes ! » attend son heure, et s’efface si tout le monde a répondu avant", () => {
    const j = jeu();
    j.montrer("jeu", choix);
    j.passer(51_000);
    assert.deepEqual(j.dites, ["choix", "temps"]);
    const k = jeu();
    k.montrer("jeu", choix);
    k.passer(20_000);
    k.montrer("jeu", {}); // rien de neuf à dire : le minuteur reste
    k.passer(10_000);
    k.montrer("jeu", { dit: [{ id: "revelation" }] });
    k.passer(60_000);
    assert.deepEqual(k.dites, ["choix", "revelation"]);
  });
  it("changement de sous-phase, pause, film ou fin du mini-jeu : ce qui était programmé se tait", () => {
    for (const couper of [(j: ReturnType<typeof jeu>) => j.montrer("resultats", choix), (j: ReturnType<typeof jeu>) => j.montrer("jeu", choix, { silence: true }), (j: ReturnType<typeof jeu>) => j.suivi.suivre(null), (j: ReturnType<typeof jeu>) => j.suivi.arreter()]) {
      const j = jeu();
      j.montrer("jeu", choix);
      j.passer(1000);
      couper(j);
      j.passer(60_000);
      assert.deepEqual(j.dites, ["choix"]);
    }
  });
  it("le serveur envoie la vue avant l’état : ses répliques programmées survivent au changement de sous-phase qui la suit", () => {
    const j = jeu();
    const intro: Vue = {};
    j.montrer("intro", intro);
    j.passer(5000);
    j.montrer("intro", choix); // la vue du jeu, l’état d’avant
    j.passer(5);
    j.montrer("jeu", choix);
    j.passer(51_000);
    assert.deepEqual([j.dites, j.avants], [["choix", "temps"], [null, intro]]);
  });
  it("après l’entraînement, le vrai jeu repart de zéro : `avant` vaut `null`", () => {
    const j = jeu();
    const vrai: Vue = { dit: [{ id: "vrai" }] };
    j.montrer("entrainement", choix);
    j.passer(1000);
    j.montrer("entrainement", vrai);
    j.montrer("jeu", vrai);
    j.passer(60_000);
    assert.deepEqual([j.dites, j.avants], [["choix", "vrai"], [null, null]]);
  });
  it("une fonction qui lève une erreur ne casse rien : la vue suivante parle", (t) => {
    const erreurs = t.mock.method(console, "error", () => undefined);
    const j = jeu();
    j.montrer("jeu", {}, { voix: () => { throw new Error("oups"); } });
    j.passer(200);
    j.montrer("jeu", { dit: [{ id: "suite" }] });
    j.passer(200);
    assert.deepEqual([j.dites, erreurs.mock.callCount()], [["suite"], 1]);
  });
});

it("la musique ne remonte qu’une fois la voix et le film terminés", () => {
  const vus: boolean[] = [];
  const arret = abonnerFond((b) => vus.push(b));
  baisserFond("film", 0);
  baisserFond("voix", 0.3);
  baisserFond("film", null);
  baisserFond("voix", null);
  baisserFond("voix", null);
  arret();
  baisserFond("voix", 0.3);
  baisserFond("voix", null);
  assert.deepEqual(vus, [false, true, false]);
});
