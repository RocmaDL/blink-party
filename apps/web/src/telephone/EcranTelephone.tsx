"use client";

import { useEffect, useRef, useState } from "react";
import type { EtatPrive, EtatPublic, MessagesClient } from "@blink/shared";
import Link from "next/link";
import { Pion } from "../da";
import { trouverMiniJeu } from "../mini-jeux";
import type { StatutSalle, VueMiniJeu, ErreurServeur } from "../lib/salle";
import { Entete, Compteurs, MessageErreur, NotionContexte, styleJoueur } from "./commun";
import { AchatBlink, Attente, Cible, Dialogue, MesFilants, MesObjets, ObjetGratuit, Route, Station } from "./Ecrans";
import { AttenteTour } from "./AttenteTour";
import { DeOrdre, MonTour } from "./MonTour";
import { IntroductionTel } from "./Introduction";
import { actionAffichable, creerVibreur, estMonTour, type Vibreur } from "./tour";
import { RangFinal } from "./Fin";
import { Profil } from "./Profil";
import { MenuBandeau } from "./Menu";
import { FeuilleInvitation, partagerNatif } from "./Invitation";
import { construireInvitation } from "../lib/invitation";
import { BoutonPleinEcran, FeuillePleinEcran, usePleinEcran } from "./PleinEcran";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

export interface PropsEcranTelephone {
  etat: EtatPublic | null;
  prive: EtatPrive | null;
  statut: StatutSalle;
  vueMiniJeu: VueMiniJeu | null;
  erreur: ErreurServeur | null;
  envoyer: Envoyer;
  rejoindre: () => void;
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

export function EcranTelephone({ etat, prive, statut, vueMiniJeu, erreur, envoyer, rejoindre, maintenant }: PropsEcranTelephone) {
  const [onglet, setOnglet] = useState<"jeu" | "objets" | "filants">("jeu");
  const [edition, setEdition] = useState(false);
  const [revoila, setRevoila] = useState(false);
  const [confirmerDepart, setConfirmerDepart] = useState(false);
  const [invitation, setInvitation] = useState(false);
  const [feuillePleinEcran, setFeuillePleinEcran] = useState(false);
  const pleinEcran = usePleinEcran();
  const declencheurInvitation = useRef<HTMLElement | null>(null);

  const aBord = !!etat && !!prive && etat.joueurs.some((j) => j.id === prive.joueurId);
  const enLobby = etat?.phase === "lobby";

  // Feuille « Plein écran » : une seule fois, 5 s après « Embarquer », pendant le lobby, jamais par-dessus autre chose.
  const dejaVuSansBord = useRef(false);
  const etatFeuilles = useRef({ aProposer: false, lobby: false, autre: false });
  useEffect(() => {
    etatFeuilles.current = { aProposer: pleinEcran.aProposer, lobby: !!enLobby, autre: confirmerDepart || invitation || feuillePleinEcran };
  });
  useEffect(() => {
    if (!aBord) {
      if (etat && prive) dejaVuSansBord.current = true;
      return;
    }
    if (!dejaVuSansBord.current) return;
    dejaVuSansBord.current = false;
    const id = setTimeout(() => {
      const e = etatFeuilles.current;
      if (e.aProposer && e.lobby && !e.autre) setFeuillePleinEcran(true);
    }, 5000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aBord]);

  const fermerDepart = () => {
    setConfirmerDepart(false);
    document.querySelector<HTMLElement>("[data-menu-bouton]")?.focus();
  };
  const inviter = async (declencheur?: HTMLElement | null) => {
    declencheurInvitation.current = declencheur ?? null;
    if (!etat) return;
    const faitParLeSysteme = await partagerNatif(construireInvitation(window.location.origin, etat.code));
    if (!faitParLeSysteme) setInvitation(true);
  };
  const fermerInvitation = () => {
    setInvitation(false);
    const d = declencheurInvitation.current;
    (d && d.isConnected ? d : document.querySelector<HTMLElement>("[data-menu-bouton]"))?.focus();
  };

  // Bandeau « Te revoilà » après une reconnexion.
  const precedent = useRef(statut);
  useEffect(() => {
    const etaitCoupe = precedent.current === "reconnexion";
    precedent.current = statut;
    if (etaitCoupe && statut === "connecte") {
      setRevoila(true);
      const id = setTimeout(() => setRevoila(false), 1800);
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

  // Signal visuel court quand mon tour arrive (iOS ne vibre pas) : un éclat d’accent, jamais à la première observation.
  const [eclatTour, setEclatTour] = useState(false);
  const monTourAvant = useRef<boolean | null>(null);
  useEffect(() => {
    const avant = monTourAvant.current;
    monTourAvant.current = monTour;
    if (avant === false && monTour) {
      setEclatTour(true);
      const id = setTimeout(() => setEclatTour(false), 900);
      return () => clearTimeout(id);
    }
  }, [monTour]);

  if (statut === "introuvable") {
    return (
      <main className="tel bp-tel">
        <div className="tel__corps ecran">
          <div className="tel__haut">
            <h1>Cette partie n’existe plus</h1>
            <p className="doux">Vérifie le code sur la télé.</p>
          </div>
          <div className="tel__bas">
            <Link className="bp-bouton bp-bouton--large" href="/j" style={{ textDecoration: "none" }}>Saisir un code</Link>
          </div>
        </div>
      </main>
    );
  }

  if (statut === "retire") {
    return (
      <main className="tel bp-tel">
        <div className="tel__corps ecran">
          <div className="tel__haut">
            <h1>Le Capitaine t’a retiré de la partie</h1>
          </div>
          <div className="tel__bas">
            <button type="button" className="bp-bouton bp-bouton--large" onClick={rejoindre}>Rejoindre à nouveau</button>
          </div>
        </div>
      </main>
    );
  }

  if (statut === "ailleurs") {
    return (
      <main className="tel bp-tel">
        <div className="tel__corps ecran">
          <div className="tel__haut">
            <h1>Partie ouverte dans un autre onglet</h1>
            <p className="doux">Cet appareil joue déjà ailleurs.</p>
          </div>
          <div className="tel__bas">
            <button type="button" className="bp-bouton bp-bouton--large" onClick={rejoindre}>Reprendre ici</button>
          </div>
        </div>
      </main>
    );
  }

  if (statut === "parti") {
    const enPartie = !!etat && etat.phase !== "lobby";
    return (
      <main className="tel bp-tel">
        <div className="tel__corps ecran">
          <div className="tel__haut">
            <h1>Tu as quitté la partie</h1>
            {enPartie && <p className="doux">Un bot joue à ta place.</p>}
          </div>
          {!enPartie && (
            <div className="tel__bas">
              <button type="button" className="bp-bouton bp-bouton--large" onClick={rejoindre}>Rejoindre à nouveau</button>
            </div>
          )}
        </div>
      </main>
    );
  }

  if (!etat || !prive) {
    return (
      <main className="tel bp-tel">
        <div className="tel__corps ecran">
          <div className="tel__haut">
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
  if (!moi || action?.type === "profil" || edition) {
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
  } else if (etat.phase === "introduction") {
    corps = <IntroductionTel etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} maintenant={maintenant} />;
  } else if (action?.type === "objet_gratuit") {
    corps = <ObjetGratuit action={action} prive={prive} envoyer={envoyer} />;
  } else if (action?.type === "cible") {
    corps = <Cible action={action} etat={etat} envoyer={envoyer} />;
  } else if (etat.phase === "ordre_passage" && (action?.type === "de_ordre" || action?.type === "attente" || !action)) {
    corps = <DeOrdre etat={etat} prive={prive} moi={moi} envoyer={envoyer} maintenant={maintenant} />;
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
      <div className="tel__corps ecran"><div className="tel__haut"><h1>{etat.miniJeu.nom}</h1><p className="doux">Regarde la télé pour jouer.</p></div></div>
    );
  } else if (!enJeu) {
    corps = <Attente etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} surInviter={(d) => void inviter(d)} />;
  } else if (etat.phase === "tour_joueur" || etat.phase === "ordre_passage" || etat.phase === "annonce_tour") {
    corps = <AttenteTour etat={etat} prive={prive} moi={moi} />;
  } else {
    corps = (
      <div className="tel__corps ecran">
        <div className="tel__haut">
          <div className="tel__heros"><Pion astre={moi.astre} couleur={moi.couleur} taille={96} /></div>
          <h1>Regarde la télé</h1>
          <p className="doux">{TEXTE_ATTENTE[etat.phase] ?? "Ça se passe sur la télé"}</p>
        </div>
      </div>
    );
  }

  const montrerOnglets = !!moi && enJeu && etat.phase !== "podium" && etat.phase !== "introduction" && action?.type !== "mini_jeu" && !edition;
  // Notion en cours à la télé : répétée sous le titre, seulement pour le joueur actif (le joueur concerné).
  const notion = etat.notion && etat.joueurActifId === moi?.id ? { texte: etat.notion.texte, premiere: etat.notion.premiere } : null;
  const ecranPlein = !moi || action?.type === "profil" || edition || etat.phase === "podium";

  return (
    <main className={`tel bp-tel ${!enJeu && !ecranPlein ? "tel--lobby" : ""}`} style={styleJoueur(moi?.couleur ?? null)}>
      {statut === "reconnexion" && <div className="reco-tel" role="status">Reconnexion…</div>}
      {/* Région annoncée aux lecteurs d’écran : toujours présente, son texte change quand le tour arrive. */}
      <p className="sr-only" role="status">{monTour ? "À toi de jouer" : revoila && moi ? "Te revoilà\u00A0!" : ""}</p>
      {eclatTour && <div className="eclat-tour" aria-hidden="true" />}
      {revoila && moi && <div className="revoila-tel" aria-hidden="true">Te revoilà{"\u00A0"}!</div>}
      {moi && !ecranPlein && (
        <Entete
          joueur={moi}
          etat={etat}
          capitaine={capitaine}
          compteurs={enJeu ? <Compteurs joueur={moi} /> : undefined}
          actions={
            <>
              {!enJeu && <BoutonPleinEcran />}
              <MenuBandeau
                lobby={!enJeu}
                pleinEcranPossible={pleinEcran.pret && !pleinEcran.installe && !pleinEcran.actif && pleinEcran.plateforme !== "bureau" && pleinEcran.plateforme !== "integre"}
                surInviter={() => void inviter(null)}
                surPleinEcran={() => setFeuillePleinEcran(true)}
                surProfil={() => setEdition(true)}
                surQuitter={() => setConfirmerDepart(true)}
                sonTele={capitaine ? { actif: etat.reglages.sonTele !== false, basculer: () => envoyer("reglages", { sonTele: etat.reglages.sonTele === false }) } : undefined}
              />
            </>
          }
        />
      )}
      {montrerOnglets && onglet === "objets" ? (
        <MesObjets prive={prive} />
      ) : montrerOnglets && onglet === "filants" ? (
        <MesFilants prive={prive} />
      ) : (
        <NotionContexte.Provider value={notion}>{corps}</NotionContexte.Provider>
      )}
      {erreur && (
        <div className="tel__toast">
          <ToastErreur erreur={erreur} />
        </div>
      )}
      {montrerOnglets && (
        <nav className="onglets" aria-label="Sections de la partie">
          <button type="button" aria-current={onglet === "jeu" ? "page" : undefined} onClick={() => setOnglet("jeu")}>Jeu</button>
          <button type="button" aria-current={onglet === "objets" ? "page" : undefined} onClick={() => setOnglet("objets")}>Mes objets</button>
          <button type="button" aria-current={onglet === "filants" ? "page" : undefined} onClick={() => setOnglet("filants")}>Filants</button>
        </nav>
      )}
      {invitation && <FeuilleInvitation code={etat.code} fermer={fermerInvitation} />}
      <FeuillePleinEcran ouverte={feuillePleinEcran} onFermer={() => setFeuillePleinEcran(false)} />
      {confirmerDepart && (
        <Dialogue titreId="depart-titre" classe="lobby-confirmation" fermer={fermerDepart} enfants={
          <>
            <h2 id="depart-titre">Quitter la partie{"\u00A0"}?</h2>
            {enJeu && <p className="lobby-sous-titre">Un bot jouera à ta place.</p>}
            <div className="lobby-confirmation__actions">
              <button type="button" className="bp-bouton bp-bouton--ghost bp-bouton--moyen" data-focus-initial onClick={fermerDepart}>Annuler</button>
              <button type="button" className="bp-bouton bp-bouton--moyen" onClick={() => { setConfirmerDepart(false); envoyer("quitter"); }}>Quitter</button>
            </div>
          </>
        } />
      )}
    </main>
  );
}
