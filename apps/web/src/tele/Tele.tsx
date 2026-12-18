"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Evenement, EtatPublic } from "@blink/shared";
import { chargerConfig } from "../lib/config";
import { useCompteARebours } from "../lib/horloge";
import { abonnerSon, debloquerSon, jouer, lireSonCoupe, reglerSonCoupe, sonDebloque } from "../lib/son";
import { useSalle, type VueMiniJeu, type StatutSalle } from "../lib/salle";
import { Ciel } from "./Ciel";
import { Echelle } from "./Echelle";
import { EcranJeu } from "./EcranJeu";
import { BlinksFilants, Podium, Recompenses } from "./Fin";
import { Lobby } from "./Lobby";
import { HoteMiniJeu, TransitionClin } from "./MiniJeuTele";
import { useMiseEnScene } from "./mise-en-scene";
import { SceneTele } from "./Scenes";

type Groupe = "lobby" | "jeu" | "clin" | "mini_jeu" | "recompenses" | "filants" | "podium";

export function groupeDe(etat: EtatPublic): Groupe {
  switch (etat.phase) {
    case "lobby":
      return "lobby";
    case "transition_mini_jeu":
      return "clin";
    case "mini_jeu":
      return "mini_jeu";
    case "recompenses":
      return "recompenses";
    case "bonus_fin":
      return "filants";
    case "podium":
      return "podium";
    default:
      return "jeu";
  }
}

function BoutonSon() {
  const coupe = useSyncExternalStore(abonnerSon, lireSonCoupe, () => false);
  const [actif, setActif] = useState(false);
  useEffect(() => {
    const debloquer = () => setActif(debloquerSon() || sonDebloque());
    window.addEventListener("pointerdown", debloquer);
    window.addEventListener("keydown", debloquer);
    return () => {
      window.removeEventListener("pointerdown", debloquer);
      window.removeEventListener("keydown", debloquer);
    };
  }, []);
  return (
    <button
      type="button"
      className="btn-son"
      aria-pressed={coupe}
      onClick={() => {
        debloquerSon();
        setActif(true);
        reglerSonCoupe(!coupe);
        if (coupe) jouer("clin");
      }}
    >
      {coupe ? "Son coupé" : actif ? "Son actif" : "Activer le son"}
    </button>
  );
}

/** Rideau « paupières » : se ferme, change d’écran dans le noir, se rouvre (600 ms en tout). */
function usePaupieres(groupe: Groupe) {
  const [affiche, setAffiche] = useState<Groupe>(groupe);
  const [rideau, setRideau] = useState<"" | "fermees" | "ouvertes">("");
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    if (groupe === affiche) return;
    const t0 = setTimeout(() => {
      setRideau("fermees");
      jouer("paupieres");
    }, 0);
    const t1 = setTimeout(() => {
      setAffiche(groupe);
      setRideau("ouvertes");
    }, 320);
    const t2 = setTimeout(() => setRideau(""), 640);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [groupe, affiche]);
  return { affiche, rideau };
}

export interface PropsEcranTele {
  etat: EtatPublic;
  evenements: Evenement[];
  marquerJoues: (ids: string[]) => void;
  abonnerEvenements: (cb: (lot: Evenement[]) => void) => () => void;
  maintenant: () => number;
  urlPublique: string;
  vueMiniJeu: VueMiniJeu | null;
  statut?: StatutSalle;
}

export function EcranTele({ etat, evenements, marquerJoues, abonnerEvenements, maintenant, urlPublique, vueMiniJeu, statut = "connecte" }: PropsEcranTele) {
  const nomDe = useCallback((id: string) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? "Quelqu’un", [etat.joueurs]);
  const { pastilles, bandeau, scene, journal } = useMiseEnScene(abonnerEvenements, nomDe, etat.tour);
  const secondes = useCompteARebours(etat.phaseFinA, maintenant);
  const groupe = groupeDe(etat);
  const { affiche, rideau } = usePaupieres(groupe);

  // Mira : 2 s au plus, quand un Coup de pouce est annoncé.
  const [miraVisible, setMiraVisible] = useState(false);
  useEffect(() => {
    if (!bandeau?.coupDePouce) return;
    const debut = setTimeout(() => setMiraVisible(true), 0);
    const id = setTimeout(() => setMiraVisible(false), 2000);
    return () => {
      clearTimeout(debut);
      clearTimeout(id);
    };
  }, [bandeau?.id, bandeau?.coupDePouce]);

  const vue = vueMiniJeu && etat.miniJeu && vueMiniJeu.miniJeuId === etat.miniJeu.id ? vueMiniJeu.vue : (vueMiniJeu?.vue ?? null);

  return (
    <>
      <Ciel />
      {affiche === "lobby" && <Lobby etat={etat} urlPublique={urlPublique} />}
      {etat.phase !== "lobby" && (
        <EcranJeu
          etat={etat}
          evenements={evenements}
          onEvenementsJoues={marquerJoues}
          pastilles={pastilles}
          bandeau={bandeau}
          journal={journal}
          secondes={secondes}
          miraVisible={miraVisible}
          masquee={affiche !== "jeu"}
        />
      )}
      {affiche === "clin" && <TransitionClin etat={etat} />}
      {affiche === "mini_jeu" && <HoteMiniJeu etat={etat} vue={vue} maintenant={maintenant} secondes={secondes} />}
      {affiche === "recompenses" && <Recompenses etat={etat} journal={journal} />}
      {affiche === "filants" && <BlinksFilants etat={etat} />}
      {affiche === "podium" && <Podium etat={etat} />}
      {scene && affiche === "jeu" && <SceneTele key={scene.cle} etat={etat} scene={scene} />}
      <div className={`paupieres ${rideau}`} aria-hidden="true" />
      {statut !== "connecte" && <div className="reconnexion" role="status">Reconnexion…</div>}
      <BoutonSon />
    </>
  );
}

export function Tele({ code }: { code: string }) {
  const salle = useSalle({ role: "tele", code });
  const [urlPublique, setUrlPublique] = useState("");
  useEffect(() => {
    let ok = true;
    chargerConfig().then((c) => ok && setUrlPublique(c.urlPublique));
    return () => {
      ok = false;
    };
  }, []);

  const { etat, statut } = salle;
  const contenu = useMemo(() => {
    if (statut === "introuvable") {
      return (
        <div className="tele-ecran">
          <div className="attente-tele">
            <div>
              <h1 className="t-titre">Cette partie n’existe plus</h1>
              <p className="t-consigne t-doux" style={{ margin: "24px 0 40px" }}>Le code {code} ne correspond à aucune partie en cours.</p>
              <Link className="btn-tele" href="/">Nouvelle partie</Link>
            </div>
          </div>
        </div>
      );
    }
    if (!etat) {
      return (
        <div className="tele-ecran">
          <div className="attente-tele">
            <h1 className="t-titre">{statut === "reconnexion" ? "Reconnexion…" : "Le ciel s’allume…"}</h1>
          </div>
        </div>
      );
    }
    return (
      <EcranTele
        etat={etat}
        evenements={salle.evenements}
        marquerJoues={salle.marquerJoues}
        abonnerEvenements={salle.abonnerEvenements}
        maintenant={salle.maintenant}
        urlPublique={urlPublique || (typeof window !== "undefined" ? window.location.origin : "")}
        vueMiniJeu={salle.vueMiniJeu}
        statut={statut}
      />
    );
  }, [etat, statut, code, salle.evenements, salle.marquerJoues, salle.abonnerEvenements, salle.maintenant, urlPublique, salle.vueMiniJeu]);

  return (
    <Echelle>
      {!etat && <Ciel />}
      {contenu}
    </Echelle>
  );
}
