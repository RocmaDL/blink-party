// Équilibre du jeu : 200 parties entières sur le vrai moteur, jouées par les faux téléphones du simulateur (paris compris).
//
//   npx tsx outils/simulateur/src/equilibre.ts                                   200 parties de 60 min, à 3, 4, 5, 6 et 8 joueurs
//   npx tsx outils/simulateur/src/equilibre.ts --parties 50 --joueurs 4,8 --duree 90
//   npx tsx outils/simulateur/src/equilibre.ts --plateau port-brume              sans l’option : les 78 cases d’avant
//   npx tsx outils/simulateur/src/equilibre.ts --json /tmp/equilibre.json        garde aussi le résumé de chaque partie
//
// Un faux joueur choisit presque au hasard et répond en 1,5 à 6 s : les durées sont celles d’une table rapide, qui regarde tous
// les films et joue tous les entraînements. `apps/server/outils/equilibre.ts` mesure le plateau seul, joué par les bots du jeu.
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DUREES_MINUTES, JOUEURS_MAX, JOUEURS_MIN, PLATEAUX_PROPOSES, type DureeMinutes } from "@blink/shared";
import type { Resume } from "./controle.js";
import { jouerPartieRapide } from "./partie-rapide.js";

interface Consigne {
  graine: number;
  joueurs: number;
  duree: DureeMinutes;
  plateau: (typeof PLATEAUX_PROPOSES)[number] | null;
}

function lireOptions(args: string[]) {
  const valeur = (nom: string, defaut: string): string => {
    const i = args.indexOf(nom);
    if (i < 0) return defaut;
    const v = args[i + 1];
    if (!v || v.startsWith("--")) throw new Error(`Valeur manquante pour ${nom}`);
    return v;
  };
  const connues = ["--parties", "--joueurs", "--duree", "--graine", "--processus", "--json", "--plateau"];
  const inconnue = args.find((a) => a.startsWith("--") && !connues.includes(a));
  if (inconnue) throw new Error(`Option inconnue : ${inconnue}. Options : ${connues.join(", ")}.`);
  const joueurs = valeur("--joueurs", "3,4,5,6,8").split(",").map(Number);
  if (joueurs.some((n) => !Number.isInteger(n) || n < JOUEURS_MIN || n > JOUEURS_MAX)) throw new Error(`--joueurs : de ${JOUEURS_MIN} à ${JOUEURS_MAX}, séparés par des virgules.`);
  const duree = DUREES_MINUTES.find((d) => String(d) === valeur("--duree", "60"));
  if (!duree) throw new Error(`--duree : ${DUREES_MINUTES.join(", ")} minutes.`);
  const nom = valeur("--plateau", "");
  const plateau = PLATEAUX_PROPOSES.find((p) => p === nom) ?? null;
  if (nom && !plateau) throw new Error(`--plateau : ${PLATEAUX_PROPOSES.join(" ou ")}.`);
  return {
    parties: Number(valeur("--parties", "200")),
    joueurs,
    duree,
    plateau,
    graine: Number(valeur("--graine", "1")),
    processus: Number(valeur("--processus", "2")),
    json: valeur("--json", ""),
  };
}

// ---------- Calculs ----------

const somme = (l: number[]): number => l.reduce((a, b) => a + b, 0);
const moyenne = (l: number[]): number => (l.length === 0 ? 0 : somme(l) / l.length);
const un = (n: number): string => n.toFixed(1).replace(".", ",");
const pourcent = (n: number, sur: number): string => (sur === 0 ? "–" : `${un((100 * n) / sur)} %`);
const minutes = (ms: number): string => `${un(ms / 60_000)} min`;
const secondes = (ms: number): string => `${Math.round(ms / 1000)} s`;

function tableau(titre: string, lignes: string[][]): void {
  const largeurs = (lignes[0] ?? []).map((_, c) => Math.max(...lignes.map((l) => (l[c] ?? "").length)));
  console.log(`\n${titre}`);
  for (const l of lignes) console.log(`  ${l.map((x, c) => (c === 0 ? x.padEnd(largeurs[c] ?? 0) : x.padStart(largeurs[c] ?? 0))).join("  ")}`);
}

function afficher(parties: Resume[]): void {
  const parNombre = [...new Set(parties.map((p) => p.joueurs.length))].sort((a, b) => a - b);
  const groupe = (n: number): Resume[] => parties.filter((p) => p.joueurs.length === n);
  const joueurs = parties.flatMap((p) => p.joueurs);

  tableau("Durée, par nombre de joueurs", [
    ["joueurs", "parties", "tours", "moyenne", "mini", "maxi", "tour de table", "tour de joueur"],
    ...parNombre.map((n) => {
      const g = groupe(n);
      const d = g.map((p) => p.dureeMs);
      return [String(n), String(g.length), un(moyenne(g.map((p) => p.toursTotal))), minutes(moyenne(d)), minutes(Math.min(...d)), minutes(Math.max(...d)), secondes(moyenne(g.flatMap((p) => p.toursDeTableMs))), secondes(moyenne(g.flatMap((p) => p.toursDeJoueurMs)))];
    }),
  ]);

  const phases = [...new Set(parties.flatMap((p) => Object.keys(p.phases)))];
  tableau("Où passe le temps, par partie", [
    ["phase", ...parNombre.map((n) => `${n} j.`)],
    ...phases.map((ph) => [ph, ...parNombre.map((n) => minutes(moyenne(groupe(n).map((p) => p.phases[ph] ?? 0))))]),
  ]);

  const jeux = parties.flatMap((p) => p.miniJeux.map((m) => ({ ...m, n: p.joueurs.length })));
  tableau("Mini-jeux, durée moyenne (première fois : film et entraînement compris)", [
    ["jeu", "parties", "film", "entraînement", "jeu", "jeu, mini", "jeu, maxi", "résultats"],
    ...[...new Set(jeux.map((m) => m.id))].sort().map((id) => {
      const l = jeux.filter((m) => m.id === id);
      const premiers = l.filter((m) => !m.dejaJoue);
      const t = l.map((m) => m.jeuMs);
      return [id, String(l.length), secondes(moyenne(premiers.map((m) => m.introMs))), secondes(moyenne(premiers.map((m) => m.entrainementMs))), secondes(moyenne(t)), secondes(Math.min(...t)), secondes(Math.max(...t)), secondes(moyenne(l.map((m) => m.resultatsMs)))];
    }),
  ]);

  tableau("Gagnant selon l’ordre de passage (part des victoires ; entre parenthèses, la part attendue)", [
    ["place dans l’ordre", ...parNombre.map((n) => `${n} j. (${pourcent(1, n)})`)],
    ...Array.from({ length: Math.max(...parNombre) }, (_, i) => [
      String(i + 1),
      ...parNombre.map((n) => (i < n ? pourcent(groupe(n).filter((p) => p.joueurs.some((j) => j.rang === 1 && j.passage === i + 1)).length, groupe(n).length) : "")),
    ]),
  ]);

  tableau("Blinks par joueur et par partie", [
    ["", ...parNombre.map((n) => `${n} j.`)],
    ...(["blinks", "achetes", "voles", "perdus", "offerts", "filants"] as const).map((cle) => [
      { blinks: "à la fin", achetes: "achetés", voles: "volés", perdus: "perdus", offerts: "offerts (Chaos)", filants: "filants" }[cle],
      ...parNombre.map((n) => un(moyenne(groupe(n).flatMap((p) => p.joueurs.map((j) => j[cle]))))),
    ]),
    ["le gagnant", ...parNombre.map((n) => un(moyenne(groupe(n).flatMap((p) => p.joueurs.filter((j) => j.rang === 1).map((j) => j.blinks)))))],
    ["le dernier", ...parNombre.map((n) => un(moyenne(groupe(n).flatMap((p) => p.joueurs.filter((j) => j.rang === n).map((j) => j.blinks)))))],
    ["pièces à la fin", ...parNombre.map((n) => un(moyenne(groupe(n).flatMap((p) => p.joueurs.map((j) => j.pieces)))))],
    ["gagnant changé par les filants", ...parNombre.map((n) => pourcent(groupe(n).filter(filantsDecident).length, groupe(n).length))],
  ]);

  const causes = [...new Set(joueurs.flatMap((j) => Object.keys(j.sources)))];
  const gain = (c: string): number => somme(joueurs.map((j) => j.sources[c]?.gagne ?? 0));
  const perte = (c: string): number => somme(joueurs.map((j) => j.sources[c]?.perdu ?? 0));
  const totalGagne = somme(causes.map(gain));
  const totalPerdu = somme(causes.map(perte));
  tableau("Pièces par joueur et par partie, selon la cause", [
    ["cause", "gagné", "part", "perdu ou payé", "part", "bilan"],
    ...causes
      .sort((a, b) => gain(b) + perte(b) - gain(a) - perte(a))
      .map((c) => [c, un(gain(c) / joueurs.length), pourcent(gain(c), totalGagne), un(perte(c) / joueurs.length), pourcent(perte(c), totalPerdu), un((gain(c) - perte(c)) / joueurs.length)]),
    ["total", un(totalGagne / joueurs.length), "", un(totalPerdu / joueurs.length), "", un((totalGagne - totalPerdu) / joueurs.length)],
  ]);

  tableau("Paris", [
    ["", "par partie", "gagnés", "rendus", "bilan par pari"],
    ...(["simples", "avance", "combines"] as const).map((cle) => {
      const total = (c: "nombre" | "gagnes" | "rendus" | "net"): number => somme(parties.map((p) => p.paris[cle][c]));
      return [{ simples: "sur le dé en cours", avance: "d’avance, simples", combines: "d’avance, combinés" }[cle], un(total("nombre") / parties.length), pourcent(total("gagnes"), total("nombre")), pourcent(total("rendus"), total("nombre")), `${un(total("net") / Math.max(1, total("nombre")))} p`];
    }),
  ]);

  const chaos = somme(parties.map((p) => p.chaos.total));
  const compter = (lire: (p: Resume) => Record<string, number>): [string, number][] => {
    const t: Record<string, number> = {};
    for (const p of parties) for (const [k, v] of Object.entries(lire(p))) t[k] = (t[k] ?? 0) + v;
    return Object.entries(t).sort((a, b) => b[1] - a[1]);
  };
  tableau(`Chaos : ${un(chaos / parties.length)} par partie, ${pourcent(somme(parties.map((p) => p.chaos.mauvais)), chaos)} de mauvais`, compter((p) => p.chaos.parEvenement).map(([k, v]) => [k, pourcent(v, chaos)]));
  tableau(`Astuces : ${un(moyenne(parties.map((p) => p.astuces.total)))} par partie`, compter((p) => p.astuces.parNotion).map(([k, v]) => [k, un(v / parties.length)]));
  tableau("Rencontres, par partie", compter((p) => p.evenements).map(([k, v]) => [k, un(v / parties.length)]));

  const anomalies = new Map<string, string[]>();
  for (const p of parties) for (const a of p.anomalies) anomalies.set(a.type, [...(anomalies.get(a.type) ?? []), `${a.a}, ${a.detail}`]);
  console.log(`\nAnomalies : ${somme([...anomalies.values()].map((l) => l.length))} dans ${parties.filter((p) => p.anomalies.length > 0).length} parties sur ${parties.length}`);
  for (const [type, l] of anomalies) console.log(`  ${type} (${l.length}) : ${l.slice(0, 3).join(" ; ")}`);
}

/** Vrai si le premier n’est plus le même une fois les Blinks filants donnés. */
function filantsDecident(p: Resume): boolean {
  const avant = [...p.joueurs].sort((a, b) => b.blinks - b.filants - (a.blinks - a.filants) || b.pieces - a.pieces);
  return avant[0]?.rang !== 1;
}

// ---------- Lancement ----------

function repartir(consignes: Consigne[], processus: number): Promise<{ consigne: Consigne; resume: Resume }[]> {
  const faits: { consigne: Consigne; resume: Resume }[] = [];
  const file = [...consignes];
  const travailler = () =>
    new Promise<void>((resolve, reject) => {
      const enfant = fork(fileURLToPath(import.meta.url), ["--enfant"]);
      const suivante = (): void => {
        const c = file.shift();
        if (c) enfant.send(c);
        else enfant.disconnect();
      };
      enfant.on("message", (m) => {
        faits.push(m as { consigne: Consigne; resume: Resume });
        if (faits.length % 20 === 0) console.error(`${faits.length} parties sur ${consignes.length}`);
        suivante();
      });
      enfant.on("error", reject);
      enfant.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`une partie a arrêté le processus (code ${code})`))));
      suivante();
    });
  return Promise.all(Array.from({ length: processus }, travailler)).then(() => faits.sort((a, b) => a.consigne.graine - b.consigne.graine));
}

if (process.argv.includes("--enfant")) {
  process.on("message", (m) => {
    const consigne = m as Consigne;
    const resume = jouerPartieRapide({ graine: consigne.graine, joueurs: consigne.joueurs, dureeMinutes: consigne.duree, ...(consigne.plateau ? { plateau: consigne.plateau } : {}) });
    process.send?.({ consigne, resume });
  });
} else {
  const o = lireOptions(process.argv.slice(2));
  const consignes = Array.from({ length: o.parties }, (_, i): Consigne => ({ graine: o.graine + i, joueurs: o.joueurs[i % o.joueurs.length] ?? 4, duree: o.duree, plateau: o.plateau }));
  const faits = await repartir(consignes, o.processus);
  afficher(faits.map((f) => f.resume));
  if (o.json) writeFileSync(o.json, JSON.stringify(faits));
}
