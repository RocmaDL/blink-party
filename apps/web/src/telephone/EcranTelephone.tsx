"use client";

import { useEffect, useRef, useState } from "react";
import type { EtatPrive, EtatPublic, MessagesClient } from "@blink/shared";
import Link from "next/link";
import { Pion } from "../da";
import { trouverMiniJeu } from "../mini-jeux";
import type { StatutSalle, VueMiniJeu, ErreurServeur } from "../lib/salle";
import { Entete, Compteurs, MessageErreur, styleJoueur } from "./commun";
import { AchatBlink, Attente, Cible, Inventaire, ObjetGratuit, Route, Station } from "./Ecrans";
import { AttenteTour } from "./AttenteTour";
import { DeOrdre, MonTour } from "./MonTour";
import { actionAffichable, creerVibreur, estMonTour, type Vibreur } from "./tour";
import { RangFinal } from "./Fin";
import { Profil } from "./Profil";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

export interface PropsEcranTelephone {
  etat: EtatPublic | null;
  prive: EtatPrive | null;
  statut: StatutSalle;
  vueMiniJeu: VueMiniJeu | null;
  erreur: ErreurServeur | null;
  envoyer: Envoyer;
  maintenant: () => number;
}

const TEXTE_ATTENTE: Record<string, string> = {
  ordre_passage: "Les dés d’ordre roulent sur la télé",
  annonce_tour: "Un nouveau tour commence",
  tour_joueur: "Ça joue sur la télé",
  transition_mini_jeu: "Un clin d’œil arrive",
  recompenses: "Les gains se distribuent",
  bonus_fin: "Les Blinks filants tombent",
  mini_jeu: "Le mini-jeu est en cours",
};

function ToastErreur({ erreur }: { erreur: ErreurServeur | null }) {
  const [masque, setMasque] = useState<number | null>(null);
  useEffect(() => {
    if (!erreur) return;
    const id = setTimeout(() => setMasque(erreur.n), 4500);
    return () => clearTimeout(id);
  }, [erreur]);
  if (!erreur || masque === erreur.n) return null;
  return <MessageErreur>{erreur.message}</MessageErreur>;
}

export function EcranTelephone({ etat, prive, statut, vueMiniJeu, erreur, envoyer, maintenant }: PropsEcranTelephone) {
  const [onglet, setOnglet] = useState<"jeu" | "objets">("jeu");
  const [edition, setEdition] = useState(false);
  const [revoila, setRevoila] = useState(false);

  // « Te revoilà » 1 s après une reconnexion.
  const precedent = useRef(statut);
  useEffect(() => {
    const etaitCoupe = precedent.current === "reconnexion";
    precedent.current = statut;
    if (etaitCoupe && statut === "connecte") {
      setRevoila(true);
      const id = setTimeout(() => setRevoila(false), 1000);
      return () => clearTimeout(id);
    }
  }, [statut]);

  // Vibration de 200 ms quand mon tour arrive (si l’appareil sait vibrer).
  const monTour = !!etat && !!prive && estMonTour(etat, prive);
  const vibreur = useRef<Vibreur | null>(null);
  useEffect(() => {
    vibreur.current ??= creerVibreur((ms) => {
      try {
        navigator.vibrate?.(ms);
      } catch {
        /* pas de vibration */
      }
    }, 200);
    vibreur.current.maj(monTour);
  }, [monTour]);

  if (statut === "introuvable") {
    return (
      <main className="tel bp-tel">
        <div className="tel__corps">
          <div className="tel__centre" style={{ flex: 1, justifyContent: "center" }}>
            <h1>Cette partie n’existe plus</h1>
            <p className="doux">Vérifie le code sur la télé, ou scanne de nouveau le QR code.</p>
            <Link className="bp-bouton" href="/j" style={{ textDecoration: "none" }}>Saisir un code</Link>
          </div>
        </div>
      </main>
    );
  }

  if (!etat || !prive) {
    return (
      <main className="tel bp-tel">
        <div className="tel__corps">
          <div className="tel__centre" style={{ flex: 1, justifyContent: "center" }}>
            <h1>{statut === "reconnexion" ? "Reconnexion…" : "On te rejoint…"}</h1>
          </div>
        </div>
      </main>
    );
  }

  const moi = etat.joueurs.find((j) => j.id === prive.joueurId) ?? null;
  const action = actionAffichable(etat, prive);
  const capitaine = prive.estCapitaine;
  const enJeu = etat.phase !== "lobby";

  let corps;
  if (revoila && moi) {
    corps = (
      <div className="tel__corps revoila">
        <div className="tel__centre" style={{ flex: 1, justifyContent: "center" }}>
          <Pion astre={moi.astre} couleur={moi.couleur} taille={140} />
          <h1>Te revoilà</h1>
        </div>
      </div>
    );
  } else if (!moi || action?.type === "profil" || edition) {
    corps = (
      <Profil
        key={`${prive.profilPropose?.pseudo ?? ""}-${edition ? "e" : "n"}`}
        etat={etat}
        prive={prive}
        moi={edition && moi ? { astre: moi.astre, couleur: moi.couleur, pseudo: moi.pseudo } : null}
        titre={edition ? "Ton profil" : "Bienvenue à bord"}
        bouton={edition ? "C’est moi" : "Embarquer"}
        envoyer={(p) => envoyer("profil", p)}
        surValide={() => edition && setTimeout(() => setEdition(false), 300)}
      />
    );
  } else if (etat.phase === "podium") {
    corps = <RangFinal etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} />;
  } else if (action?.type === "objet_gratuit") {
    corps = <ObjetGratuit action={action} prive={prive} envoyer={envoyer} />;
  } else if (action?.type === "cible") {
    corps = <Cible action={action} etat={etat} envoyer={envoyer} />;
  } else if (action?.type === "de_ordre") {
    corps = <DeOrdre envoyer={envoyer} />;
  } else if (action?.type === "mon_tour") {
    corps = <MonTour etat={etat} prive={prive} action={action} envoyer={envoyer} maintenant={maintenant} />;
  } else if (action?.type === "route") {
    corps = <Route key={`${etat.tour}-${etat.joueurActifId}-${action.parDefaut}`} action={action} etat={etat} envoyer={envoyer} maintenant={maintenant} />;
  } else if (action?.type === "blink") {
    corps = <AchatBlink action={action} moi={moi} etat={etat} envoyer={envoyer} maintenant={maintenant} />;
  } else if (action?.type === "station") {
    corps = <Station action={action} moi={moi} prive={prive} envoyer={envoyer} etat={etat} maintenant={maintenant} />;
  } else if (action?.type === "mini_jeu" && etat.miniJeu) {
    const mod = trouverMiniJeu(etat.miniJeu.id);
    corps = mod ? (
      <mod.Telephone vue={vueMiniJeu?.vue ?? null} etat={etat} prive={prive} joueur={moi} maintenant={maintenant} envoyer={(message) => envoyer("miniJeu", { message })} />
    ) : (
      <div className="tel__corps"><div className="tel__centre" style={{ flex: 1, justifyContent: "center" }}><h1>{etat.miniJeu.nom}</h1><p className="doux">Regarde la télé pour jouer.</p></div></div>
    );
  } else if (!enJeu) {
    corps = <Attente etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} surProfil={() => setEdition(true)} />;
  } else if (etat.phase === "tour_joueur" || etat.phase === "ordre_passage" || etat.phase === "annonce_tour") {
    corps = <AttenteTour etat={etat} prive={prive} moi={moi} />;
  } else {
    corps = (
      <div className="tel__corps">
        <div className="tel__centre" style={{ flex: 1, justifyContent: "center" }}>
          <Pion astre={moi.astre} couleur={moi.couleur} taille={120} />
          <h1>Regarde la télé</h1>
          <p className="doux">{TEXTE_ATTENTE[etat.phase] ?? "Ça se passe sur la télé"}</p>
        </div>
      </div>
    );
  }

  const montrerOnglets = !!moi && enJeu && etat.phase !== "podium" && action?.type !== "mini_jeu" && !edition;
  const pleinEcran = !moi || action?.type === "profil" || edition || etat.phase === "podium";

  return (
    <main className="tel bp-tel" style={styleJoueur(moi?.couleur ?? null)}>
      {statut === "reconnexion" && <div className="reco-tel" role="status">Reconnexion…</div>}
      {moi && !pleinEcran && <Entete joueur={moi} etat={etat} capitaine={capitaine} />}
      {moi && enJeu && !pleinEcran && <Compteurs joueur={moi} />}
      {montrerOnglets && onglet === "objets" ? (
        <div className="tel__corps">
          <Inventaire prive={prive} />
          <p className="doux">Tes objets restent secrets : personne d’autre ne les voit.</p>
        </div>
      ) : (
        corps
      )}
      {erreur && (
        <div style={{ padding: "0 var(--tel-marge) var(--e-3)" }}>
          <ToastErreur erreur={erreur} />
        </div>
      )}
      {montrerOnglets && (
        <nav className="onglets" role="tablist" aria-label="Navigation">
          <button type="button" role="tab" aria-selected={onglet === "jeu"} onClick={() => setOnglet("jeu")}>Jeu</button>
          <button type="button" role="tab" aria-selected={onglet === "objets"} onClick={() => setOnglet("objets")}>Mes objets</button>
        </nav>
      )}
    </main>
  );
}
