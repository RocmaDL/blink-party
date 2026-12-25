"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AttractionPublique, EtatPrive, EtatPublic } from "@blink/shared";
import Link from "next/link";
import { Bouton, EcranCentre, Icone, Message } from "../composants";
import { Mira } from "../da";
import { trouverMiniJeu } from "../mini-jeux";
import { prechargerMiniJeux } from "../mini-jeux/rendu";
import type { StatutSalle, VueMiniJeu, ErreurServeur } from "../lib/salle";
import { attractionFigee } from "./calculs-attraction";
import { annoncePari, pariEnJeu, parisAttendus } from "./calculs-pari";
import { Attraction, Duel } from "./Attraction";
import { AttenteTour, VueSecondaire, type Vue } from "./AttenteTour";
import { Cible, EvenementChoix, EvenementRepondu, ObjetGratuit, Route } from "./Choisir";
import { useCarteSuivie, plateauDe, VueCarte } from "./CartePartie";
import { Compteurs, Entete, LienContexte, styleJoueur, type Envoyer, type Lien } from "./commun";
import { useClavier, useHorsReseau, usePrechargerObjets } from "./ecran";
import { RangFinal } from "./Fin";
import { IntroductionTel } from "./Introduction";
import { FeuilleInvitation, partagerNatif } from "./Invitation";
import { Attente, Dialogue } from "./Lobby";
import { MenuBandeau } from "./Menu";
import { DeOrdre, MonTour, objetsAJouer } from "./MonTour";
import { Pari, useSuiviPari } from "./Pari";
import { FeuillePleinEcran, usePleinEcran } from "./PleinEcran";
import { Profil } from "./Profil";
import { FeuilleRang } from "./RangCapitaine";
import { Station, useAchatsStation } from "./Station";
import { actionAffichable, creerVibreur, estMonTour, mainAuTelephone, type Vibreur } from "./tour";
import { construireInvitation } from "../lib/invitation";
import { ConfieTelephone, PauseTelephone } from "../secours/Pause";
import { candidatsCapitaine } from "../lib/capitaine";
import { insecables } from "../lib/format";
import { useDepart } from "../lib/horloge";
import { OBJET } from "../lib/libelles";
import { fermeeApresLePodium, sansPlace, vueDuMiniJeu } from "../lib/reconnexion";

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

const OBJETS = Object.keys(OBJET);

function faireVibrer(ms: number): void {
  try {
    // Page jamais touchée (téléphone montré dans le coin de la télé, touche T) : le navigateur refuserait.
    if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms);
  } catch {
    /* pas de vibration */
  }
}

function ToastErreur({ erreur }: { erreur: ErreurServeur | null }) {
  const [masque, setMasque] = useState<number | null>(null);
  useEffect(() => {
    if (!erreur) return;
    const id = setTimeout(() => setMasque(erreur.n), 4500);
    return () => clearTimeout(id);
  }, [erreur]);
  if (!erreur || masque === erreur.n) return null;
  return (
    <div className="tel__toast">
      <Message key={erreur.n} variante="erreur">{insecables(erreur.message)}</Message>
    </div>
  );
}

/** Le rang passe d’un autre joueur à celui-ci : où sont les commandes. Rien pour le premier Capitaine du lobby. */
function ToastCapitaine({ capitaineId, moi }: { capitaineId: string | null; moi: string }) {
  const [avant, setAvant] = useState(capitaineId);
  const [montre, setMontre] = useState(false);
  if (capitaineId !== avant) {
    setAvant(capitaineId);
    setMontre(capitaineId === moi && avant !== null);
  }
  useEffect(() => {
    if (!montre) return;
    const id = setTimeout(() => setMontre(false), 6000);
    return () => clearTimeout(id);
  }, [montre]);
  if (!montre) return null;
  return (
    <div className="tel__toast">
      <Message>Te voilà Capitaine{"\u00A0"}: tes commandes sont dans le menu, en haut à droite.</Message>
    </div>
  );
}

/** Écran hors partie : un message, une action au plus. */
function EcranSimple({ titre, texte, action }: { titre: string; texte?: string; action?: ReactNode }) {
  return (
    <main className="tel bp-tel">
      <div className="tel__corps attente">
        <div className="attente__centre">
          <Mira taille={132} />
          <h1>{titre}</h1>
          {texte && <p className="attente__phrase">{texte}</p>}
        </div>
        {action && <div className="attente__bas">{action}</div>}
      </div>
    </main>
  );
}

export function EcranTelephone({ etat, prive, statut, vueMiniJeu, erreur, envoyer, rejoindre, maintenant }: PropsEcranTelephone) {
  const [vue, setVue] = useState<Vue>("jeu");
  const [edition, setEdition] = useState(false);
  const [revoila, setRevoila] = useState(false);
  const [coupures, setCoupures] = useState(0);
  const [confirmerDepart, setConfirmerDepart] = useState(false);
  const [choixRang, setChoixRang] = useState(false);
  const [invitation, setInvitation] = useState(false);
  const [feuillePleinEcran, setFeuillePleinEcran] = useState(false);
  const pleinEcran = usePleinEcran();
  const declencheurInvitation = useRef<HTMLElement | null>(null);
  const cadre = useRef<HTMLElement>(null);
  const horsReseau = useHorsReseau();
  const coupe = statut === "reconnexion" || horsReseau;
  useClavier(cadre);
  usePrechargerObjets(OBJETS);
  const connecte = statut === "connecte";
  useEffect(() => {
    if (connecte) void prechargerMiniJeux();
  }, [connecte]);

  const aBord = !!etat && !!prive && etat.joueurs.some((j) => j.id === prive.joueurId);
  const enLobby = etat?.phase === "lobby";
  const action = etat && prive ? actionAffichable(etat, prive) : null;
  const depart = useDepart({ sousPhase: action?.type === "mini_jeu" ? (etat?.sousPhase ?? null) : null, phaseFinA: etat?.phaseFinA ?? null, pause: etat?.pause }, maintenant);
  const { achats, demander } = useAchatsStation(action?.type === "station" ? action : null, prive ? etat : null);

  // Feuille « Plein écran » : une seule fois, 5 s après « Embarquer », pendant le lobby, jamais par-dessus autre chose.
  const dejaVuSansBord = useRef(false);
  const etatFeuilles = useRef({ aProposer: false, lobby: false, autre: false });
  useEffect(() => {
    etatFeuilles.current = { aProposer: pleinEcran.aProposer, lobby: !!enLobby, autre: confirmerDepart || choixRang || invitation || feuillePleinEcran };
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
  const fermerRang = () => {
    setChoixRang(false);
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

  // Bandeau « Te revoilà » après une reconnexion ; tout appui en attente au moment de la coupure est réarmé.
  const avant = useRef(coupe);
  useEffect(() => {
    const etaitCoupe = avant.current;
    avant.current = coupe;
    if (etaitCoupe && !coupe && statut === "connecte") {
      setCoupures((c) => c + 1);
      setRevoila(true);
      const id = setTimeout(() => setRevoila(false), 1800);
      return () => clearTimeout(id);
    }
  }, [coupe, statut]);

  // Vibration de 200 ms chaque fois que la main passe à ce téléphone, au début du tour comme au milieu : on peut garder les
  // yeux sur la télé. C’est aussi le signal du téléphone posé sur la table, il reste en mouvement réduit.
  const monTour = !!etat && !!prive && estMonTour(etat, prive);
  const appele = !!etat && !!prive && mainAuTelephone(etat, prive, action);
  const vibreur = useRef<Vibreur | null>(null);
  useEffect(() => {
    vibreur.current ??= creerVibreur(faireVibrer, 200);
    vibreur.current.maj(appele);
  }, [appele]);

  // Les paris s’ouvrent sur le dé d’un autre : 60 ms, assez pour lever les yeux de la télé, trop court pour croire que c’est
  // mon tour. Rien de plus après mon pari, ou si j’ai passé.
  const suiviPari = useSuiviPari(etat, prive);
  const appelAParier = !!etat && !prive?.confie && parisAttendus(etat, suiviPari?.pari ?? null);
  const vibreurPari = useRef<Vibreur | null>(null);
  useEffect(() => {
    vibreurPari.current ??= creerVibreur(faireVibrer, 60);
    vibreurPari.current.maj(appelAParier);
  }, [appelAParier]);

  // Le duel et le dé parié se jouent d’abord à la télé : jusque-là, le compteur garde les pièces d’avant.
  const mesPieces = etat?.joueurs.find((j) => j.id === prive?.joueurId)?.pieces ?? 0;
  const enSuspens = (etat?.phase === "tour_joueur" && etat.etape === "duel") || pariEnJeu(suiviPari?.pari ?? null);
  const [piecesAvant, setPiecesAvant] = useState(mesPieces);
  if (!enSuspens && mesPieces !== piecesAvant) setPiecesAvant(mesPieces);

  // Une vue secondaire (carte, objets, Blinks filants) ne cache jamais une action : elle se referme quand on m’attend. Un
  // pari qui s’ouvre aussi, une fois par dé : la carte rouverte ensuite reste ouverte.
  const attendu = suiviPari?.pari.ouvert ? `pari:${suiviPari.de}` : `${monTour}:${action?.type ?? "attente"}`;
  const [attenduAvant, setAttenduAvant] = useState(attendu);
  if (attendu !== attenduAvant) {
    setAttenduAvant(attendu);
    if (attendu !== "false:attente") setVue("jeu");
  }

  // Entre deux pommes, la télé joue la scène : le téléphone garde la dernière question reçue (voir `attractionFigee`).
  const demandee = action?.type === "attraction" ? action.attraction : null;
  const [halte, setHalte] = useState<AttractionPublique | null>(null);
  if (demandee && demandee !== halte) setHalte(demandee);
  const figee = etat && prive ? attractionFigee(etat, prive, action, halte) : null;

  // En pause, une saisie en cours reste à l’écran dessous : on range seulement le clavier.
  const enPause = !!etat?.pause;
  useEffect(() => {
    if (enPause && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, [enPause]);

  // Changement de phase vu par cette page : le profil laissé ouvert au lobby se referme quand la partie part, et le
  // podium attend la télé (sauf s’il était déjà joué quand la page s’est ouverte).
  const phase = etat?.phase;
  const [phaseAvant, setPhaseAvant] = useState(phase);
  const [podiumEnDirect, setPodiumEnDirect] = useState(false);
  if (phase !== phaseAvant) {
    setPhaseAvant(phase);
    setPodiumEnDirect(phase === "podium" && phaseAvant !== undefined);
    if (phase !== "lobby") setEdition(false);
  }

  const montre = useCarteSuivie(etat);

  const lien = useMemo<Lien>(() => ({ enLigne: !coupe, jeton: `${coupures}:${erreur?.n ?? 0}`, envoyer, maintenant }), [coupe, coupures, erreur?.n, envoyer, maintenant]);

  if (fermeeApresLePodium(statut, etat?.phase)) {
    return <EcranSimple titre="La partie est terminée" texte="Pour rejouer, ouvre une nouvelle partie sur la télé." action={<Link className="bp-bouton bp-bouton--large" href="/j">Saisir un code</Link>} />;
  }
  if (statut === "introuvable") {
    return <EcranSimple titre="Cette partie n’existe plus" texte="Vérifie le code sur la télé." action={<Link className="bp-bouton bp-bouton--large" href="/j">Saisir un code</Link>} />;
  }
  if (statut === "retire") {
    return <EcranSimple titre="Le Capitaine t’a retiré de la partie" action={<Bouton large onClick={rejoindre}>Rejoindre à nouveau</Bouton>} />;
  }
  if (statut === "ailleurs") {
    return <EcranSimple titre="Partie ouverte dans un autre onglet" action={<Bouton large onClick={rejoindre}>Reprendre ici</Bouton>} />;
  }
  if (statut === "parti") {
    const enPartie = !!etat && etat.phase !== "lobby";
    return <EcranSimple titre="Tu as quitté la partie" texte={enPartie ? "Un bot joue à ta place." : undefined} action={enPartie ? undefined : <Bouton large onClick={rejoindre}>Rejoindre à nouveau</Bouton>} />;
  }
  if (!prive && sansPlace(erreur?.code)) {
    if (erreur?.code === "partie_pleine") return <EcranSimple titre="La partie est complète" texte={"Huit joueurs sont déjà à bord. Regarde la télé\u00A0: si une place se libère, elle s’ouvre ici."} />;
    if (enLobby) return <EcranSimple titre="Une nouvelle partie se prépare" action={<Bouton large onClick={rejoindre}>Rejoindre la partie</Bouton>} />;
    return <EcranSimple titre="Tu regardes cette partie" texte={"Suis-la sur la télé. Garde cette page ouverte\u00A0: tu pourras rejoindre la prochaine."} />;
  }
  if (!etat || !prive || !montre) {
    return <EcranSimple titre={statut === "reconnexion" ? "Reconnexion…" : "On te rejoint…"} />;
  }

  const moi = etat.joueurs.find((j) => j.id === prive.joueurId) ?? null;
  const capitaine = prive.estCapitaine;
  const enJeu = etat.phase !== "lobby";
  const ecranProfil = !moi || action?.type === "profil" || edition;

  // La carte est à l’écran quand j’attends, à une bifurcation et au moment du dé. Ailleurs sur le plateau, un bouton
  // l’ouvre ; au moment du dé, il ne sert que si mes objets prennent sa place sur un petit écran (`.tour-carte--si-haut`).
  const serre = action?.type === "mon_tour" && !!moi && objetsAJouer(etat, moi, action, prive).length > 0;
  // Le pari prend la place de l’écran d’attente, donc de sa carte. Toute autre action passe avant lui.
  const parie = !!moi && vue === "jeu" && (action === null || action.type === "attente") && suiviPari !== null && suiviPari.ecran !== "attente";
  const boutonCarte = !prive.confie && plateauDe(etat) !== null && vue !== "carte" && (serre || parie || action?.type === "station" || action?.type === "cible" || action?.type === "objet_gratuit");

  let corps;
  if (ecranProfil) {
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
    corps = <RangFinal etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} enDirect={podiumEnDirect} />;
  } else if (etat.phase === "introduction") {
    corps = <IntroductionTel etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} maintenant={maintenant} />;
  } else if (prive.confie) {
    corps = <ConfieTelephone moi={moi} />;
  } else if (enJeu && vue === "carte") {
    corps = <VueCarte etat={etat} montre={montre} moi={moi} action={action} fermer={() => setVue("jeu")} />;
  } else if (action?.type === "objet_gratuit") {
    corps = <ObjetGratuit action={action} prive={prive} etat={etat} />;
  } else if (action?.type === "cible") {
    corps = <Cible action={action} etat={etat} />;
  } else if (action?.type === "evenement") {
    corps = <EvenementChoix key={action.evenement} action={action} etat={etat} />;
  } else if (action?.type === "mon_tour") {
    corps = <MonTour etat={etat} prive={prive} moi={moi} action={action} montre={montre} ouvrir={setVue} />;
  } else if (action?.type === "route") {
    corps = <Route action={action} etat={etat} moi={moi} montre={montre} />;
  } else if (demandee || figee) {
    const attraction = (demandee ?? figee)!;
    corps = <Attraction key={`${etat.tour}:${attraction.id}`} attraction={attraction} etat={etat} moi={moi} montre={montre} fige={!demandee} />;
  } else if (action?.type === "duel") {
    corps = <Duel key={etat.tour} action={action} etat={etat} moi={moi} />;
  } else if (action?.type === "station") {
    corps = <Station action={action} moi={moi} prive={prive} etat={etat} achats={achats} surDemande={demander} />;
  } else if (action?.type === "mini_jeu" && etat.miniJeu) {
    const mod = trouverMiniJeu(etat.miniJeu.id);
    corps = depart !== null ? (
      // Les trois dernières secondes de l’intro : le même décompte qu’à la télé, et où poser les yeux.
      <EcranCentre surtitre={etat.miniJeu.nom} geant={depart} note={mod?.departAuTelephone ? "Ça commence ici." : "Regarde la télé."} />
    ) : mod ? (
      <mod.Telephone vue={vueDuMiniJeu(vueMiniJeu, etat.miniJeu.id)} etat={etat} prive={prive} joueur={moi} maintenant={maintenant} envoyer={(message) => envoyer("miniJeu", { message })} />
    ) : (
      <AttenteTour etat={etat} prive={prive} moi={moi} montre={montre} ouvrir={setVue} />
    );
  } else if (!enJeu) {
    corps = <Attente etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} surInviter={(d) => void inviter(d)} />;
  } else if (vue === "objets" || vue === "filants") {
    corps = <VueSecondaire vue={vue} prive={prive} fermer={() => setVue("jeu")} />;
  } else if (etat.phase === "ordre_passage" && etat.ordre.length === 0) {
    corps = <DeOrdre etat={etat} prive={prive} ouvrir={setVue} />;
  } else if (etat.evenement?.etape === "choix") {
    corps = <EvenementRepondu etat={etat} />;
  } else if (parie) {
    corps = <Pari key={suiviPari.de} suivi={suiviPari} etat={etat} moi={moi} />;
  } else {
    // Passé, mais le dé n’est pas parti : on peut encore changer d’avis.
    corps = <AttenteTour etat={etat} prive={prive} moi={moi} montre={montre} ouvrir={setVue} parier={suiviPari?.pari.ouvert ? suiviPari.rouvrir : undefined} />;
  }

  const ecranPlein = ecranProfil || etat.phase === "podium";
  const annonce = parie ? annoncePari(suiviPari.pari, suiviPari.ecran, etat.joueurs.find((j) => j.id === suiviPari.pari.surJoueurId)?.pseudo ?? "") : "";

  return (
    <LienContexte.Provider value={lien}>
      <main ref={cadre} className={`tel bp-tel ${!enJeu && !ecranPlein ? "tel--lobby" : ""}`} style={styleJoueur(moi?.couleur ?? null)}>
        {/* Région annoncée aux lecteurs d’écran : toujours présente, son texte change quand le tour arrive. */}
        <p className="sr-only" role="status">{monTour ? "À toi de jouer" : appele ? "Un duel t’attend" : revoila && !coupe && moi ? "Te revoilà\u00A0!" : annonce}</p>
        {moi && !ecranPlein && (
          <Entete
            joueur={moi}
            capitaine={capitaine}
            compteurs={enJeu ? <Compteurs joueur={moi} pieces={(enSuspens ? piecesAvant : moi.pieces) - achats.depense} /> : undefined}
            actions={
              <>
              {boutonCarte && (
                <button type="button" className={`menu-tel__bouton bouton-carte ${serre ? "bouton-carte--si-bas" : ""}`} aria-label="La carte" onClick={() => setVue("carte")}>
                  <Icone nom="carte" taille={28} />
                </button>
              )}
              <MenuBandeau
                lobby={!enJeu}
                pleinEcranPossible={pleinEcran.pret && !pleinEcran.installe && !pleinEcran.actif && pleinEcran.plateforme !== "bureau" && pleinEcran.plateforme !== "integre"}
                surInviter={() => void inviter(null)}
                surPleinEcran={() => setFeuillePleinEcran(true)}
                surProfil={() => setEdition(true)}
                surQuitter={() => setConfirmerDepart(true)}
                surPause={capitaine && enJeu && !etat.pause ? () => envoyer("pause", { active: true }) : undefined}
                surDonnerRang={capitaine && candidatsCapitaine(etat, moi.id).length > 0 ? () => setChoixRang(true) : undefined}
                sonTele={capitaine ? { actif: etat.reglages.sonTele !== false, basculer: () => envoyer("reglages", { sonTele: etat.reglages.sonTele === false }) } : undefined}
              />
              </>
            }
          />
        )}
        {corps}
        <PauseTelephone etat={etat} moi={moi?.id ?? null} reprendre={() => envoyer("pause", { active: false })} />
        {coupe && <p className="coupure" role="status">Connexion perdue. On te reconnecte…</p>}
        {revoila && !coupe && moi && <div className="revoila-tel" aria-hidden="true">Te revoilà{"\u00A0"}!</div>}
        <ToastErreur erreur={erreur} />
        {moi && etat.phase !== "podium" && <ToastCapitaine capitaineId={etat.capitaineId} moi={moi.id} />}
        {choixRang && capitaine && moi && <FeuilleRang etat={etat} moi={moi.id} fermer={fermerRang} donner={(joueurId) => { envoyer("capitaine:donner", { joueurId }); fermerRang(); }} />}
        {invitation && <FeuilleInvitation code={etat.code} fermer={fermerInvitation} />}
        <FeuillePleinEcran ouverte={feuillePleinEcran} onFermer={() => setFeuillePleinEcran(false)} />
        {confirmerDepart && (
          <Dialogue titreId="depart-titre" classe="lobby-confirmation" fermer={fermerDepart} enfants={
            <>
              <h2 id="depart-titre">Quitter la partie{"\u00A0"}?</h2>
              {enJeu && <p className="lobby-sous-titre">Un bot jouera à ta place.</p>}
              <div className="lobby-confirmation__actions">
                <Bouton variante="secondaire" taille="moyen" data-focus-initial onClick={fermerDepart}>Annuler</Bouton>
                <Bouton taille="moyen" onClick={() => { setConfirmerDepart(false); envoyer("quitter"); }}>Quitter</Bouton>
              </div>
            </>
          } />
        )}
      </main>
    </LienContexte.Provider>
  );
}
