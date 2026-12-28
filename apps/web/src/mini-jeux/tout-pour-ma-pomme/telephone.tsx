"use client";

// « Tout pour ma pomme » au téléphone : promettre, choisir en secret, découvrir son gain. Le coffre et les cloches sont à la
// télé ; ici, un seul geste par écran.
//
// SECRET. Un voisin regarde cet écran. Rien n’y distingue un partage d’une rafle avant le bilan : ni mot, ni dessin, ni
// couleur, ni attribut, ni vibration (ce jeu n’en a aucune), ni durée. Seul l’œil maintenu montre le choix.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ChoixPomme, JoueurPublic, PromessePomme, VueTelephonePomme } from "@blink/shared";
import { Bouton, Choix, EcranCentre, Gabarit, Icone, Message, Minuteur, PionJoueur } from "../../composants";
import { insecables, pluriel, signe } from "../../lib/format";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { DessinChoix, DessinCloche, DessinCoffre, DessinOeil } from "./dessins";
import { autresDuCoffre, bilanDe, MON_CHOIX, optionsChoix, PROMESSES, primeDe, promesseDe, type VueJeu } from "./logique";
import "./telephone-pomme.css";

/** Sans confirmation du serveur au bout de ce temps, le message est considéré comme perdu : on redemande. */
const SANS_REPONSE_MS = 3000;
/** Un écran qui vient d’arriver ignore l’appui destiné au précédent. */
const APPUI_EN_TROP_MS = 350;
/** Durée d’appui avant que l’œil ne s’ouvre : un appui par erreur ne montre rien. */
const OUVRIR_OEIL_MS = 180;

const chocolat = (n: number) => `${pluriel(n, "pièce", "pièces")} en chocolat`;

type PropsJeu = Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer"> & { v: VueJeu; joueurDe: (id: string) => JoueurPublic | undefined; nomDe: (id: string) => string };

export function Telephone({ vue, etat, joueur, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephonePomme>(vue, ["intro", "jeu", "resultats"]);
  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Tout pour ma pomme" note="Mentir ne coûte rien, mais ça se voit.">
        <p>{insecables(v?.regle ?? "Promets ce que tu veux, puis choisis en secret : partager le coffre, ou tout rafler.")}</p>
      </EcranCentre>
    );
  }
  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.departage ?? undefined}>
        <p><b>{chocolat(v.pieces)}</b></p>
        <p>{pluriel(v.rafles, "rafle", "rafles")}, {pluriel(v.mensonges, "promesse rompue", "promesses rompues")}</p>
        {v.plusGrosCoup > 0 && <p>Ton plus gros coup{"\u00a0"}: {signe(v.plusGrosCoup)}</p>}
      </EcranCentre>
    );
  }
  const joueurDe = (id: string) => etat.joueurs.find((j) => j.id === id);
  const props: PropsJeu = { v, joueurDe, nomDe: (id) => joueurDe(id)?.pseudo ?? "quelqu’un", maintenant, envoyer };
  const cle = `${v.mode}-${v.manche.numero}`;
  if (v.mode === "annonce") return <TelephoneAnnonce key={cle} {...props} />;
  if (v.mode === "parole") return <TelephoneParole key={cle} {...props} />;
  if (v.mode === "choix") return <TelephoneChoix key={cle} {...props} />;
  if (v.mode === "bilan") return <TelephoneBilan key={cle} {...props} />;
  return <TelephoneCloches />;
}

// ---------- Rien à faire : le coffre arrive, les cloches se lèvent ----------

/** La télé compte les pièces et annonce le coup : ici, seulement ce qu’elle ne peut pas dire à chacun, avec qui on joue. */
function TelephoneAnnonce({ v, joueurDe }: PropsJeu) {
  const { manche } = v;
  return (
    <EcranCentre surtitre={manche.titre} geant={<span className="pom-image"><DessinCoffre /></span>} note="Regarde la télé.">
      <p className="pom-titre">{manche.format === "duo" ? "Un coffre à te disputer avec" : "Un coffre pour toute la table"}</p>
      {manche.format === "duo" && (
        <span className="pom-face">
          {autresDuCoffre(v).map((id) => {
            const j = joueurDe(id);
            return j && <PionJoueur key={id} variante="pastille" joueur={j} />;
          })}
        </span>
      )}
    </EcranCentre>
  );
}

function TelephoneCloches() {
  return (
    <EcranCentre geant={<span className="pom-image"><DessinCloche /></span>} note="Regarde la télé.">
      <p className="pom-titre">Les cloches se lèvent</p>
    </EcranCentre>
  );
}

// ---------- Ce qu’on touche : montré tout de suite, redemandé si le message s’est perdu ----------

interface Touche<T> {
  /** Ce qu’il faut montrer : le dernier appui, puis ce que le serveur a gardé. */
  montre: T | null;
  /** Le dernier appui n’est jamais arrivé. */
  perdu: boolean;
  toucher: (valeur: T) => void;
}

function useTouche<T>(confirme: T | null): Touche<T> {
  const [touche, setTouche] = useState<T | null>(null);
  const [perdue, setPerdue] = useState<T | null>(null);
  const enVol = touche !== null && touche !== confirme;
  useEffect(() => {
    if (!enVol) return;
    const id = window.setTimeout(() => { setTouche(null); setPerdue(touche); }, SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [enVol, touche]);
  const toucher = (valeur: T) => { setTouche(valeur); setPerdue(null); };
  return { montre: enVol ? touche : confirme, perdu: perdue !== null && perdue !== confirme, toucher };
}

function useEcranPret(): () => boolean {
  const arrive = useRef(Infinity);
  useEffect(() => { arrive.current = performance.now(); }, []);
  return useCallback(() => performance.now() - arrive.current > APPUI_EN_TROP_MS, []);
}

// ---------- Parole ----------

function TelephoneParole({ v, maintenant, envoyer }: PropsJeu) {
  const { montre, perdu, toucher } = useTouche<PromessePomme>(v.maPromesse);
  const pret = useEcranPret();
  const promettre = (promesse: PromessePomme) => {
    if (promesse === montre || !pret()) return;
    toucher(promesse);
    envoyer({ manche: v.manche.numero, promesse });
  };
  return (
    <Gabarit
      variante="plein"
      consigne={<><h1>Que promets-tu{"\u00a0"}?</h1><p className="pom-doux">Mentir ne coûte rien, mais ça se voit.</p></>}
      minuteur={<Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      bas={perdu ? <Message variante="erreur">Ta promesse n’est pas partie. Touche encore.</Message> : <p className="pom-note">{montre ? "Toute la table le voit. Tu peux changer." : "Toute la table le verra."}</p>}
    >
      <div className="pom-options">
        <Choix
          variante="cartes"
          colonnes={1}
          etiquette="Ta promesse"
          valeur={montre}
          surChoix={promettre}
          options={PROMESSES.map(({ valeur, bouton }) => ({
            valeur,
            libelle: (
              <span className="pom-option">
                <DessinChoix quoi={valeur} />
                <span className="pom-option__texte">
                  <span className="pom-option__nom">{bouton}</span>
                  <span>{valeur === "mystere" ? "Rien à tenir, rien à gagner" : `${signe(primeDe(v, valeur))} si tu tiens parole`}</span>
                </span>
                {montre === valeur && <Icone nom="coche" taille={26} />}
              </span>
            ),
          }))}
        />
      </div>
    </Gabarit>
  );
}

// ---------- Choix : deux boutons, puis un écran qui ne dit rien ----------

function TelephoneChoix({ v, nomDe, maintenant, envoyer }: PropsJeu) {
  const { montre, perdu, toucher } = useTouche<ChoixPomme>(v.monChoix);
  const [rouvert, setRouvert] = useState(false);
  const minuteur = <Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />;
  if (montre !== null && !rouvert && !perdu) return <TelephoneSousCloche choix={montre} minuteur={minuteur} fuite={v.manche.coup === "fuite"} changer={() => setRouvert(true)} />;
  const choisir = (choix: ChoixPomme) => {
    toucher(choix);
    setRouvert(false);
    envoyer({ manche: v.manche.numero, choix });
  };
  return <TelephoneDeuxBoutons v={v} nomDe={nomDe} minuteur={minuteur} dejaChoisi={montre !== null} perdu={perdu} choisir={choisir} />;
}

interface PropsDeuxBoutons extends Pick<PropsJeu, "v" | "nomDe"> {
  minuteur: ReactNode;
  /** Il revient sur son choix. L’écran le dit, sans dire lequel. */
  dejaChoisi: boolean;
  perdu: boolean;
  choisir: (choix: ChoixPomme) => void;
}

/** Les deux boutons. En y revenant, rien ne rappelle l’ancien choix. */
export function TelephoneDeuxBoutons({ v, nomDe, minuteur, dejaChoisi, perdu, choisir }: PropsDeuxBoutons) {
  const pret = useEcranPret();
  const { maPromesse } = v;
  const promis = maPromesse && promesseDe(maPromesse).rappel;
  const sansPromesse = v.manche.coup === "silence" ? "Chut\u00a0! Personne n’a rien promis." : "Personne ne saura avant les cloches.";
  return (
    <Gabarit
      variante="plein"
      consigne={<><h1>Que fais-tu{"\u00a0"}?</h1><p className="pom-doux">{promis ? `${promis}${maPromesse === "mystere" ? "" : ` Parole tenue\u00a0: ${signe(primeDe(v, maPromesse))}.`}` : sansPromesse}</p></>}
      minuteur={minuteur}
      bas={perdu ? <Message variante="erreur">Ton choix n’est pas parti. Touche encore.</Message> : <p className="pom-note">{dejaChoisi ? "Si tu ne touches rien, ton choix reste." : "Cache ton écran, on te regarde."}</p>}
    >
      <div className="pom-options">
        {/* `valeur` reste `null`, même en revenant sur son choix : l’ancien ne doit pas se voir. */}
        <Choix
          variante="cartes"
          colonnes={1}
          etiquette="Ton choix secret"
          valeur={null}
          surChoix={(choix) => { if (pret()) choisir(choix); }}
          options={optionsChoix(v, nomDe).map(({ valeur, nom, detail, risque }) => ({
            valeur,
            libelle: (
              <span className="pom-option">
                <DessinChoix quoi={valeur} />
                <span className="pom-option__texte"><span className="pom-option__nom">{nom}</span><span>{detail}</span><span className="pom-doux">{risque}</span></span>
              </span>
            ),
          }))}
        />
      </div>
    </Gabarit>
  );
}

/** Choix enregistré. Au coup « fuite », le compte des mains reste à la télé : ici, il bougerait avec mon choix. `choix` ne sert qu’à l’œil maintenu : tant qu’il est fermé, il n’est nulle part dans la page. */
export function TelephoneSousCloche({ choix, minuteur, fuite = false, changer }: { choix: ChoixPomme; minuteur: ReactNode; fuite?: boolean; changer: () => void }) {
  const [voit, setVoit] = useState(false);
  const attente = useRef<number | undefined>(undefined);
  const pret = useEcranPret();
  const fermer = useCallback(() => {
    window.clearTimeout(attente.current);
    setVoit(false);
  }, []);
  const ouvrir = () => {
    window.clearTimeout(attente.current);
    if (pret()) attente.current = window.setTimeout(() => setVoit(true), OUVRIR_OEIL_MS);
  };
  // Le doigt peut se lever n’importe où, et une notification peut passer devant : l’œil se referme dans tous les cas.
  useEffect(() => {
    const fenetre = ["pointerup", "pointercancel", "blur"] as const;
    fenetre.forEach((e) => window.addEventListener(e, fermer));
    document.addEventListener("visibilitychange", fermer);
    return () => {
      window.clearTimeout(attente.current);
      fenetre.forEach((e) => window.removeEventListener(e, fermer));
      document.removeEventListener("visibilitychange", fermer);
    };
  }, [fermer]);
  return (
    <Gabarit
      variante="plein"
      consigne={<div role="status"><h1>Choix enregistré</h1><p className="pom-doux">{fuite ? "Regarde la télé, elle compte les mains." : "Personne ne saura avant les cloches."}</p></div>}
      minuteur={minuteur}
      bas={
        <>
          <Bouton
            large
            variante="secondaire"
            className="pom-oeil"
            icone={<DessinOeil ouvert={voit} />}
            onPointerDown={ouvrir}
            onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) ouvrir(); }}
            onKeyUp={fermer}
            onBlur={fermer}
            onContextMenu={(e) => e.preventDefault()}
          >
            Maintiens pour revoir
          </Bouton>
          <Bouton large variante="secondaire" onClick={() => { if (pret()) changer(); }}>Changer d’avis</Bouton>
        </>
      }
    >
      <div className="pom-sous-cloche">
        <span className="pom-image"><DessinCloche /></span>
        <p className="pom-secret" aria-live="polite">{voit ? MON_CHOIX[choix] : "Au chaud, sous ta cloche."}</p>
      </div>
    </Gabarit>
  );
}

// ---------- Bilan ----------

function TelephoneBilan({ v, nomDe }: PropsJeu) {
  const { choix, titre, texte, tenue, prime } = bilanDe(v, nomDe);
  return (
    <EcranCentre surtitre={choix && <span className="pom-geste"><DessinChoix quoi={choix} /></span>} titre={titre} geant={v.gain > 0 ? signe(v.gain) : "Rien"} ton={v.gain > 0 ? "neutre" : "perte"} note={`Tu en es à ${chocolat(v.moi.pieces)}.`}>
      <p className="pom-raison">{texte}</p>
      {tenue !== null && (
        <p className={`pom-tampon ${tenue ? "" : "pom-tampon--rompue"}`}>
          <Icone nom={tenue ? "coche" : "croix"} />
          {tenue ? `Promesse tenue\u00a0: ${signe(prime)}` : "Promesse rompue"}
        </p>
      )}
    </EcranCentre>
  );
}
