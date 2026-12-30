// « Tout pour ma pomme » : le secret du choix sur l’écran du téléphone et de la télé, les mots des boutons et du bilan, les
// cloches de la télé de secours, la voix.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { ChoixPomme, EtatPrive, VerdictPomme, VueTelePomme } from "@blink/shared";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const m = (await importer("./tout-pour-ma-pomme/logique.ts")) as typeof import("./tout-pour-ma-pomme/logique");
const { voixPomme } = (await importer("./tout-pour-ma-pomme/voix.ts")) as typeof import("./tout-pour-ma-pomme/voix");
const { toutPourMaPomme } = (await importer("./tout-pour-ma-pomme/index.tsx")) as typeof import("./tout-pour-ma-pomme");
const { TelephoneDeuxBoutons } = (await importer("./tout-pour-ma-pomme/telephone.tsx")) as typeof import("./tout-pour-ma-pomme/telephone");
const { etatPomme, vuesPomme } = (await importer("../apercu/tout-pour-ma-pomme.ts")) as typeof import("../apercu/tout-pour-ma-pomme");

type VueJeu = import("./tout-pour-ma-pomme/logique").VueJeu;
type VueJeuTele = import("./tout-pour-ma-pomme/logique").VueJeuTele;
const { tele, telephone } = vuesPomme();
const vueDe = (nom: string): VueJeu => {
  const v = telephone[nom];
  assert.ok(v?.etape === "jeu", nom);
  return v;
};
const vueTele = (nom: string): VueJeuTele => {
  const v = tele[nom];
  assert.ok(v?.etape === "jeu", nom);
  return v;
};
const nomDe = (id: string) => ({ j1: "Inès", j2: "Tom", j3: "Léa" })[id] ?? id;
const ecran = (vue: unknown) => {
  const etat = etatPomme("jeu");
  return renderToStaticMarkup(createElement(toutPourMaPomme.Telephone, { vue, etat, prive: {} as EtatPrive, joueur: etat.joueurs[0]!, maintenant: () => 0, envoyer: () => undefined }));
};
const ecranTele = (vue: unknown) => renderToStaticMarkup(createElement(toutPourMaPomme.Tele, { vue, etat: etatPomme("jeu"), maintenant: () => 0, envoyer: () => undefined }));
const texte = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/[ \n]+/g, " ");
const autre = (c: ChoixPomme): ChoixPomme => (c === "partage" ? "rafle" : "partage");
const inverser = (v: VerdictPomme): VerdictPomme => ({ ...v, issue: "personne", titre: "?", detail: "?", mains: v.mains.map((x) => ({ ...x, choix: autre(x.choix), gain: 99 })) });

describe("Tout pour ma pomme : le secret", () => {
  for (const nom of ["choix", "choix-huit", "choix-derniere", "essai-choix"]) {
    it(`${nom} : « Choix enregistré » est la même page, partagé ou raflé`, () => {
      const [a, b] = (["partage", "rafle"] as ChoixPomme[]).map((monChoix) => ecran({ ...vueDe(nom), monChoix }));
      assert.match(a!, /Choix enregistré/);
      assert.equal(a, b);
      assert.doesNotMatch(a!, /partag|rafl/i);
    });
  }

  it("les deux boutons se présentent pareil : aucun n’est déjà enfoncé", () => {
    const html = ecran({ ...vueDe("choix"), monChoix: null });
    assert.equal(html.match(/aria-pressed="false"/g)?.length, 2);
    assert.doesNotMatch(html, /aria-pressed="true"/);
  });

  it("revenir sur son choix ne rappelle pas l’ancien", () => {
    const [a, b] = (["partage", "rafle"] as ChoixPomme[]).map((monChoix) =>
      renderToStaticMarkup(createElement(TelephoneDeuxBoutons, { v: { ...vueDe("choix"), monChoix }, minuteur: null, dejaChoisi: true, perdu: false, choisir: () => undefined })));
    assert.match(a!, /ton choix reste/);
    assert.equal(a, b);
  });

  it("pendant la révélation, le téléphone ne dit rien : la télé d’abord", () => {
    const v = vueDe("revelation");
    assert.equal(ecran(v), ecran({ ...v, verdict: inverser(v.verdict!), monChoix: autre(v.monChoix ?? "partage"), gain: 99 }));
  });

  it("la télé de secours ne montre aucun choix avant la première cloche, puis seulement ceux des cloches levées", () => {
    const v = vueTele("revelation");
    const a = (vue: VueJeuTele, ms: number) => ecranTele({ ...vue, finA: vue.dureeMs - ms });
    const autrement = { ...v, verdict: inverser(v.verdict!) };
    assert.equal(a(v, v.verdict!.mains[0]!.leveeMs - 100), a(autrement, v.verdict!.mains[0]!.leveeMs - 100));
    const [premiere, ...suite] = v.verdict!.mains;
    const suiteInversee = { ...v, verdict: { ...inverser(v.verdict!), mains: [premiere!, ...suite.map((x) => ({ ...x, choix: autre(x.choix), gain: 99 }))] } };
    assert.equal(a(v, suite[0]!.leveeMs - 100), a(suiteInversee, suite[0]!.leveeMs - 100));
    assert.notEqual(a(v, suite[0]!.leveeMs + 100), a(suiteInversee, suite[0]!.leveeMs + 100));
  });

  it("ce jeu ne fait jamais vibrer le téléphone, et plus rien n’y parle de promesse", () => {
    const dossier = new URL("./tout-pour-ma-pomme/", import.meta.url);
    for (const f of readdirSync(dossier)) assert.doesNotMatch(readFileSync(new URL(f, dossier), "utf8"), /\.vibrate\b|promesse|promet/i, f);
  });
});

describe("Tout pour ma pomme : les mots", () => {
  it("les boutons donnent les montants de la vue", () => {
    assert.deepEqual(m.optionsChoix({ coffre: 104, part: 13 }).map((o) => o.detail), ["Si tous partagent\u00a0: 13\u00a0pièces chacun", "Seul à rafler\u00a0: tu prends les 104\u00a0pièces"]);
    assert.equal(m.optionsChoix({ coffre: 8, part: 1 })[0].detail, "Si tous partagent\u00a0: 1\u00a0pièce chacun");
    assert.match(texte(ecran({ ...vueDe("choix"), monChoix: null, mise: 7 })), /À plusieurs à rafler\u00a0: 7\u00a0pièces de moins/);
    for (const f of ["logique.ts", "telephone.tsx", "tele.tsx"]) assert.doesNotMatch(readFileSync(new URL(`./tout-pour-ma-pomme/${f}`, import.meta.url), "utf8").replace(/\/\*[^]*?\*\/|\/\/.*/g, ""), /["`>][^"`<]*\d+\s?pièce/, f);
  });

  const bilan = (choix: Record<string, ChoixPomme | null>, gain = 0, derniere = false) => {
    const voleurs = Object.values(choix).filter((c) => c === "rafle").length;
    const issue = voleurs === 0 ? "partage" : voleurs === 1 ? "rafle" : voleurs === Object.keys(choix).length ? "personne" : "voleurs";
    const verdict: VerdictPomme = { issue, titre: "", detail: "", reste: 0, mains: Object.entries(choix).map(([joueurId, c]) => ({ joueurId, choix: c ?? "partage", aChoisi: c !== null, leveeMs: 0, gain: 0 })) };
    const v = vueDe("bilan-partage");
    return m.bilanDe({ ...v, manche: { ...v.manche, derniere }, moi: { joueurId: "j1", pieces: 0, rafles: 0 }, gain, verdict }, nomDe);
  };

  it("un seul rafle : il a tout, les autres savent qui", () => {
    assert.equal(bilan({ j1: "rafle", j2: "partage", j3: "partage" }, 6).titre, "Tout pour ta pomme\u00a0!");
    assert.equal(bilan({ j1: "partage", j2: "rafle", j3: "partage" }).texte, "Tom a tout raflé.");
  });

  it("trop de voleurs se dit autrement à qui a raflé et à qui a partagé", () => {
    assert.equal(bilan({ j1: "rafle", j2: "rafle", j3: "partage" }, -2).texte, "Vous étiez 2 à rafler.");
    assert.match(bilan({ j1: "rafle", j2: "rafle", j3: "partage" }, 0).texte, /Tu\u00a0n’avais rien à perdre/);
    assert.equal(bilan({ j1: "partage", j2: "rafle", j3: "rafle" }, 6).titre, "Le coffre est pour toi");
    assert.match(bilan({ j1: "rafle", j2: "rafle", j3: "rafle" }, -2).titre, /Tout le monde a raflé/);
  });

  it("à deux à partager, « le coffre est pour toi » serait faux", () => {
    assert.equal(bilan({ j1: "partage", j2: "rafle", j3: "rafle", j4: "partage" }, 4).titre, "Le coffre est pour les honnêtes");
  });

  it("pas de choix : on dit où est passée sa part", () => {
    assert.equal(bilan({ j1: null, j2: "partage", j3: "partage" }).texte, "Ta part va dans le coffre suivant.");
    assert.equal(bilan({ j1: null, j2: "partage", j3: "partage" }, 0, true).texte, "Ta part reste au fond du coffre.");
    assert.equal(bilan({ j1: null, j2: "rafle", j3: "partage" }).texte, "Tom a tout raflé.");
  });

  it("une perte se voit : signe moins, et le ton de la perte", () => {
    const html = ecran(vueDe("bilan-voleurs-moi"));
    assert.match(texte(html), /−2/);
    assert.match(html, /perte/);
  });
});

describe("Tout pour ma pomme : la tête des pions", () => {
  const tetes = (choix: (ChoixPomme | null)[]) => [...m.humeurs(choix.map((c, i) => ({ joueurId: `j${i + 1}`, choix: c ?? "partage", aChoisi: c !== null, gain: 0, leveeMs: 0 }))).values()];

  it("seul à rafler il jubile et les autres sont déçus ; à plusieurs, c’est l’inverse ; sans choix, on dort", () => {
    assert.deepEqual(tetes(["rafle", "partage", null]), ["malin", "decu", "dort"]);
    assert.deepEqual(tetes(["rafle", "rafle", "partage"]), ["decu", "decu", "clin"]);
    assert.deepEqual(tetes(["partage", "partage", null]), ["clin", "clin", "dort"]);
  });
});

describe("Tout pour ma pomme : le temps", () => {
  it("aucun compte à rebours avant les dix dernières secondes, ni au téléphone ni à la télé", () => {
    for (const [reste, vu] of [[42_000, false], [9_000, true]] as const) {
      const heure = { finA: reste, dureeMs: 60_000 };
      for (const monChoix of [null, "partage", "rafle"]) assert.equal(/progressbar/.test(ecran({ ...vueDe("choix"), monChoix, ...heure })), vu, `téléphone, ${monChoix}, ${reste}`);
      assert.equal(/role="timer"/.test(ecranTele({ ...vueTele("choix"), ...heure })), vu, `télé, ${reste}`);
    }
  });

  it("à qui de jouer : les deux surfaces le disent, et comptent les réponses", () => {
    assert.match(texte(ecran({ ...vueDe("choix"), monChoix: null })), /À toi\u00a0!/);
    assert.match(texte(ecran({ ...vueDe("choix"), monChoix: "rafle", ontChoisi: ["j1"], attendus: 4 })), /On attend les autres/);
    assert.match(texte(ecranTele({ ...vueTele("choix"), ontChoisi: ["j2"], attendus: 4 })), /Tout le monde joue .*1 sur 4/);
    for (const nom of ["annonce", "revelation", "bilan-partage"]) assert.match(texte(ecran(vueDe(nom))), /Regarde la télé/, nom);
  });

  it("les cloches se lèvent à l’heure du serveur, et toutes avant la fin", () => {
    const { verdict, dureeMs } = vueTele("revelation-huit");
    const a = (ms: number) => m.mainsOuvertes(verdict!.mains, 1 - ms / dureeMs, dureeMs).length;
    assert.equal(a(0), 0);
    verdict!.mains.forEach((x, i) => {
      assert.equal(a(x.leveeMs - 20), i);
      assert.equal(a(x.leveeMs + 20), i + 1);
    });
    assert.equal(a(dureeMs), 8);
  });
});

describe("Tout pour ma pomme : la voix", () => {
  const dit = (v: VueTelePomme, avant: VueTelePomme | null) => voixPomme(v, avant);
  const avant = tele["intro"]!;
  it("une réplique par instant, celle qui dit ce qu’on voit", () => {
    assert.deepEqual(dit(vueTele("annonce"), avant), [{ id: "pomme.coffre" }]);
    assert.deepEqual(dit(vueTele("annonce-derniere"), vueTele("bilan-personne")), [{ id: "commun.derniere_manche" }]);
    assert.deepEqual(dit(vueTele("essai-annonce"), avant), [{ id: "pomme.coffre" }]);
    assert.deepEqual(dit({ ...vueTele("choix"), dureeMs: 60_000 }, vueTele("annonce")), [{ id: "commun.temps", dansMs: 50_000 }]);
    assert.deepEqual(dit(vueTele("revelation"), vueTele("choix")), [{ id: "pomme.revelation", urgente: true }]);
    const bilans = { "bilan-partage": "pomme.partage", "bilan-rafle": "pomme.seul", "bilan-voleurs": "pomme.plusieurs" };
    for (const [nom, id] of Object.entries(bilans)) assert.deepEqual(dit(vueTele(nom), vueTele("revelation")), [{ id }], nom);
  });
  it("silence quand aucune réplique ne dirait vrai, quand rien n’a changé, et pour une télé rechargée", () => {
    for (const nom of ["bilan-personne", "bilan-personne-la"]) assert.deepEqual(dit(vueTele(nom), vueTele("revelation")), [], nom);
    assert.deepEqual(dit({ ...vueTele("choix"), ontChoisi: ["j1", "j2"] }, vueTele("choix")), []);
    assert.deepEqual(dit(vueTele("choix"), null), []);
    assert.deepEqual(dit(tele["resultats"]!, vueTele("bilan-partage")), []);
  });
  it("chaque réplique existe dans la liste enregistrée", () => {
    const connues = readFileSync(new URL("../../../../outils/voix/repliques.json", import.meta.url), "utf8");
    for (const id of ["pomme.coffre", "pomme.revelation", "pomme.partage", "pomme.seul", "pomme.plusieurs", "commun.temps", "commun.derniere_manche"]) assert.ok(connues.includes(`"${id}"`), id);
  });
});

describe("Tout pour ma pomme : chaque vue d’exemple", () => {
  for (const [surface, vues] of Object.entries({ telephone, tele })) {
    it(`${surface} : ni vide, ni « undefined », ni « NaN »`, () => {
      for (const [nom, v] of Object.entries(vues)) {
        const html = surface === "tele" ? ecranTele(v) : ecran(v);
        assert.ok(html.length > 60, nom);
        assert.doesNotMatch(texte(html), /undefined|NaN|\[object/, nom);
        assert.doesNotMatch(texte(html), / [:;?!»]/, `${nom} : espace insécable`);
      }
    });
  }
});
