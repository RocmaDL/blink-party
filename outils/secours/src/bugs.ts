// Bugs à corriger plus tard : un fichier lisible par incident, sa pièce jointe pour rejouer (.json) et une liste à jour.
// Le dossier est ignoré par git : il contient les pseudos de vraies personnes, et c’est la liste de travail de ce PC.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ErreurSecours, type Dossier } from "./jeu.ts";
import { heure } from "./texte.ts";

/** Deux gestes dans la même partie à moins de dix minutes d’écart racontent le même incident. */
const MEME_INCIDENT_MS = 10 * 60_000;
const JOURNAL_LISIBLE = 25;

export interface Geste {
  a: number;
  /** Ce qui a été fait, avec l’avant et l’après. */
  texte: string;
  raison: string | null;
}

export interface Incident {
  numero: number;
  titre: string;
  a: number;
  dernierA: number;
  /** Code de la partie, ou null si le serveur ne répondait pas. */
  partie: string | null;
  corrige: boolean;
  /** Titre écrit par un humain ou par Claude (sinon : la raison du premier geste). */
  nomme: boolean;
  recit: string[];
  gestes: Geste[];
  /** Avant le premier geste : l’état du bug. */
  avant: Dossier | null;
  /** Après le dernier geste. */
  apres: Dossier | null;
}

const compacter = (t: string): string => t.replace(/\s+/g, " ").trim();
const deuxChiffres = (n: number): string => String(n).padStart(2, "0");

export class CarnetBugs {
  private readonly dossier: string;
  private readonly racine: string;

  constructor(dossier: string, racine: string) {
    this.dossier = dossier;
    this.racine = racine;
  }

  /** Incidents du plus ancien au plus récent. Un fichier abîmé est laissé de côté, jamais effacé. */
  lister(): Incident[] {
    if (!existsSync(this.dossier)) return [];
    return readdirSync(this.dossier)
      .filter((f) => /^\d{3,}-.*\.json$/.test(f))
      .flatMap((f) => {
        try {
          return [JSON.parse(readFileSync(join(this.dossier, f), "utf8")) as Incident];
        } catch {
          return [];
        }
      })
      .sort((a, b) => a.numero - b.numero);
  }

  chemin(i: Incident): string {
    return relative(this.racine, join(this.dossier, `${this.nom(i)}.md`));
  }

  /** L’incident en cours dans cette partie, s’il date de moins de dix minutes. */
  private enCours(partie: string | null, maintenant: number): Incident | undefined {
    return this.lister().findLast((i) => i.partie === partie && !i.corrige && maintenant - i.dernierA < MEME_INCIDENT_MS);
  }

  /** Note un geste de dépannage : dans l’incident en cours, ou dans un nouveau. */
  ajouterGeste(partie: string, geste: Geste, avant: Dossier | null, apres: Dossier | null): Incident {
    const i = this.enCours(partie, geste.a) ?? this.nouveau(geste.raison ?? geste.texte, false, partie, geste.a, avant);
    i.gestes.push(geste);
    i.dernierA = geste.a;
    if (apres) i.apres = apres;
    this.ecrire(i);
    return i;
  }

  /** Vrai si un geste sans importance (une pause, un message) doit rejoindre un incident déjà ouvert. */
  incidentOuvert(partie: string, maintenant: number): boolean {
    return this.enCours(partie, maintenant) !== undefined;
  }

  /** Note un bug raconté : complète l’incident en cours dans la partie, ou en crée un. */
  noter(titre: string, description: string, partie: string | null, maintenant: number, etat: Dossier | null): Incident {
    const ouvert = this.enCours(partie, maintenant);
    // Un incident déjà nommé autrement est un autre bug, même s’il vient juste d’arriver.
    const i = ouvert && (!ouvert.nomme || ouvert.titre === compacter(titre)) ? ouvert : this.nouveau(titre, true, partie, maintenant, etat);
    i.titre = compacter(titre).slice(0, 120);
    i.nomme = true;
    i.recit.push(`${heure(maintenant)} : ${description.trim()}`);
    i.dernierA = maintenant;
    this.ecrire(i);
    return i;
  }

  completer(numero: number, texte: string, corrige: boolean | undefined, maintenant: number): Incident {
    const i = this.lister().find((x) => x.numero === numero);
    if (!i) throw new ErreurSecours(`Le bug n° ${numero} n’existe pas. Demande la liste.`);
    i.recit.push(`${heure(maintenant)} : ${texte.trim()}`);
    if (corrige !== undefined) i.corrige = corrige;
    this.ecrire(i);
    return i;
  }

  private nouveau(titre: string, nomme: boolean, partie: string | null, a: number, avant: Dossier | null): Incident {
    // Le numéro se lit dans les noms de fichiers : un fichier abîmé garde le sien.
    const pris = existsSync(this.dossier) ? readdirSync(this.dossier).map((f) => Number(/^(\d{3,})-/.exec(f)?.[1] ?? 0)) : [];
    return { numero: Math.max(0, ...pris) + 1, titre: compacter(titre).slice(0, 120), a, dernierA: a, partie, corrige: false, nomme, recit: [], gestes: [], avant, apres: null };
  }

  private nom(i: Incident): string {
    const d = new Date(i.a);
    const jour = `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;
    return `${String(i.numero).padStart(3, "0")}-${jour}-${deuxChiffres(d.getHours())}h${deuxChiffres(d.getMinutes())}${i.partie && /^[A-Z0-9]+$/i.test(i.partie) ? `-${i.partie}` : ""}`;
  }

  private ecrire(i: Incident): void {
    mkdirSync(this.dossier, { recursive: true, mode: 0o700 });
    this.poser(`${this.nom(i)}.json`, JSON.stringify(i));
    this.poser(`${this.nom(i)}.md`, this.fiche(i));
    this.poser("LISTE.md", this.liste());
  }

  /** Écrit d’un coup : une coupure au mauvais moment ne laisse pas un fichier à moitié écrit. */
  private poser(nom: string, contenu: string): void {
    const provisoire = join(this.dossier, `.${nom}.${process.pid}`);
    writeFileSync(provisoire, contenu, { mode: 0o600 });
    renameSync(provisoire, join(this.dossier, nom));
  }

  private liste(): string {
    const tous = this.lister().reverse();
    const ligne = (i: Incident): string => `- [n° ${i.numero}](${this.nom(i)}.md), ${new Date(i.a).toLocaleDateString("fr-FR")} à ${heure(i.a)}${i.partie ? `, partie ${i.partie}` : ""} : ${i.titre}`;
    const bloc = (titre: string, l: Incident[]): string[] => [`## ${titre}`, "", ...(l.length > 0 ? l.map(ligne) : ["Rien."]), ""];
    return ["# Bugs notés pendant les parties", "", "Écrit par l’outil de secours (outils/secours). Un fichier par bug, avec à côté un .json pour le rejouer.", "", ...bloc("À corriger", tous.filter((i) => !i.corrige)), ...bloc("Corrigés", tous.filter((i) => i.corrige))].join("\n");
  }

  private fiche(i: Incident): string {
    const d = i.avant;
    const blocs = [
      `# Bug n° ${i.numero} : ${i.titre}`,
      "",
      `- État : ${i.corrige ? "corrigé" : "à corriger"}`,
      `- Quand : ${new Date(i.a).toLocaleDateString("fr-FR")} à ${heure(i.a, true)}`,
      `- Partie : ${i.partie ?? "inconnue, le serveur du jeu ne répondait pas"}`,
      ...(d ? [`- Moment : ${d.moment}`, `- Ce que le jeu attendait : ${d.diagnostic.attend}`, ...d.diagnostic.alertes.map((a) => `- À regarder : ${a}`)] : []),
      "",
      ...(i.recit.length > 0 ? ["## Ce qui s’est passé", "", ...i.recit.map((r) => `- ${r}`), ""] : []),
      ...(i.gestes.length > 0
        ? ["## Ce que l’outil a fait", "", ...i.gestes.map((g) => `- ${heure(g.a, true)} : ${g.texte.replace(/\n/g, "\n  ")}${g.raison ? `\n  Raison : ${g.raison}` : ""}`), ""]
        : []),
      ...(d && d.journal.length > 0 ? ["## Juste avant", "", "```", ...d.journal.slice(-JOURNAL_LISIBLE).map((l) => `${heure(l.a, true)}  ${l.texte}`), "```", ""] : []),
      ...(d && d.erreurs.length > 0 ? ["## Erreurs du serveur", "", "```", ...d.erreurs.map((e) => `${heure(e.a, true)}  ${e.texte}`), "```", ""] : []),
      "## Rejouer",
      "",
      d ? `\`${this.nom(i)}.json\` contient l’état exact (\`avant.etat\`) et la sauvegarde du début du tour ou de la phase (\`avant.sauvegarde\`), à donner à \`Partie.restaurer\` dans un test. Voir outils/secours/CLAUDE.md.` : "Aucun état : le serveur du jeu ne répondait pas.",
      "",
    ];
    return blocs.join("\n");
  }
}
