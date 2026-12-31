// Films de présentation, entraînement et comptes à rebours : ce que la télé et les téléphones écrivent, rendu depuis /apercu.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
// Hors production, le registre des mini-jeux charge ses exemples par `require`, que seul Next.js fournit.
Object.assign(globalThis, { require: () => ({ MINI_JEUX_EXEMPLES: {} }) });
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { SCENARIOS } = (await importer("../apercu/scenarios.ts")) as typeof import("../apercu/scenarios");
const { EcranTelephone } = (await importer("./EcranTelephone.tsx")) as typeof import("./EcranTelephone");
const { HoteMiniJeu, MiniJeuParLePlateau } = (await importer("../tele/MiniJeuTele.tsx")) as typeof import("../tele/MiniJeuTele");
const { PresentationTele } = (await importer("../tele/PresentationTele.tsx")) as typeof import("../tele/PresentationTele");
const { adresseFilm } = (await importer("../lib/presentation.ts")) as typeof import("../lib/presentation");
const { EcranJeu } = (await importer("../tele/EcranJeu.tsx")) as typeof import("../tele/EcranJeu");
const { QuiJoueEnPremier } = (await importer("../tele/Introduction.tsx")) as typeof import("../tele/Introduction");

const maintenant = () => Date.now();
const texte = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0]+/g, " ").replaceAll("&#x27;", "'").trim();
const telephone = (id: string, confie?: true) => {
  const s = SCENARIOS[id];
  assert.ok(s?.type === "tel", id);
  const prive = { ...s.prive(), ...(confie ? { confie: true as const } : {}) };
  return renderToStaticMarkup(createElement(EcranTelephone, { etat: s.etat(), prive, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant }));
};
const etatTele = (id: string) => {
  const s = SCENARIOS[id];
  assert.ok(s?.type === "tele", id);
  return s.etat();
};
const boutonPasser = (html: string) => /<button[^>]*passer-vote[^>]*>[\s\S]*?<\/button>/.exec(html)?.[0] ?? null;

describe("film de présentation", () => {
  it("téléphone : le titre, le résumé, où regarder, et le vote", () => {
    const html = telephone("tel-film");
    assert.match(texte(html), /Ça va sauter .*Regarde la télé/);
    assert.equal(texte(boutonPasser(html) ?? ""), "Passer");
  });
  it("téléphone : une fois voté, le compte, et plus rien à appuyer", () => {
    const bouton = boutonPasser(telephone("tel-film-vote")) ?? "";
    assert.equal(texte(bouton), "Tu as voté, 2 / 4");
    assert.match(bouton, /\sdisabled/);
  });
  it("un joueur remplacé par un bot ne vote pas : personne ne l’attend", () => assert.equal(boutonPasser(telephone("tel-film", true)), null));
  it("télé : le film, son nom pour les lecteurs d’écran, et le compte des votes", () => {
    const etat = etatTele("tele-film-mini-jeu");
    const html = renderToStaticMarkup(createElement(PresentationTele, { presentation: etat.presentation!, etat, vue: null, maintenant }));
    assert.match(html, /<section[^>]* aria-label="Compte juste"/);
    assert.equal(adresseFilm(etat.presentation!.id), "/presentations/compte-juste.mp4");
    assert.equal(texte(html), "Passer : 2 / 4");
  });
});

describe("entraînement", () => {
  const RAPPEL = /Entraînement ,? ?ça ne compte pas/;
  it("téléphone : le bandeau au-dessus du vrai écran du jeu, avec le vote", () => {
    const html = telephone("tel-mj-essai");
    assert.match(texte(html), RAPPEL);
    assert.equal(texte(boutonPasser(html) ?? ""), "Passer");
    assert.equal(texte(boutonPasser(telephone("tel-mj-essai-vote")) ?? ""), "Tu as voté, 2 / 4");
    assert.doesNotMatch(texte(telephone("tel-mj-saisie")), RAPPEL);
  });
  it("télé : le même bandeau, que le jeu soit dessiné par la page ou par le plateau", () => {
    const etat = etatTele("tele-mj-essai");
    for (const Ecran of [HoteMiniJeu, MiniJeuParLePlateau]) {
      const lu = texte(renderToStaticMarkup(createElement(Ecran, { etat, vue: null, maintenant })));
      assert.match(lu, RAPPEL);
      assert.match(lu, /Passer : 2 \/ 4/);
    }
    assert.doesNotMatch(texte(renderToStaticMarkup(createElement(HoteMiniJeu, { etat: etatTele("tele-mj-jeu"), vue: null, maintenant }))), RAPPEL);
  });
});

describe("plateau sans délai (`phaseFinA` null) : la télé ne compte rien", () => {
  it("ni pendant un choix, ni au dé d’ordre", () => {
    const etat = { ...etatTele("tele-mj-jeu"), phase: "tour_joueur" as const, etape: "choix" as const, phaseFinA: null };
    assert.doesNotMatch(renderToStaticMarkup(createElement(EcranJeu, { etat, secondes: null, plateauPret: true })), /compte/);
    assert.match(renderToStaticMarkup(createElement(EcranJeu, { etat, secondes: 4, plateauPret: true })), /compte/);
    assert.doesNotMatch(renderToStaticMarkup(createElement(QuiJoueEnPremier, { etat })), /intro-barre|jeu__compte/);
  });
});
