// « Tout pour ma pomme » : le secret du choix sur l’écran du téléphone et de la télé, les mots des boutons et du bilan, les
// cloches de la télé de secours.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { ChoixPomme, EtatPrive, VerdictPomme } from "@blink/shared";

const importer = (chemin: string) => import(new URL(chemin, import.meta.url).href);
await importer("../composants/outils/charger-tsx.mjs");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const m = (await importer("./tout-pour-ma-pomme/logique.ts")) as typeof import("./tout-pour-ma-pomme/logique");
const { toutPourMaPomme } = (await importer("./tout-pour-ma-pomme/index.tsx")) as typeof import("./tout-pour-ma-pomme");
const { TelephoneDeuxBoutons } = (await importer("./tout-pour-ma-pomme/telephone.tsx")) as typeof import("./tout-pour-ma-pomme/telephone");
const { etatPomme, vuesPomme } = (await importer("../apercu/tout-pour-ma-pomme.ts")) as typeof import("../apercu/tout-pour-ma-pomme");

const { tele, telephone } = vuesPomme();
const vueDe = (nom: string): import("./tout-pour-ma-pomme/logique").VueJeu => {
  const v = telephone[nom];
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

describe("Tout pour ma pomme : le secret", () => {
  const manches = ["choix", "choix-trois", "choix-duo", "choix-silence", "choix-derniere"];
  for (const nom of manches) {
    it(`${nom} : « Choix enregistré » est la même page, partagé ou raflé`, () => {
      const [a, b] = (["partage", "rafle"] as ChoixPomme[]).map((monChoix) => ecran({ ...vueDe(nom), monChoix }));
      assert.match(a!, /Choix enregistré/);
      assert.equal(a, b);
      assert.doesNotMatch(a!, /partag|rafl/i);
    });
  }

  it("le coup « fuite » ne montre pas le compte des mains : il bougerait avec mon choix", () => {
    const v = { ...vueDe("choix-trois"), monChoix: "rafle", manche: { ...vueDe("choix-trois").manche, coup: "fuite" } };
    assert.equal(ecran({ ...v, fuite: 0 }), ecran({ ...v, fuite: 3 }));
  });

  it("les deux boutons se présentent pareil : aucun n’est déjà enfoncé", () => {
    const html = ecran({ ...vueDe("choix"), monChoix: null });
    assert.equal(html.match(/aria-pressed="false"/g)?.length, 2);
    assert.doesNotMatch(html, /aria-pressed="true"/);
  });

  it("revenir sur son choix ne rappelle pas l’ancien", () => {
    const [a, b] = (["partage", "rafle"] as ChoixPomme[]).map((monChoix) =>
      renderToStaticMarkup(createElement(TelephoneDeuxBoutons, { v: { ...vueDe("choix"), monChoix }, nomDe, minuteur: null, dejaChoisi: true, perdu: false, choisir: () => undefined })));
    assert.match(a!, /ton choix reste/);
    assert.equal(a, b);
  });

  it("pendant la révélation, le téléphone ne dit rien : la télé d’abord", () => {
    const v = vueDe("cloches");
    const inverse = v.verdicts.map((x) => ({ ...x, devoiles: x.devoiles.map((d) => ({ ...d, choix: d.choix === "partage" ? "rafle" : "partage" })) }));
    assert.equal(ecran(v), ecran({ ...v, verdicts: inverse, monChoix: v.monChoix === "rafle" ? "partage" : "rafle", gain: 99 }));
  });

  it("la télé de secours ne montre aucun choix avant la première cloche", () => {
    const v = tele["revelation"];
    assert.ok(v?.etape === "jeu");
    const inverse = v.verdicts.map((x) => ({ ...x, issue: "partage", devoiles: x.devoiles.map((d) => ({ ...d, choix: d.choix === "partage" ? "rafle" : "partage", gain: 0 })) }));
    assert.equal(ecranTele(v), ecranTele({ ...v, verdicts: inverse }));
  });

  it("ce jeu ne fait jamais vibrer le téléphone", () => {
    const dossier = new URL("./tout-pour-ma-pomme/", import.meta.url);
    for (const f of readdirSync(dossier)) assert.doesNotMatch(readFileSync(new URL(f, dossier), "utf8"), /\.vibrate\b/, f);
  });
});

describe("Tout pour ma pomme : les mots", () => {
  it("les boutons donnent les montants de la vue, et nomment l’autre à deux", () => {
    const table = { ...vueDe("choix"), siTousPartagent: 13, siSeulARafler: 104 };
    assert.deepEqual(m.optionsChoix(table, nomDe).flatMap((o) => [o.detail, o.risque]), ["+13 si tout le monde partage", "Rien si une seule main rafle", "+104 si personne d’autre ne rafle", "Rien si une autre main rafle"]);
    const duo = { ...vueDe("choix-duo"), siTousPartagent: 9, siSeulARafler: 18 };
    const autre = nomDe(m.autresDuCoffre(duo)[0]!);
    assert.deepEqual(m.optionsChoix(duo, nomDe).flatMap((o) => [o.detail, o.risque]), [`+9 si ${autre} partage aussi`, `Rien si ${autre} rafle`, `+18 si ${autre} partage`, `Rien si ${autre} rafle aussi`]);
  });

  it("le dernier coffre est annoncé double, même sans coup de théâtre", () => {
    const manche = { numero: 6, titre: "Dernier coffre", format: "table", coup: null } as const;
    assert.equal(m.coupDe({ ...manche, derniere: true })?.nom, "Coffre double");
    assert.equal(m.coupDe({ ...manche, derniere: false }), null);
  });

  const verdict = (choix: Record<string, ChoixPomme>): VerdictPomme[] => {
    const mains = Object.values(choix).filter((c) => c === "rafle").length;
    return [{ membres: Object.keys(choix), coffre: 30, issue: mains === 0 ? "partage" : mains === 1 ? "rafle" : "bagarre", reste: 0, devoiles: Object.entries(choix).map(([joueurId, c]) => ({ joueurId, choix: c, promesse: "partage", tenue: c === "partage", gain: 0 })) }];
  };
  const bilan = (choix: Record<string, ChoixPomme>) => m.bilanDe({ ...vueDe("bilan-rafle-moi"), moi: { joueurId: "j1", pieces: 0, rafles: 0, mensonges: 0 }, monChoix: choix["j1"] ?? null, maPromesse: "partage", verdicts: verdict(choix) }, nomDe);

  it("un seul rafle : il a tout, les autres savent qui", () => {
    assert.equal(bilan({ j1: "rafle", j2: "partage", j3: "partage" }).titre, "Tout pour ta pomme\u00a0!");
    assert.equal(bilan({ j1: "partage", j2: "rafle", j3: "partage" }).texte, "Tom a tout raflé.");
  });

  it("une bagarre se dit autrement à qui a raflé et à qui a partagé", () => {
    assert.match(bilan({ j1: "rafle", j2: "rafle", j3: "partage" }).texte, /^2 mains.*échappe/);
    assert.match(bilan({ j1: "partage", j2: "rafle", j3: "rafle" }).texte, /ramasses ta part/);
  });

  it("promesse tenue, promesse rompue", () => {
    assert.equal(bilan({ j1: "partage", j2: "partage" }).tenue, true);
    assert.equal(bilan({ j1: "rafle", j2: "partage" }).tenue, false);
  });

  it("la prime suit la promesse et la manche : aucun montant n’est écrit dans l’écran", () => {
    const primes = { partage: 37, rafle: 5 };
    const parole = texte(ecran({ ...vueDe("parole"), primes }));
    assert.match(parole, /Je partage \+37 si tu tiens parole/);
    assert.match(parole, /Je rafle \+5 si tu tiens parole/);
    assert.match(texte(ecran({ ...vueDe("choix"), monChoix: null, maPromesse: "partage", primes })), /Partage promis\. Parole tenue\u00a0: \+37\./);
    assert.match(texte(ecran({ ...vueDe("choix"), monChoix: null, maPromesse: "rafle", primes })), /Rafle promise\. Parole tenue\u00a0: \+5\./);
    assert.match(texte(ecran({ ...vueDe("bilan-rafle-autre"), primes })), /Promesse tenue\u00a0: \+37/);
    for (const f of ["logique.ts", "telephone.tsx", "tele.tsx"]) assert.doesNotMatch(readFileSync(new URL(`./tout-pour-ma-pomme/${f}`, import.meta.url), "utf8").replace(/\/\*[^]*?\*\/|\/\/.*/g, ""), /["`>][^"`<]*\+\d/, f);
  });

  it("promettre de rafler puis partager : la phrase ne félicite pas une parole rompue", () => {
    const html = texte(ecran(vueDe("bilan-duo-partage")));
    assert.match(html, /Promesse rompue/);
    assert.match(html, /partage aussi\. Une part chacun/);
  });

  it("ni promesse ni choix : on dit où est passée sa part", () => {
    const html = texte(ecran(vueDe("bilan-absent")));
    assert.match(html, /Tu n’as pas choisi\u00a0?.*ta part va dans le prochain coffre/);
    assert.doesNotMatch(html, /Promesse/);
  });
});

describe("Tout pour ma pomme : le temps qui reste", () => {
  it("la jauge est juste dès la première image : elle ne se remplit pas d’un coup après un choix", () => {
    const quatreDixiemes = { finA: 4_000, dureeMs: 10_000 };
    for (const monChoix of [null, "partage", "rafle"]) assert.match(ecran({ ...vueDe("choix"), monChoix, ...quatreDixiemes }), /aria-valuenow="40".*scaleX\(0\.4\)/, `téléphone, ${monChoix}`);
    assert.match(ecranTele({ ...tele["choix"], ...quatreDixiemes }), /aria-valuenow="40".*scaleX\(0\.4\)/, "télé");
  });

  it("une télé qui arrive en pleine révélation montre tout de suite les cloches déjà levées", () => {
    const v = tele["revelation"];
    assert.ok(v?.etape === "jeu");
    const n = v.joueurs.length;
    const dureeMs = 2300 + 1200 * n;
    const premier = v.verdicts.flatMap((x) => x.devoiles)[0]!;
    const pseudo = etatPomme("jeu").joueurs.find((j) => j.id === premier.joueurId)!.pseudo;
    assert.match(texte(ecranTele({ ...v, dureeMs, finA: dureeMs - 1900 })), new RegExp(`${pseudo} ${premier.choix}`));
    assert.match(texte(ecranTele({ ...v, dureeMs, finA: dureeMs })), /Les cloches se lèvent/);
  });
});

describe("Tout pour ma pomme : les cloches de la télé de secours", () => {
  it("première à 1,8 s, puis une toutes les 1,2 s, toutes levées avant la fin", () => {
    for (const total of [3, 8]) {
      const duree = 2300 + 1200 * total;
      const a = (ms: number) => m.clochesLevees(total, 1 - ms / duree, duree);
      assert.equal(a(0), 0);
      assert.equal(a(1700), 0);
      assert.equal(a(1850), 1);
      assert.equal(a(3050), 2);
      assert.equal(a(duree - 1600), total);
      assert.equal(a(duree), total);
    }
  });

  it("une révélation raccourcie montre quand même tout", () => {
    assert.equal(m.clochesLevees(8, 0, 2000), 8);
    assert.equal(m.clochesLevees(0, 0, 2000), 0);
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
