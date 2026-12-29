"use client";

// « Tout pour ma pomme » au téléphone : choisir en secret, découvrir son gain. Le coffre et les cloches sont à la télé ; ici, un
// seul geste par écran.
//
// SECRET. Un voisin regarde cet écran. Rien n’y distingue un partage d’une rafle avant le bilan : ni mot, ni dessin, ni
// couleur, ni attribut, ni vibration (ce jeu n’en a aucune), ni durée. Seul l’œil maintenu montre le choix.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ChoixPomme, VueTelephonePomme } from "@blink/shared";
import { BandeauTour, Bouton, Choix, EcranCentre, Gabarit, Message, Minuteur } from "../../composants";
import { insecables, pluriel, signe } from "../../lib/format";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { DessinChoix, DessinCloche, DessinCoffre, DessinOeil } from "./dessins";
import { bilanDe, enPieces, MON_CHOIX, optionsChoix, rappelVoleurs, type VueJeu } from "./logique";
import "./telephone-pomme.css";

/** Sans confirmation du serveur au bout de ce temps, le message est considéré comme perdu : on redemande. */
const SANS_REPONSE_MS = 3000;
/** Un écran qui vient d’arriver ignore l’appui destiné au précédent. */
const APPUI_EN_TROP_MS = 350;
/** Durée d’appui avant que l’œil ne s’ouvre : un appui par erreur ne montre rien. */
const OUVRIR_OEIL_MS = 180;

const chocolat = (n: number) => `${enPieces(n)} en chocolat`;

type PropsJeu = Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer"> & { v: VueJeu };

export function Telephone({ vue, etat, joueur, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephonePomme>(vue, ["intro", "jeu", "resultats"]);
  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Tout pour ma pomme" note="Garde ton choix pour toi.">
        <p>{insecables(v?.regle ?? "En secret, partage le coffre ou rafle-le.")}</p>
      </EcranCentre>
    );
  }
  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.departage ?? undefined}>
        <p><b>{chocolat(v.pieces)}</b></p>
        <p>{pluriel(v.rafles, "rafle", "rafles")}</p>
        {v.plusGrosCoup > 0 && <p>Ton plus gros coup{"\u00a0"}: {signe(v.plusGrosCoup)}</p>}
      </EcranCentre>
    );
  }
  const cle = `${v.entrainement}-${v.mode}-${v.manche.numero}`;
  if (v.mode === "choix") return <TelephoneChoix key={cle} v={v} maintenant={maintenant} envoyer={envoyer} />;
  return (
    <>
      <BandeauTour variante="attente" moi={false} />
      {v.mode === "annonce" && <TelephoneAnnonce key={cle} v={v} />}
      {v.mode === "revelation" && <TelephoneCloches />}
      {v.mode === "bilan" && <TelephoneBilan key={cle} v={v} nomDe={(id) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? "Quelqu’un"} />}
    </>
  );
}

// ---------- Rien à faire : le coffre arrive, les cloches se lèvent ----------

function TelephoneAnnonce({ v }: { v: VueJeu }) {
  return (
    <EcranCentre surtitre={v.manche.titre} geant={<span className="pom-image"><DessinCoffre /></span>} note={v.entrainement ? "Cette fois, rien ne compte." : `Tu as ${chocolat(v.moi.pieces)}.`}>
      <p className="pom-titre">{enPieces(v.coffre)} dans le coffre</p>
    </EcranCentre>
  );
}

function TelephoneCloches() {
  return (
    <EcranCentre geant={<span className="pom-image"><DessinCloche /></span>}>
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

// ---------- Choix : deux boutons, puis un écran qui ne dit rien ----------

function TelephoneChoix({ v, maintenant, envoyer }: PropsJeu) {
  const { montre, perdu, toucher } = useTouche<ChoixPomme>(v.monChoix);
  const [rouvert, setRouvert] = useState(false);
  const minuteur = <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />;
  const enregistre = montre !== null && !rouvert && !perdu;
  const choisir = (choix: ChoixPomme) => {
    toucher(choix);
    setRouvert(false);
    envoyer({ manche: v.manche.numero, choix });
  };
  return (
    <>
      <BandeauTour variante="tous" moi={!enregistre} consigne={enregistre ? undefined : "Choisis en secret."} repondu={v.ontChoisi.length} attendus={v.attendus} />
      {enregistre
        ? <TelephoneSousCloche choix={montre} minuteur={minuteur} changer={() => setRouvert(true)} />
        : <TelephoneDeuxBoutons v={v} minuteur={minuteur} dejaChoisi={montre !== null} perdu={perdu} choisir={choisir} />}
    </>
  );
}

interface PropsDeuxBoutons {
  v: VueJeu;
  minuteur: ReactNode;
  /** Il revient sur son choix. L’écran le dit, sans dire lequel. */
  dejaChoisi: boolean;
  perdu: boolean;
  choisir: (choix: ChoixPomme) => void;
}

/** Les deux boutons, et la règle dessous. En y revenant, rien ne rappelle l’ancien choix. */
export function TelephoneDeuxBoutons({ v, minuteur, dejaChoisi, perdu, choisir }: PropsDeuxBoutons) {
  const pret = useEcranPret();
  return (
    <Gabarit
      variante="plein"
      consigne={<h1 className="pom-coffre">{enPieces(v.coffre)} dans le coffre</h1>}
      minuteur={minuteur}
      bas={
        <>
          {perdu && <Message variante="erreur">Ton choix n’est pas parti. Touche encore.</Message>}
          <p className="pom-regle">{rappelVoleurs(v.mise)}</p>
          {!perdu && dejaChoisi && <p className="pom-regle"><b>Si tu ne touches rien, ton choix reste.</b></p>}
        </>
      }
    >
      <div className="pom-options">
        {/* `valeur` reste `null`, même en revenant sur son choix : l’ancien ne doit pas se voir. */}
        <Choix
          variante="cartes"
          colonnes={1}
          etiquette="Ton choix secret"
          valeur={null}
          surChoix={(choix) => { if (pret()) choisir(choix); }}
          options={optionsChoix(v).map(({ valeur, nom, detail }) => ({
            valeur,
            libelle: (
              <span className="pom-option">
                <DessinChoix quoi={valeur} />
                <span className="pom-option__nom">{nom}</span>
                <span className="pom-option__detail">{detail}</span>
              </span>
            ),
          }))}
        />
      </div>
    </Gabarit>
  );
}

/** Choix enregistré. `choix` ne sert qu’à l’œil maintenu : tant qu’il est fermé, il n’est nulle part dans la page. */
export function TelephoneSousCloche({ choix, minuteur, changer }: { choix: ChoixPomme; minuteur: ReactNode; changer: () => void }) {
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
      consigne={<div role="status"><h1>Choix enregistré</h1><p className="pom-doux">Personne ne saura avant les cloches.</p></div>}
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

function TelephoneBilan({ v, nomDe }: { v: VueJeu; nomDe: (id: string) => string }) {
  const { choix, titre, texte } = bilanDe(v, nomDe);
  return (
    <EcranCentre surtitre={choix && <span className="pom-geste"><DessinChoix quoi={choix} /></span>} titre={titre} geant={v.gain === 0 ? "0" : signe(v.gain)} ton={v.gain < 0 ? "perte" : "neutre"} note={v.entrainement ? "C’était pour de faux." : `Tu as ${chocolat(v.moi.pieces)}.`}>
      <p className="pom-raison">{texte}</p>
    </EcranCentre>
  );
}
