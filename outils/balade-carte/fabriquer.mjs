// Fabrique les données de la carte de « Balade ministère » à partir de villes.txt et nature.txt, et refuse tout ce qui ne tient pas
// debout : ville hors de son pays, fleuve en mer, ligne maritime sur terre, ville au fond d’un lac.
//   node outils/balade-carte/fabriquer.mjs            contrôle, puis écrit apps/web/src/mini-jeux/balade-mystere/donnees/
//   node outils/balade-carte/fabriquer.mjs --controle contrôle seulement, avec le détail des écarts
// Contours et frontières : world-atlas (Natural Earth, domaine public). Le reste est écrit à la main dans les deux fichiers.
// Codes des pays : /usr/share/iso-codes (paquet Debian « iso-codes »). Fuseaux et stations météo du système : pour comparer seulement.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const ICI = dirname(fileURLToPath(import.meta.url));
const RACINE = join(ICI, "../..");
const WEB = join(RACINE, "apps/web");
const SORTIE = join(WEB, "src/mini-jeux/balade-mystere/donnees");
const exiger = createRequire(join(WEB, "package.json"));
const { geoNaturalEarth1, geoPath } = await import(exiger.resolve("d3-geo"));
const { feature, mesh } = exiger("topojson-client");
const topo = JSON.parse(readFileSync(exiger.resolve("world-atlas/countries-50m.json"), "utf8"));
const CONTROLE = process.argv.includes("--controle");

const erreurs = [];
const refuser = (m) => erreurs.push(m);

// ---------- Outils ----------

/** La même projection que la carte du jeu (projection.ts). */
const projection = geoNaturalEarth1().fitExtent([[4, 4], [996, 516]], { type: "Sphere" });
const projeter = ([lat, lon]) => projection([lon, lat]);
const rad = Math.PI / 180;
const km = ([a, b], [c, d]) => 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(Math.sin(((c - a) * rad) / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2)));
const milieu = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Tirage reproductible : deux fabrications donnent le même fichier. */
let graine = 20261228;
const hasard = () => {
  graine = (graine * 1664525 + 1013904223) >>> 0;
  return graine / 2 ** 32;
};
const dansAnneau = (lat, lon, anneau) => {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i];
    const [xj, yj] = anneau[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
};

const codes = new Map(JSON.parse(readFileSync("/usr/share/iso-codes/json/iso_3166-1.json", "utf8"))["3166-1"].map((p) => [p.numeric, p.alpha_2]));
/** Territoires sans numéro dans world-atlas. Kosovo : code d’usage XK. Les autres restent dessinés, sans nom. */
const SANS_NUMERO = { Kosovo: "XK" };
/** Un anneau qui franchit le 180e méridien (Russie, Fidji) se déroule d’un seul tenant, au-delà de 180. */
const derouler = (anneau) => {
  let tour = 0;
  return anneau.map(([lon, lat], i) => {
    const saut = i ? lon - anneau[i - 1][0] : 0;
    if (saut > 180) tour -= 360;
    else if (saut < -180) tour += 360;
    return [lon + tour, lat];
  });
};
const pays = feature(topo, topo.objects.countries).features.map((f) => {
  const morceaux = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).flatMap((bruts) => {
    const base = bruts.map(derouler);
    return [0, 360, -360].map((d) => (d ? base.map((a) => a.map(([lon, lat]) => [lon + d, lat])) : base)).filter((anneaux) => anneaux[0].some(([lon]) => lon >= -180 && lon <= 180));
  }).map((anneaux) => {
    const xs = anneaux[0].map((p) => p[0]);
    const ys = anneaux[0].map((p) => p[1]);
    return { anneaux, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  return { cle: f.id ?? f.properties.name, iso: codes.get(f.id) ?? SANS_NUMERO[f.properties.name] ?? null, morceaux, forme: f };
});
const dansMorceau = (lat, lon, m) => lon >= m.x0 && lon <= m.x1 && lat >= m.y0 && lat <= m.y1 && dansAnneau(lat, lon, m.anneaux[0]) && !m.anneaux.slice(1).some((a) => dansAnneau(lat, lon, a));
const dansPays = (lat, lon, p) => p.morceaux.some((m) => dansMorceau(lat, lon, m));
const aTerre = ([lat, lon]) => pays.some((p) => dansPays(lat, lon, p));
/** Distance au contour le plus proche, en kilomètres. */
const auContour = ([lat, lon], liste) => {
  let min = Infinity;
  const c = Math.cos(lat * rad);
  for (const p of liste) for (const m of p.morceaux) {
    if (lon < m.x0 - 3 || lon > m.x1 + 3 || lat < m.y0 - 3 || lat > m.y1 + 3) continue;
    for (const a of m.anneaux) for (let i = 1; i < a.length; i++) {
      const [x1, y1, x2, y2] = [(a[i - 1][0] - lon) * c, a[i - 1][1] - lat, (a[i][0] - lon) * c, a[i][1] - lat];
      const d2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      const t = d2 === 0 ? 0 : Math.max(0, Math.min(1, -(x1 * (x2 - x1) + y1 * (y2 - y1)) / d2));
      min = Math.min(min, Math.hypot(x1 + t * (x2 - x1), y1 + t * (y2 - y1)) * 111.2);
    }
  }
  return min;
};

// ---------- Villes ----------

const lignes = (fichier) => readFileSync(join(ICI, fichier), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
const villes = [];
for (const ligne of lignes("villes.txt")) {
  const [, iso, reste] = ligne.match(/^([A-Z]{2}):\s*(.*)$/) ?? [];
  if (!iso) { refuser(`ligne illisible : ${ligne.slice(0, 60)}`); continue; }
  for (const brut of reste.split(";").map((s) => s.trim()).filter(Boolean)) {
    const m = brut.match(/^(\*?)(.+?) (-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?) ([1-4])$/);
    if (!m) { refuser(`ville illisible (${iso}) : ${brut}`); continue; }
    const [cle, nom = cle] = m[2].split("=");
    villes.push({ iso, cle, nom, lat: +m[3], lon: +m[4], rang: +m[5], capitale: m[1] === "*" });
  }
}
/** Un même pays en plusieurs formes (Australie et îlots Ashmore), et deux terres que world-atlas rattache ou nomme à part. */
const AUSSI = { EH: ["MA"], SO: ["Somaliland"] };
const formesDe = (iso) => pays.filter((p) => p.iso === iso || AUSSI[iso]?.includes(p.iso) || AUSSI[iso]?.includes(p.cle));
const parCle = new Map();
for (const v of villes) {
  if (parCle.has(v.cle)) refuser(`deux fois « ${v.cle} » (${parCle.get(v.cle).iso}, ${v.iso})`);
  parCle.set(v.cle, v);
  // Territoires rattachés à un autre dans world-atlas (Guyane, Réunion, Svalbard…) : la terre, au moins, doit y être.
  const formes = formesDe(v.iso);
  if (formes.length > 0 ? formes.some((p) => dansPays(v.lat, v.lon, p)) : aTerre([v.lat, v.lon])) continue;
  const ecart = auContour([v.lat, v.lon], formes.length > 0 ? formes : pays);
  if (ecart > 12) refuser(`${v.nom} (${v.iso}) à ${Math.round(ecart)} km de son pays`);
  else if (CONTROLE) console.log(`  au bord : ${v.nom} (${v.iso}), ${ecart.toFixed(1)} km`);
}

/** Comparaison avec trois sources du système : lieux filmés du jeu, fuseaux horaires, stations météo. */
const sansAccent = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
const temoins = new Map();
const temoin = (nom, lat, lon, source) => {
  const c = sansAccent(nom);
  temoins.set(c, [...(temoins.get(c) ?? []), { lat, lon, source }]);
};
const lieux = [...readFileSync(join(RACINE, "apps/server/src/mini-jeux/balade-mystere-lieux.ts"), "utf8").matchAll(/ville: "([^"]+)", pays: "([^"]+)", lat: (-?[\d.]+), lon: (-?[\d.]+)/g)].map((m) => ({ ville: m[1], lat: +m[3], lon: +m[4] }));
for (const l of lieux) temoin(l.ville, l.lat, l.lon, "lieux du jeu");
if (existsSync("/usr/share/zoneinfo/zone.tab"))
  for (const l of readFileSync("/usr/share/zoneinfo/zone.tab", "utf8").split("\n").filter((x) => x && !x.startsWith("#"))) {
    const [, coord, zone] = l.split("\t");
    const m = coord.match(/^([+-])(\d{2})(\d{2})(\d{2})?([+-])(\d{3})(\d{2})(\d{2})?$/);
    const deg = (s, d, mi, se) => (s === "-" ? -1 : 1) * (+d + +mi / 60 + +(se ?? 0) / 3600);
    temoin(zone.split("/").pop(), deg(m[1], m[2], m[3], m[4]), deg(m[5], m[6], m[7], m[8]), "fuseaux");
  }
if (existsSync("/usr/share/libgweather-4/Locations.xml"))
  for (const m of readFileSync("/usr/share/libgweather-4/Locations.xml", "utf8").matchAll(/<city>[\s\S]*?<_?name[^>]*>([^<]+)<\/_?name>[\s\S]*?<coordinates>(-?[\d.]+) (-?[\d.]+)<\/coordinates>/g)) temoin(m[1], +m[2], +m[3], "météo");
let comparees = 0;
for (const v of villes) {
  const t = temoins.get(sansAccent(v.nom))?.map((x) => ({ ...x, d: km([v.lat, v.lon], [x.lat, x.lon]) })).sort((a, b) => a.d - b.d)[0];
  if (!t || t.d > 1500) continue; // un homonyme d’un autre continent
  comparees++;
  // La météo se mesure à l’aéroport, parfois loin de la ville.
  if (t.d > (t.source === "météo" ? 35 : 25)) refuser(`${v.nom} (${v.iso}) à ${Math.round(t.d)} km de sa position d’après ${t.source} (${t.lat.toFixed(2)} ${t.lon.toFixed(2)})`);
}
for (const l of lieux) {
  const v = villes.map((x) => ({ x, d: km([x.lat, x.lon], [l.lat, l.lon]) })).sort((a, b) => a.d - b.d)[0];
  if (v.d > 25 || !sansAccent(v.x.nom).includes(sansAccent(l.ville))) refuser(`lieu filmé « ${l.ville} » : la ville la plus proche de la carte est ${v.x.nom}, à ${Math.round(v.d)} km`);
}

// ---------- Nature et axes ----------

const nature = {};
let section = null;
for (const l of lignes("nature.txt")) {
  const m = l.match(/^\[(\w+)\]/);
  if (m) nature[(section = m[1])] = [];
  else nature[section].push(l.split("|").map((s) => s.trim()));
}
const lirePoint = (s, ou) => {
  const m = s.match(/^(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)$/);
  if (m) return [+m[1], +m[2]];
  const v = parCle.get(s);
  if (!v) { refuser(`${ou} : point inconnu « ${s} »`); return null; }
  return [v.lat, v.lon];
};
const lireTrace = (s, ou) => s.split(";").map((p) => lirePoint(p.trim(), ou)).filter(Boolean);
/** Tous les ~`pas` km le long d’un tracé. */
const jalons = (trace, pas) => trace.flatMap((a, i) => {
  if (i === 0) return [a];
  const n = Math.max(1, Math.ceil(km(trace[i - 1], a) / pas));
  return Array.from({ length: n }, (_, j) => milieu(trace[i - 1], a, (j + 1) / n));
});

/** Frontières communes à deux pays, une ligne chacune : beaucoup de fleuves en sont une, et la carte les dessine au plus juste. */
const frontieres = mesh(topo, topo.objects.countries, (a, b) => a !== b).coordinates.map((l) => l.map(([lon, lat]) => [lat, lon]));
const surFrontiere = (a, b) => {
  let mieux = null;
  for (const l of frontieres) {
    const proche = (p) => l.reduce((m, q, i) => { const d = km(p, q); return d < m.d ? { d, i } : m; }, { d: Infinity, i: -1 });
    const [pa, pb] = [proche(a), proche(b)];
    if (pa.d > 30 || pb.d > 30 || Math.abs(pa.i - pb.i) < 2) continue;
    const bout = l.slice(Math.min(pa.i, pb.i), Math.max(pa.i, pb.i) + 1);
    if (pa.i > pb.i) bout.reverse();
    const long = bout.reduce((s, p, i) => (i ? s + km(bout[i - 1], p) : 0), 0);
    if (long < 1.5 * km(a, b) && (!mieux || pa.d + pb.d < mieux.d)) mieux = { d: pa.d + pb.d, bout };
  }
  return mieux?.bout ?? null;
};
const fleuves = nature.fleuves.map(([nom, rang, cours]) => {
  const brut = lireTrace(cours, nom);
  jalons(brut, 40).forEach((p) => {
    if (aTerre(p)) return;
    const d = auContour(p, pays);
    if (d > 30) refuser(`${nom} : en mer à ${p.map((x) => x.toFixed(1)).join(" ")} (${Math.round(d)} km de la côte)`);
  });
  const trace = [brut[0]];
  for (let i = 1; i < brut.length; i++) trace.push(...(surFrontiere(brut[i - 1], brut[i])?.slice(1, -1) ?? []), brut[i]);
  return { nom, rang: +rang, trace };
});

const lacs = nature.lacs.map(([nom, rang, contour]) => {
  const c = lireTrace(contour, nom);
  const anneau = [...c, c[0]].map(([lat, lon]) => [lon, lat]);
  for (const v of villes) if (dansAnneau(v.lat, v.lon, anneau)) refuser(`${v.nom} est au fond du ${nom}`);
  return { nom, rang: +rang, contour: c };
});

const axes = nature.axes.map(([nom, genre, trace]) => {
  const t = lireTrace(trace, nom);
  for (const p of jalons(t, 25)) {
    const terre = aTerre(p);
    const d = auContour(p, pays);
    // Le canal de Suez, celui de Panama et les détroits se franchissent ; Seikan et l’Öresund aussi.
    const canal = km(p, [30.6, 32.4]) < 120 || km(p, [9.2, -79.7]) < 60;
    if (genre === "mer" ? terre && !canal && d > 25 : !terre && d > 35) refuser(`${nom} : ${genre === "mer" ? "sur terre" : "en mer"} à ${p.map((x) => x.toFixed(1)).join(" ")} (${Math.round(d)} km de la côte)`);
  }
  return { nom, genre, trace: t };
});

const mers = nature.mers.map(([nom, rang, p]) => {
  const q = lirePoint(p, nom);
  if (aTerre(q)) refuser(`${nom} : son nom tombe sur terre`);
  return { nom, rang: +rang, p: q };
});

// Semis du relief : des points de plus en plus serrés, chacun à son niveau de zoom. Les premiers restent en place quand les suivants
// arrivent, donc rien ne saute en zoomant.
const ESPACES = { montagnes: [760, 380, 190, 95, 55], deserts: [900, 450, 225, 120], forets: [760, 380, 190, 110] };
const semer = (genre, candidats) => {
  const pris = [];
  ESPACES[genre].forEach((espace, niveau) => {
    for (const c of candidats) {
      if (c.pris) continue;
      const [lat, lon] = c.p;
      if (pris.some((q) => Math.abs(q.p[0] - lat) * 111 < espace && (Math.abs(q.p[1] - lon) * 111 * Math.cos(lat * rad) < espace) && km(q.p, c.p) < espace)) continue;
      c.pris = true;
      pris.push({ ...c, niveau });
    }
  });
  return pris;
};
const lacA = ([lat, lon]) => lacs.some((l) => dansAnneau(lat, lon, [...l.contour, l.contour[0]].map(([a, b]) => [b, a])));
const semis = { montagnes: [], deserts: [], forets: [] };
{
  const candidats = nature.montagnes.flatMap(([nom, demi, haut, crete]) => {
    const t = lireTrace(crete, nom || "crête sans nom");
    // Trois passes : la crête d’abord, puis les flancs, au hasard.
    return [0, 0.55, 1].flatMap((part, passe) => jalons(t, passe === 0 ? 12 : 20).map(([lat, lon]) => {
      const cote = (hasard() * 2 - 1) * part * +demi;
      const angle = hasard() * Math.PI;
      return { p: [lat + (cote * Math.sin(angle)) / 111, lon + (cote * Math.cos(angle)) / (111 * Math.cos(lat * rad))], taille: Math.max(1, +haut - (passe === 2 ? 1 : 0)) };
    }));
  }).filter((c) => aTerre(c.p) && !lacA(c.p) && auContour(c.p, pays) > 12);
  semis.montagnes = semer("montagnes", candidats);
  for (const [nom, , , crete] of nature.montagnes) for (const p of jalons(lireTrace(crete, nom), 60)) if (!aTerre(p) && auContour(p, pays) > 15) refuser(`${nom || "crête sans nom"} : en mer à ${p.map((x) => x.toFixed(1)).join(" ")}`);
}
const zones = {};
for (const genre of ["deserts", "forets"]) {
  zones[genre] = nature[genre].map(([nom, contour]) => ({ nom, contour: lireTrace(contour, nom) }));
  const candidats = zones[genre].flatMap(({ contour }) => {
    const anneau = [...contour, contour[0]].map(([lat, lon]) => [lon, lat]);
    const lats = contour.map((p) => p[0]);
    const lons = contour.map((p) => p[1]);
    const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
    return Array.from({ length: Math.ceil(((b - a) * (d - c)) * 6) }, () => ({ p: [a + hasard() * (b - a), c + hasard() * (d - c)], taille: 1 })).filter((x) => dansAnneau(x.p[0], x.p[1], anneau));
  }).filter((c) => aTerre(c.p) && !lacA(c.p) && !semis.montagnes.some((m) => m.niveau < 3 && km(m.p, c.p) < 90));
  semis[genre] = semer(genre, candidats);
}

// ---------- Où écrire le nom de chaque pays ----------

// Le point du plus grand morceau où un mot couché tient le plus au large : place à gauche et à droite, et un peu en hauteur.
const ancres = {};
const dessiner = geoPath(projection).digits(2);
for (const p of pays) {
  if (!p.iso) continue;
  // Les contours tels que la carte les dessine, coupés au 180e méridien. Un trou suit le morceau qui le contient.
  const anneaux = (dessiner(p.forme) ?? "").split("M").filter(Boolean).map((t) => t.replace("Z", "").split("L").map((q) => q.split(",").map(Number)));
  const morceaux = [];
  for (const a of anneaux) {
    const hote = morceaux.find(([dehors]) => dansAnneau(a[0][1], a[0][0], dehors));
    if (hote) hote.push(a);
    else morceaux.push([a]);
  }
  const aire = (a) => Math.abs(a.reduce((s, q, i) => { const r = a[(i + 1) % a.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2);
  const aires = morceaux.map((m) => aire(m[0]) - m.slice(1).reduce((s, t) => s + aire(t), 0));
  const grand = morceaux[aires.indexOf(Math.max(...aires))];
  const xs = grand[0].map((q) => q[0]);
  const ys = grand[0].map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  /** Coupes du morceau par une droite (axe 0 : verticale en x, axe 1 : horizontale en y), triées. */
  const coupes = (axe, v) => grand.flatMap((a) => a.flatMap((q, i) => {
    const r = a[(i + 1) % a.length];
    return q[axe] > v !== r[axe] > v ? [q[1 - axe] + ((r[1 - axe] - q[1 - axe]) * (v - q[axe])) / (r[axe] - q[axe])] : [];
  })).sort((a, b) => a - b);
  const marge = (liste, v) => {
    const i = liste.findIndex((c) => c > v);
    return i > 0 && i % 2 === 1 ? Math.min(v - liste[i - 1], liste[i] - v) : 0;
  };
  let mieux = { note: 0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, l: x1 - x0, h: y1 - y0 };
  const N = 40;
  for (let j = 1; j < N; j++) {
    const y = y0 + ((y1 - y0) * j) / N;
    const horizontales = coupes(1, y);
    for (let i = 1; i < N; i++) {
      const x = x0 + ((x1 - x0) * i) / N;
      const l = marge(horizontales, x);
      if (l === 0 || l <= mieux.note) continue;
      const h = marge(coupes(0, x), y);
      const note = Math.min(l, h * 2.5);
      if (note > mieux.note) mieux = { note, x, y, l: 2 * l, h: 2 * h };
    }
  }
  const surface = +aires.reduce((s, a) => s + a, 0).toFixed(1);
  if (ancres[p.cle]?.[5] > surface) continue; // l’Australie, pas ses îlots
  ancres[p.cle] = [p.iso, +mieux.x.toFixed(2), +mieux.y.toFixed(2), +mieux.l.toFixed(2), +mieux.h.toFixed(2), surface];
}

// ---------- Verdict et écriture ----------

console.log(`${villes.length} villes de ${new Set(villes.map((v) => v.iso)).size} pays et territoires, dont ${villes.filter((v) => v.capitale).length} capitales ; ${comparees} positions comparées à une autre source.`);
console.log(`${fleuves.length} fleuves, ${lacs.length} lacs, ${axes.length} axes, ${mers.length} noms de mers, ${Object.keys(ancres).length} pays nommés.`);
console.log(`Relief : ${Object.entries(semis).map(([g, l]) => `${l.length} ${g}`).join(", ")}.`);
if (erreurs.length > 0) {
  console.error(`\n${erreurs.length} refus :\n- ${erreurs.join("\n- ")}`);
  process.exit(1);
}
if (CONTROLE) process.exit(0);

const court = (t) => t.map((p) => p.map((x) => +x.toFixed(2)));
const points = (l) => l.flatMap((c) => projeter(c.p).map((x) => Math.round(x * 10)));
const parNiveau = (genre, taille) => ESPACES[genre].map((_, n) => points(semis[genre].filter((c) => c.niveau === n && c.taille === taille)));
const fichiers = {
  "villes.json": Object.fromEntries([...new Set(villes.map((v) => v.iso))].map((iso) => [iso, villes.filter((v) => v.iso === iso).map((v) => [v.nom, v.lat, v.lon, v.rang, v.capitale ? 1 : 0])])),
  "nature.json": {
    pays: ancres,
    semis: { montagnes: [1, 2, 3].map((t) => parNiveau("montagnes", t)), deserts: parNiveau("deserts", 1), forets: parNiveau("forets", 1) },
    deserts: zones.deserts.map((z) => [z.nom, court(z.contour)]),
    forets: zones.forets.map((z) => [z.nom, court(z.contour)]),
    montagnes: nature.montagnes.filter(([nom]) => nom).map(([nom, , haut, crete]) => { const t = jalons(lireTrace(crete, nom), 20); return [nom, +haut, ...court([t[Math.floor(t.length / 2)]])]; }),
    fleuves: fleuves.map((f) => [f.nom, f.rang, court(f.trace)]),
    lacs: lacs.map((l) => [l.nom, l.rang, court(l.contour)]),
    axes: axes.map((a) => [a.nom, a.genre, court(a.trace)]),
    mers: mers.map((m) => [m.nom, m.rang, m.p]),
  },
};
mkdirSync(SORTIE, { recursive: true });
let total = gzipSync(readFileSync(exiger.resolve("world-atlas/countries-50m.json"))).length + gzipSync(readFileSync(exiger.resolve("world-atlas/countries-110m.json"))).length;
for (const [nom, contenu] of Object.entries(fichiers)) {
  const texte = JSON.stringify(contenu) + "\n";
  writeFileSync(join(SORTIE, nom), texte);
  const gz = gzipSync(texte).length;
  total += gz;
  console.log(`${nom} : ${(texte.length / 1024).toFixed(0)} Ko, ${(gz / 1024).toFixed(0)} Ko compressé`);
}
console.log(`Toute la carte, contours compris : ${(total / 1024).toFixed(0)} Ko compressés (350 au plus).`);
if (total > 350 * 1024) process.exit(1);
