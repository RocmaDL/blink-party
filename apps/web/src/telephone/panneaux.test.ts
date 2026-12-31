// Chaque panneau du plateau, rendu en HTML à partir des scénarios de /apercu : ce qui est écrit, ce qui est grisé.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionAttendue, AttractionPublique, ChoixPlateau, EtatPublic, IdObjet } from "@blink/shared";
import type { Choix } from "../composants";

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
const { AttenteTour } = (await importer("./AttenteTour.tsx")) as typeof import("./AttenteTour");
const { CarteParcours } = (await importer("./CartePartie.tsx")) as typeof import("./CartePartie");
const { useParis } = (await importer("./Paris.tsx")) as typeof import("./Paris");
const { ReglagePlateau } = (await importer("./Lobby.tsx")) as typeof import("./Lobby");
const { Lobby: LobbyTele } = (await importer("../tele/Lobby.tsx")) as typeof import("../tele/Lobby");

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
/** L’attente avec un autre onglet que la carte déjà ouvert. */
const attente = (id: string, onglet: "paris" | "objets"): string => {
  const { etat, prive } = lire(id);
  const Vue = () => createElement(AttenteTour, { etat, prive, moi: etat.joueurs.find((j) => j.id === prive.joueurId)!, montre: debuterSuivi(etat).montre, memoire: { lire: () => ({ vue: null, choisie: null }), garder: () => undefined }, onglet, surOnglet: () => undefined, paris: useParis(etat, prive, "") });
  return renderToStaticMarkup(createElement(Vue));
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

  it("la Serre annonce le péage : il grimpe à chaque tour, sauf sur le grand plateau", () => {
    assert.match(texte(ecran("tel-potager-serre")), /les autres paient pour y passer\. Péage\u00A0: 3\u00A0pièces, puis 5, puis 8\./);
    assert.match(texte(ecran("tel-serre")), /les autres paient pour y passer\. Péage\u00A0: 5\u00A0pièces\./);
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
    assert.match(bouton(riche, "Un Blink").nom, /120/);
    const pauvre = ecran("tel-pie-pauvre");
    assert.equal(bouton(pauvre, "Un Blink").bloque, true);
    assert.match(bouton(pauvre, "Un Blink").nom, /Il te manque 69\u00A0pièces/);
  });

  it("une image d’objet absente a toujours son dessin de repli, Graine comprise", () => {
    for (const id of Object.keys(OBJET) as IdObjet[]) assert.match(renderToStaticMarkup(createElement(IconeObjet, { id })), /<(path|rect|circle)/, id);
  });

  it("la Cueillette : cueillir d’abord, puis garder ou continuer", () => {
    assert.deepEqual(boutons(ecran("tel-cueillette")).slice(-2).map((b) => b.nom), ["Cueillir", "Passer"], "le gros bouton d’abord, le calme dessous");
    const suite = ecran("tel-cueillette-suite");
    assert.deepEqual(boutons(suite).slice(-2).map((b) => b.nom), ["Encore une", "Je garde"]);
    assert.match(texte(suite), /4\u00A0pommes, dont une véreuse/);
    assert.match(suite, /Dans ton panier\u00A0: 6\u00A0pièces/);
  });

  it("la Cueillette pendant la scène de la télé : même panier, aucun bouton actif", () => {
    const { etat, prive } = lire("tel-cueillette-suite");
    const { attraction } = prive.actionAttendue as Extract<ActionAttendue, { type: "attraction" }>;
    const html = renderToStaticMarkup(createElement(Attraction, { attraction, etat, moi: etat.joueurs[1]!, montre: debuterSuivi(etat).montre, fige: true }));
    assert.ok(boutons(html).every((b) => b.bloque));
    assert.match(html, /bp-demande-action__feuille[^"]*" inert/);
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
    assert.match(bouton(html, "Route A").nom, /^Route A\u00A0: Vers le Verger, Blink à \d+\u00A0cases, arrivée/);
    assert.match(bouton(html, "Route B").nom, /Tourner le Tournesol, 5\u00A0pièces, vers l’Observatoire, Blink à 7\u00A0cases, le plus court/);
  });

  it("une route annonce la Pousse d’un autre et le duel qui attend au bout", () => {
    assert.match(bouton(ecran("tel-route-pousse"), "Route A").nom, /Pousse de Léa\u00A0: −5\u00A0pièces, Duel contre Léa/);
  });

  it("la Graine est là avant le dé, même quand la case ne va pas", () => {
    for (const id of ["tel-graine", "tel-graine-refus"]) assert.equal(bouton(ecran(id), "Graine").bloque, false, `${id} : on peut toucher la fiche pour lire la raison`);
  });

  it("avant le dé, chaque objet dit à quoi il sert, et le dé reste à l’écran", () => {
    const html = ecran("tel-mon-tour");
    for (const id of ["de_double", "bouclier"] as const) assert.ok(texte(html).includes(OBJET[id].effet), id);
    assert.equal(bouton(html, "Lancer le dé").bloque, false);
  });

  it("le Blink ne s’achète jamais tout seul : son prix, ce qu’il reste, acheter ou laisser", () => {
    const html = ecran("tel-blink");
    // « pour 30 pièces » ne s’écrit pas deux fois : dans le titre, il est là pour les lecteurs d’écran.
    assert.match(texte(html), /Tu veux ce Blink pour 30\u00A0pièces\s+\?/);
    assert.match(html, /Tu as 31\u00A0pièces, il t’en restera 1/);
    assert.deepEqual(boutons(html).slice(-2), [{ nom: "Acheter le Blink, 30\u00A0pièces", bloque: false }, { nom: "Laisser", bloque: false }]);
  });

  it("une halte se propose avec ce qu’on y trouve, et se passe", () => {
    for (const [id, lieu] of [["tel-halte-boutique", "Tu passes devant la boutique"], ["tel-halte-pie", "Te voilà devant la Pie"]] as const) {
      const html = ecran(id);
      assert.ok(texte(html).includes(lieu), `${id} : ${texte(html)}`);
      assert.deepEqual(boutons(html).slice(-2).map((b) => b.nom), ["Entrer", "Passer"]);
    }
  });

  it("la boutique explique chaque objet et chaque refus", () => {
    const html = ecran("tel-station");
    assert.match(bouton(html, "Échangeur").nom, new RegExp(OBJET.echangeur.effet.slice(0, 12)));
    const pauvre = ecran("tel-station-rien");
    assert.match(bouton(pauvre, "Ancre").nom, /Il te manque 6\u00A0pièces\./);
    assert.match(texte(pauvre), /Divise par deux le prochain dé d’un joueur\. Il te manque 6\u00A0pièces\./, "la raison se lit sans ouvrir la fiche");
    const pleine = ecran("tel-station-pleine");
    assert.match(texte(pleine), /La boutique Ton sac est plein\u00A0: jette un objet pour en acheter un/, "une seule fois, en tête");
    assert.match(bouton(pleine, "Ancre").nom, /Ton sac est plein/);
  });

  it("« 2 ou plus » s’ajoute au pari du moment seulement, et dit pourquoi il s’éteint", () => {
    const sur = (id: string) => boutons(attente(id, "paris")).filter((b) => b.nom.includes("2\u00A0ou\u00A0plus"));
    assert.deepEqual(sur("tel-pari"), [{ nom: "Le dé de Léa, 2\u00A0ou\u00A0plus, rapporte 1\u00A0pièce pour 5\u00A0misées", bloque: false }]);
    assert.equal(sur("tel-pari-peu")[0]?.bloque, true, "3 pièces : il en faut 5");
    assert.deepEqual(sur("tel-pari-avance"), [], "le dé est parti : rien que des paris d’avance");
  });

  it("juste avant de lancer, le raccourci à portée se dit en une ligne, et la carte le nomme", () => {
    assert.match(texte(ecran("tel-mon-tour-raccourci")), /Raccourci\u00A0: navette avec un\u00A04 ou plus\./);
    assert.doesNotMatch(texte(ecran("tel-mon-tour")), /Raccourci/);
    const html = ecran("tel-carte-raccourci");
    assert.match(bouton(html, "Au prochain tour, navette vers le Verger").nom, /\d+\u00A0cases de moins jusqu’au Blink\. À portée avec un\u00A04 ou plus\./);
    assert.match(html, /bp-mini-carte__itineraire--blink/);
  });

  it("la carte rouverte montre encore la case qu’on y avait touchée", () => {
    const { etat, prive } = lire("tel-au-tour-de");
    const rouvrir = (choisie: string | null) => texte(renderToStaticMarkup(createElement(CarteParcours, { etat, montre: debuterSuivi(etat).montre, moi: etat.joueurs.find((j) => j.id === prive.joueurId)!, memoire: { lire: () => ({ vue: null, choisie }), garder: () => undefined } })));
    assert.match(rouvrir(etat.plateau.caseBlink), /Le Blink est ici/);
    assert.match(rouvrir(null), /Blink à \d+\u00A0cases.*Ton prochain dé.*Verger/);
  });

  it("aucun compte à rebours pendant le parcours, même si le serveur en annonçait un", () => {
    for (const id of ["tel-mon-tour", "tel-blink", "tel-halte-boutique", "tel-route", "tel-station", "tel-serre", "tel-pie", "tel-duel", "tel-objet-gratuit", "tel-cible"]) {
      const { etat, prive } = lire(id);
      const html = renderToStaticMarkup(createElement(EcranTelephone, { etat: { ...etat, phaseFinA: Date.now() + 3000 }, prive, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
      assert.doesNotMatch(html, /bp-minuteur|role="timer"/, id);
    }
  });

  it("au premier tour, ni paris ni lieu à venir : la carte et mes objets seulement", () => {
    const html = ecran("tel-premier-tour");
    assert.deepEqual([...html.matchAll(/role="tab"[^>]*>.*?<span class="bp-onglets__mot">([^<]+)/gs)].map((m) => m[1]), ["Carte", "Mes objets"]);
    assert.doesNotMatch(texte(html) + html, /Serre|la Pie|la boutique|Observatoire|Chaos/);
  });

  it("au Crépuscule, un rappel court", () => {
    assert.match(texte(ecran("tel-crepuscule")), /Lance ton dé .*Tout compte double\./);
    assert.doesNotMatch(texte(ecran("tel-mon-tour-nu")), /compte double/);
  });

  it("un événement au Crépuscule : une seule phrase, avec sa majuscule", () => {
    const etat = SCENARIOS["tel-crepuscule-evenement"]!.etat();
    assert.equal(rappelEvenement(etat), "Trois navettes ouvertes, tout compte double");
    assert.equal(rappelEvenement({ ...etat, evenement: null }), "Tout compte double");
  });

  it("la carte dit la Citerne et la route ouverte aux lecteurs d’écran", () => {
    const carte = /aria-label="(Carte du plateau[^"]*)"/.exec(ecran("tel-au-tour-de"))?.[1] ?? "";
    // Il a déjà joué : sa carte montre le côté que son prochain dé trouvera.
    assert.match(carte, /Le Tournesol ouvre la route vers l’Observatoire/);
    assert.match(carte, /17\u00A0pièces dans la Citerne/);
  });

  it("un serveur plus ancien, sans Tournesol ni Citerne, ne casse aucun écran", () => {
    const { etat, prive } = lire("tel-au-tour-de");
    const ancien = { ...etat, plateau: { id: etat.plateau.id, navetteOuverte: 1, caseBlink: "P19", prixBlink: 30 } } as EtatPublic;
    const html = renderToStaticMarkup(createElement(EcranTelephone, { etat: ancien, prive, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    assert.match(texte(html), /Léa lance son dé/);
  });
});

describe("parier sur les dés des autres", () => {
  it("le dé en cours est ouvert, les suivants sont à portée, chaque choix dit sa cote", () => {
    const html = attente("tel-pari", "paris");
    assert.match(texte(html), /Maintenant\u00A0: Le dé de Léa/);
    assert.match(texte(html), /Le dé de Samir .*Au prochain tour/);
    for (const c of ["1\u00A0à\u00A03, rend 2", "4\u00A0à\u00A06, rend 2", "le\u00A04, rend 6"]) assert.equal(bouton(html, `Le dé de Léa, ${c}`).bloque, false, c);
    assert.match(texte(html), /La prochaine bonne réponse rapporte \+3/);
    assert.equal(bouton(html, "Je passe").bloque, false);
  });

  it("mise posée : elle se lit, et on peut encore changer", () => assert.match(texte(attente("tel-pari-mise", "paris")), /5\u00A0pièces sur 4\u00A0à\u00A06 \. Tu peux encore changer|5\u00A0pièces sur 4\u00A0à\u00A06\. Tu peux encore changer/));

  it("le dé parti : les suivants restent ouverts aux paris", () => {
    const html = attente("tel-pari-avance", "paris");
    assert.match(texte(html), /Ensuite\u00A0: Le dé de Samir/);
    assert.ok(!boutons(html).some((b) => b.nom === "Je passe"));
  });

  it("mon onglet ne bouge pas : une bande propose le pari, sans prendre la place de la carte", () => {
    const html = ecran("tel-pari-appel");
    assert.match(html, /Carte du plateau/);
    assert.match(texte(html), /Un pari sur le dé de Léa/);
    assert.deepEqual(["Parier", "Je passe"].map((b) => bouton(html, b).bloque), [false, false]);
    assert.ok(!boutons(ecran("tel-pari-passe")).some((b) => b.nom === "Parier"), "déjà répondu");
  });

  it("les résultats passent par-dessus, avec le signe et la série", () => {
    assert.match(texte(ecran("tel-pari-gagne")), /Bien vu\u00A0! \+ ?8 5 du pari, 3 de la série\. 3 d’affilée/);
    assert.match(texte(ecran("tel-pari-perdu")), /Raté − ?5 Bien tenté/);
    assert.match(texte(ecran("tel-pari-rendu")), /Dé choisi Ta mise t’est rendue/);
  });

  it("mise envoyée, dé parti : rien ne dit le résultat avant le serveur", () => {
    const { etat, prive } = lire("tel-pari-mise");
    const parti = renderToStaticMarkup(createElement(EcranTelephone, { etat: { ...etat, joueurs: etat.joueurs.map((j) => (j.id === "j5" ? { ...j, pieces: 21 } : j)) }, prive: { ...prive, pari: { ...prive.pari!, ouvert: false } }, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    assert.doesNotMatch(texte(parti), /Bien vu|Raté/);
  });

  it("un pari ne passe jamais devant une action, ni devant le tour d’un autre joueur", () => {
    const { etat, prive } = lire("tel-pari");
    const duel = lire("tel-duel-defenseur");
    const rendre = (e: EtatPublic, p: typeof prive) => texte(renderToStaticMarkup(createElement(EcranTelephone, { etat: e, prive: p, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() })));
    assert.match(rendre(duel.etat, { ...duel.prive, pari: { ...prive.pari!, surJoueurId: "j2" } }), /Duel contre Tom/);
    assert.doesNotMatch(rendre({ ...etat, joueurActifId: "j2" }, prive), /Un pari sur/, "l’état privé est en retard d’un joueur");
  });

  it("le lanceur dont le dé attend les paris le sait, et ne voit ni dé qui roule ni résultat", () => {
    const html = ecran("tel-de-attend-paris");
    assert.match(texte(html), /Ton dé attend Les autres parient/);
    assert.doesNotMatch(html, /Le dé roule|Ton dé\u00A0:/);
    assert.ok(!boutons(html).some((b) => b.nom.startsWith("Lancer")));
    assert.match(ecran("tel-de-lance"), /Regarde la télé.*Le dé roule/s);
  });
});

describe("en attendant son tour", () => {
  it("mes objets reprennent les mêmes fiches, et ma place dans les Blinks filants", () => {
    const html = attente("tel-onglet-objets", "objets");
    assert.ok(texte(html).includes(OBJET.peau_de_banane.effet));
    assert.match(texte(html), /2 sur 3/);
    assert.match(texte(html), /Pickpocket En tête/);
  });

  it("le nombre de tickets et d’objets se lit sur les onglets", () => {
    const onglets = [...ecran("tel-pari-tickets").matchAll(/role="tab"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(onglets, ["Carte", "Paris, 3", "Mes objets, 2"]);
  });

  it("le miroir de la télé, sans inventaire ni paris, s’affiche quand même", () => {
    const { etat, prive } = lire("tel-pari");
    const nu = { ...prive, inventaire: [] };
    delete nu.blinksFilants;
    delete nu.parisAvance;
    const html = renderToStaticMarkup(createElement(EcranTelephone, { miroir: true, etat, prive: nu, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    assert.match(texte(html), /Un pari sur le dé de Léa/);
  });
});

describe("dé d’ordre de passage", () => {
  const apresLancer = () => {
    const { etat, prive } = lire("tel-mon-tour");
    return renderToStaticMarkup(createElement(EcranTelephone, { etat: { ...etat, phase: "ordre_passage", ordre: [], etape: null, joueurActifId: null }, prive: { ...prive, deTire: 5, actionAttendue: { type: "attente" } }, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
  };
  it("montre la face du dé, pas le chiffre, avec un équivalent en texte", () => {
    const html = apresLancer();
    assert.match(html, /src="\/da\/de-5\.svg"/);
    assert.match(html, /aria-label="Ton dé\u00A0: 5"/);
    assert.doesNotMatch(texte(html), /\b5\b/);
  });
});

describe("choisir le plateau au lobby", () => {
  /** Les options du réglage, avec leur vrai appui : le rendu en HTML ne garde pas les gestionnaires. */
  const appuis = (reglage: ReturnType<typeof ReglagePlateau>) => {
    const { options, valeur, surChoix } = reglage.props as Parameters<typeof Choix<ChoixPlateau>>[0];
    return options.map((o) => ({ nom: o.libelle, choisi: valeur === o.valeur, appuyer: () => surChoix(o.valeur) }));
  };

  it("le Capitaine a quatre choix, et chacun s’envoie au serveur", () => {
    const envois: unknown[] = [];
    const lus = appuis(ReglagePlateau({ choix: undefined, envoyer: (type, message) => envois.push([type, message]) }));
    assert.deepEqual(lus.map((b) => b.nom), ["Potager de Saturne", "Port-Brume", "Grand Saturne", "Au hasard"]);
    lus.forEach((b) => b.appuyer());
    assert.deepEqual(envois, [["reglages", { plateau: "potager" }], ["reglages", { plateau: "port-brume" }], ["reglages", { plateau: "potager-saturne" }], ["reglages", { plateau: "hasard" }]]);
  });

  it("le choix en cours est marqué, et le retoucher ne tire pas un autre plateau", () => {
    const envois: unknown[] = [];
    const lus = appuis(ReglagePlateau({ choix: "hasard", envoyer: (type, message) => envois.push([type, message]) }));
    assert.deepEqual(lus.map((b) => b.choisi), [false, false, false, true]);
    lus[3]!.appuyer();
    assert.deepEqual(envois, []);
  });

  it("le Capitaine lit le plateau sur la ligne des réglages", () => {
    assert.equal(bouton(ecran("tel-attente-plateau-capitaine"), "Réglages").nom, "Réglages\u00A0: Potager de Saturne · 90 min · Fête");
  });

  it("les autres lisent le choix, sans aucun bouton pour le changer", () => {
    for (const [id, phrase] of [["tel-attente-plateau", "Plateau\u00A0: Port-Brume"], ["tel-attente-plateau-hasard", "Plateau\u00A0: au hasard"]] as const) {
      const html = ecran(id);
      assert.ok(texte(html).includes(phrase), id);
      assert.deepEqual(boutons(html).filter((b) => /Plateau|Port-Brume|Potager|hasard|Réglages/i.test(b.nom)), [], id);
    }
  });

  it("une partie d’avant ce choix : ni plateau affiché, ni exception", () => {
    assert.doesNotMatch(texte(ecran("tel-attente")), /Plateau|undefined/);
    assert.equal(bouton(ecran("tel-attente-capitaine"), "Réglages").nom, "Réglages\u00A0: 90 min · Fête");
  });

  it("la télé montre le plateau avec les réglages, sans dire lequel le hasard a tiré", () => {
    const tele = (id: string) => texte(renderToStaticMarkup(createElement(LobbyTele, { etat: SCENARIOS[id]!.etat(), urlPublique: "http://blink.test", godotPret: true })));
    for (const [id, nom] of [["tele-lobby-port", "Port-Brume"], ["tele-lobby-hasard", "Plateau au hasard"]] as const) {
      assert.ok(tele(id).includes(nom), id);
      assert.match(tele(id), /90 min · Fête/, id);
    }
    assert.doesNotMatch(tele("tele-lobby-hasard"), /Port-Brume|Potager/);
    assert.doesNotMatch(tele("tele-lobby"), /lateau|Port-Brume|Potager|undefined/);
  });
});

describe("chaque plateau sur le téléphone", () => {
  const carte = (id: string) => /aria-label="(Carte du plateau[^"]*)"/.exec(ecran(id))?.[1] ?? "";

  it("la carte est celle du plateau de la partie, avec ses couleurs", () => {
    const cases = (html: string) => [...html.matchAll(/class="bp-mini-carte__case[ "]/g)].length;
    assert.deepEqual([cases(ecran("tel-potager-carte")), cases(ecran("tel-port-carte")), cases(ecran("tel-au-tour-de"))], [30, 29, 79]);
    assert.match(ecran("tel-port-carte"), /bp-mini-carte--port/);
    for (const id of ["tel-potager-carte", "tel-au-tour-de"]) assert.doesNotMatch(ecran(id), /bp-mini-carte--port/, id);
  });

  it("au Potager : le Tournesol dit la Serre ou la Cueillette, et aucune navette ne se voit", () => {
    assert.match(carte("tel-potager-carte"), /Le Tournesol ouvre la route vers la Serre/);
    for (const id of ["tel-potager-carte", "tel-potager-mon-tour", "tel-potager-route"]) assert.doesNotMatch(texte(ecran(id)) + ecran(id), /navette|Observatoire|Lunette/i, id);
  });

  it("à Port-Brume : ni Citerne, ni Tournesol, ni Pousse, et des raccourcis au nom court", () => {
    for (const id of ["tel-port-carte", "tel-port-mon-tour", "tel-port-route", "tel-port-route-jetee"]) assert.doesNotMatch(texte(ecran(id)) + carte(id), /Citerne|Tournesol|Pousse|Serre|Cueillette|Verger/, id);
    const html = ecran("tel-port-carte");
    assert.match(bouton(html, "Navette vers le quai des Lanternes").nom, /6\u00A0cases de moins jusqu’au Blink\. À portée avec un\u00A03 ou plus\./);
    assert.match(texte(html), /Lanternes −6\u00A0cases/);
    assert.match(texte(ecran("tel-port-mon-tour")), /Raccourci\u00A0: navette avec un\u00A02 ou plus\./);
  });

  it("les routes portent le nom de la flèche de la télé, sur les deux plateaux", () => {
    const routes = (id: string) => boutons(ecran(id)).filter((b) => b.nom.startsWith("Route ")).map((b) => b.nom);
    const [principale, clairiere] = routes("tel-potager-route");
    assert.match(principale!, /^Route A\u00A0: Route principale, vers le Potager, /);
    assert.match(clairiere!, /^Route B\u00A0: Vers la Clairière, /);
    assert.match(routes("tel-potager-route-tournesol")[1]!, /Tourner le Tournesol, 5\u00A0pièces, vers la Cueillette/);
    const [quai, navette] = routes("tel-port-route");
    assert.match(quai!, /Route principale, vers le quai des Lanternes, /);
    assert.match(navette!, /Navette vers les Lanternes, vers le quai des Lanternes, .*Blink/);
    assert.match(routes("tel-port-route-jetee")[1]!, /Vers la jetée de la Pie/);
  });

  it("plateau inconnu : pas de carte, pas de boîte vide, et le téléphone reste jouable", () => {
    for (const id of ["tel-inconnu-mon-tour", "tel-inconnu-attente", "tel-inconnu-route"]) assert.doesNotMatch(ecran(id), /bp-mini-carte|bp-carte-plateau|carte-route|aria-label="La carte"|undefined/, id);
    assert.equal(bouton(ecran("tel-inconnu-mon-tour"), "Lancer le dé").bloque, false);
    assert.doesNotMatch(texte(ecran("tel-inconnu-mon-tour")), /ni bleue ni rouge/, "on ne connaît pas la case : on n’invente pas sa couleur");
    assert.deepEqual(boutons(ecran("tel-inconnu-route")).filter((b) => b.nom.startsWith("Route ")), [
      { nom: "Route A\u00A0: Route principale, vers le Potager, 5\u00A0cases, Passe par la boutique", bloque: false },
      { nom: "Route B\u00A0: Vers la Clairière, 5\u00A0cases", bloque: false },
    ], "sans carte, chaque route dit encore ce que le serveur en sait");
  });

  it("plateau inconnu : la Lunette se vise avec des boutons", () => {
    const { etat, prive } = lire("tel-lunette");
    const html = renderToStaticMarkup(createElement(EcranTelephone, { etat: { ...etat, plateau: { ...etat.plateau, id: "plateau-de-demain" } }, prive, statut: "connecte", vueMiniJeu: null, erreur: null, envoyer: () => undefined, rejoindre: () => undefined, maintenant: () => Date.now() }));
    for (const quartier of ["Port", "Verger", "Clairière", "Observatoire"]) assert.equal(bouton(html, quartier).bloque, false);
  });
});
