// Téléphone montré dans un coin de la télé : l’écran du joueur dont c’est le tour, sans rien de secret.
import type { EtatPrive } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { avancerJusquaEtape, avancerJusquaTour, banc3, enregistreur, installer, lancerDeImpose } from "./aides.js";

function bancMiroir() {
  const vus: EtatPrive[] = [];
  const { ecouteur, rec } = enregistreur();
  const banc = banc3({ partie: { ecouteur: { ...ecouteur, miroir: (e) => vus.push(e) } } });
  banc.rec = rec;
  return { banc, vus };
}

describe("téléphone montré à la télé", () => {
  it("rien ne part tant que la télé ne l’a pas demandé, ni après qu’elle l’a rangé", () => {
    const { banc, vus } = bancMiroir();
    avancerJusquaTour(banc, "j2");
    expect(vus).toHaveLength(0);
    banc.partie.montrerTelephone(true);
    expect(vus.at(-1)?.joueurId).toBe("j2");
    banc.partie.montrerTelephone(false);
    const n = vus.length;
    avancerJusquaTour(banc, "j3");
    expect(vus).toHaveLength(n);
  });

  it("suit le joueur dont c’est le tour et montre ses choix de route", () => {
    const { banc, vus } = bancMiroir();
    banc.partie.montrerTelephone(true);
    installer(banc, { j1: { position: "A2" } });
    lancerDeImpose(banc, 3);
    avancerJusquaEtape(banc, "route", "j1");
    expect(vus.at(-1)).toMatchObject({ joueurId: "j1", actionAttendue: { type: "route" } });
    avancerJusquaTour(banc, "j2");
    expect(vus.at(-1)?.joueurId).toBe("j2");
  });

  it("ne révèle ni les objets, ni ceux qu’il pourrait utiliser, ni ses Blinks filants", () => {
    const { banc, vus } = bancMiroir();
    installer(banc, { j1: { inventaire: ["de_double", "ancre"] } });
    banc.partie.montrerTelephone(true);
    expect(banc.partie.etatPrive("j1")?.inventaire).toEqual(["de_double", "ancre"]);
    expect(vus.at(-1)).toMatchObject({ joueurId: "j1", inventaire: [], actionAttendue: { type: "mon_tour", objetsUtilisables: [] } });
    for (const e of vus) expect(JSON.stringify(e)).not.toMatch(/de_double|ancre|blinksFilants/);
  });
});
