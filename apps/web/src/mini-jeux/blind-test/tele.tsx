// Blind test, la télé : la catégorie, puis un disque qui tourne à moitié sorti de sa pochette fermée, les indices à côté, l’équipe
// qui marque le temps sur sa colline. La pochette s’ouvre sur la réponse. Jamais la réponse avant la fin.

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { ExtraitBlindTest, IndiceBlindTest, IssueMiniJeu, JoueurPublic, TourBlindTest, VueTeleBlindTest } from "@blink/shared";
import { BlocTitre, CadreMedia, classes, Classement, Colline, Message, Minuteur, PionJoueur } from "../../composants";
import type { Regard } from "../../da";
import { nombre, pluriel } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import { jouerSon } from "../../lib/sons";
import { useApresLaTele } from "../apres-la-tele";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { arreterTout, precharger, useLecteurExtrait, type EtatLecture } from "./lecteur";
import { ceQuonCherche, nomExtrait, resumeTrouve } from "./textes";
import "./tele-blind-test.css";

/** La musique ne part pas : au-delà de ce délai après l’heure prévue, la télé montre tous les indices. */
const LENT_MS = 4000;
/** L’extrait se tait à l’écran, personne ne parle, puis la pochette s’ouvre. */
const SILENCE_MS = 400;
/** Côté de la pochette, fermée puis ouverte à la même place. */
const POCHETTE = 520;
/** Où elle est, dans la largeur de l’écran : c’est elle que l’équipe regarde. */
const LA_POCHETTE = 0.71;
/** Personne n’a encore de mot au-dessus de la tête, mais chacun a déjà sa place. */
const AUCUN_MOT = new Map<string, ReactNode>();

type Ecoute = Extract<VueTeleBlindTest, { etape: "ecoute" }>;
type Revelation = Extract<VueTeleBlindTest, { etape: "revelation" }>;

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleBlindTest>(vue, ["intro", "annonce", "ecoute", "revelation", "classement", "resultats"]);
  // L’extrait en cours reste en mémoire pendant la révélation : la musique continue jusqu’à l’annonce suivante.
  // Mise à jour pendant le rendu (motif React « état dérivé d’une prop »), sans effet.
  const [extrait, setExtrait] = useState<ExtraitBlindTest | null>(null);
  const voulu = v?.etape === "ecoute" ? v.extrait : v?.etape === "revelation" ? extrait : null;
  if (voulu?.url !== extrait?.url || voulu?.debutA !== extrait?.debutA) setExtrait(voulu);
  const lecture = useLecteurExtrait(extrait, maintenant);
  const patience = useCompteARebours(v?.etape === "ecoute" ? v.extrait.debutA + LENT_MS : null, maintenant);
  const silence = lecture === "attente" ? patience === 0 : lecture !== "lecture";

  const prochain = v && "prochainExtrait" in v ? v.prochainExtrait : null;
  useEffect(() => precharger(prochain), [prochain]);
  useEffect(() => arreterTout, []);
  // Les deux secondes entre deux extraits : un souffle et un accord, sinon la télé paraît en panne de son.
  const annonce = v?.etape === "annonce" ? v.finA : null;
  useEffect(() => {
    if (annonce !== null) jouerSon("annonce_tour");
  }, [annonce]);

  if (!v || v.etape === "intro") {
    return (
      <div className="bt-intro">
        <p className="sr-only">{v ? `${pluriel(v.manches, "extrait", "extraits")}\u00a0: ${v.categories.slice(0, 3).join(", ")}…` : "Blind test"}</p>
        <TeleDisque tourne><Egaliseur actif /></TeleDisque>
        {/* Deux de ceux qui vont jouer : l’un trouve le titre, l’autre l’artiste. */}
        {etat.joueurs.filter((j) => j.connecte).slice(0, 2).map((j, i) => (
          <span key={j.id} className="bt-pastille bt-trouve" aria-hidden="true"><PionJoueur joueur={j} regard="clin" />{i === 0 ? "Titre" : "Artiste"}</span>
        ))}
      </div>
    );
  }
  if (v.etape === "classement") {
    return (
      <TeleClassement titre={`Encore ${pluriel(v.manches - v.joues, "extrait", "extraits")}`} scores={v.classement} joueurs={etat.joueurs}>
        Classement provisoire, après {pluriel(v.joues, "extrait", "extraits")}
      </TeleClassement>
    );
  }
  if (v.etape === "resultats") {
    return (
      <TeleClassement titre="Blind test" scores={v.classement} joueurs={etat.joueurs} issue={v.issue}>
        {v.faitsMarquants[0] ?? pluriel(v.manches, "extrait joué", "extraits joués")}
      </TeleClassement>
    );
  }
  if (v.etape === "annonce") {
    return (
      <>
        <div className="bt-annonce" style={{ "--signes": v.categorie.nom.length } as CSSProperties}>
          <p className="bt-repere"><TeleRepere v={v} /></p>
          <BlocTitre centre variante="chiffre" titre={v.categorie.nom} sousTitre={v.categorie.precision && <span className="bt-precision">{v.categorie.precision}</span>} />
          <p className="sr-only">{v.categorie.demande}</p>
        </div>
        {/* Cette vue ne dit pas qui joue : l’équipe est là, sans être nommée. */}
        <Colline joueurs={etat.joueurs.map((j) => ({ ...j, pseudo: "" }))} mots={AUCUN_MOT} />
      </>
    );
  }
  if (v.etape === "revelation") return <TeleReponse v={v} joueurs={etat.joueurs} tourne={lecture === "lecture"} />;
  return <TeleEcoute v={v} joueurs={etat.joueurs} lecture={lecture} silence={silence} maintenant={maintenant} />;
}

/** « 3/12 ». Rien à l’entraînement : un seul extrait. */
function TeleRepere({ v }: { v: TourBlindTest }) {
  return (
    <>
      {!v.entrainement && <span aria-hidden="true">{v.manche}/{v.manches}</span>}
      <span className="sr-only">{nomExtrait(v)}</span>
    </>
  );
}

function TeleEcoute({ v, joueurs, lecture, silence, maintenant }: { v: Ecoute; joueurs: readonly JoueurPublic[]; lecture: EtatLecture; silence: boolean; maintenant: () => number }) {
  const { nom, precision, ecran } = v.categorie;
  const complets = v.joueurs.filter(({ trouve }) => trouve.principal && (trouve.second || ecran)).map((j) => j.joueurId);
  const mots = new Map<string, ReactNode>();
  for (const { joueurId, trouve } of v.joueurs) {
    if (complets.includes(joueurId) || !(trouve.principal || trouve.second)) continue;
    mots.set(joueurId, <><span className="bt-pastille">{trouve.principal ? "Titre" : ecran ? "Bonus" : "Artiste"}</span><span className="sr-only"> trouvé</span></>);
  }
  return (
    <>
      <div className={classes("bt-scene", "bt-scene--ecoute", v.entrainement && "bt-scene--essai")}>
        <div className="bt-texte">
          <BlocTitre
            surtitre={<>{precision && <b className={v.entrainement ? "sr-only" : "bt-genre"}>{precision}</b>}<TeleRepere v={v} /></>}
            titre={nom}
            sousTitre={<span className="bt-demande">{ceQuonCherche(v.categorie)}</span>}
          />
          <TeleIndices indices={silence ? v.secours : v.indices} />
        </div>
        <TeleDisque tourne={lecture === "lecture"}>
          {silence ? <div className="bt-silence" data-repli><Message variante="erreur">{raisonSilence(lecture)}</Message></div> : <Egaliseur actif={lecture === "lecture"} />}
        </TeleDisque>
        <div className="bt-temps"><Minuteur variante="chiffre" finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
      </div>
      <Colline
        joueurs={joueurs.filter((j) => v.joueurs.some((x) => x.joueurId === j.id))}
        faits={new Set(complets)}
        statut="a tout trouvé"
        attente="pas encore"
        mots={mots}
        vers={LA_POCHETTE}
        regards={new Map(complets.map((id): [string, Regard] => [id, "malin"]))}
        danse={!silence}
      />
    </>
  );
}

/** Pourquoi on n’entend rien, et quoi faire. */
function raisonSilence(lecture: EtatLecture): string {
  if (lecture === "bloque") return "Touchez l’écran de la télé pour lancer le son.";
  if (lecture === "muet") return "Le son de la télé est coupé. Devinez avec les indices.";
  return "L’extrait ne se lance pas. Devinez avec les indices.";
}

/** Les indices déjà donnés, l’un sous l’autre : rien ne bouge quand le suivant arrive. */
function TeleIndices({ indices }: { indices: IndiceBlindTest[] }) {
  return (
    <dl className="bt-indices" aria-label="Indices">
      {indices.map((i, n) => (
        <div key={n}>
          <dt>{i.etiquette}</dt>
          <dd className={classes(i.texte.length > 40 && "bt-indices__long")}>{i.texte}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Le disque de l’extrait, à moitié sorti de sa pochette. `children` : ce qu’on voit de la pochette. */
function TeleDisque({ tourne, children }: { tourne: boolean; children: ReactNode }) {
  return (
    <div className="bt-disque" style={{ "--pochette": `${POCHETTE}px` } as CSSProperties}>
      <div className="bt-vinyle">
        <svg className={classes(tourne && "bt-vinyle--tourne")} viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="99" />
          <path d="M100 16A84 84 0 0 1 184 100M100 184A84 84 0 0 1 16 100M100 32A68 68 0 0 1 168 100M100 168A68 68 0 0 1 32 100" />
          <circle className="bt-vinyle__rond" cx="100" cy="100" r="36" />
        </svg>
      </div>
      <div className="bt-pochette">{children}</div>
    </div>
  );
}

/** Hauteur de chaque barre au repos, en % : une silhouette de musique, pas des plots alignés. */
const REPOS = [34, 58, 82, 52, 94, 66, 40];

function Egaliseur({ actif }: { actif: boolean }) {
  return (
    <div className={`bt-egaliseur${actif ? " bt-egaliseur--actif" : ""}`} aria-hidden="true">
      {REPOS.map((h, i) => (
        <i key={i} style={{ transform: `translateY(${100 - h}%)`, animationDelay: `-${(i * 617) % 1300}ms`, animationDuration: `${520 + ((i * 89) % 380)}ms` }} />
      ))}
    </div>
  );
}

/** Taille du titre, en px : le plus long mot tient sur une ligne, le tout sur trois. Mesurée sur les titres du catalogue. */
const tailleTitre = (t: string) => Math.round(Math.min(190, 1580 / Math.max(...t.split(/\s/).map((mot) => mot.length)), 640 / Math.sqrt(t.length)));

/** La réponse, au même endroit : la pochette s’ouvre comme un œil, le titre saute, ceux qui l’avaient aussi. */
function TeleReponse({ v, joueurs, tourne }: { v: Revelation; joueurs: readonly JoueurPublic[]; tourne: boolean }) {
  const ouverte = useApresLaTele(SILENCE_MS);
  const { oeuvre, titre, artiste, annee, pochette } = v.morceau;
  const affiche = oeuvre ?? titre;
  const qui = oeuvre ? `«\u00a0${titre}\u00a0», ${artiste}` : artiste;
  const gagnants = ouverte ? v.pointsManche.filter((p) => p.points > 0).map((p) => p.joueurId) : [];
  const mots = new Map<string, ReactNode>();
  if (ouverte) {
    for (const { joueurId, points, trouve } of v.pointsManche) mots.set(joueurId, <>{points > 0 && `+${nombre(points)}`}<span className="sr-only"> {resumeTrouve(trouve, v.categorie.ecran)}</span></>);
  }
  return (
    <>
      <div className={classes("bt-scene", v.entrainement && "bt-scene--essai")}>
        {ouverte && (
          <div className="bt-texte bt-reponse" style={{ "--tv-titre": `${tailleTitre(affiche)}px` } as CSSProperties}>
            <BlocTitre titre={affiche} sousTitre={<><span className={classes("bt-artiste", (oeuvre || qui.length > 22) && "bt-artiste--long")}>{qui}</span><span className="sr-only">, {annee}</span></>} />
          </div>
        )}
        <TeleDisque tourne={tourne}><div className="bt-devoile"><CadreMedia src={pochette} taille={POCHETTE} repli={<Egaliseur actif={tourne} />} /></div></TeleDisque>
      </div>
      <Colline
        joueurs={joueurs.filter((j) => v.pointsManche.some((p) => p.joueurId === j.id))}
        faits={new Set(gagnants)}
        mots={mots}
        regard="decu"
        vers={ouverte ? undefined : LA_POCHETTE}
        regards={new Map(gagnants.map((id): [string, Regard] => [id, "clin"]))}
      />
    </>
  );
}

/** Les scores, à la moitié de la partie et à la fin. `children` : ce que les lecteurs d’écran disent de plus. */
function TeleClassement({ titre, scores, joueurs, issue, children }: { titre: string; scores: { joueurId: string; score: number }[]; joueurs: readonly JoueurPublic[]; issue?: IssueMiniJeu; children: ReactNode }) {
  return (
    <div className="bt-classement">
      <BlocTitre titre={titre} />
      <p className="sr-only">{children}</p>
      <Classement
        variante="ecran"
        issue={issue}
        lignes={scores.flatMap((c) => {
          const joueur = joueurs.find((j) => j.id === c.joueurId);
          return joueur ? [{ joueur, valeur: nombre(c.score) }] : [];
        })}
      />
    </div>
  );
}
