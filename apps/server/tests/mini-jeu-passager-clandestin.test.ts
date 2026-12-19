// Créé par « npm run nouveau-mini-jeu » : tests du mini-jeu « Passager clandestin » (contrat, liste de contrôle de la section 8),
// complétés avec les cas de la règle (spec §6 et §7) et les points de relecture 1 à 5.
import { describe, expect, it } from "vitest";
import { ID_PASSAGER_CLANDESTIN, type VueTelePassagerClandestin, type VueTelephonePassagerClandestin } from "@blink/shared";
import { HorlogeSimulee } from "../src/moteur/horloge.js";
import { Alea } from "../src/moteur/alea.js";
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { passagerClandestin } from "../src/mini-jeux/passager-clandestin.js";
import type { InstanceMiniJeu } from "../src/mini-jeux/contrat.js";

type Vue = { cible: string; vue: unknown };

function lancer(n: number, options: { graine?: number; deconnectes?: string[] } = {}) {
  const h = new HorlogeSimulee();
  const vues: Vue[] = [];
  const termine = { jeu: 0 };
  const joueurs = Array.from({ length: n }, (_, i) => ({
    id: `j${i + 1}`,
    pseudo: `Joueur${i + 1}`,
    avatar: "anneau",
    couleur: "tomate",
    connecte: !options.deconnectes?.includes(`j${i + 1}`),
  }));
  const inst: InstanceMiniJeu = passagerClandestin.creer({
    joueurs,
    classementActuel: [],
    nombreJoueurs: n,
    graine: options.graine ?? 7,
    reglages: { sonTele: true },
    langue: "fr",
    numeroTour: 1,
    toursTotal: 5,
    dejaJoue: false,
    // Les rappels sont gardés : `h.avancer` les déclenche (minuteurs d’étape).
    horloge: { maintenant: () => h.maintenant(), apres: (ms, rappel) => void h.apres(ms, rappel) },
    tele: { afficher: (vue) => vues.push({ cible: "tele", vue }) },
    telephone: (id) => ({ afficher: (vue) => vues.push({ cible: id, vue }) }),
    signaler: { introTerminee: () => undefined, jeuTermine: () => void termine.jeu++ },
  });
  inst.demarrerIntro();
  const ids = joueurs.map((j) => j.id);
  const introDe = (id: string) => vues.find((v) => v.cible === id)!.vue as Extract<VueTelephonePassagerClandestin, { etape: "intro" }>;
  const passager = ids.find((id) => introDe(id).role === "passager")!;
  const equipage = ids.filter((id) => id !== passager);
  const mot = introDe(equipage[0]!).mot!;
  const tele = () => vues.filter((v) => v.cible === "tele").at(-1)!.vue as VueTelePassagerClandestin;
  return { inst, h, vues, termine, joueurs, ids, passager, equipage, mot, tele };
}

/** Dernière vue téléphone d’un joueur : ce que le moteur passe à `messageBot`. */
function derniereVue(vues: Vue[], id: string): unknown {
  return vues.filter((v) => v.cible === id).at(-1)?.vue;
}

function indices(inst: InstanceMiniJeu, ids: string[]) {
  for (const id of ids) expect(inst.recevoir(id, { type: "indice", mot: "indice" })).toBeUndefined();
}

/** Tous votent contre `cible` ; `cible` vote pour `autre`. */
function voterContre(inst: InstanceMiniJeu, enJeu: string[], cible: string, autre: string) {
  for (const id of enJeu) expect(inst.recevoir(id, { type: "vote", cible: id === cible ? autre : cible })).toBeUndefined();
}

describe("Passager clandestin : déclaration", () => {
  const d = passagerClandestin.declaration;
  it("est complète et dans les limites du contrat", () => {
    expect(d.id).toBe(ID_PASSAGER_CLANDESTIN);
    expect(d.nom.fr.length).toBeGreaterThan(0);
    expect(d.regleEnUnePhrase.fr.length).toBeGreaterThan(0);
    expect(d.rappelEnUnePhrase.fr.length).toBeGreaterThan(0);
    expect(d.regleDepartage.fr.length).toBeGreaterThan(0);
    expect(d.joueursMin).toBeGreaterThanOrEqual(3);
    expect(d.joueursMax).toBeLessThanOrEqual(8);
    expect(d.joueursMin).toBeLessThanOrEqual(d.joueursMax);
    // Exception assumée au 150 s du contrat (second vote après égalité) : 210 s est le plafond du moteur.
    expect(d.dureeJeuSecondes).toBeLessThanOrEqual(210);
    expect(d.dureeMaxSecondes).toBeLessThanOrEqual(240);
    expect(d.dureeMaxSecondes).toBeGreaterThan(d.dureeJeuSecondes);
  });
  it("est déclarée dans le registre du serveur", () => {
    expect(REGISTRE_MINI_JEUX.get(d.id)).toBe(passagerClandestin);
  });
});

describe("Passager clandestin : déroulement", () => {
  for (const n of [3, 8]) {
    it(`à ${n} joueurs : classement complet sans ex æquo, même si personne ne répond`, () => {
      const { inst, joueurs } = lancer(n);
      inst.demarrerJeu();
      const r = inst.terminer();
      expect([...r.classement].sort()).toEqual(joueurs.map((j) => j.id).sort());
      expect(new Set(r.classement).size).toBe(n);
      inst.demarrerResultats();
      inst.detruire();
    });
  }

  it("refuse hors phase et les messages invalides, sans lever d’exception", () => {
    const { inst } = lancer(3);
    expect(typeof inst.recevoir("j1", { type: "indice", mot: "fruit" })).toBe("string"); // avant le jeu
    inst.demarrerJeu();
    for (const mauvais of [null, undefined, 42, "x", {}, { type: "vote", cible: "j1" }, { type: "deviner", mot: "x" }, { type: "indice" }]) {
      expect(() => inst.recevoir("j1", mauvais)).not.toThrow();
      expect(typeof inst.recevoir("j1", mauvais)).toBe("string");
    }
    inst.detruire();
  });

  it("le hasard dérive de la graine seulement", () => {
    const jouer = (graine: number) => {
      const { inst, vues, h } = lancer(3, { graine });
      inst.demarrerJeu();
      h.avancer(30_000);
      inst.terminer();
      inst.demarrerResultats();
      return JSON.stringify(vues);
    };
    expect(jouer(11)).toBe(jouer(11));
  });

  it("les messages des bots sont acceptés tels quels (étape indices, puis vote)", () => {
    const { inst, joueurs, vues, tele } = lancer(4);
    inst.demarrerJeu();
    const alea = new Alea(3);
    for (const etape of ["indices", "vote"]) {
      expect(tele().etape).toBe(etape);
      for (const j of joueurs) {
        const msg = passagerClandestin.messageBot?.(() => alea.suivant(), j, derniereVue(vues, j.id));
        expect(msg).toBeDefined();
        expect(inst.recevoir(j.id, msg)).toBeUndefined();
        // Une fois l’action faite, la vue ne demande plus rien au bot (sauf si l’étape a changé, second vote compris).
        const t = tele();
        if (t.etape === etape && !(t.etape === "vote" && t.egalite)) expect(passagerClandestin.messageBot?.(() => alea.suivant(), j, derniereVue(vues, j.id))).toBeUndefined();
      }
    }
    inst.detruire();
  });

  it("élimine le passager au premier vote, dernière chance ratée : équipage gagne, passager dernier", () => {
    const { inst, h, ids, passager, equipage, termine, tele } = lancer(4);
    inst.demarrerJeu();
    indices(inst, ids);
    voterContre(inst, ids, passager, equipage[0]!);
    const rev = tele();
    expect(rev.etape === "revelation" && rev.elimine).toEqual({ joueurId: passager, role: "passager", manche: 1 });
    h.avancer(3000);
    expect(tele().etape).toBe("derniereChance");
    expect(typeof inst.recevoir(equipage[0]!, { type: "deviner", mot: "pomme" })).toBe("string");
    expect(inst.recevoir(passager, { type: "deviner", mot: "zzz" })).toBeUndefined();
    expect(termine.jeu).toBe(1);
    const r = inst.terminer();
    expect(r.classement.at(-1)).toBe(passager);
    expect(r.stats?.[passager]).toMatchObject({ role: "passager", elimineManche: 1, votesRecus: 3 });
    expect(r.stats?.[equipage[0]!]).toMatchObject({ role: "equipage", votesJustes: 1, elimineManche: 0 });
    inst.demarrerResultats();
    const fin = tele();
    expect(fin.etape === "resultats" && fin.gagnant).toBe("equipage");
  });

  it("dernière chance trouvée malgré majuscule, accents retirés et pluriel : passager premier", () => {
    // « éléphant » n’est pas dans contenu/mot-de-travers.json : on cherche une graine dont le mot a un accent.
    let graine = 1;
    const convient = (m: unknown) => typeof m === "string" && /[éèêàç]/.test(m) && !/[sx]$/.test(m);
    while (!convient(lancer(4, { graine }).mot) && graine < 500) graine++;
    expect(convient(lancer(4, { graine }).mot)).toBe(true);
    const { inst, h, ids, passager, equipage, termine, mot } = lancer(4, { graine });
    const sansAccent = mot.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const proposition = sansAccent[0]!.toUpperCase() + sansAccent.slice(1) + "s";
    inst.demarrerJeu();
    indices(inst, ids);
    voterContre(inst, ids, passager, equipage[0]!);
    h.avancer(3000);
    expect(inst.recevoir(passager, { type: "deviner", mot: proposition })).toBeUndefined();
    expect(termine.jeu).toBe(1);
    expect(inst.terminer().classement[0]).toBe(passager);
  });

  it("dernière chance : « sac à dos » tapé avec ses espaces est trouvé", () => {
    let graine = 1;
    while (lancer(4, { graine }).mot !== "sac à dos" && graine < 5000) graine++;
    const { inst, h, ids, passager, equipage, termine, mot } = lancer(4, { graine });
    expect(mot).toBe("sac à dos");
    inst.demarrerJeu();
    indices(inst, ids);
    voterContre(inst, ids, passager, equipage[0]!);
    h.avancer(3000);
    expect(inst.recevoir(passager, { type: "deviner", mot: "Sac à dos" })).toBeUndefined();
    expect(termine.jeu).toBe(1);
    expect(inst.terminer().classement[0]).toBe(passager);
  });

  it("coupé avant la fin : fait marquant neutre", () => {
    const { inst } = lancer(4);
    inst.demarrerJeu();
    const faits = inst.terminer().faitsMarquants ?? [];
    expect(faits.join(" ")).not.toContain("survécu");
    expect(faits).toHaveLength(3);
  });

  it("égalité au vote : second vote entre les ex æquo seulement, qui départage", () => {
    const { inst, ids, tele, vues } = lancer(4);
    inst.demarrerJeu();
    indices(inst, ids);
    const [a, b, c, d] = ids as [string, string, string, string];
    // a et b à 2 voix chacun.
    inst.recevoir(a, { type: "vote", cible: b });
    inst.recevoir(b, { type: "vote", cible: a });
    inst.recevoir(c, { type: "vote", cible: b });
    inst.recevoir(d, { type: "vote", cible: a });
    const t = tele();
    expect(t.etape === "vote" && t.egalite).toEqual([a, b]);
    const vc = derniereVue(vues, c) as Extract<VueTelephonePassagerClandestin, { etape: "vote" }>;
    expect(vc.egalite).toBe(true);
    expect(vc.candidats).toEqual([a, b]);
    expect(vc.monVote).toBeNull();
    expect(typeof inst.recevoir(c, { type: "vote", cible: d })).toBe("string");
    inst.recevoir(a, { type: "vote", cible: b });
    inst.recevoir(b, { type: "vote", cible: a });
    inst.recevoir(c, { type: "vote", cible: b });
    inst.recevoir(d, { type: "vote", cible: b });
    const rev = tele();
    expect(rev.etape === "revelation" && rev.elimine?.joueurId).toBe(b);
  });

  it("nouvelle égalité au second vote : personne n’est éliminé, la manche suivante commence", () => {
    const { inst, h, ids, tele } = lancer(4);
    inst.demarrerJeu();
    indices(inst, ids);
    const [a, b, c, d] = ids as [string, string, string, string];
    const tour = () => {
      inst.recevoir(a, { type: "vote", cible: b });
      inst.recevoir(b, { type: "vote", cible: a });
      inst.recevoir(c, { type: "vote", cible: b });
      inst.recevoir(d, { type: "vote", cible: a });
    };
    tour();
    expect(tele().etape).toBe("vote");
    tour();
    const rev = tele();
    expect(rev.etape === "revelation" && rev.elimine).toBeNull();
    h.avancer(3000);
    const t = tele();
    expect(t.etape === "indices" && t.manche).toBe(2);
    expect(t.etape === "indices" && t.enJeu).toHaveLength(4);
  });

  it("second vote sans réponse : se termine au bout de 60 s", () => {
    const { inst, h, ids, tele } = lancer(4);
    inst.demarrerJeu();
    indices(inst, ids);
    const [a, b, c, d] = ids as [string, string, string, string];
    inst.recevoir(a, { type: "vote", cible: b });
    inst.recevoir(b, { type: "vote", cible: a });
    inst.recevoir(c, { type: "vote", cible: b });
    inst.recevoir(d, { type: "vote", cible: a });
    h.avancer(59_000);
    expect(tele().etape).toBe("vote");
    h.avancer(1000);
    expect(tele().etape).toBe("revelation");
  });

  it("partage tout ou rien : le passager seul s’il gagne, sinon tout l’équipage", () => {
    const g = lancer(3);
    g.inst.demarrerJeu();
    indices(g.inst, g.ids);
    voterContre(g.inst, g.ids, g.equipage[0]!, g.passager);
    g.h.avancer(3000);
    expect(g.inst.terminer().partage).toEqual([g.passager]);
    const e = lancer(3);
    e.inst.demarrerJeu();
    indices(e.inst, e.ids);
    voterContre(e.inst, e.ids, e.passager, e.equipage[0]!);
    e.h.avancer(3000);
    e.h.avancer(15_000);
    expect([...(e.inst.terminer().partage ?? [])].sort()).toEqual([...e.equipage].sort());
  });

  it("à 3 joueurs, un membre de l’équipage éliminé : le passager gagne tout de suite", () => {
    const { inst, h, ids, passager, equipage, termine } = lancer(3);
    inst.demarrerJeu();
    indices(inst, ids);
    voterContre(inst, ids, equipage[0]!, passager);
    expect(termine.jeu).toBe(0);
    h.avancer(3000);
    expect(termine.jeu).toBe(1);
    expect(inst.terminer().classement).toEqual([passager, equipage[1], equipage[0]]);
  });

  it("3 manches sans éliminer le passager : il gagne, puis rang de l’équipage selon le spec §7", () => {
    const { inst, h, ids, passager, equipage, termine, tele } = lancer(5);
    const [c1, c2, c3, c4] = equipage as [string, string, string, string];
    inst.demarrerJeu();
    indices(inst, ids);
    // c1 éliminé (c1 a voté c2 : c2 reçoit une voix) ; manches 2 et 3 : personne n’agit.
    voterContre(inst, ids, c1, c2);
    h.avancer(3000);
    for (const manche of [2, 3]) {
      const t = tele();
      expect(t.etape === "indices" && t.manche).toBe(manche);
      h.avancer(43_000);
    }
    expect(termine.jeu).toBe(1);
    expect(inst.terminer().classement).toEqual([passager, c3, c4, c2, c1]);
  });

  it("un joueur déconnecté pendant le vote ne bloque pas l’étape", () => {
    const { inst, ids, passager, equipage, tele } = lancer(4);
    inst.demarrerJeu();
    indices(inst, ids);
    const absent = equipage[2]!;
    voterContre(inst, ids.filter((id) => id !== absent), passager, equipage[0]!);
    expect(tele().etape).toBe("vote");
    inst.joueurDeconnecte(absent);
    expect(tele().etape).toBe("revelation");
  });

  it("terminer() en pleine manche 2 rend un classement complet, passager premier", () => {
    const { inst, h, ids, passager, tele } = lancer(6);
    inst.demarrerJeu();
    h.avancer(43_000);
    const t = tele();
    expect(t.etape === "indices" && t.manche).toBe(2);
    const r = inst.terminer();
    expect(r.classement[0]).toBe(passager);
    expect([...r.classement].sort()).toEqual([...ids].sort());
    // Les minuteurs encore en attente ne font plus rien.
    const avant = tele();
    h.avancer(60_000);
    expect(tele()).toBe(avant);
  });

  it("un minuteur d’étape périmé ne fait pas sauter d’étape", () => {
    const { inst, h, ids, tele } = lancer(4);
    inst.demarrerJeu();
    h.avancer(5000);
    indices(inst, ids); // fin anticipée à 5 s : le vote dure jusqu’à 25 s
    expect(tele().etape).toBe("vote");
    h.avancer(15_000); // l’ancien rappel de 20 s des indices se déclenche
    expect(tele().etape).toBe("vote");
    h.avancer(5000);
    expect(tele().etape).toBe("revelation");
  });

  it("indices et propositions hostiles : refus en texte, jamais d’exception", () => {
    const { inst, h, ids, passager, equipage, mot, termine } = lancer(4);
    const hostiles: unknown[] = ["", "   ", "x".repeat(500), {}, "🚀🚀"];
    inst.demarrerJeu();
    for (const mot of hostiles) expect(typeof inst.recevoir(ids[0]!, { type: "indice", mot })).toBe("string");
    expect(typeof inst.recevoir(equipage[0]!, { type: "indice", mot: mot.toUpperCase() })).toBe("string");
    indices(inst, ids);
    expect(typeof inst.recevoir(ids[0]!, { type: "indice", mot: "encore" })).toBe("string");
    expect(typeof inst.recevoir(ids[0]!, { type: "vote", cible: ids[0] })).toBe("string");
    expect(typeof inst.recevoir(ids[0]!, { type: "vote", cible: "inconnu" })).toBe("string");
    voterContre(inst, ids, passager, equipage[0]!);
    expect(typeof inst.recevoir(passager, { type: "indice", mot: "fruit" })).toBe("string"); // éliminé
    h.avancer(3000);
    for (const m of hostiles) expect(typeof inst.recevoir(passager, { type: "deviner", mot: m })).toBe("string");
    expect(termine.jeu).toBe(0);
  });

  it("aucune vue d’équipage ne contient le rôle d’un autre, la Télé ne contient le mot qu’en résultats", () => {
    const { inst, h, ids, passager, equipage, vues, mot } = lancer(5);
    inst.demarrerJeu();
    indices(inst, ids);
    voterContre(inst, ids, equipage[0]!, passager); // un membre de l’équipage éliminé
    h.avancer(3000);
    indices(inst, ids.filter((id) => id !== equipage[0]));
    voterContre(inst, ids.filter((id) => id !== equipage[0]), passager, equipage[1]!);
    h.avancer(3000);
    inst.recevoir(passager, { type: "deviner", mot: "zzz" });
    inst.terminer();
    inst.demarrerResultats();
    const tele = vues.filter((v) => v.cible === "tele").map((v) => v.vue as VueTelePassagerClandestin);
    expect(tele.at(-1)?.etape).toBe("resultats");
    for (const v of tele.filter((v) => v.etape !== "resultats")) expect(JSON.stringify(v)).not.toContain(`"${mot}"`);
    for (const { cible, vue } of vues.filter((v) => equipage.includes(v.cible))) {
      const v = vue as VueTelephonePassagerClandestin;
      if (v.etape === "resultats") continue;
      expect(v.role, cible).toBe("equipage");
      const { elimine: _ignore, ...reste } = v as { elimine?: unknown };
      expect(JSON.stringify(reste)).not.toContain('"passager"');
    }
  });
});
