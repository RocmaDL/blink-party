"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Evenement, EtatPublic } from "@blink/shared";
import { chargerConfig } from "../lib/config";
import { useCompteARebours } from "../lib/horloge";
import { abonnerSon, debloquerSon, lireSonCoupe, reglerSonCoupe, sonDebloque } from "../lib/son";
import { arreterBoucle, demarrerBoucle, jouerSon } from "../lib/sons";
import { useSalle, type VueMiniJeu, type StatutSalle } from "../lib/salle";
import { Ciel } from "./Ciel";
import { Echelle } from "./Echelle";
import { EcranJeu } from "./EcranJeu";
import { BlinksFilants, Podium, Recompenses } from "./Fin";
import { Lobby } from "./Lobby";
import { HoteMiniJeu, TransitionClin } from "./MiniJeuTele";
import { useJournal } from "./mise-en-scene";
import { PlateauGodot } from "./PlateauGodot";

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

function BoutonSon({ groupe, surDeblocage }: { groupe: Groupe; surDeblocage: () => void }) {
  const coupe = useSyncExternalStore(abonnerSon, lireSonCoupe, () => false);
  const [actif, setActif] = useState(false);
  useEffect(() => {
    const debloquer = () => {
      const ok = debloquerSon() || sonDebloque();
      setActif(ok);
      if (ok) surDeblocage();
    };
    window.addEventListener("pointerdown", debloquer);
    window.addEventListener("keydown", debloquer);
    return () => {
      window.removeEventListener("pointerdown", debloquer);
      window.removeEventListener("keydown", debloquer);
    };
  }, [surDeblocage]);
  // Sur le plateau, le bouton ne reste que tant que le son n’est pas débloqué (Godot occupe l’écran).
  if (groupe === "jeu" && actif && !coupe) return null;
  return (
    <button
      type="button"
      className={`btn-son ${actif && !coupe ? "btn-son--actif" : ""} ${groupe === "lobby" ? "btn-son--lobby" : ""}`}
      aria-pressed={coupe}
      onClick={() => {
        debloquerSon();
        setActif(true);
        reglerSonCoupe(!coupe);
        if (coupe) {
          jouerSon("pret");
          surDeblocage();
        } else {
          arreterBoucle("musique_lobby");
        }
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
      jouerSon("transition");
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
  /** Godot a fini de jouer ces événements : retirés de la file, `tele:fini` envoyé au serveur. */
  confirmerJoues: (ids: string[]) => void;
  abonnerEvenements: (cb: (lot: Evenement[]) => void) => () => void;
  maintenant: () => number;
  urlPublique: string;
  vueMiniJeu: VueMiniJeu | null;
  statut?: StatutSalle;
}

export function EcranTele({ etat, evenements, confirmerJoues, abonnerEvenements, maintenant, urlPublique, vueMiniJeu, statut = "connecte" }: PropsEcranTele) {
  const journal = useJournal(abonnerEvenements, etat.tour);
  const secondes = useCompteARebours(etat.phaseFinA, maintenant);
  const groupe = groupeDe(etat);
  const { affiche, rideau } = usePaupieres(groupe);

  // Musique du lobby (si le manifeste la fournit) : démarre une fois le son débloqué, s’arrête au départ.
  const surDeblocage = useCallback(() => {
    if (affiche === "lobby") setTimeout(() => demarrerBoucle("musique_lobby"), 150);
  }, [affiche]);
  useEffect(() => {
    if (affiche !== "lobby") arreterBoucle("musique_lobby");
  }, [affiche]);

  // Dernières secondes d’un mini-jeu : un tic par seconde.
  useEffect(() => {
    if (affiche === "mini_jeu" && secondes !== null && secondes > 0 && secondes <= 3) jouerSon("compteur_tic");
  }, [affiche, secondes]);

  const vue = vueMiniJeu && etat.miniJeu && vueMiniJeu.miniJeuId === etat.miniJeu.id ? vueMiniJeu.vue : (vueMiniJeu?.vue ?? null);

  return (
    <>
      <Ciel />
      <PlateauGodot etat={etat} evenementsEnAttente={evenements} abonnerEvenements={abonnerEvenements} confirmerJoues={confirmerJoues} visible={affiche === "jeu"} />
      {affiche === "lobby" && <Lobby etat={etat} urlPublique={urlPublique} />}
      {affiche === "jeu" && <EcranJeu etat={etat} secondes={secondes} />}
      {affiche === "clin" && <TransitionClin etat={etat} />}
      {affiche === "mini_jeu" && <HoteMiniJeu etat={etat} vue={vue} maintenant={maintenant} secondes={secondes} />}
      {affiche === "recompenses" && <Recompenses etat={etat} journal={journal} />}
      {affiche === "filants" && <BlinksFilants etat={etat} />}
      {affiche === "podium" && <Podium etat={etat} />}
      <div className={`paupieres ${rideau}`} aria-hidden="true" />
      {statut !== "connecte" && <div className="reconnexion" role="status">Reconnexion…</div>}
      <BoutonSon groupe={affiche} surDeblocage={surDeblocage} />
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
        confirmerJoues={salle.confirmerJoues}
        abonnerEvenements={salle.abonnerEvenements}
        maintenant={salle.maintenant}
        urlPublique={urlPublique || (typeof window !== "undefined" ? window.location.origin : "")}
        vueMiniJeu={salle.vueMiniJeu}
        statut={statut}
      />
    );
  }, [etat, statut, code, salle.evenements, salle.confirmerJoues, salle.abonnerEvenements, salle.maintenant, urlPublique, salle.vueMiniJeu]);

  return (
    <Echelle>
      {!etat && <Ciel />}
      {contenu}
    </Echelle>
  );
}
