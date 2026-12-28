// Chaque panneau du plateau, rendu en HTML à partir des scénarios de /apercu : ce qui est écrit, ce qui est grisé.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionAttendue, AttractionPublique, EtatPublic, IdObjet } from "@blink/shared";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
// Hors production, le registre des mini-jeux charge ses exemples par `require`, que seul Next.js fournit.
Object.assign(globalThis, { require: () => ({ MINI_JEUX_EXEMPLES: {} }) });
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { SCENARIOS } = (await importer("../apercu/scenarios.ts")) as typeof import("../apercu/scenarios");
const { EcranTelephone } = (await importer("./EcranTelephone.tsx")) as typeof import("./EcranTelephone");
const { Attraction } = (await importer("./Attraction.tsx")) as typeof import("./Attraction");
const { rappelEvenement } = (await importer("./commun.tsx")) as typeof import("./commun");
const { IconeObjet } = (await importer("../da/index.tsx")) as typeof import("../da");
const { OBJET } = (await importer("../lib/libelles.ts")) as typeof import("../lib/libelles");
const { debuterSuivi } = (await importer("./carte.ts")) as typeof import("./carte");

const lire = (id: string) => {
  const s = SCENARIOS[id];
  assert.ok(s?.type === "tel", id);
  return { etat: s.etat(), prive: s.prive() };
};
/** Le téléphone entier, tel que le joueur le voit à l’ouverture. */
const ecran = (id: string): string => {
  const { etat, prive } = lire(id);
  return renderToStaticMarkup(createElement(EcranTelephone, { etat, prive, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
};
const texte = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/[ \n]+/g, " ").replaceAll("&#x27;", "'");
interface Lu { nom: string; bloque: boolean }
const boutons = (html: string): Lu[] => [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)].map(([, attributs = "", contenu = ""]) => ({ nom: /aria-label="([^"]*)"/.exec(attributs)?.[1] ?? texte(contenu).trim(), bloque: /\sdisabled/.test(attributs) }));
const bouton = (html: string, debut: string): Lu => {
  const b = boutons(html).find((x) => x.nom.startsWith(debut));
  assert.ok(b, `bouton « ${debut} » absent : ${boutons(html).map((x) => x.nom).join(" | ")}`);
  return b;
};

describe("panneaux du plateau", () => {
  for (const id of ["tel-serre", "tel-lunette", "tel-pie", "tel-cueillette"]) {
    it(`${id} : « Passer » est toujours possible`, () => assert.equal(bouton(ecran(id), "Passer").bloque, false));
  }

  it("la Serre vend la Graine, et dit pourquoi quand elle ne peut pas", () => {
    assert.deepEqual(bouton(ecran("tel-serre"), "Acheter"), { nom: "Acheter une Graine, 5\u00A0pièces", bloque: false });
    const pleine = ecran("tel-serre-pleine");
    assert.equal(bouton(pleine, "Acheter").bloque, true);
    assert.match(texte(pleine), /Tes 3\u00A0places sont prises\./);
  });

  it("la Lunette ne propose que les quartiers permis, et n’envoie rien avant un choix", () => {
    const html = ecran("tel-lunette");
    const quartiers = [...html.matchAll(/role="button"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(quartiers, ["Port", "Verger", "Clairière", "Observatoire"], "le Potager n’est pas dans les options");
    assert.equal(bouton(html, "Envoyer le Blink").bloque, true);
  });

  it("la Pie demande d’abord quoi prendre, et grise le Blink trop cher avec sa raison", () => {
    const riche = ecran("tel-pie");
    assert.equal(bouton(riche, "Des pièces").bloque, false);
    assert.match(bouton(riche, "Un Blink").nom, /130/);
    const pauvre = ecran("tel-pie-pauvre");
    assert.equal(bouton(pauvre, "Un Blink").bloque, true);
    assert.match(bouton(pauvre, "Un Blink").nom, /Il te manque 69\u00A0pièces/);
  });

  it("une image d’objet absente a toujours son dessin de repli, Graine comprise", () => {
    for (const id of Object.keys(OBJET) as IdObjet[]) assert.match(renderToStaticMarkup(createElement(IconeObjet, { id })), /<(path|rect|circle)/, id);
  });

  it("la Cueillette : cueillir d’abord, puis garder ou continuer", () => {
    assert.deepEqual(boutons(ecran("tel-cueillette")).slice(-2).map((b) => b.nom), ["Passer", "Cueillir"]);
    const suite = ecran("tel-cueillette-suite");
    assert.deepEqual(boutons(suite).slice(-2).map((b) => b.nom), ["Je garde", "Encore une"]);
    assert.match(texte(suite), /4\u00A0pommes, dont une véreuse/);
    assert.match(suite, /Dans ton panier\u00A0: 6\u00A0pièces/);
  });

  it("la Cueillette pendant la scène de la télé : même panier, aucun bouton actif", () => {
    const { etat, prive } = lire("tel-cueillette-suite");
    const { attraction } = prive.actionAttendue as Extract<ActionAttendue, { type: "attraction" }>;
    const html = renderToStaticMarkup(createElement(Attraction, { attraction, etat, moi: etat.joueurs[1]!, montre: debuterSuivi(etat).montre, fige: true }));
    assert.ok(boutons(html).every((b) => b.bloque));
    assert.match(texte(html), /Regarde la télé/);
  });

  it("chaque attraction du contrat a son panneau", () => {
    const { etat } = lire("tel-serre");
    for (const id of ["serre", "lunette", "pie", "cueillette"] satisfies AttractionPublique["id"][]) {
      const attraction: AttractionPublique = { id, joueurId: "j1", nom: "La Halte", consigne: "Consigne", options: [], finA: null };
      const html = renderToStaticMarkup(createElement(Attraction, { attraction, etat, moi: etat.joueurs[0]!, montre: debuterSuivi(etat).montre }));
      assert.equal(bouton(html, "Passer").bloque, false, `${id} sans aucune option`);
    }
  });

  it("le duel : les deux joueurs lancent le même dé, les autres regardent la télé", () => {
    for (const [id, contre] of [["tel-duel", "Léa"], ["tel-duel-defenseur", "Tom"]] as const) {
      const html = ecran(id);
      assert.match(texte(html), new RegExp(`Duel contre ${contre}\u00A0: 5\u00A0pièces`));
      assert.equal(bouton(html, "Lancer le dé du duel").bloque, false);
    }
    const lance = ecran("tel-duel-lance");
    assert.ok(!boutons(lance).some((b) => b.nom.startsWith("Lancer")));
    for (const id of ["tel-duel-lance", "tel-duel-autre"]) assert.match(texte(ecran(id)), /Regarde la télé/, id);
    assert.match(texte(ecran("tel-duel-autre")), /Duel\u00A0: Tom contre Léa/);
  });

  it("mon téléphone me tutoie quand la télé annonce ma halte ou mon duel, avant de me demander quoi que ce soit", () => {
    const { etat, prive } = lire("tel-attraction-autre");
    const attente = (e: EtatPublic, joueurId: string) => renderToStaticMarkup(createElement(EcranTelephone, { etat: e, prive: { ...prive, joueurId, actionAttendue: null }, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    assert.match(texte(attente(etat, etat.joueurActifId!)), /Tu es à la Pie/);
    const duel = lire("tel-duel-autre").etat;
    assert.match(texte(attente(duel, duel.duel!.defenseurId)), /Duel contre Tom/);
  });

  it("pendant la halte d’un autre, le téléphone dit où il est", () => assert.match(texte(ecran("tel-attraction-autre")), /Léa est à la Pie Regarde la télé/));

  it("à la Clairière, chaque voie dit où elle mène, et celle du Tournesol ce qu’elle coûte", () => {
    const html = ecran("tel-route-tournesol");
    assert.match(bouton(html, "Route A").nom, /^Route A\u00A0: Vers le Verger, arrivée/);
    assert.match(bouton(html, "Route B").nom, /Tourner le Tournesol, 5\u00A0pièces, vers l’Observatoire/);
  });

  it("une route annonce la Pousse d’un autre et le duel qui attend au bout", () => {
    assert.match(bouton(ecran("tel-route-pousse"), "Route A").nom, /Pousse de Léa\u00A0: −5\u00A0pièces, Duel contre Léa/);
  });

  it("la Graine est là avant le dé, même quand la case ne va pas", () => {
    for (const id of ["tel-graine", "tel-graine-refus"]) assert.equal(bouton(ecran(id), "Graine").bloque, false, `${id} : on peut toucher la tuile pour lire la raison`);
  });

  it("au Crépuscule, un rappel court", () => {
    assert.match(texte(ecran("tel-crepuscule")), /À toi de jouer Tout compte double/);
    assert.doesNotMatch(texte(ecran("tel-mon-tour-nu")), /compte double/);
  });

  it("un événement au Crépuscule : une seule phrase, avec sa majuscule", () => {
    const etat = SCENARIOS["tel-crepuscule-evenement"]!.etat();
    assert.equal(rappelEvenement(etat), "Trois navettes ouvertes, tout compte double");
    assert.equal(rappelEvenement({ ...etat, evenement: null }), "Tout compte double");
  });

  it("la carte dit la Citerne et la route ouverte aux lecteurs d’écran", () => {
    const carte = /aria-label="(Agrandir la carte[^"]*)"/.exec(ecran("tel-au-tour-de"))?.[1] ?? "";
    assert.match(carte, /Le Tournesol ouvre la route vers le Verger/);
    assert.match(carte, /17\u00A0pièces dans la Citerne/);
  });

  it("un serveur plus ancien, sans Tournesol ni Citerne, ne casse aucun écran", () => {
    const { etat, prive } = lire("tel-au-tour-de");
    const ancien = { ...etat, plateau: { id: etat.plateau.id, navetteOuverte: 1, caseBlink: "P19", prixBlink: 30 } } as EtatPublic;
    const html = renderToStaticMarkup(createElement(EcranTelephone, { etat: ancien, prive, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    assert.match(texte(html), /Au tour de Léa/);
  });
});

describe("parier sur le dé d’un autre", () => {
  const CHOIX = ["2 ou plus", "1, 2, 3", "4, 5, 6", "1\u00A0:", "2\u00A0:", "3\u00A0:", "4\u00A0:", "5\u00A0:", "6\u00A0:"];
  const rendre = (id: string, surcharge: { etat?: Partial<EtatPublic>; statut?: "connecte" | "reconnexion" } = {}) => {
    const { etat, prive } = lire(id);
    return renderToStaticMarkup(createElement(EcranTelephone, { etat: { ...etat, ...surcharge.etat }, prive, statut: surcharge.statut ?? "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
  };

  it("chaque bouton dit son pari et son gain, pour la mise affichée", () => {
    const html = ecran("tel-pari");
    assert.match(texte(html), /Le dé de Léa .*La prochaine rapporte \+3/);
    assert.deepEqual(CHOIX.slice(0, 4).map((c) => bouton(html, c).nom), ["2 ou plus\u00A0: 1\u00A0pièce à gagner", "1, 2, 3\u00A0: 5\u00A0pièces à gagner", "4, 5, 6\u00A0: 5\u00A0pièces à gagner", "1\u00A0: 25\u00A0pièces à gagner"]);
    assert.ok(CHOIX.every((c) => !bouton(html, c).bloque));
    assert.match(texte(html), /Presque sûr, série inchangée/);
    assert.equal(bouton(html, "Je passe").bloque, false);
  });

  it("trois pièces : la mise s’y plafonne, le presque sûr dit ce qu’il demande", () => {
    const html = ecran("tel-pari-peu");
    assert.deepEqual(bouton(html, "2 ou plus"), { nom: "2 ou plus\u00A0: dès 5\u00A0pièces", bloque: true });
    assert.deepEqual(["Miser 5", "Miser 10", "Miser plus", "Miser moins", "Tout miser"].map((b) => bouton(html, b).bloque), [true, true, true, false, false]);
    assert.equal(bouton(html, "4, 5, 6").nom, "4, 5, 6\u00A0: 3\u00A0pièces à gagner");
    assert.match(texte(html), /Presque sûr, dès 5\u00A0pièces/);
  });

  it("aucune pièce : une mise offerte, sans réglage, pour les deux autres paris", () => {
    const html = ecran("tel-pari-zero");
    assert.match(texte(html), /cette mise est offerte/);
    assert.ok(!boutons(html).some((b) => /[Mm]iser/.test(b.nom)));
    assert.equal(bouton(html, "2 ou plus").bloque, true);
    assert.equal(bouton(html, "4\u00A0:").nom, "4\u00A0: 5\u00A0pièces à gagner");
  });

  it("pari envoyé : la télé, ma mise, et de quoi changer tant que le dé n’est pas parti", () => {
    const html = ecran("tel-pari-mise");
    assert.match(texte(html), /Regarde la télé Tu as misé 5\u00A0pièces sur 4,\u00A05,\u00A06/);
    assert.equal(bouton(html, "Changer de pari").bloque, false);
    const { etat, prive } = lire("tel-pari-mise");
    const parti = renderToStaticMarkup(createElement(EcranTelephone, { etat: { ...etat, joueurs: etat.joueurs.map((j) => (j.id === "j5" ? { ...j, pieces: 21 } : j)) }, prive: { ...prive, pari: { ...prive.pari!, ouvert: false } }, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    assert.ok(!boutons(parti).some((b) => b.nom === "Changer de pari"));
    assert.doesNotMatch(texte(parti), /Bien vu|Raté/, "rien ne dit le résultat avant qu’il soit envoyé");
  });

  it("passé : l’écran d’attente, avec un retour vers le pari ; fermé sans pari : l’attente seule", () => {
    assert.match(texte(ecran("tel-pari-passe")), /Au tour de Wilhelmina-W/);
    assert.equal(bouton(ecran("tel-pari-passe"), "Parier sur ce dé").bloque, false);
    assert.ok(!boutons(ecran("tel-au-tour-de")).some((b) => b.nom.startsWith("Parier")));
  });

  it("les trois issues, avec le signe et la série à jour", () => {
    assert.match(texte(ecran("tel-pari-gagne")), /Bien vu\u00A0! \+8 pièces 5 du pari, 3 de la série 3 d’affilée/);
    assert.match(texte(ecran("tel-pari-perdu")), /Raté −5 pièces Série à zéro/);
    assert.match(texte(ecran("tel-pari-rendu")), /Dé choisi Ta mise t’est rendue 2 d’affilée/);
  });

  it("un pari ne passe jamais devant une action, ni devant le tour d’un autre joueur", () => {
    const { etat, prive } = lire("tel-pari");
    const duel = lire("tel-duel-defenseur");
    const html = renderToStaticMarkup(createElement(EcranTelephone, { etat: duel.etat, prive: { ...duel.prive, pari: { ...prive.pari!, surJoueurId: "j2" } }, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    assert.match(texte(html), /Duel contre Tom/);
    assert.match(texte(rendre("tel-pari", { etat: { joueurActifId: "j2" } })), /Au tour de Tom/, "l’état privé est en retard d’un joueur");
    assert.equal(etat.joueurActifId, "j3");
  });

  it("hors ligne, les choix sont neutralisés", () => {
    assert.match(rendre("tel-pari", { statut: "reconnexion" }), /class="pari__bloc" inert/);
    assert.doesNotMatch(rendre("tel-pari"), /class="pari__bloc" inert/);
  });

  it("le lanceur dont le dé attend les paris le sait, et ne voit ni dé qui roule ni résultat", () => {
    const html = ecran("tel-de-attend-paris");
    assert.match(texte(html), /Ton dé attend Les autres parient/);
    assert.doesNotMatch(html, /Le dé roule|Ton dé\u00A0:/);
    assert.ok(!boutons(html).some((b) => b.nom.startsWith("Lancer")));
    assert.match(ecran("tel-de-lance"), /Regarde la télé.*Le dé roule/s);
  });
});
