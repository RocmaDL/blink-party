"use client";

// Mini-jeu « Compte juste » : modèle à copier pour un nouveau mini-jeu (voir ../README.md).
// Types de la vue et des messages : @blink/shared (mini-jeux/compte-juste.ts), écrits par le module serveur.
// Interface : composants de la bibliothèque (src/composants, REGISTRE.md). Seul le pot est dessiné ici, dans ./bocal.tsx.

import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  COMPTE_JUSTE_MAX,
  COMPTE_JUSTE_MIN,
  type EpreuveCompteJuste,
  type JoueurPublic,
  type MessageCompteJuste,
  type PotCompteJuste,
  type VueTeleCompteJuste,
  type VueTelephoneCompteJuste,
} from "@blink/shared";
import { BandeauTour, BlocTitre, Classement, classes, Clavier, Colline, EcranCentre, Gabarit, Icone, Minuteur } from "../../composants";
import type { Regard } from "../../da";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { nombre, rangOrdinal } from "../../lib/format";
import { useApresLaTele } from "../apres-la-tele";
import { useBrouillon } from "../brouillon";
import { useEnvoi } from "../envoi";
import { useSonFin } from "../notes";
import { lireVue } from "../vue";
import { BAS, Bocal, Compteur, Contenu, Decor, DITES_MS, GRAND, INTRO, Objet, VERDICT_MS } from "./bocal";
import { useSonCompte, useSonReponses } from "./son-compte";
import "./tele-compte-juste.css";
import "./telephone-compte-juste.css";

// ---------- Textes ----------

const points = (n: number) => `${nombre(n)}\u00a0${n >= 2 ? "points" : "point"}`;
const nomDuPot = (v: PotCompteJuste) => (v.essai ? "Pot d’essai" : `${v.dernier ? "Dernier pot" : `Pot\u00a0${v.pot} sur\u00a0${v.pots}`}, ${points(v.points)}`);

/** Pendant que le pot est ouvert : « comptez » à la télé, « compte » au téléphone. */
const consigne = (mode: EpreuveCompteJuste, compte: "Comptez" | "Compte") => ({
  "coup-d-oeil": `${compte} les pièces du pot`,
  "une-par-une": `${compte} les pièces qui tombent`,
  tri: `${compte} les pièces, pas les dés`,
  perce: "Combien de pièces à la fin\u00a0?",
})[mode];
const QUESTION: Record<EpreuveCompteJuste, string> = {
  "coup-d-oeil": "Combien de pièces dans le pot\u00a0?",
  "une-par-une": "Combien de pièces sont tombées\u00a0?",
  tri: "Combien de pièces, sans les dés\u00a0?",
  perce: "Combien de pièces à la fin\u00a0?",
};
const ecartEnClair = (valeur: number | null, ecart: number | null) => (valeur === null ? "pas de réponse" : ecart ? `${valeur}, écart ${ecart}` : `${valeur}, compte juste`);
const annonce = (n: number) => `Le dernier pot vaut ${points(n)}, le double pour un compte juste.`;
const comptesJustes = (n: number) => (n === 0 ? null : `${n}\u00a0${n >= 2 ? "comptes justes" : "compte juste"}`);

// ---------- Télé ----------

type Montre = Extract<VueTeleCompteJuste, { etape: "montre" }>;
type Saisie = Extract<VueTeleCompteJuste, { etape: "saisie" }>;
type Revelation = Extract<VueTeleCompteJuste, { etape: "revelation" }>;
type Scene = Montre | Saisie | Revelation;

/** Où est le pot, dans la largeur de l’écran : c’est lui que l’équipe regarde. */
const LE_POT = 0.5;
/** Ce que vaut un pot ordinaire : au-dessus, la télé dit combien de fois plus. */
const POT_SIMPLE = 100;
/** Personne n’a encore de mot au-dessus de la tête, mais chacun a déjà sa place. */
const AUCUN_MOT = new Map<string, ReactNode>();

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleCompteJuste>(vue, ["intro", "montre", "saisie", "revelation", "classement", "resultats"]);
  const [saisie, revele] = [v?.etape === "saisie" ? v : null, v?.etape === "revelation" ? v : null];
  useSonReponses(saisie?.repondus.length ?? 0);
  useSonFin(saisie?.finA ?? null, maintenant);
  useSonCompte(revele?.pot ?? null, revele?.reponses.filter((r) => r.ecart === 0).length ?? 0);
  const lignes = (classement: { joueurId: string; points: number }[]) =>
    classement.flatMap((c) => {
      const joueur = etat.joueurs.find((j) => j.id === c.joueurId);
      return joueur ? [{ joueur, valeur: nombre(c.points) }] : [];
    });

  if (!v || v.etape === "intro") {
    return (
      <div className="cj-intro">
        <Decor><Bocal forme={INTRO} toile="cligne"><Contenu pieces={28} graine={1} forme={INTRO} /></Bocal></Decor>
      </div>
    );
  }
  if (v.etape === "classement") {
    return (
      <div className="cj-classement">
        <BlocTitre titre="Avant le dernier pot" sousTitre={annonce(v.points)} />
        <Classement variante="ecran" etiquette="Classement provisoire" lignes={lignes(v.classement)} />
      </div>
    );
  }
  if (v.etape === "resultats") {
    return (
      <div className="cj-classement">
        <BlocTitre titre="Compte juste" />
        <Classement variante="ecran" issue={v.issue} lignes={lignes(v.classement)} />
      </div>
    );
  }
  // La même scène du pot fermé à la réponse : l’œil sait déjà où regarder.
  return <TeleScene key={`${v.essai}-${v.pot}`} v={v} joueurs={etat.joueurs} maintenant={maintenant} />;
}

/** Le pot en haut de la colline, l’équipe à son pied qui le regarde, et une seule phrase au-dessus. */
function TeleScene({ v, joueurs, maintenant }: { v: Scene; joueurs: readonly JoueurPublic[]; maintenant: () => number }) {
  const titre = v.etape === "revelation" ? <Compteur total={v.bonNombre} /> : v.etape === "montre" ? consigne(v.mode, "Comptez") : QUESTION[v.mode];
  const pot = <TelePot v={v} maintenant={maintenant} />;
  return (
    <>
      <div className={classes("cj-scene", `cj-scene--${v.etape}`, v.essai && "cj-scene--essai")}>
        <div key={v.etape} className="cj-phrase">
          <BlocTitre centre variante={v.etape === "revelation" ? "chiffre" : undefined} titre={titre} />
        </div>
        <p className="cj-repere">
          {!v.essai && v.etape !== "revelation" && <span aria-hidden="true">{v.pot}/{v.pots}</span>}
          <span className="sr-only">{nomDuPot(v)}</span>
        </p>
        {/* Un pot qui vaut plus que les autres : ça se sait avant de compter. */}
        {v.points > POT_SIMPLE && v.etape !== "revelation" && <p className="cj-valeur" aria-hidden="true">×{v.points / POT_SIMPLE}</p>}
        {v.etape === "saisie" && <div className="cj-temps"><Minuteur variante="chiffre" discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>}
      </div>
      {v.etape === "revelation" ? <TeleReponses v={v} joueurs={joueurs} pot={pot} /> : <TeleEquipe v={v} joueurs={joueurs} pot={pot} />}
      {v.etape === "montre" && <TeleSorties v={v} maintenant={maintenant} />}
    </>
  );
}

/** Pendant l’épreuve, tous regardent le pot. Pot fermé, qui a répondu saute. */
function TeleEquipe({ v, joueurs, pot }: { v: Montre | Saisie; joueurs: readonly JoueurPublic[]; pot: ReactNode }) {
  // Cette vue ne dit pas qui joue : l’équipe est là, sans être nommée.
  if (v.etape === "montre") return <Colline joueurs={joueurs.map((j) => ({ ...j, pseudo: "" }))} mots={AUCUN_MOT} vers={LE_POT} sommet={pot} />;
  const { repondus, attendus } = v;
  return (
    <>
      <p className="sr-only">Tout le monde joue, répondez sur vos téléphones. {repondus.length} sur {repondus.length + attendus.length}</p>
      <Colline joueurs={joueurs.filter((j) => repondus.includes(j.id) || attendus.includes(j.id) || !j.connecte)} faits={new Set(repondus)} attente="réfléchit" mots={AUCUN_MOT} vers={LE_POT} sommet={pot} />
    </>
  );
}

/** Le compte s’arrête, chacun montre ce qu’il a dit. Puis le plus proche bondit, et tous le regardent. */
function TeleReponses({ v, joueurs, pot }: { v: Revelation; joueurs: readonly JoueurPublic[]; pot: ReactNode }) {
  const dit = useApresLaTele(DITES_MS);
  const verdict = useApresLaTele(VERDICT_MS);
  const equipe = joueurs.filter((j) => v.reponses.some((r) => r.joueurId === j.id));
  // Rangées par le serveur, de la plus proche à la plus lointaine.
  const dites = v.reponses.filter((r) => r.valeur !== null);
  const premiers = new Set(dites.filter((r) => r.ecart === dites[0]?.ecart).map((r) => r.joueurId));
  const premier = equipe.findIndex((j) => premiers.has(j.id));
  const mots = new Map<string, ReactNode>();
  for (const { joueurId, valeur, ecart, gain } of dites) mots.set(joueurId, (
    <span className={classes(verdict && (premiers.has(joueurId) ? "cj-mot--premier" : "cj-mot--autre"), "cj-mot")} aria-hidden="true">
      {verdict && gain > 0 && <span className="cj-mot__gain">+{nombre(gain)}</span>}
      <span className="cj-mot__dit">{valeur}{verdict && ecart === 0 && <Icone nom="coche" />}</span>
    </span>
  ));
  const regards = new Map<string, Regard>();
  if (verdict) for (const { joueurId, gain } of v.reponses) if (premiers.has(joueurId) || gain === 0) regards.set(joueurId, premiers.has(joueurId) ? "clin" : "decu");
  return (
    <>
      <ol className="sr-only" aria-label="Réponses, de la plus proche à la plus lointaine">
        {v.reponses.map((r) => (
          <li key={r.joueurId}>{joueurs.find((j) => j.id === r.joueurId)?.pseudo}, {ecartEnClair(r.valeur, r.ecart)}{r.gain > 0 && `, +${nombre(r.gain)}`}</li>
        ))}
      </ol>
      <Colline
        joueurs={equipe}
        faits={verdict ? premiers : undefined}
        mots={dit ? mots : AUCUN_MOT}
        vers={verdict && premier >= 0 ? (premier + 0.5) / equipe.length : LE_POT}
        regards={regards}
        sommet={pot}
      />
    </>
  );
}

// ---------- Le pot, à chaque instant (dessin : ./bocal.tsx) ----------

/** Quatre couloirs pour ce qui entre et quatre pour ce qui sort : deux pièces qui se suivent ne se cachent jamais. */
const ENTREES = [-0.75, 0.25, -0.25, 0.75] as const;
const SORTIES = [-620, 330, -330, 620] as const;

/** Une télé qui arrive en route reprend l’épreuve là où elle en est : le retard devient un délai négatif. */
function useDelais(v: Scene, maintenant: () => number): (ms: number) => string {
  const [avance] = useState(() => (v.etape === "montre" ? v.debutA - maintenant() : 0));
  return (ms) => `${Math.round(avance + ms)}ms`;
}

/** Le pot qui s’ouvre puis se referme, qui reçoit ses pièces, qui attend fermé, puis qui rend son compte. Tout part de l’heure du serveur. */
function TelePot({ v, maintenant }: { v: Scene; maintenant: () => number }) {
  const apres = useDelais(v, maintenant);
  // Un pot plus bas quand il y a peu de pièces, ou pour les voir tomber de haut.
  const forme = v.essai || v.mode === "une-par-une" || v.mode === "perce" ? BAS : GRAND;
  const troue = v.mode === "perce";
  // Le nombre sort du pot, qui se tasse pour lui faire de la place.
  if (v.etape === "revelation") return <div className="cj-pot" style={{ scale: v.essai ? 0.88 : forme === GRAND ? 0.78 : 1 }}><Bocal forme={forme} toile="leve"><Contenu pieces={v.bonNombre} des={v.des} graine={v.pot} forme={forme} compte /></Bocal></div>;
  const depart = v.depart !== null && <><b>{v.depart}</b> au départ</>;
  if (v.etape === "saisie" || v.mouvements.length > 0) {
    return (
      <div className="cj-pot">
        <Bocal forme={forme} toile="posee" troue={troue} etiquette={depart}>
          {v.etape === "montre" && v.mouvements.map((m, i) => m.sens === 1 && <TelePiece key={i} i={i} x={(ENTREES[i % 4] ?? 0) * (forme.col - 56)} delai={apres(m.a)} />)}
        </Bocal>
      </div>
    );
  }
  return (
    <div className="cj-pot">
      <Bocal forme={forme} toile="bouge" delais={`${apres(v.ouvre)}, ${apres(v.ferme)}`} etiquette={"Prêt\u00a0?"}>
        <Contenu pieces={v.pieces} des={v.des} graine={v.pot} forme={forme} />
      </Bocal>
    </div>
  );
}

/** Ce qui s’échappe du pot percé, devant l’équipe : une pièce cachée par un pion serait une pièce mal comptée. */
function TeleSorties({ v, maintenant }: { v: Montre; maintenant: () => number }) {
  const apres = useDelais(v, maintenant);
  return <div className="cj-sorties">{v.mouvements.map((m, i) => m.sens === -1 && <TelePiece key={i} i={i} sort={SORTIES[i % 4]} delai={apres(m.a)} />)}</div>;
}

/** Une pièce qui tombe dans le pot à `x` px du milieu, ou qui en `sort` de ce côté. */
function TelePiece({ i, x = 0, sort, delai }: { i: number; x?: number; sort?: number; delai: string }) {
  const style = { left: `calc(50% + ${Math.round(x)}px)`, animationDelay: delai, "--cj-x": `${sort ?? 0}px` } as CSSProperties;
  const classe = sort === undefined ? "cj-piece cj-piece--entre" : "cj-piece cj-piece--sort";
  return <span className={classe} style={style}><Objet pose={i} taille={112} /></span>;
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneCompteJuste>(vue, ["intro", "montre", "saisie", "revelation", "classement", "resultats"]);
  if (v?.etape === "saisie") return <TelephoneSaisie key={`${v.essai}-${v.pot}`} v={v} maintenant={maintenant} envoyer={envoyer} />;
  return (
    <>
      <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
      {!v || v.etape === "intro" ? (
        <EcranCentre variante="intro" titre="Compte juste">
          <span className="sr-only">{v?.regle ?? "Compte les pièces du pot avant qu’il se ferme\u00a0: le plus proche emporte les points."}</span>
        </EcranCentre>
      ) : v.etape === "montre" ? (
        <EcranCentre
          variante="intro"
          surtitre={<span className="sr-only">{nomDuPot(v)}</span>}
          titre={consigne(v.mode, "Compte")}
          geant={v.depart}
          note={v.essai && "Ensuite, tu écriras ton nombre ici."}
        >
          {v.depart !== null && <b>au départ</b>}
        </EcranCentre>
      ) : v.etape === "revelation" ? (
        <TelephoneCompte key={`${v.essai}-${v.pot}`} v={v} />
      ) : (
        <EcranCentre
          variante={v.rang === 1 ? "envoye" : "resultat"}
          regard={v.rang === 1 ? "clin" : "haut"}
          surtitre={<span className="sr-only">Ton rang{v.etape === "classement" && " avant le dernier pot"}</span>}
          geant={rangOrdinal(v.rang)}
          note={v.etape === "classement" ? annonce(v.points) : v.issue.gagnant ? null : v.issue.departage}
        >
          <b>{points(v.total)}</b>
          {v.etape === "resultats" && v.justes > 0 && <span className="sr-only">, {comptesJustes(v.justes)}</span>}
        </EcranCentre>
      )}
    </>
  );
}

/** Le compte grimpe d’abord à la télé : le téléphone garde ma réponse, puis dit ce qu’elle rapporte. */
function TelephoneCompte({ v }: { v: Extract<VueTelephoneCompteJuste, { etape: "revelation" }> }) {
  const verdict = useApresLaTele(VERDICT_MS);
  if (!verdict) return <EcranCentre variante="envoye" surtitre={v.maReponse === null ? "Tu n’as pas répondu" : "Tu as dit"} geant={v.maReponse ?? "…"} />;
  const proche = v.gain > 0;
  // Trop loin n’est pas faux : sans points, le bon compte prend toute la place.
  const gagne = proche && !v.essai;
  return (
    <EcranCentre
      key="compte"
      variante={proche ? "envoye" : "resultat"}
      regard={proche ? "clin" : "decu"}
      geant={gagne ? `+${nombre(v.gain)}` : v.bonNombre}
      note={v.essai ? <>Le plus petit écart l’emporte.<span className="sr-only"> Cette fois, rien ne compte.</span></> : `Total\u00a0: ${points(v.total)}`}
    >
      {gagne && v.ecart !== 0 && <><b>{v.bonNombre}</b>{"\u00a0"}</>}
      {v.ecart === 0 ? <b>Compte juste{"\u00a0"}!</b> : v.maReponse === null ? "pièces. Tu n’as pas répondu." : `pièces, tu as dit ${v.maReponse}`}
    </EcranCentre>
  );
}

function TelephoneSaisie({ v, maintenant, envoyer }: { v: Extract<VueTelephoneCompteJuste, { etape: "saisie" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  const [saisie, setSaisie] = useState(() => (v.brouillon === null ? "" : String(v.brouillon)));
  const [valeurEnvoyee, noterEnvoi] = useEnvoi(v.valeurEnvoyee);

  const envoye = valeurEnvoyee !== null;
  const compte = Number(saisie);
  const min = Math.max(v.min, COMPTE_JUSTE_MIN);
  const max = Math.min(v.max, COMPTE_JUSTE_MAX);
  const trop = saisie !== "" && compte > max;
  const valide = saisie !== "" && Number.isInteger(compte) && compte >= min && !trop;

  // Tapé mais pas envoyé : le serveur le garde, et le compte si le temps s’arrête.
  const garder = useCallback((texte: string) => {
    const message: MessageCompteJuste = { valeur: texte === "" ? null : Number(texte), brouillon: true };
    envoyer(message);
  }, [envoyer]);
  useBrouillon(valide ? saisie : "", v.brouillon === null ? "" : String(v.brouillon), garder, !envoye);

  const chiffre = useCallback((c: string) => setSaisie((s) => (s.length < 3 ? String(Number(s + c)) : s)), []);
  const effacer = useCallback(() => setSaisie((s) => s.slice(0, -1)), []);
  const valider = useCallback(() => {
    if (!valide || envoye) return;
    const message: MessageCompteJuste = { valeur: compte };
    envoyer(message);
    noterEnvoi(compte);
  }, [valide, envoye, compte, envoyer, noterEnvoi]);

  // Clavier d’ordinateur.
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) chiffre(e.key);
      else if (e.key === "Backspace") effacer();
      // Une touche du pavé a le focus : Entrée la presse, elle n’envoie pas le nombre.
      else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) valider();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [chiffre, effacer, valider]);

  if (envoye) {
    return (
      <>
        <BandeauTour variante="tous" moi={false} />
        <EcranCentre variante="envoye" coche geant={valeurEnvoyee}><span className="sr-only">Réponse envoyée.</span></EcranCentre>
      </>
    );
  }

  return (
    <>
      <BandeauTour variante="tous" moi />
      <Gabarit
        variante="plein"
        consigne={<b>{QUESTION[v.mode]}</b>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      >
        <output className="cj-tel-nombre">
          <span className="sr-only">Ton compte{"\u00a0"}: </span>
          <b key={saisie} data-vide={saisie === "" || undefined}>{saisie || "?"}</b>
          {trop ? `${max} au plus.` : v.depart !== null && `${v.depart}\u00a0au départ`}
        </output>
        <Clavier variante="chiffres" peutEnvoyer={valide} surLettre={chiffre} surEffacer={effacer} surEnvoyer={valider} />
      </Gabarit>
    </>
  );
}

export const compteJuste: ModuleMiniJeu = { Tele, Telephone };
