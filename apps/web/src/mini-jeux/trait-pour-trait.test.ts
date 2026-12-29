// « Trait pour trait » : l’espacement des points, le lissage, l’usure du crayon, la file d’envoi, la lecture en direct, les cases, la voix.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { VueTeleTrait } from "@blink/shared";
import type { Envoi } from "./trait-pour-trait/expediteur";
import type { TraitLocal } from "./trait-pour-trait/logique";

const m = (await import(new URL("./trait-pour-trait/logique.ts", import.meta.url).href)) as typeof import("./trait-pour-trait/logique");
const { Expediteur } = (await import(new URL("./trait-pour-trait/expediteur.ts", import.meta.url).href)) as typeof import("./trait-pour-trait/expediteur");

const { voixTrait } = (await import(new URL("./trait-pour-trait/voix.ts", import.meta.url).href)) as typeof import("./trait-pour-trait/voix");

/** Passe un geste dans le filtre, comme le fait le téléphone. */
function filtrer(geste: [number, number][], facteur = 1): number[] {
  const p: number[] = [];
  for (const [x, y] of geste) if (m.aGarder(p, x, y, facteur)) p.push(x, y);
  return p;
}
const droite = Array.from({ length: 401 }, (_, i): [number, number] => [50 + i, 200]);
const cercle = (r: number) => Array.from({ length: 721 }, (_, i): [number, number] => [256 + r * Math.cos((i * Math.PI) / 360), 256 + r * Math.sin((i * Math.PI) / 360)]);

describe("Trait pour trait : l’espacement des points", () => {
  it("garde peu de points en ligne droite, davantage dans une courbe", () => {
    const [d, c] = [filtrer(droite).length / 2, filtrer(cercle(64)).length / 2];
    assert.ok(d <= 28, `${d} points pour 400 unités de ligne droite`);
    assert.ok(c > 400 / 16 && c < 400 / 4, `${c} points pour 402 unités de cercle`);
  });

  it("reste fidèle : aucun point du geste à plus de 2 unités du tracé gardé", () => {
    const p = filtrer(cercle(64));
    for (const [x, y] of cercle(64).slice(0, 700)) {
      let mieux = Infinity;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [ax, ay, bx, by] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
        const l = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l));
        mieux = Math.min(mieux, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
      }
      assert.ok(mieux <= 2, `${mieux.toFixed(2)} unités d’écart en ${x.toFixed(0)}, ${y.toFixed(0)}`);
    }
  });

  it("ne garde pas un doigt qui tremble sur place", () => {
    assert.deepEqual(filtrer([[100, 100], [101, 100], [102, 101], [100, 102]]), [100, 100]);
  });

  it("espace davantage quand le crayon s’use, jamais avant la moitié", () => {
    assert.equal(m.facteurUsure(0.5), 1);
    assert.equal(m.facteurUsure(1), 2.5);
    assert.ok(filtrer(cercle(64), 2.5).length < filtrer(cercle(64)).length * 0.7);
  });

  it("use le crayon aux points, aux traits ou au poids, et prévient à 85 %", () => {
    const feuille = (traits: number, points: number): TraitLocal[] => Array.from({ length: traits }, (_, i) => ({ id: i + 100, couleur: 0, taille: 0, points: new Array<number>(2 * points).fill(1) }));
    const etat = (traits: number, points: number) => m.usure(m.partUsee(feuille(traits, points), 4000, 120));
    assert.equal(etat(10, 100), "neuf");
    assert.equal(etat(1, 3400), "presque");
    assert.equal(etat(1, 4000), "use");
    assert.equal(etat(102, 1), "presque");
    assert.equal(etat(120, 1), "use");
    assert.equal(etat(80, 44), "use", "3 520 points en 80 traits : trop lourd pour une vue");
  });

  it("coupe le trait au bord de la feuille", () => {
    assert.deepEqual(m.bordDeFeuille(500, 100, 522, 100, 511), [511, 100]);
    assert.deepEqual(m.bordDeFeuille(10, 10, -10, -30, 511), [5, 0]);
  });
});

describe("Trait pour trait : le lissage", () => {
  it("raccorde les morceaux bout à bout, et passe par les milieux", () => {
    const p = [0, 0, 10, 0, 20, 10, 20, 30];
    assert.deepEqual(m.morceau(p, 1), [0, 0, 10, 0, 15, 5]);
    assert.deepEqual(m.morceau(p, 2), [15, 5, 20, 10, 20, 20]);
    assert.deepEqual(m.finLissee(p, 4), [20, 20]);
    assert.deepEqual(m.finLissee(p, 3), [15, 5]);
    assert.deepEqual(m.finLissee(p, 1), [0, 0]);
  });
});

// ---------- La file d’envoi ----------

function banc() {
  let t = 0;
  const minuteries: { a: number; action: () => void }[] = [];
  const envois: { a: number; envoi: Envoi }[] = [];
  const e = new Expediteur((envoi) => envois.push({ a: t, envoi }), {
    portion: 200,
    horloge: {
      maintenant: () => t,
      apres: (ms, action) => {
        const x = { a: t + ms, action };
        minuteries.push(x);
        return () => void minuteries.splice(minuteries.indexOf(x), 1);
      },
    },
  });
  const avancer = (ms: number) => {
    const fin = t + ms;
    for (;;) {
      const x = minuteries.filter((y) => y.a <= fin).sort((a, b) => a.a - b.a)[0];
      if (!x) break;
      minuteries.splice(minuteries.indexOf(x), 1);
      t = x.a;
      x.action();
    }
    t = fin;
  };
  const poser = (id: number, n: number): TraitLocal => {
    const trait = { id, couleur: 0, taille: 1, points: Array.from({ length: 2 * n }, (_, i) => i % 512) };
    e.traits.push(trait);
    e.signaler();
    return trait;
  };
  /** Ce que garderait un serveur qui suit le contrat. */
  const serveur = () => {
    let feuille: { id: number; points: number[] }[] = [];
    for (const { envoi } of envois) {
      if ("annuler" in envoi) feuille = feuille.filter((x) => x.id !== envoi.annuler);
      else if ("effacer" in envoi) feuille = feuille.filter((x) => x.id > envoi.effacer);
      else {
        let x = feuille.find((y) => y.id === envoi.trait.id);
        if (!x) feuille.push((x = { id: envoi.trait.id, points: [] }));
        assert.ok(envoi.trait.depuis <= x.points.length / 2, "aucun trou dans un trait");
        x.points.splice(2 * envoi.trait.depuis, envoi.trait.points.length, ...envoi.trait.points);
      }
    }
    return feuille;
  };
  return { e, envois, avancer, poser, serveur };
}

describe("Trait pour trait : la file d’envoi", () => {
  it("découpe en portions de 200 points au plus, sans perte ni doublon", () => {
    const b = banc();
    const trait = b.poser(1, 530);
    b.avancer(2000);
    assert.deepEqual(b.envois.map(({ envoi }) => ("trait" in envoi ? [envoi.trait.depuis, envoi.trait.points.length / 2] : null)), [[0, 200], [200, 200], [400, 130]]);
    assert.deepEqual(b.serveur()[0]!.points, trait.points);
  });

  it("n’envoie jamais plus de six messages par seconde, et toujours le dernier morceau", () => {
    const b = banc();
    const trait = b.poser(1, 1);
    for (let i = 0; i < 300; i++) {
      trait.points.push(i, i);
      b.e.signaler();
      b.avancer(10);
    }
    trait.points.push(400, 400);
    b.e.signaler();
    b.avancer(1000);
    for (const { a } of b.envois) assert.ok(b.envois.filter((x) => x.a >= a && x.a < a + 1000).length <= 6);
    assert.deepEqual(b.serveur()[0]!.points, trait.points);
  });

  it("annule un trait par son numéro ; un trait jamais parti n’est pas annoncé", () => {
    const b = banc();
    b.poser(3, 10);
    b.poser(7, 10);
    b.e.annuler();
    b.avancer(1000);
    assert.equal(b.envois.length, 1);
    b.e.annuler();
    b.avancer(1000);
    assert.deepEqual(b.envois[1]!.envoi, { annuler: 3 });
    assert.equal(b.e.annuler(), null);
  });

  it("efface jusqu’au dernier trait parti, puis le dessin repart avec un numéro plus grand", () => {
    const b = banc();
    b.poser(1, 10);
    b.avancer(500);
    b.poser(2, 10);
    b.avancer(500);
    b.e.effacer();
    b.poser(3, 5);
    b.avancer(1000);
    assert.ok(b.envois.some(({ envoi }) => "effacer" in envoi && envoi.effacer === 2));
    assert.deepEqual(b.serveur().map((x) => x.id), [3]);
  });

  it("renvoie ce qui s’est perdu pendant une coupure, même parti à l’instant", () => {
    const b = banc();
    const trait = b.poser(1, 30);
    b.avancer(300);
    b.e.reconcilier([{ id: 1, points: 12 }]);
    b.avancer(300);
    const dernier = b.envois.at(-1)!.envoi;
    assert.ok("trait" in dernier && dernier.trait.depuis === 12 && dernier.trait.points.length === 36);
    assert.deepEqual(b.serveur()[0]!.points, trait.points);
    b.e.reconcilier([{ id: 1, points: 30 }]);
    b.avancer(300);
    assert.equal(b.envois.length, 2, "tout est arrivé : rien ne repart");
  });

  it("retire d’un seul message une feuille effacée que le serveur montre encore", () => {
    const b = banc();
    for (let i = 1; i <= 40; i++) b.poser(i, 2);
    b.avancer(9000);
    b.e.effacer();
    b.avancer(300);
    b.poser(50, 2);
    b.e.reconcilier(Array.from({ length: 40 }, (_, i) => ({ id: i + 1, points: 2 })));
    b.avancer(1000);
    assert.equal(b.envois.filter(({ envoi }) => "effacer" in envoi).length, 2);
    assert.ok(!b.envois.some(({ envoi }) => "annuler" in envoi));
  });

  it("finit avec le même dessin des deux côtés, même quand le réseau perd un message sur trois", () => {
    // Le serveur : portions rangées par rang, traits annulés oubliés pour toujours, une vue toutes les 2 s si la feuille a changé.
    let graine = 7;
    const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    for (let essai = 0; essai < 60; essai++) {
      const b = banc();
      const recus = new Map<number, Map<number, number>>();
      const oublies = new Set<number>();
      let lus = 0, id = 0, change = false;
      const recevoir = (pertes: number) => {
        for (const { envoi } of b.envois.slice(lus)) {
          if (hasard() < pertes) continue;
          change = true;
          if ("annuler" in envoi) oublies.add(envoi.annuler);
          else if ("effacer" in envoi) for (let i = 0; i <= envoi.effacer; i++) oublies.add(i);
          else {
            const t = recus.get(envoi.trait.id) ?? new Map<number, number>();
            for (let i = 0; i < envoi.trait.points.length / 2; i++) t.set(envoi.trait.depuis + i, envoi.trait.points[2 * i]!);
            recus.set(envoi.trait.id, t);
          }
          for (const x of oublies) recus.delete(x);
        }
        lus = b.envois.length;
      };
      const vue = () => [...recus].map(([n, t]) => ({ id: n, points: Array.from({ length: t.size }, (_, i) => t.has(i)).concat(false).indexOf(false) })).filter((t) => t.points > 0);
      for (let pas = 0; pas < 60; pas++) {
        const quoi = hasard();
        if (quoi < 0.7) b.poser(++id, 1 + Math.floor(hasard() * 260));
        else if (quoi < 0.85) b.e.annuler();
        else if (quoi < 0.88) b.e.effacer();
        b.avancer(Math.floor(hasard() * 500));
        recevoir(1 / 3);
        if (pas % 8 === 7 && change) {
          change = false;
          b.e.reconcilier(vue());
        }
      }
      // Le réseau revient : la vue de la reconnexion, puis les envois arrivent.
      b.e.reconcilier(vue());
      b.avancer(60_000);
      recevoir(0);
      assert.deepEqual(vue().sort((x, y) => x.id - y.id), b.e.traits.map((t) => ({ id: t.id, points: t.points.length / 2 })), `essai ${essai}`);
    }
  });

  it("redemande le retrait d’un trait annulé que le serveur montre encore", () => {
    const b = banc();
    b.poser(1, 5);
    b.avancer(300);
    b.e.annuler();
    b.avancer(2000);
    b.e.reconcilier([{ id: 1, points: 5 }]);
    b.avancer(300);
    assert.equal(b.envois.filter(({ envoi }) => "annuler" in envoi).length, 2);
  });

  it("reprend le dessin du serveur sans rien renvoyer, et envoie le dernier morceau en fermant", () => {
    const b = banc();
    b.e.reprendre([{ id: 4, couleur: 2, taille: 0, points: [1, 1, 9, 9] }]);
    b.avancer(1000);
    assert.equal(b.envois.length, 0);
    b.poser(5, 3);
    b.e.traits[1]!.points.push(50, 50);
    b.e.fermer();
    assert.equal(b.envois.length, 2);
  });
});

describe("Trait pour trait : la lecture en direct", () => {
  const trait = (id: number, ...points: number[]): TraitLocal => ({ id, couleur: 0, taille: 0, points });

  it("reconnaît un dessin qui continue, un trait annulé, une feuille effacée", () => {
    const avant = [trait(1, 0, 0, 9, 9), trait(2, 5, 5)];
    assert.equal(m.pointsCommuns(avant, [trait(1, 0, 0, 9, 9), trait(2, 5, 5, 8, 8), trait(3, 1, 1)]), 3);
    assert.equal(m.pointsCommuns(avant, [trait(1, 0, 0, 9, 9)]), 2);
    assert.equal(m.pointsCommuns(avant, [trait(1, 0, 0, 9, 9), trait(3, 5, 5)]), 2);
    assert.equal(m.pointsCommuns(avant, []), 0);
  });

  it("situe la tête de lecture, avec sa part de point", () => {
    const t = [trait(1, 0, 0, 9, 9), trait(2, 5, 5, 8, 8, 9, 9)];
    assert.deepEqual(m.teteDeLecture(t, 1.5), { trait: 0, points: 1, part: 0.5 });
    assert.deepEqual(m.teteDeLecture(t, 3.25), { trait: 1, points: 1, part: 0.25 });
    assert.deepEqual(m.teteDeLecture(t, 5), { trait: 1, points: 3, part: 0 });
    assert.deepEqual(m.teteDeLecture([], 0), { trait: 0, points: 0, part: 0 });
  });

  it("étale les points sur un quart de seconde au plus", () => {
    let e = 150;
    for (let i = 0; i < 20; i++) e = m.etalement(4000, e);
    assert.ok(e <= 250);
    assert.ok(m.etalement(1, 60) >= 60);
  });
});

describe("Trait pour trait : les cases du mot", () => {
  const texte = (r: ReturnType<typeof m.couperMot>) => r.map((x) => x.cases.map((c) => c.lettre).join(""));
  const couper = (mot: string) => m.couperMot(m.casesDuMot(mot), 10, 15);

  it("coupe un mot long au séparateur le plus proche du milieu", () => {
    assert.deepEqual(texte(couper("CAROTTE")), ["CAROTTE"]);
    assert.deepEqual(texte(couper("POMME DE TERRE")), ["POMME", "DE TERRE"]);
    assert.deepEqual(texte(couper("TIR A L’ARC")), ["TIR A", "L’ARC"]);
    assert.deepEqual(texte(couper("MONTGOLFIERE")), ["MONTGOLFIERE"]);
    assert.deepEqual(texte(couper("ABCDEFGHIJKLMNOPQRST")), ["ABCDEFGHIJ", "KLMNOPQRST"]);
    assert.deepEqual(texte(couper("ARROSOIR-GEANT")), ["ARROSOIR-", "GEANT"]);
    assert.equal(couper("ARROSOIR-GEANT")[1]!.debut, 9);
  });

  it("pose la frappe dans les cases en sautant les séparateurs", () => {
    assert.deepEqual(m.poserFrappe(m.casesDuMot("LE PRE"), "LAP"), ["L", "A", null, "P", null, null]);
    assert.equal(m.nombreDeLettres(m.casesDuMot("TIR A L’ARC")), 8);
    assert.equal(m.lettresSeules("Pomme-de-térre"), "POMMEDETERRE");
  });

  it("rend au mot tapé ses traits d’union", () => {
    assert.equal(m.avecSignes(m.casesDuMot("CERF-VOLANT"), "CERFVOLANT"), "CERF-VOLANT");
    assert.equal(m.avecSignes(m.casesDuMot("PIANO"), "PIANO"), "PIANO");
  });

  it("se lit à voix haute", () => {
    assert.equal(m.lireCases([{ lettre: null }, { lettre: null }]), "Mot de 2\u00a0lettres");
    assert.equal(m.lireCases([{ lettre: "A" }, { lettre: " ", separateur: true }, { lettre: null }]), "Mot de 2\u00a0lettres\u00a0: A, espace, vide");
  });

  it("donne des cases qui tiennent dans la largeur", () => {
    const cote = m.coteDesCases(couper("MONTGOLFIERE"), 856, 8, 104);
    assert.ok(cote * 12 + 8 * 11 <= 856 && cote >= 44);
    assert.equal(m.coteDesCases(couper("ANE"), 856, 8, 104), 104);
  });

  it("rapetisse un mot sur deux rangées quand la place manque en hauteur, sans passer sous 60", () => {
    const deux = couper("CERF-VOLANT");
    assert.equal(deux.length, 2);
    for (const place of [242, 256]) {
      const cote = m.coteDesCases(deux, 856, 8, 104, place);
      assert.ok(cote >= 60 && 22 + 26 + 2 * (1.12 * cote + 14) <= place, `${cote} px de côté pour ${place} px`);
    }
    assert.equal(m.coteDesCases(couper("ANE"), 856, 8, 104, 242), 104);
  });
});

describe("Trait pour trait : la voix", () => {
  const base = { etape: "jeu" as const, tour: 1, titre: "Dessin 1 sur 3", dessinateurId: "j1", essai: false };
  const joueurs = (...rangs: (number | null)[]) => rangs.map((trouve, i) => ({ joueurId: `j${i + 1}`, points: 0, trouve }));
  const choix: VueTeleTrait = { ...base, mode: "choix", joueurs: joueurs(null, null, null), finA: 60_000, dureeMs: 60_000 };
  const dessin = (dureeMs = 90_000): VueTeleTrait => ({ ...base, mode: "dessin", joueurs: joueurs(null, null, null), traits: [], cases: [], essais: [], finA: dureeMs, dureeMs });
  const revelation = (...rangs: (number | null)[]): VueTeleTrait => ({ ...base, mode: "revelation", joueurs: joueurs(...rangs), traits: [], mot: "CHAT", gains: [], finA: 5_000, dureeMs: 5_000 });
  const passe: VueTeleTrait = { ...base, mode: "passe", joueurs: joueurs(null, null, null) };

  it("se tait à la première vue reçue, et quand un trait ou une réponse de plus arrive", () => {
    for (const v of [choix, dessin(), revelation(null, 1, null), passe]) assert.deepEqual(voixTrait(v, null), []);
    assert.deepEqual(voixTrait({ ...dessin(), traits: [{ id: 1, couleur: 0, taille: 0, points: "AAA" }] }, dessin()), []);
    assert.deepEqual(voixTrait({ etape: "resultats" }, revelation(null, 1, null)), []);
  });

  it("demande un mot à chaque nouveau dessinateur, puis presse dix secondes avant la fin du dessin", () => {
    // Le premier choix ne coupe pas « D’abord, un essai pour rire. », dit au même instant.
    assert.deepEqual(voixTrait(choix, { etape: "intro" }), [{ id: "trait.choisis", urgente: false }]);
    assert.deepEqual(voixTrait({ ...choix, tour: 2 }, revelation(null, 1, null)), [{ id: "trait.choisis", urgente: true }]);
    assert.deepEqual(voixTrait(dessin(), choix), [{ id: "commun.temps", dansMs: 80_000 }]);
    assert.deepEqual(voixTrait(dessin(8_000), choix), []);
  });

  it("à la révélation, parle toujours : c’est ce qui annule « Plus que quelques secondes »", () => {
    assert.deepEqual(voixTrait(revelation(null, 1, null), dessin()), [{ id: "trait.trouve", urgente: true }]);
    assert.deepEqual(voixTrait(revelation(null, null, null), dessin()), [{ id: "commun.regarde_tele", urgente: true }]);
  });

  it("ne cite que des répliques qui existent", () => {
    const textes = JSON.parse(readFileSync(new URL("../../../../outils/voix/repliques.json", import.meta.url), "utf8")) as Record<string, string>;
    const dites = [voixTrait(choix, passe), voixTrait(dessin(), choix), voixTrait(revelation(1), dessin()), voixTrait(revelation(null), dessin())].flat();
    assert.equal(dites.length, 4);
    for (const { id } of dites) assert.ok(textes[id], id);
  });
});
