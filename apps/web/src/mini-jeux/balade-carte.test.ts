// La carte de « Balade ministère » : données, noms, étiquettes, épingles et voix. Les gestes sont dans lib/gestes-carte.test.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { mock, test } from "node:test";
import { gzipSync } from "node:zlib";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { borner, versEcran, type VueCarte } from "../lib/gestes-carte.ts";
import { creerExpediteur, DELAI_ENVOI_MS, eventail, memePosition } from "./balade-mystere/epingle.ts";
import { candidats, lireToponymes, placer, VILLE_DES, type Boite, type Etiquette, type FichierNature, type FichierVilles, type Mesure } from "./balade-mystere/etiquettes.ts";
import { enDeuxLignes, nomPays } from "./balade-mystere/noms-pays.ts";
import { deprojeter, HAUTEUR_CARTE, LARGEUR_CARTE, projeter } from "./balade-mystere/projection.ts";
import { voixBalade } from "./balade-mystere/voix.ts";

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), "utf8");
const atlas = (f: string): string => readFileSync(createRequire(import.meta.url).resolve(`world-atlas/${f}`), "utf8");
const nature = JSON.parse(lire("./balade-mystere/donnees/nature.json")) as FichierNature;
const villes = JSON.parse(lire("./balade-mystere/donnees/villes.json")) as FichierVilles;
const toponymes = lireToponymes(nature, villes, projeter);

// ---------- Données ----------

test("chaque ville tombe dans son pays (12 km de tolérance sur les côtes)", () => {
  const topo = JSON.parse(atlas("countries-50m.json")) as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const formes = feature(topo, topo.objects.countries).features;
  const parIso = new Map<string, typeof formes>();
  for (const [id, [iso]] of Object.entries(nature.pays)) parIso.set(iso, formes.filter((f) => String(f.id ?? f.properties.name) === id));
  // world-atlas dessine le Sahara occidental avec le Maroc et sépare le Somaliland ; Guyane, Réunion et Antilles sont avec la France.
  const aussi: Record<string, string[]> = { EH: ["MA"], GF: ["FR"], GP: ["FR"], MQ: ["FR"], RE: ["FR"], YT: ["FR"], SJ: ["NO"], BQ: ["NL"], GI: ["ES"] };
  const somaliland = formes.filter((f) => f.properties.name === "Somaliland");
  // Des cercles jusqu’à 12 km : une ville de la côte, ou d’un atoll, tombe à côté de contours simplifiés.
  const autour = [[0, 0], ...[2, 4, 6, 8, 10, 12].flatMap((r) => Array.from({ length: 36 }, (_, i) => [(r / 111) * Math.cos((i * Math.PI) / 18), (r / 111) * Math.sin((i * Math.PI) / 18)]))] as [number, number][];
  const dehors: string[] = [];
  let n = 0;
  for (const [iso, liste] of Object.entries(villes)) {
    const pays = [iso, ...(aussi[iso] ?? [])].flatMap((i) => parIso.get(i) ?? []).concat(iso === "SO" ? somaliland : []);
    if (pays.length === 0) continue; // trop petit pour world-atlas (Tuvalu, Gibraltar…)
    for (const [nom, lat, lon] of liste) {
      n++;
      const large = 1 / Math.cos((lat * Math.PI) / 180);
      if (!autour.some(([dx, dy]) => pays.some((f) => geoContains(f, [lon + dx * large, lat + dy])))) dehors.push(`${nom} (${iso})`);
    }
  }
  assert.ok(n > 950, `${n} villes vérifiées`);
  assert.deepEqual(dehors, []);
});

test("toutes les villes filmées ont leur nom sur la carte, à 25 km près", () => {
  const lieux = [...lire("../../../server/src/mini-jeux/balade-mystere-lieux.ts").matchAll(/ville: "([^"]+)", pays: "[^"]+", lat: (-?[\d.]+), lon: (-?[\d.]+)/g)];
  assert.ok(lieux.length > 100);
  const toutes = Object.values(villes).flat();
  for (const [, ville, lat, lon] of lieux) {
    const trouvee = toutes.some(([nom, a, o]) => nom.includes(ville!) && Math.hypot(a - Number(lat), (o - Number(lon)) * Math.cos((a * Math.PI) / 180)) * 111 < 25);
    assert.ok(trouvee, ville);
  }
});

test("la carte entière pèse 350 Ko compressés au plus", () => {
  const poids = [atlas("countries-110m.json"), atlas("countries-50m.json"), JSON.stringify(nature), JSON.stringify(villes)].reduce((s, t) => s + gzipSync(t).length, 0);
  assert.ok(poids < 350 * 1024, `${Math.round(poids / 1024)} Ko`);
});

test("noms des pays : français, courts, sans code oublié", () => {
  assert.equal(nomPays("DE"), "Allemagne");
  assert.equal(nomPays("US"), "États-Unis");
  assert.equal(nomPays("CI"), "Côte d’Ivoire");
  assert.equal(nomPays("MM"), "Birmanie");
  assert.equal(nomPays("XK"), "Kosovo");
  for (const p of toponymes.pays) {
    assert.ok(!/^[A-Z]{2}$/.test(p.nom), p.nom);
    assert.ok(p.nom.length <= 40, p.nom);
    assert.ok(!p.nom.includes("'"), p.nom);
  }
  assert.deepEqual(enDeuxLignes("Papouasie-Nouvelle-Guinée"), ["Papouasie-", "Nouvelle-Guinée"]);
  assert.deepEqual(enDeuxLignes("Émirats arabes unis"), ["Émirats", "arabes unis"]);
  assert.deepEqual(enDeuxLignes("Tchad"), ["Tchad"]);
});

test("projection : aller et retour, et rien hors du globe", () => {
  for (const p of [{ lat: 48.86, lon: 2.35 }, { lat: -33.9, lon: 18.4 }, { lat: 64.1, lon: -21.9 }, { lat: -41.3, lon: 174.8 }]) {
    const r = deprojeter(projeter(p))!;
    assert.ok(memePosition(p, r), JSON.stringify(r));
  }
  assert.equal(deprojeter({ x: 2, y: 2 }), null);
});

// ---------- Étiquettes ----------

const mesurer: Mesure = (t, _genre, taille) => t.length * taille * 0.52;
const TEL: Boite = { x0: 0, y0: 0, x1: 390, y1: 470 };
const centree = (lat: number, lon: number, k: number, { x1, y1 }: Boite = TEL): VueCarte => {
  const c = projeter({ lat, lon });
  return borner({ k, x: x1 / 2 - c.x * k, y: y1 / 2 - c.y * k }, { largeur: x1, hauteur: y1, carteL: LARGEUR_CARTE, carteH: HAUTEUR_CARTE, kMin: 0.39, kMax: 32 });
};
const noms = (vue: VueCarte, texte = 16, ecran = TEL): Etiquette[] => placer(candidats(toponymes, mesurer, { vue, zone: ecran, ecran, texte }), mesurer, ecran);
const REGIONS = [[20, 15], [47, 8], [14, -65], [-8, 115], [55, 90], [38, -98], [-20, -60], [2, 25], [25, 50], [-25, 135], [15, 102]] as const;

test("jamais deux noms qui se touchent, et tous dans l’écran, partout et à tous les zooms", () => {
  for (const [lat, lon] of REGIONS) for (const k of [1, 2, 4, 8, 16, 32]) for (const [texte, ecran] of [[16, TEL], [36, { x0: 0, y0: 0, x1: 936, y1: 540 }]] as const) {
    const liste = noms(centree(lat, lon, k, ecran), texte, ecran);
    liste.forEach((a, i) => {
      assert.ok(a.taille >= texte, `${a.lignes.join(" ")} : ${a.taille} px`);
      assert.ok(a.boite.x0 >= ecran.x0 && a.boite.x1 <= ecran.x1 && a.boite.y0 >= ecran.y0 && a.boite.y1 <= ecran.y1, a.lignes.join(" "));
      for (const b of liste.slice(i + 1)) {
        assert.ok(a.boite.x1 <= b.boite.x0 || b.boite.x1 <= a.boite.x0 || a.boite.y1 <= b.boite.y0 || b.boite.y1 <= a.boite.y0, `${a.lignes.join(" ")} / ${b.lignes.join(" ")} (${lat} ${lon} ×${k})`);
      }
    });
  }
});

test("rien d’écrit sous une épingle, et une mer entière ou pas du tout", () => {
  const vue = centree(47, 8, 6);
  const zone: Boite = { x0: -100, y0: -100, x1: 490, y1: 570 };
  const liste = candidats(toponymes, mesurer, { vue, zone, ecran: TEL, texte: 16 });
  const paris = versEcran(vue, projeter({ lat: 48.86, lon: 2.35 }));
  const obstacles: Boite[] = [{ x0: paris.x - 20, y0: paris.y - 50, x1: paris.x + 40, y1: paris.y + 4 }];
  const poses = placer(liste, mesurer, zone, { ecran: TEL, obstacles });
  assert.ok(poses.length > 10);
  for (const { boite: b, genre, lignes } of poses) {
    assert.ok(obstacles.every((o) => b.x1 <= o.x0 || o.x1 <= b.x0 || b.y1 <= o.y0 || o.y1 <= b.y0), lignes.join(" "));
    if (genre !== "mer" && genre !== "relief") continue;
    const dehors = b.x1 <= TEL.x0 || b.x0 >= TEL.x1 || b.y1 <= TEL.y0 || b.y0 >= TEL.y1;
    assert.ok(dehors || (b.x0 >= TEL.x0 && b.x1 <= TEL.x1 && b.y0 >= TEL.y0 && b.y1 <= TEL.y1), `${lignes.join(" ")} est coupé`);
  }
});

test("plus on s’approche, plus il y a de villes", () => {
  const nombre = (k: number) => candidats(toponymes, mesurer, { vue: centree(47, 8, k), zone: TEL, ecran: TEL, texte: 16 }).filter((c) => c.genre === "ville" || c.genre === "capitale");
  assert.equal(nombre(1).length, 0);
  assert.ok(nombre(2).every((c) => c.genre === "capitale" || c.priorite < 20));
  // À surface égale : on compte ce que la carte sait nommer, pas ce qui tient à l’écran.
  const aNommer = (k: number) => toponymes.villes.filter((v) => k >= VILLE_DES[v.rang]!).length;
  assert.ok(aNommer(4) > 2 * aNommer(2) && aNommer(8) > aNommer(4) && aNommer(16) > aNommer(8));
});

test("vue du monde : océans et grands pays ; l’Europe de près : ses pays et leurs capitales", () => {
  const monde = noms(centree(20, 15, 1)).map((e) => e.lignes.join(" "));
  assert.ok(monde.length >= 3, monde.join(", "));
  const europe = noms(centree(47, 8, 9)).map((e) => e.lignes.join(" "));
  for (const n of ["France", "Allemagne", "Italie", "Paris", "Berne"]) assert.ok(europe.includes(n), `${n} manque : ${europe.join(", ")}`);
});

test("au milieu d’un pays immense, son nom reste affiché", () => {
  const repli = () => ({ x: 195, y: 235 });
  const vue = centree(62, 130, 12);
  const russie = toponymes.pays.find((p) => p.nom === "Russie")!;
  const ancre = versEcran(vue, russie);
  assert.ok(ancre.x < 0 || ancre.x > 390, "le point habituel est hors de l’écran");
  const liste = candidats(toponymes, mesurer, { vue, zone: TEL, ecran: TEL, texte: 16, repli: (p) => (p === russie ? repli() : null) });
  assert.deepEqual(liste.find((c) => c.lignes[0] === "Russie") && { x: 195, y: 235 }, { x: 195, y: 235 });
});

// ---------- Épingle ----------

test("l’épingle part après un instant ; un double appui l’en empêche ; la fin du temps la presse", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const parties: number[] = [];
    const e = creerExpediteur((p) => parties.push(p.lat));
    e.poser({ lat: 1, lon: 0 }, 60_000);
    e.poser({ lat: 2, lon: 0 }, 60_000);
    assert.deepEqual(parties, []);
    mock.timers.tick(DELAI_ENVOI_MS);
    assert.deepEqual(parties, [2], "seul le dernier déplacement part");
    e.poser({ lat: 3, lon: 0 }, 60_000);
    e.oublier();
    mock.timers.tick(1_000);
    assert.deepEqual(parties, [2]);
    e.poser({ lat: 4, lon: 0 }, 900);
    assert.deepEqual(parties, [2, 4]);
    e.poser({ lat: 5, lon: 0 }, 60_000);
    e.vider();
    mock.timers.tick(1_000);
    assert.deepEqual(parties, [2, 4, 5], "une seule fois");
  } finally {
    mock.timers.reset();
  }
});

test("huit épingles au même endroit : leurs têtes s’écartent toutes", () => {
  const dx = eventail(Array.from({ length: 9 }, () => ({ x: 100, y: 100 })), 40);
  assert.equal(new Set(dx).size, 9);
  assert.equal(dx[0], 0);
  assert.deepEqual(eventail([{ x: 0, y: 0 }, { x: 300, y: 0 }], 40), [0, 0]);
});

// ---------- Voix ----------

test("voix : la question à l’ouverture, la fin proche, la révélation ; muette au rechargement", () => {
  const jeu = { etape: "jeu", mode: "devinette", manche: 1, derniere: false, chargementMs: 5_000, devinetteMs: 90_000 };
  assert.deepEqual(voixBalade(jeu, null), [], "télé rechargée en pleine partie");
  assert.deepEqual(voixBalade(jeu, { etape: "intro" }), [{ id: "balade.ou", dansMs: 5_000 }, { id: "commun.temps", dansMs: 85_000 }]);
  assert.deepEqual(voixBalade({ ...jeu, poses: ["j1"] }, jeu), [], "une épingle de plus ne fait rien dire");
  assert.deepEqual(voixBalade({ ...jeu, manche: 3, derniere: true }, { ...jeu, manche: 2, mode: "revelation" })[0], { id: "commun.derniere_manche" });
  assert.deepEqual(voixBalade({ ...jeu, mode: "revelation" }, jeu), [{ id: "balade.revelation", urgente: true }]);
  assert.deepEqual(voixBalade({ etape: "resultats" }, { ...jeu, mode: "revelation" }), []);
});
