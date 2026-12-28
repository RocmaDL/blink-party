// Le téléphone entier dans les moments où il ne joue pas : pas de place, vue d’un autre mini-jeu, podium.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
// Hors production, le registre des mini-jeux charge ses exemples par `require`, que seul Next.js fournit.
Object.assign(globalThis, { require: () => ({ MINI_JEUX_EXEMPLES: {} }) });
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { etatFin, etatLobby, etatMiniJeu, etatTour, privePour } = (await importer("../apercu/fixtures.ts")) as typeof import("../apercu/fixtures");
const { EcranTelephone } = (await importer("./EcranTelephone.tsx")) as typeof import("./EcranTelephone");
const { RangFinal } = (await importer("./Fin.tsx")) as typeof import("./Fin");
type Props = Parameters<typeof EcranTelephone>[0];

const ecran = (p: Partial<Props>): string =>
  renderToStaticMarkup(
    createElement(EcranTelephone, { etat: null, prive: null, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now(), ...p }),
  );
const texte = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const erreur = (code: string, message = "Message du serveur.") => ({ code, message, n: 1 });

describe("un téléphone sans place dans la partie", () => {
  it("9e joueur au lobby : la partie est complète, et il sait où regarder", () => {
    const lu = texte(ecran({ statut: "connexion", erreur: erreur("partie_pleine") }));
    assert.match(lu, /La partie est complète/);
    assert.match(lu, /Regarde la télé/);
    assert.doesNotMatch(lu, /\\u00/);
  });

  it("arrivé trop tard, ou parti puis revenu : il regarde, il ne reste pas sur « On te rejoint »", () => {
    const lu = texte(ecran({ etat: etatTour("de", "j1"), erreur: erreur("spectateur") }));
    assert.doesNotMatch(lu, /On te rejoint/);
    assert.match(lu, /télé/);
    assert.doesNotMatch(lu, /\\u00/);
  });

  it("au lobby suivant, un bouton le fait entrer dans la partie", () => {
    assert.match(ecran({ etat: etatLobby(), erreur: erreur("spectateur") }), /<button[^>]*>.*Rejoindre la partie/);
  });

  it("un joueur qui revient garde son écran d’attente, quelle que soit l’erreur passagère", () => {
    assert.match(texte(ecran({ statut: "reconnexion", erreur: erreur("hors_phase") })), /Reconnexion…/);
    assert.match(texte(ecran({ statut: "connexion" })), /On te rejoint…/);
    // Il a sa place (`prive`) : un refus du moteur reste un simple message par-dessus son écran.
    assert.doesNotMatch(texte(ecran({ etat: etatTour("de", "j1"), prive: privePour(), erreur: erreur("spectateur") })), /Tu regardes cette partie/);
  });
});

describe("vue d’un autre mini-jeu, reçue avant une coupure", () => {
  it("n’est jamais donnée au mini-jeu en cours", () => {
    const etat = etatMiniJeu("jeu");
    const enBlindTest = { ...etat, miniJeu: { ...etat.miniJeu!, id: "blind-test" } };
    const vue = { etape: "resultats", rang: 2, total: 40, issue: { gagnant: null, departage: null } };
    const prive = privePour({ actionAttendue: { type: "mini_jeu" } });
    assert.doesNotThrow(() => ecran({ etat: enBlindTest, prive, vueMiniJeu: { miniJeuId: "balade-mystere", vue } }));
  });
});

describe("Station, téléphone rechargé après un achat", () => {
  const etat = etatTour("station", "j1");
  const prive = privePour({ joueurId: "j1", actionAttendue: { type: "station", achatsRestants: 1, offres: [] } });
  const pieces = etat.joueurs.find((j) => j.id === "j1")!.pieces;
  const bourse = (restants: number): string => {
    const garde = JSON.stringify({ cle: `${etat.tour}:j1`, restants, achats: { liste: ["ancre"], depense: 5 } });
    Object.assign(globalThis, { sessionStorage: { getItem: () => garde } });
    const html = ecran({ etat, prive });
    Reflect.deleteProperty(globalThis, "sessionStorage");
    return /Pièces[^:]*: (\d+)/.exec(html)?.[1] ?? "absente";
  };

  it("montre la bourse d’après l’achat", () => assert.equal(bourse(1), String(pieces - 5)));
  it("ne reprend pas les achats d’un autre passage", () => assert.equal(bourse(0), String(pieces)));
});

describe("podium", () => {
  const etat = etatFin("podium");
  const prive = privePour({ actionAttendue: null });
  const moi = etat.joueurs.find((j) => j.id === prive.joueurId)!;

  it("le téléphone ne dit pas le résultat avant la télé", () => {
    const html = renderToStaticMarkup(createElement(RangFinal, { etat, moi, capitaine: true, envoyer: () => undefined, enDirect: true }));
    assert.match(texte(html), /Regarde la télé/);
    assert.doesNotMatch(html, /fin__rang|Rejouer/);
  });

  it("l’album se propose sur chaque téléphone quand la partie en a un, jamais vide", () => {
    const avec = (nombre: number) => ecran({ etat: { ...etat, souvenirs: { jeton: "abc", nombre } }, prive: { ...prive, estCapitaine: false } });
    assert.match(avec(4), /<a [^>]*href="\/souvenirs\/abc"[^>]*>Nos souvenirs/);
    assert.doesNotMatch(avec(0) + ecran({ etat, prive }), /souvenirs/);
  });

  it("page ouverte une fois le podium joué : le résultat tout de suite", () => {
    assert.match(ecran({ etat, prive }), /fin__rang/);
  });
});
