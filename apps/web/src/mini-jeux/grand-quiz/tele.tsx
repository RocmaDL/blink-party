// Grand quiz, la télé : la catégorie, puis la question et ses quatre réponses, l’équipe debout sur sa colline. La réponse tombe sur
// le même écran : les quatre se ferment, la bonne se rouvre seule, en grand, et les pions réagissent. À la fin, le classement.
// Jamais la réponse avant la révélation.

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { ChoixQuiz, JoueurPublic, SupportQuiz, VueTeleGrandQuiz } from "@blink/shared";
import { BlocTitre, CadreMedia, classes, Classement, Colline, Icone, Minuteur, PionJoueur } from "../../composants";
import type { Regard } from "../../da";
import { nombre } from "../../lib/format";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { CartePays } from "./carte-pays";
import { drapeau, LETTRES, nomQuestion } from "./textes";
import "./grand-quiz.css";

const NIVEAUX = { facile: "Facile", moyen: "Moyen", difficile: "Difficile" } as const;
/** Les quatre réponses se ferment, personne ne parle, puis la bonne se rouvre. */
const SILENCE_MS = 400;
/** Personne n’a encore de mot au-dessus de la tête, mais chacun a déjà sa place. */
const AUCUN_MOT = new Map<string, ReactNode>();

type Posee = Extract<VueTeleGrandQuiz, { etape: "question" | "revelation" }>;
type Resultats = Extract<VueTeleGrandQuiz, { etape: "resultats" }>;

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleGrandQuiz>(vue, ["intro", "annonce", "question", "revelation", "resultats"]);
  if (!v || v.etape === "intro") return <TeleIntro joueurs={etat.joueurs.filter((j) => j.connecte)} />;
  if (v.etape === "resultats") return <TeleResultats v={v} joueurs={etat.joueurs} />;
  if (v.etape === "annonce") {
    return (
      <>
        <div className="gq-scene gq-scene--annonce" style={{ "--signes": v.categorie.length } as CSSProperties}>
          <TeleRepere v={v} />
          <BlocTitre centre variante="chiffre" titre={v.categorie} />
          <p className="sr-only">{NIVEAUX[v.niveau]}. Prenez vos téléphones.</p>
        </div>
        {/* Cette vue ne dit pas qui joue : l’équipe est là, sans être nommée. */}
        <Colline joueurs={etat.joueurs.map((j) => ({ ...j, pseudo: "" }))} mots={AUCUN_MOT} />
      </>
    );
  }
  // La même page de la question à la réponse : l’œil sait déjà où regarder.
  return <TeleQuestion key={v.numero} v={v} joueurs={etat.joueurs} maintenant={maintenant} />;
}

/** « 4/10 ». À l’entraînement, le bandeau de l’hôte suffit. */
function TeleRepere({ v }: { v: { numero: number; total: number } }) {
  return (
    <p className="gq-repere">
      {v.total > 1 && <span aria-hidden="true">{v.numero}/{v.total}</span>}
      <span className="sr-only">{nomQuestion(v)}</span>
    </p>
  );
}

/** La règle, jouée en boucle : chaque temps dure (ms)… trois pions se posent, la réponse tombe, tout se referme. */
const TEMPS = [1_100, 600, 700, 1_000, 3_200, 220];
const REPONSE = 4;
/** …et qui se pose où, à quel temps : le premier trouve vite, le deuxième se trompe, le dernier trouve plus tard. */
const DEMO = [{ temps: 1, touche: 1, gain: 148 }, { temps: 2, touche: 2, gain: 0 }, { temps: 3, touche: 1, gain: 112 }];
const immobile = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Le nom et la règle sont déjà à l’écran : il reste à la montrer, avec ceux qui vont jouer. Sans animation, la réponse. */
function TeleIntro({ joueurs }: { joueurs: readonly JoueurPublic[] }) {
  const [n, setN] = useState(() => (immobile() ? REPONSE : 0));
  const temps = n % TEMPS.length;
  useEffect(() => {
    if (immobile()) return;
    const id = window.setTimeout(() => setN(n + 1), TEMPS[temps]);
    return () => window.clearTimeout(id);
  }, [n, temps]);
  return (
    <div className="gq-intro">
      <p className="sr-only">Dix questions. Quatre réponses, une seule juste. Le plus rapide marque le plus.</p>
      {LETTRES.map((lettre, i) => (
        <span key={`${lettre}${n - temps}`} className={`gq-reponse${temps > REPONSE ? " gq-reponse--fermee" : ""}`} style={{ "--i": i } as CSSProperties} aria-hidden="true">
          {i === DEMO[0]!.touche && temps >= REPONSE && <i className="gq-lumiere" />}
          <span className="gq-lettre">{lettre}</span>
          {DEMO.map(({ temps: pose, touche, gain }, k) => touche === i && temps >= pose && joueurs[k] && (
            <span key={k} className="gq-intro__pion">
              {gain > 0 && temps >= REPONSE && <b>+{gain}</b>}
              <PionJoueur joueur={joueurs[k]} regard={temps < REPONSE ? "haut" : gain > 0 ? "clin" : "decu"} />
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

/** La taille de la question suit sa longueur : deux lignes en général, trois au plus. Mesuré sur les vraies questions, dans la vraie police. */
const tailleQuestion = (n: number) => (n <= 20 ? "gq-scene--courte" : n <= 55 ? "" : n <= 105 ? "gq-scene--longue" : "gq-scene--fleuve");

function TeleQuestion({ v, joueurs, maintenant }: { v: Posee; joueurs: readonly JoueurPublic[]; maintenant: () => number }) {
  const finie = v.etape === "revelation";
  // Sans navigateur (essais des écrans), la réponse est là tout de suite.
  const [ouverte, setOuverte] = useState(() => typeof window === "undefined");
  useEffect(() => {
    if (!finie) return;
    const id = window.setTimeout(() => setOuverte(true), SILENCE_MS);
    return () => window.clearTimeout(id);
  }, [finie]);
  const bonne = finie && ouverte ? v.bonne : null;
  const media = v.support.forme === "drapeau" || v.support.forme === "carte";
  const drapeaux = v.choix.every((c) => "drapeau" in c);
  const longues = v.choix.some((c) => "texte" in c && c.texte.length > 20);
  const scene = classes("gq-scene", media ? "gq-scene--media" : tailleQuestion(v.enonce.length), drapeaux && "gq-scene--drapeaux", longues && "gq-scene--longues", v.total === 1 && "gq-scene--essai");
  return (
    <>
      <div className={scene}>
        {media && <TeleRepereCategorie v={v} finie={finie} />}
        {media && <TeleSupport support={v.support} />}
        <div className="gq-question">
          <BlocTitre surtitre={media ? undefined : <TeleRepereCategorie v={v} finie={finie} />} titre={v.enonce} />
        </div>
        <ol className="gq-reponses">
          {v.choix.map((c, i) => <TeleReponse key={i} choix={c} i={i} etat={bonne === null ? finie && "fermee" : bonne === i ? "bonne" : "fausse"} />)}
        </ol>
        {v.etape === "question" && (
          <div className="gq-temps">
            <Minuteur variante="chiffre" finA={v.fermeA} dureeMs={v.fermeA - v.ouverteA} maintenant={maintenant} />
            <span className="sr-only">Répondez sur vos téléphones</span>
          </div>
        )}
      </div>
      <TeleEquipe v={v} ouverte={bonne !== null} joueurs={joueurs} />
    </>
  );
}

/** « Capitales  4/10 ». À l’entraînement, le rappel de l’hôte est à cette place. */
function TeleRepereCategorie({ v, finie }: { v: Posee; finie: boolean }) {
  return (
    <span className={v.total > 1 ? "gq-repere" : "sr-only"}>
      <b>{v.categorie}</b>
      {!finie && v.total > 1 && <span aria-hidden="true">{v.numero}/{v.total}</span>}
      <span className="sr-only">, {nomQuestion(v)}</span>
    </span>
  );
}

/** Le drapeau ou la carte de la question. */
function TeleSupport({ support }: { support: SupportQuiz }) {
  if (support.forme !== "drapeau" && support.forme !== "carte") return null;
  return (
    <div className="gq-support">
      <CadreMedia variante="libre">{support.forme === "drapeau" ? <TeleDrapeau iso2={support.iso2} alt="Le drapeau à reconnaître" /> : <CartePays numerique={support.numerique} />}</CadreMedia>
    </div>
  );
}

function TeleDrapeau({ iso2, alt }: { iso2: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- drapeau SVG local, à sa taille : rien à optimiser.
  return <img className="gq-drapeau" src={drapeau(iso2)} alt={alt} />;
}

/** Une réponse et sa lettre, la même que sur les téléphones. */
function TeleReponse({ choix, i, etat }: { choix: ChoixQuiz; i: number; etat: false | "fermee" | "bonne" | "fausse" }) {
  return (
    <li className={`gq-reponse${etat ? ` gq-reponse--${etat}` : ""}`} style={{ "--i": i, "--signes": "texte" in choix ? choix.texte.length : 1 } as CSSProperties}>
      <span className="gq-lettre">{LETTRES[i]}</span>
      {"drapeau" in choix ? <TeleDrapeau iso2={choix.drapeau} alt={`Drapeau\u00a0${LETTRES[i]}`} /> : <span className="gq-texte">{choix.texte}</span>}
      {etat === "bonne" && <span className="gq-coche"><Icone nom="coche" etiquette="Bonne réponse" /></span>}
    </li>
  );
}

/** L’équipe : qui a répondu saute. La question fermée, tous lèvent les yeux. À la réponse, ceux qui ont trouvé sautent avec leurs points, les autres font la tête. */
function TeleEquipe({ v, ouverte, joueurs }: { v: Posee; ouverte: boolean; joueurs: readonly JoueurPublic[] }) {
  const gains = v.etape === "revelation" ? v.gains : [];
  // Ceux de la vue, jamais tous ceux de la partie : un joueur arrivé pendant le jeu n’est pas attendu. Un absent dort à sa place.
  const presents = new Set(v.etape === "question" ? [...v.repondus, ...v.attendus] : gains.map((g) => g.joueurId));
  const faits = v.etape === "question" ? v.repondus : gains.filter((g) => (ouverte ? g.juste : g.ms !== null)).map((g) => g.joueurId);
  const mots = new Map<string, ReactNode>();
  if (ouverte && v.etape === "revelation") {
    for (const g of gains) {
      if (g.points > 0) mots.set(g.joueurId, <>{v.plusRapide === g.joueurId && <TeleEclair />}+{nombre(g.points)}</>);
      else if (!g.juste) mots.set(g.joueurId, <span className="sr-only">{g.ms === null ? "sans réponse" : "raté"}</span>);
    }
  }
  return (
    <Colline
      joueurs={joueurs.filter((j) => presents.has(j.id) || !j.connecte)}
      faits={new Set(faits)}
      statut={ouverte ? "a trouvé" : "a répondu"}
      mots={mots}
      regard={ouverte ? "decu" : "haut"}
      regards={v.etape === "revelation" ? new Map(faits.map((id): [string, Regard] => [id, ouverte ? "clin" : "haut"])) : undefined}
    />
  );
}

/** Le plus rapide : un éclair, au trait des pions. */
function TeleEclair() {
  return (
    <svg className="gq-eclair" viewBox="0 0 60 80" role="img" aria-label="Le plus rapide">
      <path d="M37 5 8 45h17l-5 30 32-42H33Z" />
    </svg>
  );
}

function TeleResultats({ v, joueurs }: { v: Resultats; joueurs: readonly JoueurPublic[] }) {
  return (
    <div className="gq-resultats">
      <BlocTitre titre="Grand quiz" />
      <Classement
        variante="ecran"
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const joueur = joueurs.find((j) => j.id === c.joueurId);
          return joueur ? [{ joueur, valeur: nombre(c.points) }] : [];
        })}
      />
    </div>
  );
}
