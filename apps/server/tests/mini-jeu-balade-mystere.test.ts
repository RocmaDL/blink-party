// Tests du mini-jeu « Balade mystère ».
// 1. La conformité au contrat est vérifiée par le banc commun (apps/server/tests/conformite/banc.ts).
// 2. Ci-dessous, les cas propres à la règle : distance, points, manches, départage, messages d’une autre manche.
import { describe, expect, it } from "vitest";
import { ID_BALADE_MYSTERE, type VueTeleBaladeMystere } from "@blink/shared";
import { baladeMystere, distanceKm, pointsPour } from "../src/mini-jeux/balade-mystere.js";
import { LIEUX_BALADE } from "../src/mini-jeux/balade-mystere-lieux.js";
import { instanceTest } from "./aides-mini-jeu.js";
import { avancerJusqua, banc3 } from "./aides.js";
import { verifierConformiteMiniJeu } from "./conformite/banc.js";

verifierConformiteMiniJeu(baladeMystere);

/** Dernière vue télé de mode donné. */
function derniereTele(vues: { cible: string; vue: unknown }[]): VueTeleBaladeMystere {
  const v = vues.filter((x) => x.cible === "tele").at(-1)?.vue;
  return v as VueTeleBaladeMystere;
}

/** Lieu de la manche en cours, retrouvé par l’identifiant de la vidéo affichée à la télé. */
function lieuCourant(vues: { cible: string; vue: unknown }[]) {
  const v = derniereTele(vues);
  if (v.etape !== "jeu" || v.mode !== "devinette") throw new Error("pas de devinette en cours");
  return LIEUX_BALADE.find((l) => l.video === v.video.id)!;
}

describe("Balade mystère : distance et points", () => {
  it("mesure la distance Paris–Londres à environ 344 km", () => {
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 51.5074, lon: -0.1278 })).toBeGreaterThan(335);
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 51.5074, lon: -0.1278 })).toBeLessThan(350);
  });

  it("donne 1 100 points pile au bon endroit et sur le champ, moins en s’éloignant", () => {
    expect(pointsPour(0, 1)).toBe(1100);
    expect(pointsPour(0, 0)).toBe(1000);
    expect(pointsPour(100, 0)).toBeGreaterThan(pointsPour(1000, 0));
    expect(pointsPour(20000, 1)).toBe(0);
  });

  it("vérifie la liste des lieux : coordonnées valides, vidéos uniques, durée de plus de 20 minutes", () => {
    expect(LIEUX_BALADE.length).toBeGreaterThanOrEqual(30);
    expect(new Set(LIEUX_BALADE.map((l) => l.video)).size).toBe(LIEUX_BALADE.length);
    for (const l of LIEUX_BALADE) {
      expect(Math.abs(l.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(l.lon)).toBeLessThanOrEqual(180);
      expect(l.dureeS).toBeGreaterThanOrEqual(1200);
    }
  });
});

describe("Balade mystère : manches", () => {
  it("joue trois manches et classe le plus proche devant", () => {
    const { inst, h, vues, signaux } = instanceTest(baladeMystere, 3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    for (let k = 0; k < 3; k++) {
      h.avancer(8_000); // chargement de la vidéo
      const lieu = lieuCourant(vues);
      inst.recevoir("j1", { manche: k, lat: lieu.lat, lon: lieu.lon }); // pile dessus
      inst.recevoir("j2", { manche: k, lat: lieu.lat + 5, lon: lieu.lon }); // ≈ 555 km
      inst.recevoir("j3", { manche: k, lat: -lieu.lat, lon: lieu.lon > 0 ? lieu.lon - 180 : lieu.lon + 180 }); // antipode
      const v = derniereTele(vues);
      expect(v.etape === "jeu" && v.mode).toBe("revelation"); // tout le monde a posé : révélation immédiate
      h.avancer(10_000);
    }
    expect(signaux.jeu).toBeGreaterThan(0);
    const { classement } = inst.terminer();
    expect(classement).toEqual(["j1", "j2", "j3"]);
    inst.detruire();
  });

  it("ignore une épingle d’une autre manche et garde la première épingle", () => {
    const { inst, h, vues } = instanceTest(baladeMystere, 3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    h.avancer(8_000);
    const lieu = lieuCourant(vues);
    expect(inst.recevoir("j1", { manche: 1, lat: 0, lon: 0 })).toBeUndefined();
    inst.recevoir("j1", { manche: 0, lat: lieu.lat, lon: lieu.lon });
    inst.recevoir("j1", { manche: 0, lat: 0, lon: 0 });
    inst.recevoir("j2", { manche: 0, lat: 0, lon: 0 });
    inst.recevoir("j3", { manche: 0, lat: 0, lon: 0 });
    const v = derniereTele(vues);
    if (v.etape !== "jeu" || v.mode !== "revelation") throw new Error("révélation attendue");
    expect(v.estimations[0]).toMatchObject({ joueurId: "j1", distanceKm: 0 });
    inst.detruire();
  });

  it("passe à la révélation 32 s après le chargement même si quelqu’un n’a rien posé", () => {
    const { inst, h, vues } = instanceTest(baladeMystere, 3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    h.avancer(8_000);
    inst.recevoir("j1", { manche: 0, lat: 10, lon: 10 });
    h.avancer(31_000);
    const avant = derniereTele(vues);
    expect(avant.etape === "jeu" && avant.mode).toBe("devinette");
    h.avancer(1_000);
    const v = derniereTele(vues);
    expect(v.etape === "jeu" && v.mode).toBe("revelation");
    inst.detruire();
  });

  it("ignore une épingle envoyée pendant le chargement de la vidéo", () => {
    const { inst, h, vues } = instanceTest(baladeMystere, 3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    const lieu = lieuCourant(vues);
    for (const id of ["j1", "j2", "j3"]) inst.recevoir(id, { manche: 0, lat: lieu.lat, lon: lieu.lon });
    let v = derniereTele(vues);
    if (v.etape !== "jeu" || v.mode !== "devinette") throw new Error("devinette attendue");
    expect(v.repondus).toEqual([]);
    expect(v.ouvertA).toBe(v.finMancheA - 32_000);
    h.avancer(8_000);
    inst.recevoir("j1", { manche: 0, lat: lieu.lat, lon: lieu.lon });
    v = derniereTele(vues);
    expect(v.etape === "jeu" && v.mode === "devinette" && v.repondus).toEqual(["j1"]);
    inst.detruire();
  });

  it("refuse une épingle hors de la carte ou mal formée, sans exception", () => {
    const { inst } = instanceTest(baladeMystere, 3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    expect(inst.recevoir("j1", { manche: 0, lat: 120, lon: 0 })).toBe("Épingle hors de la carte.");
    expect(inst.recevoir("j1", { manche: 0, lat: "x", lon: 0 })).toBe("Épingle invalide.");
    expect(inst.recevoir("j1", null)).toBe("Épingle invalide.");
    inst.detruire();
  });

  it("départage deux joueurs à égalité de points par la distance cumulée", () => {
    const { inst, h, vues } = instanceTest(baladeMystere, 3);
    inst.demarrerIntro();
    inst.demarrerJeu();
    for (let k = 0; k < 3; k++) {
      // Personne ne pose rien sauf j3, très loin : j1 et j2 ont 0 point et la même distance (maximale).
      h.avancer(8_000);
      const lieu = lieuCourant(vues);
      inst.recevoir("j3", { manche: k, lat: -lieu.lat, lon: lieu.lon > 0 ? lieu.lon - 180 : lieu.lon + 180 });
      h.avancer(32_000);
      h.avancer(10_000);
    }
    const { classement } = inst.terminer();
    // j3 a 0 point aussi (antipode) mais une distance cumulée plus petite que « aucune épingle ».
    expect(classement[0]).toBe("j3");
    inst.detruire();
  });
});

describe("Balade mystère dans une vraie partie (moteur, plateau, récompenses)", () => {
  it("tirée par le moteur, jouée en trois manches, elle désigne le gagnant des récompenses", () => {
    const avant = process.env["BLINK_MINI_JEU"];
    process.env["BLINK_MINI_JEU"] = ID_BALADE_MYSTERE;
    try {
      const banc = banc3();
      const p = banc.partie;
      avancerJusqua(banc, () => p.s.phase === "mini_jeu" && p.s.sousPhase === "jeu");
      expect(p.s.miniJeu?.id).toBe(ID_BALADE_MYSTERE);

      // À chaque manche ouverte : j1 vise juste, j2 à côté, j3 loin. Le lieu se lit dans la vidéo que montre la télé.
      const joues = new Set<number>();
      avancerJusqua(banc, () => {
        const derniere = [...banc.rec.vues].reverse().find((v) => v.cible === "tele")?.vue as VueTeleBaladeMystere | undefined;
        if (derniere?.etape === "jeu" && derniere.mode === "devinette" && !joues.has(derniere.manche) && banc.horloge.maintenant() >= derniere.ouvertA) {
          joues.add(derniere.manche);
          const lieu = LIEUX_BALADE.find((l) => l.video === derniere.video.id)!;
          p.envoyerMiniJeu("j1", { manche: derniere.manche, lat: lieu.lat, lon: lieu.lon });
          p.envoyerMiniJeu("j2", { manche: derniere.manche, lat: lieu.lat + 2, lon: lieu.lon });
          p.envoyerMiniJeu("j3", { manche: derniere.manche, lat: -lieu.lat, lon: lieu.lon > 0 ? lieu.lon - 180 : lieu.lon + 180 });
        }
        return p.s.phase !== "mini_jeu";
      });

      expect(joues.size).toBe(3);
      expect(banc.rec.erreurs).toEqual([]);
      expect(p.s.recompenses?.gagnant).toBe("j1");
      // Pendant les devinettes, aucun téléphone ne reçoit le lieu.
      for (const v of banc.rec.vues) {
        const vue = v.vue as { etape?: string; mode?: string };
        if (v.cible !== "tele" && vue.etape === "jeu" && vue.mode === "devinette") expect(JSON.stringify(vue)).not.toMatch(/ville|lat"/);
      }
    } finally {
      if (avant === undefined) delete process.env["BLINK_MINI_JEU"];
      else process.env["BLINK_MINI_JEU"] = avant;
    }
  });
});
