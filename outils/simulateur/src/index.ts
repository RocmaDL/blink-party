// Faux téléphones (et fausse télé) dans une partie, par le réseau, comme de vrais appareils. Tout ce que reçoivent les clients
// passe par le contrôle (controle.ts) : chaque anomalie est écrite avec l’heure et l’état, et le résumé sort à la fin.
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { setTimeout as attendre } from "node:timers/promises";
import { parseArgs } from "node:util";
import { Client, type Room } from "@colyseus/sdk";
import { ALPHABET_CODE, ASTRES, DUREES_MINUTES, PLATEAUX_PROPOSES, type ChoixPlateau, type EtatPrive, type EtatPublic, type Evenement } from "@blink/shared";
import { Alea } from "../../../apps/server/src/moteur/alea.js";
import { Controle, type Resume } from "./controle.js";
import { FausseTele, MODES_TELE, type ModeTele } from "./tele.js";
import { FauxTelephone, type Caractere, type Liaison } from "./telephone.js";

const PSEUDOS = ["Zigzagueur", "Biscotte", "Patapouf", "Cosmonaute", "Cornichon", "Poulpito", "Chaussette", "Pistache", "Turlututu", "Macaron"];
const PORT_ESSAI = 2777;

const CHOIX_PLATEAU: readonly ChoixPlateau[] = [...PLATEAUX_PROPOSES, "hasard"];

const AIDE = `Usage : npx tsx outils/simulateur/src/index.ts (--code K7PX | --creer | --essai) [options]

Où jouer
  --code K7PX            rejoint une partie ouverte
  --creer                crée la partie (une fausse télé l’ouvre)
  --essai                démarre son propre serveur (port ${PORT_ESSAI}, en mémoire), crée la partie, la lance, puis arrête tout
  --serveur ws://…       adresse du serveur (défaut ws://localhost:2567)
  --acceleration 10      avec --essai : le temps passe dix fois plus vite

Qui joue
  --joueurs 3            faux téléphones
  --bots 0               bots du serveur, ajoutés par le Capitaine
  --lancer               le premier joueur lance la partie, s’il est Capitaine
  --duree 60             ${DUREES_MINUTES.join(", ")} minutes
  --plateau potager      ${CHOIX_PLATEAU.join(", ")}
  --delai 2500           temps de réponse moyen (ms)

Comment
  --film voir            voir, passer ou mixte (chacun vote une fois sur deux) : films de présentation
  --entrainement jouer   jouer, passer ou mixte : manche d’entraînement
  --sans-paris           personne ne parie
  --tele sans-plateau    ${MODES_TELE.join(", ")} (avec --creer ou --essai)
  --couper 2             le joueur 2 perd sa connexion de temps en temps, et revient
  --dormir 3             le joueur 3 s’endort 40 s de temps en temps ; le Capitaine passe pour lui

Résultat
  --resume fichier.json  écrit le résumé (durées, pièces, Blinks, Chaos, paris, anomalies)
  --graine 1             hasard des faux joueurs`;

const COUPURE_TOUTES_LES_MS = 6 * 60_000;
const SOMMEIL_TOUS_LES_MS = 5 * 60_000;
const SOMMEIL_MS = 40_000;

function lireOptions(args: string[]) {
  const { values: v } = parseArgs({
    args,
    options: {
      code: { type: "string" },
      creer: { type: "boolean", default: false },
      essai: { type: "boolean", default: false },
      serveur: { type: "string", default: "ws://localhost:2567" },
      acceleration: { type: "string", default: "1" },
      joueurs: { type: "string", default: "3" },
      bots: { type: "string", default: "0" },
      lancer: { type: "boolean", default: false },
      duree: { type: "string", default: "60" },
      plateau: { type: "string", default: "potager" },
      delai: { type: "string", default: "2500" },
      film: { type: "string", default: "voir" },
      entrainement: { type: "string", default: "jouer" },
      "sans-paris": { type: "boolean", default: false },
      tele: { type: "string", default: "sans-plateau" },
      couper: { type: "string" },
      dormir: { type: "string" },
      resume: { type: "string" },
      graine: { type: "string", default: "1" },
      aide: { type: "boolean", default: false },
    },
  });
  if (v.aide) {
    console.log(AIDE);
    process.exit(0);
  }
  const nombre = (nom: string, valeur: string, min: number, max: number): number => {
    const n = Number(valeur);
    if (!Number.isFinite(n) || n < min || n > max) throw new Error(`--${nom} : un nombre de ${min} à ${max}.`);
    return n;
  };
  const parmi = <T extends string>(nom: string, valeur: string, permis: readonly T[]): T => {
    const t = permis.find((x) => x === valeur);
    if (!t) throw new Error(`--${nom} : ${permis.join(", ")}.`);
    return t;
  };
  const code = v.code?.toUpperCase();
  if ([v.creer, v.essai, code !== undefined].filter(Boolean).length !== 1) throw new Error("Choisis --code, --creer ou --essai.");
  if (code !== undefined && (code.length !== 4 || [...code].some((l) => !ALPHABET_CODE.includes(l)))) throw new Error("Le code a 4 caractères de l’alphabet des parties.");
  const joueurs = nombre("joueurs", v.joueurs, 1, ASTRES.length);
  const bots = nombre("bots", v.bots, 0, ASTRES.length - joueurs);
  const delai = nombre("delai", v.delai, 0, 60_000);
  const acceleration = nombre("acceleration", v.acceleration, 1, 60);
  if (acceleration > 1 && !v.essai) throw new Error("--acceleration ne marche qu’avec --essai.");
  if (!/^wss?:\/\//.test(v.serveur)) throw new Error("--serveur : une adresse ws:// ou wss://.");
  const duree = DUREES_MINUTES.find((d) => String(d) === v.duree);
  if (!duree) throw new Error(`--duree : ${DUREES_MINUTES.join(", ")} minutes.`);
  const caractere: Caractere = {
    delaiMin: delai * 0.5,
    delaiMax: delai * 1.5,
    film: parmi("film", v.film, ["voir", "passer", "mixte"]),
    entrainement: parmi("entrainement", v.entrainement, ["jouer", "passer", "mixte"]),
    paris: !v["sans-paris"],
  };
  return {
    code: code ?? null,
    essai: v.essai,
    serveur: v.essai ? `ws://localhost:${PORT_ESSAI}` : v.serveur,
    acceleration,
    joueurs,
    bots,
    lancer: v.lancer || v.essai,
    duree,
    plateau: parmi("plateau", v.plateau, CHOIX_PLATEAU),
    caractere,
    tele: parmi("tele", v.tele, MODES_TELE) as ModeTele,
    couper: v.couper === undefined ? null : nombre("couper", v.couper, 1, joueurs),
    dormir: v.dormir === undefined ? null : nombre("dormir", v.dormir, 1, joueurs),
    resume: v.resume ?? null,
    graine: nombre("graine", v.graine, 0, 2 ** 31 - 1),
  };
}

type Options = ReturnType<typeof lireOptions>;

/** L’heure du serveur, vue d’ici : recalée à chaque état reçu. `facteur` : temps accéléré du serveur d’essai. */
class Montre {
  private ecart = 0;
  constructor(readonly facteur: number) {}
  recaler(serveur: number): void {
    this.ecart = serveur - Date.now() * this.facteur;
  }
  maintenant(): number {
    return Date.now() * this.facteur + this.ecart;
  }
  apres(ms: number, rappel: () => void): { annuler(): void } {
    const id = setTimeout(rappel, Math.max(0, ms) / this.facteur);
    return { annuler: () => clearTimeout(id) };
  }
}

/** Son propre serveur : en mémoire, sur un port à part. Les vraies parties (2567, 2568, 2667) ne sont jamais touchées. */
async function demarrerEssai(facteur: number): Promise<{ arreter(): Promise<void> }> {
  const [{ NOM_SALLE }, { PersistanceMemoire }, { creerClasseSalle }, { demarrerServeur }] = await Promise.all([
    import("@blink/shared"),
    import("../../../apps/server/src/persistance/memoire.js"),
    import("../../../apps/server/src/salle/PartieRoom.js"),
    import("../../../apps/server/src/serveur.js"),
  ]);
  const depart = Date.now();
  const horloge = {
    maintenant: () => depart + (Date.now() - depart) * facteur,
    apres: (ms: number, rappel: () => void) => {
      const id = setTimeout(rappel, Math.max(0, ms) / facteur);
      return { annuler: () => clearTimeout(id) };
    },
  };
  const persistance = new PersistanceMemoire();
  const jeu = await demarrerServeur({ port: PORT_ESSAI, hote: "127.0.0.1", persistance, horloge, arretPropre: false });
  // Le débit permis par client suit l’accélération, sinon un mini-jeu rapide ferait couper le téléphone.
  jeu.server.define(NOM_SALLE, creerClasseSalle({ persistance, horloge, maxMessagesParSeconde: 30 * facteur }));
  return jeu;
}

async function jouer(o: Options): Promise<Resume> {
  const client = new Client(o.serveur);
  const montre = new Montre(o.acceleration);
  const alea = new Alea(o.graine);
  const controle = new Controle({
    reseau: true,
    teleRapide: o.tele === "rapide" && o.code === null,
    surAnomalie: (a) => console.log(`[ANOMALIE ${a.a}] ${a.type} : ${a.detail} ${JSON.stringify(a.etat)}`),
  });
  let phase = "";
  const recevoirEtat = (e: EtatPublic): void => {
    montre.recaler(e.maintenantServeur);
    controle.recevoirEtat(e, montre.maintenant());
    const ici = `${e.phase}${e.miniJeu && e.sousPhase ? ` ${e.miniJeu.id} ${e.sousPhase}` : ""}`;
    if (ici === phase) return;
    phase = ici;
    console.log(`[tour ${e.tour}] ${ici}`);
  };
  const recevoirEvenements = (l: Evenement[]): void => controle.recevoirEvenements(l, montre.maintenant());
  const liaison = (salle: () => Room | null): Liaison => ({
    envoyer: (type, message) => salle()?.send(type, message),
    maintenant: () => montre.maintenant(),
    apres: (ms, rappel) => montre.apres(ms, rappel),
  });

  // La télé d’abord : c’est elle qui ouvre la partie.
  let salleTele: Room | null = null;
  let code = o.code;
  if (code === null) {
    const salle = await client.create("partie", { role: "tele" });
    const tele = o.tele === "absente" ? null : new FausseTele(liaison(() => salle), o.tele);
    salle.onMessage("etat", (e: EtatPublic) => {
      recevoirEtat(e);
      tele?.recevoirEtat(e);
    });
    salle.onMessage("evenements", (l: Evenement[]) => {
      recevoirEvenements(l);
      tele?.recevoirEvenements(l);
    });
    salle.onMessage("miniJeu:vue", () => controle.activiteMiniJeu(montre.maintenant()));
    salle.onMessage("erreur", (e: { code: string; message: string }) => controle.anomalie("refus", `télé : ${e.code}, « ${e.message} »`));
    salle.onMessage("*", () => undefined);
    tele?.arriver();
    code = salle.roomId;
    salleTele = salle;
    console.log(`Partie ${code} ouverte sur ${o.serveur}`);
  }
  const partie = code;

  const reserves = new Set<string>();
  const telephones: FauxTelephone[] = [];
  const salles: (Room | null)[] = [];
  let fini = false;

  /** Prend ou reprend la place du joueur `n`, avec le même appareil. */
  const connecter = async (n: number, appareilId: string, tel: FauxTelephone): Promise<void> => {
    const salle = await client.joinById(partie, { role: "joueur", appareilId });
    // Le retour après une coupure se fait ici, par l’identifiant de l’appareil, et pas par la reconnexion du SDK.
    salle.reconnection.enabled = false;
    salles[n] = salle;
    tel.rebrancher();
    const vivant = (): boolean => salles[n] === salle;
    salle.onMessage("etat", (e: EtatPublic) => {
      if (!vivant()) return;
      recevoirEtat(e);
      tel.recevoirEtat(e);
    });
    salle.onMessage("prive", (p: EtatPrive) => {
      if (!vivant()) return;
      controle.recevoirPrive(p, montre.maintenant());
      tel.recevoirPrive(p);
      if (p.actionAttendue?.type === "profil" && tel.dernierEnvoi === null) tel.choisirProfil(PSEUDOS[n] ?? `Joueur ${n + 1}`, reserves);
    });
    salle.onMessage("miniJeu:vue", (v: { miniJeuId: string; vue: unknown }) => {
      if (!vivant()) return;
      controle.activiteMiniJeu(montre.maintenant());
      tel.recevoirVue(v);
    });
    salle.onMessage("evenements", recevoirEvenements);
    salle.onMessage("erreur", (e: { code: string; message: string }) => controle.recevoirErreur(tel.prive?.joueurId ?? `joueur ${n + 1}`, e, tel.dernierEnvoi, montre.maintenant()));
    salle.onMessage("*", () => undefined);
    salle.onLeave((codeFermeture, raison) => {
      if (fini || !vivant()) return;
      controle.anomalie("deconnexion", `joueur ${n + 1} : code ${codeFermeture}${raison ? `, ${raison}` : ""}`);
      tel.couper();
      salles[n] = null;
      void revenir(n, appareilId, tel);
    });
  };
  /** Nouvel essai toutes les 2 s, pendant une minute. */
  const revenir = async (n: number, appareilId: string, tel: FauxTelephone): Promise<void> => {
    for (let essai = 0; essai < 30 && !fini; essai++) {
      await attendre(2000 / o.acceleration);
      try {
        return await connecter(n, appareilId, tel);
      } catch (e) {
        if (essai === 29) controle.anomalie("retour_impossible", `joueur ${n + 1} : ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  };

  const appareils = Array.from({ length: o.joueurs }, () => randomUUID());
  for (const [n, appareilId] of appareils.entries()) {
    const tel = new FauxTelephone(liaison(() => salles[n] ?? null), new Alea(alea.entier(0, 2 ** 31 - 1)), o.caractere, controle);
    telephones.push(tel);
    await connecter(n, appareilId, tel);
  }

  const arreter = async (): Promise<void> => {
    fini = true;
    await Promise.allSettled([...salles, salleTele].map((s) => s?.leave()));
  };
  process.once("SIGINT", () => void arreter().then(() => process.exit(130)));

  if (o.lancer) {
    const capitaine = telephones.findIndex((t) => t.prive?.estCapitaine);
    if (capitaine < 0) throw new Error("Aucun faux joueur n’est Capitaine : la partie est à lancer depuis le vrai téléphone.");
    const salle = salles[capitaine];
    // Tout le monde a son profil avant le départ.
    for (let i = 0; i < 100 && telephones.some((t) => t.prive?.actionAttendue?.type === "profil"); i++) await attendre(100);
    for (let i = 0; i < o.bots; i++) salle?.send("bot:ajouter", {});
    salle?.send("reglages", { dureeMinutes: o.duree, plateau: o.plateau });
    salle?.send("lancer", {});
  }

  // Coupures et siestes, de temps en temps.
  let prochaineCoupure = COUPURE_TOUTES_LES_MS / 3;
  let prochaineSieste = SOMMEIL_TOUS_LES_MS / 3;
  let debut: number | null = null;
  while (!controle.finie) {
    await attendre(Math.max(20, 1000 / o.acceleration));
    controle.battement(montre.maintenant());
    if (!controle.etat || controle.etat.phase === "lobby") continue;
    debut ??= montre.maintenant();
    const ecoule = montre.maintenant() - debut;
    if (o.dormir !== null && ecoule > prochaineSieste) {
      prochaineSieste += SOMMEIL_TOUS_LES_MS;
      telephones[o.dormir - 1]?.sEndormir(SOMMEIL_MS);
      console.log(`joueur ${o.dormir} s’endort à sa prochaine décision`);
    }
    if (o.couper !== null && ecoule > prochaineCoupure && salles[o.couper - 1]) {
      prochaineCoupure += COUPURE_TOUTES_LES_MS;
      const n = o.couper - 1;
      const salle = salles[n];
      salles[n] = null; // la fermeture est voulue : ce n’est pas une anomalie
      telephones[n]?.couper();
      await salle?.leave(false);
      console.log(`joueur ${o.couper} perd sa connexion`);
      montre.apres(15_000, () => void revenir(n, appareils[n] as string, telephones[n] as FauxTelephone));
    }
  }
  const resume = controle.resume();
  await arreter();
  return resume;
}

/** Le résumé, en quelques lignes ; tout le détail est dans le JSON (`--resume`). */
function raconter(r: Resume): void {
  const min = (ms: number): string => `${(ms / 60_000).toFixed(1).replace(".", ",")} min`;
  console.log(`\nPartie de ${r.toursTotal} tours, ${min(r.dureeMs)}. ${Object.entries(r.phases).map(([p, ms]) => `${p} ${min(ms)}`).join(", ")}.`);
  for (const m of r.miniJeux) console.log(`  mini-jeu ${m.numero}, ${m.id} : film ou rappel ${min(m.introMs)}, entraînement ${min(m.entrainementMs)}, jeu ${min(m.jeuMs)}, résultats ${min(m.resultatsMs)}`);
  for (const j of [...r.joueurs].sort((a, b) => a.rang - b.rang)) console.log(`  ${j.rang}. ${j.pseudo} · Blinks : ${j.blinks} (achetés : ${j.achetes}, filants : ${j.filants}) · pièces : ${j.pieces}`);
  console.log(`  Astuces : ${r.astuces.total}. Chaos : ${r.chaos.total}, dont ${r.chaos.mauvais} mauvais. Appuis arrivés trop tard : ${r.appuisTardifs}.`);
  console.log(`  Anomalies : ${r.anomalies.length}.`);
}

let options: Options;
try {
  options = lireOptions(process.argv.slice(2));
} catch (e) {
  console.error(`${e instanceof Error ? e.message : String(e)}\n\n${AIDE}`);
  process.exit(1);
}
const essai = options.essai ? await demarrerEssai(options.acceleration) : null;
try {
  const resume = await jouer(options);
  raconter(resume);
  if (options.resume) writeFileSync(options.resume, JSON.stringify(resume, null, 2));
  process.exitCode = resume.anomalies.length > 0 ? 2 : 0;
} finally {
  await essai?.arreter();
}
process.exit();
