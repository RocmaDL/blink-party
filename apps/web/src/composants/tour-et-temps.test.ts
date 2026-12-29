// À qui de jouer (BandeauTour) et combien de temps (Minuteur discret) : ce que l’écran dit, sans navigateur.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("./outils/charger-tsx.mjs");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { BandeauTour } = (await importer("./bandeau-tour/BandeauTour.tsx")) as typeof import("./bandeau-tour/BandeauTour");
const { Minuteur } = (await importer("./minuteur/Minuteur.tsx")) as typeof import("./minuteur/Minuteur");

const lea = { id: "a", pseudo: "Léa", astre: "comete", couleur: "tomate" } as const;
const ines = { id: "b", pseudo: "Inès", astre: "anneau", couleur: "ciel" } as const;
const lu = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ").trim();
const bandeau = (props: Parameters<typeof BandeauTour>[0]) => renderToStaticMarkup(createElement(BandeauTour, props));
const titre = (props: Parameters<typeof BandeauTour>[0]) => lu(/role="status">([\s\S]*?)<\/p>/.exec(bandeau(props))?.[1] ?? "");

describe("BandeauTour : à qui de jouer", () => {
  it("la télé nomme le joueur, le téléphone dit « À toi »", () => {
    assert.equal(titre({ joueur: lea }), "Au tour de Léa");
    assert.equal(titre({ joueur: ines }), "Au tour d’Inès");
    assert.equal(titre({ joueur: lea, moi: false }), "Au tour de Léa");
    assert.equal(titre({ joueur: lea, moi: true }), "À toi !");
  });
  it("tout le monde joue : le compte des réponses, et un mot de plus quand elles y sont toutes", () => {
    assert.equal(titre({ variante: "tous", repondu: 2, attendus: 4 }), "Tout le monde joue");
    assert.match(lu(bandeau({ variante: "tous", repondu: 2, attendus: 4 })), /2 sur 4 ont répondu/);
    assert.equal(titre({ variante: "tous", repondu: 4, attendus: 4 }), "Tout le monde a répondu");
    // Un point par joueur tant qu’il en manque un ; au complet, le titre plus long prend leur place.
    assert.equal(bandeau({ variante: "tous", repondu: 0, attendus: 8 }).match(/<i( |>|\/)/g)?.length, 1 + 8);
    assert.doesNotMatch(bandeau({ variante: "tous", repondu: 8, attendus: 8 }), /__points/);
    assert.equal(titre({ variante: "tous", moi: true, repondu: 1, attendus: 4 }), "À toi !");
    assert.equal(titre({ variante: "tous", moi: false, repondu: 1, attendus: 4 }), "On attend les autres");
  });
  it("personne ne joue : la consigne prend la place, et un joueur inconnu ne donne jamais « Au tour de »", () => {
    assert.equal(titre({ variante: "attente", consigne: "On découvre la réponse" }), "On découvre la réponse");
    assert.equal(titre({ variante: "attente", moi: false }), "Regarde la télé");
    assert.equal(titre({ joueur: null }), "La suite arrive");
  });
});

describe("Minuteur discret : rien avant les dix dernières secondes", () => {
  const rendre = (variante: "barre" | "chiffre", resteMs: number, dureeMs?: number) => renderToStaticMarkup(createElement(Minuteur, { variante, discret: true, finA: resteMs, dureeMs, maintenant: () => 0 }));
  it("caché, sans rien dire aux lecteurs d’écran", () => {
    for (const html of [rendre("barre", 60_000, 60_000), rendre("barre", 11_000), rendre("chiffre", 60_000)]) {
      assert.match(html, /--cache/);
      assert.doesNotMatch(html, /role=/);
    }
  });
  it("visible à la fin, avec une barre comptée sur dix secondes", () => {
    assert.match(rendre("barre", 5_000, 60_000), /scaleX\(0\.5\)/);
    assert.match(rendre("chiffre", 10_000), /role="timer"[^>]*>10</);
  });
});
