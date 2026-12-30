"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ActionAttendue, AttractionPublique, EtatPrive, EtatPublic, JoueurPublic } from "@blink/shared";
import Link from "next/link";
import { Bouton, EcranCentre, Feuille, Icone, Moi, PionJoueur, Presence } from "../composants";
import { Casquette, Mira, type Regard } from "../da";
import { trouverMiniJeu } from "../mini-jeux";
import { prechargerMiniJeux } from "../mini-jeux/rendu";
import type { StatutSalle, VueMiniJeu, ErreurServeur } from "../lib/salle";
import { attractionFigee } from "./calculs-attraction";
import { direResultat, pariEnJeu } from "./calculs-pari";
import { Attraction, Duel } from "./Attraction";
import { AttenteTour, PasserAttente, type NomOnglet } from "./AttenteTour";
import { Cible, EvenementChoix, EvenementRepondu, ObjetGratuit, Route } from "./Choisir";
import { useCarteSuivie, useMemoireCarte, plateauDe, VueCarte } from "./CartePartie";
import { Compteurs, Entete, LienContexte, styleJoueur, type Envoyer, type Lien } from "./commun";
import { useClavier, useHorsReseau, usePrechargerObjets } from "./ecran";
import { RangFinal } from "./Fin";
import { FeuilleInvitation, partagerNatif } from "./Invitation";
import { Attente } from "./Lobby";
import { MenuBandeau } from "./Menu";
import { AchatBlink, Halte } from "./Demandes";
import { DeOrdre, MonTour } from "./MonTour";
import { useParis } from "./Paris";
import { FeuillePleinEcran, usePleinEcran } from "./PleinEcran";
import { EssaiTel, PresentationTel } from "./PresentationTelephone";
import { Profil } from "./Profil";
import { FeuilleRang } from "./RangCapitaine";
import { Station, useAchatsStation } from "./Station";
import { actionAffichable, creerVibreur, estMonTour, mainAuTelephone, type Vibreur } from "./tour";
import { construireInvitation } from "../lib/invitation";
import { ConfieTelephone, PauseTelephone } from "../secours/Pause";
import { candidatsCapitaine } from "../lib/capitaine";
import { de, insecables } from "../lib/format";
import { useDepart } from "../lib/horloge";
import { OBJET } from "../lib/libelles";
import { debloquerSon, jouer } from "../lib/son";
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
  /** Copie montrée sur la télé : ni vibration, ni son, le vrai téléphone s’en charge. */
  miroir?: boolean;
}

/** Les demandes du plateau : on peut y ouvrir la carte, regarder, puis revenir répondre. */
const AVEC_CARTE: ReadonlySet<ActionAttendue["type"]> = new Set(["mon_tour", "blink", "halte", "route", "station", "cible", "attraction", "duel", "objet_gratuit"]);

const OBJETS = Object.keys(OBJET);

function faireVibrer(ms: number): void {
  try {
    // Page jamais touchée (téléphone montré dans le coin de la télé, touche T) : le navigateur refuserait.
    if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms);
  } catch {
    /* pas de vibration */
  }
}

/** Ce que dit le téléphone, pas le jeu (réseau, refus, rang) : une paupière de papier baissée sur l’en-tête. Le titre dessous reste lisible, la carte et le menu restent devant. */
function Paupiere({ signe, erreur = false, children }: { signe: ReactNode; erreur?: boolean; children: ReactNode }) {
  return (
    <p className="tel-paupiere" role={erreur ? "alert" : "status"}>
      <span className="tel-paupiere__signe" aria-hidden="true">{signe}</span>
      <span>{children}</span>
    </p>
  );
}

function ToastErreur({ erreur }: { erreur: ErreurServeur | null }) {
  const [masque, setMasque] = useState<number | null>(null);
  useEffect(() => {
    if (!erreur) return;
    const id = setTimeout(() => setMasque(erreur.n), 4500);
    return () => clearTimeout(id);
  }, [erreur]);
  return <Presence>{erreur && masque !== erreur.n && <Paupiere key={erreur.n} erreur signe={<Icone nom="alerte" />}>{insecables(erreur.message)}</Paupiere>}</Presence>;
}

/** Le rang passe d’un autre joueur à celui-ci : où sont les commandes. Rien pour le premier Capitaine du lobby. */
function ToastCapitaine({ capitaineId, joueur }: { capitaineId: string | null; joueur: JoueurPublic }) {
  const moi = joueur.id;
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
  return <Presence>{montre && <Paupiere signe={<Casquette taille={44} />}><b>Te voilà Capitaine</b>Tes commandes sont dans le menu<span className="sr-only">, en haut à droite</span>.</Paupiere>}</Presence>;
}

/** La barre du navigateur prend la couleur du joueur, comme le haut de l’écran. */
function BarreNavigateur({ couleur }: { couleur: string }) {
  useEffect(() => {
    const barre = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const haut = document.querySelector(".bp-tel");
    if (!barre || !haut) return;
    const avant = barre.content;
    barre.content = getComputedStyle(haut).backgroundColor;
    return () => {
      barre.content = avant;
    };
  }, [couleur]);
  return null;
}

/** Écran hors partie : un message, une action au plus. Mon pion le dit avec ses yeux ; tant qu’il n’est pas connu, c’est Mira. */
function EcranSimple({ titre, texte, action, joueur, regard }: { titre: string; texte?: string; action?: ReactNode; joueur?: JoueurPublic | null; regard?: Regard }) {
  return (
    <main className="tel bp-tel" style={joueur ? styleJoueur(joueur.couleur) : undefined}>
      <EcranCentre {...(joueur ? { joueur, regard } : { visuel: <Mira taille={200} /> })} titre={titre} bas={action}>{texte}</EcranCentre>
    </main>
  );
}

export function EcranTelephone({ etat, prive, statut, vueMiniJeu, erreur, envoyer, rejoindre, maintenant, miroir = false }: PropsEcranTelephone) {
  const [onglet, setOnglet] = useState<NomOnglet>("carte");
  const [carteOuverte, setCarteOuverte] = useState(false);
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

  // Feuille « Plein écran » : une seule fois, 5 s après « Embarquer », pendant le lobby, jamais par-dessus autre chose : ni le
  // profil qu’on modifie, ni une feuille que le lobby ou le menu tiennent eux-mêmes.
  const dejaVuSansBord = useRef(false);
  const etatFeuilles = useRef({ aProposer: false, lobby: false, autre: false });
  useEffect(() => {
    etatFeuilles.current = { aProposer: pleinEcran.aProposer, lobby: !!enLobby, autre: edition || confirmerDepart || choixRang || invitation || feuillePleinEcran };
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
      if (e.aProposer && e.lobby && !e.autre && !document.querySelector('[role="dialog"], [role="menu"]')) setFeuillePleinEcran(true);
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

  // Un appui autorise le son : le navigateur l’interdit avant le premier, et l’iPhone le coupe à chaque verrouillage.
  useEffect(() => {
    if (miroir) return;
    const debloquer = () => void debloquerSon();
    window.addEventListener("click", debloquer);
    return () => window.removeEventListener("click", debloquer);
  }, [miroir]);

  // Une vibration de 200 ms et un petit son, une fois, quand la main passe à ce téléphone, au début du tour comme au milieu :
  // on peut garder les yeux sur la télé. C’est aussi le signal du téléphone posé sur la table, il reste en mouvement réduit.
  const monTour = !!etat && !!prive && estMonTour(etat, prive);
  const appele = !!etat && !!prive && mainAuTelephone(etat, prive, action);
  const vibreur = useRef<Vibreur | null>(null);
  useEffect(() => {
    if (miroir) return;
    vibreur.current ??= creerVibreur((ms) => {
      faireVibrer(ms);
      jouer("clin");
    }, 200);
    vibreur.current.maj(appele);
  }, [appele, miroir]);

  // Les paris s’ouvrent sur le dé d’un autre : 60 ms, assez pour lever les yeux de la télé, trop court pour croire que c’est
  // mon tour. Rien de plus après mon pari, ou si j’ai passé.
  const jeton = `${coupures}:${erreur?.n ?? 0}`;
  const paris = useParis(etat, prive, jeton);
  const appelAParier = paris?.attendu ?? false;
  const vibreurPari = useRef<Vibreur | null>(null);
  useEffect(() => {
    if (miroir) return;
    vibreurPari.current ??= creerVibreur(faireVibrer, 60);
    vibreurPari.current.maj(appelAParier);
  }, [appelAParier, miroir]);

  // Le duel et le dé parié se jouent d’abord à la télé : jusque-là, le compteur garde les pièces d’avant.
  const mesPieces = etat?.joueurs.find((j) => j.id === prive?.joueurId)?.pieces ?? 0;
  const enSuspens = (etat?.phase === "tour_joueur" && etat.etape === "duel") || pariEnJeu(paris?.pari ?? null);
  const [piecesAvant, setPiecesAvant] = useState(mesPieces);
  if (!enSuspens && mesPieces !== piecesAvant) setPiecesAvant(mesPieces);

  // La carte ouverte par-dessus une demande se referme avec elle : elle ne cache jamais la suivante.
  const demande = `${monTour}:${action?.type ?? "attente"}`;
  const [demandeAvant, setDemandeAvant] = useState(demande);
  if (demande !== demandeAvant) {
    setDemandeAvant(demande);
    setCarteOuverte(false);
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
  const memoireCarte = useMemoireCarte(phase);

  const lien = useMemo<Lien>(() => ({ enLigne: !coupe, jeton, envoyer, maintenant }), [coupe, jeton, envoyer, maintenant]);

  const moi = etat?.joueurs.find((j) => j.id === prive?.joueurId) ?? null;
  if (fermeeApresLePodium(statut, etat?.phase)) {
    return <EcranSimple joueur={moi} regard="dort" titre="La partie est terminée" texte="Pour rejouer, ouvre une nouvelle partie sur la télé." action={<Link className="bp-bouton bp-bouton--large" href="/j">Saisir un code</Link>} />;
  }
  if (statut === "introuvable") {
    return <EcranSimple titre="Cette partie n’existe plus" texte="Vérifie le code sur la télé." action={<Link className="bp-bouton bp-bouton--large" href="/j">Saisir un code</Link>} />;
  }
  if (statut === "retire") {
    return <EcranSimple joueur={moi} regard="decu" titre="Le Capitaine t’a retiré de la partie" action={<Bouton large onClick={rejoindre}>Rejoindre à nouveau</Bouton>} />;
  }
  if (statut === "ailleurs") {
    return <EcranSimple joueur={moi} regard="surpris" titre="Partie ouverte dans un autre onglet" action={<Bouton large onClick={rejoindre}>Reprendre ici</Bouton>} />;
  }
  if (statut === "parti") {
    const enPartie = !!etat && etat.phase !== "lobby";
    return <EcranSimple joueur={moi} regard="dort" titre="Tu as quitté la partie" texte={enPartie ? "Un bot joue à ta place." : undefined} action={enPartie ? undefined : <Bouton large onClick={rejoindre}>Rejoindre à nouveau</Bouton>} />;
  }
  if (!prive && sansPlace(erreur?.code)) {
    if (erreur?.code === "partie_pleine") return <EcranSimple titre="La partie est complète" texte="Regarde la télé. Si une place se libère, elle s’ouvre ici." />;
    if (enLobby) return <EcranSimple titre="Une nouvelle partie se prépare" action={<Bouton large onClick={rejoindre}>Rejoindre la partie</Bouton>} />;
    return <EcranSimple titre="Tu regardes cette partie" texte="Suis-la sur la télé. Garde cette page ouverte pour la prochaine." />;
  }
  if (!etat || !prive || !montre) {
    return <EcranSimple titre={statut === "reconnexion" ? "Reconnexion…" : "On te rejoint…"} />;
  }

  const capitaine = prive.estCapitaine;
  const enJeu = etat.phase !== "lobby";
  const ecranProfil = !moi || action?.type === "profil" || edition;

  const carteUtile = enJeu && !prive.confie && !etat.presentation && !etat.pause && !!action && AVEC_CARTE.has(action.type) && plateauDe(etat) !== null;
  const carteDessus = carteUtile && carteOuverte;

  const attente = (j: JoueurPublic) => <AttenteTour etat={etat} prive={prive} moi={j} montre={montre} memoire={memoireCarte} onglet={onglet} surOnglet={setOnglet} paris={paris} />;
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
  } else if (etat.presentation) {
    corps = <PresentationTel key={etat.presentation.cle} presentation={etat.presentation} moi={moi} confie={!!prive.confie} envoyer={envoyer} />;
  } else if (etat.phase === "podium") {
    corps = <RangFinal etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} enDirect={podiumEnDirect} />;
  } else if (prive.confie) {
    corps = <ConfieTelephone moi={moi} />;
  } else if (action?.type === "objet_gratuit") {
    corps = <ObjetGratuit action={action} prive={prive} etat={etat} />;
  } else if (action?.type === "cible") {
    corps = <Cible action={action} etat={etat} />;
  } else if (action?.type === "evenement") {
    corps = <EvenementChoix key={action.evenement} action={action} etat={etat} />;
  } else if (action?.type === "mon_tour") {
    corps = <MonTour etat={etat} prive={prive} moi={moi} action={action} montre={montre} />;
  } else if (action?.type === "blink") {
    corps = <AchatBlink action={action} etat={etat} moi={moi} />;
  } else if (action?.type === "halte") {
    corps = <Halte action={action} etat={etat} moi={moi} />;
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
      <EcranCentre key={depart} variante="envoye" geant={depart} note={mod?.departAuTelephone ? "Ça commence ici" : "Regarde la télé"}><span className="sr-only">{etat.miniJeu.nom}</span></EcranCentre>
    ) : mod ? (
      <mod.Telephone vue={vueDuMiniJeu(vueMiniJeu, etat.miniJeu.id)} etat={etat} prive={prive} joueur={moi} maintenant={maintenant} envoyer={(message) => envoyer("miniJeu", { message })} />
    ) : (
      attente(moi)
    );
  } else if (!enJeu) {
    corps = <Attente etat={etat} moi={moi} capitaine={capitaine} envoyer={envoyer} surInviter={(d) => void inviter(d)} />;
  } else if (etat.phase === "ordre_passage" && etat.ordre.length === 0) {
    corps = <DeOrdre etat={etat} prive={prive} />;
  } else if (etat.evenement?.etape === "choix") {
    corps = <EvenementRepondu etat={etat} />;
  } else {
    corps = attente(moi);
  }

  const ecranPlein = ecranProfil || etat.phase === "podium";
  const enClin = action?.type === "mini_jeu" && !etat.presentation && !ecranPlein;
  const essai = enClin && etat.miniJeu?.sousPhase === "entrainement";
  const parieSur = etat.joueurs.find((j) => j.id === paris?.pari?.surJoueurId)?.pseudo ?? "ton voisin";
  const annonce = paris?.resultat ? direResultat(paris.resultat) : appelAParier ? `Tu peux parier sur le dé ${de(parieSur)}${parieSur}` : "";

  return (
    <LienContexte.Provider value={lien}>
      <Moi value={moi}>
      <main ref={cadre} className={`tel bp-tel ${enClin ? "tel--clin" : ""}`} style={styleJoueur(moi?.couleur ?? null)}>
        {/* Région annoncée aux lecteurs d’écran : toujours présente, son texte change quand le tour arrive. */}
        <p className="sr-only" role="status">{monTour && appele ? "À toi de jouer" : appele ? "Un duel t’attend" : revoila && !coupe && moi ? "Te revoilà\u00A0!" : annonce}</p>
        {moi && !ecranPlein && (
          <Entete
            joueur={moi}
            capitaine={capitaine}
            compteurs={enJeu ? <Compteurs joueur={moi} pieces={(enSuspens ? piecesAvant : moi.pieces) - achats.depense} /> : undefined}
            actions={
              <>
              {carteUtile && (
                <button type="button" className="bouton-entete" aria-label="La carte" aria-expanded={carteOuverte} onClick={() => setCarteOuverte(!carteOuverte)}>
                  <Icone nom="carte" taille={30} />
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
        {essai && moi && <EssaiTel vote={etat.miniJeu?.entrainement} moi={moi.id} envoyer={envoyer} />}
        {moi && !ecranPlein && <PasserAttente etat={etat} prive={prive} />}
        {/* Sous la carte, la question reste là, avec ce qu’on y avait choisi : elle ne répond plus, c’est tout. */}
        <LienContexte.Provider value={carteDessus ? { ...lien, enLigne: false } : lien}>{corps}</LienContexte.Provider>
        {/* 350 ms : la même garde que devant une question neuve (DemandeAction). */}
        <Presence duree={350}>{carteDessus && moi && <VueCarte etat={etat} montre={montre} moi={moi} memoire={memoireCarte} fermer={() => setCarteOuverte(false)} />}</Presence>
        <PauseTelephone etat={etat} moi={moi?.id ?? null} reprendre={() => envoyer("pause", { active: false })} />
        <div className="tel__annonces" aria-live="polite">
          <Presence>{coupe && <Paupiere signe={moi && <PionJoueur joueur={moi} regard="dort" />}><b>Connexion perdue</b>On te reconnecte…</Paupiere>}</Presence>
          <div aria-hidden="true"><Presence>{revoila && !coupe && moi && <Paupiere signe={<PionJoueur joueur={moi} regard="clin" />}><b>Te revoilà{"\u00A0"}!</b></Paupiere>}</Presence></div>
          <ToastErreur erreur={erreur} />
          {moi && etat.phase !== "podium" && <ToastCapitaine capitaineId={etat.capitaineId} joueur={moi} />}
        </div>
        {moi && !miroir && <BarreNavigateur couleur={moi.couleur} />}
        <Presence>{choixRang && capitaine && moi && <FeuilleRang etat={etat} moi={moi.id} fermer={fermerRang} donner={(joueurId) => { envoyer("capitaine:donner", { joueurId }); fermerRang(); }} />}</Presence>
        <Presence>{invitation && <FeuilleInvitation code={etat.code} fermer={fermerInvitation} />}</Presence>
        <FeuillePleinEcran ouverte={feuillePleinEcran} onFermer={() => setFeuillePleinEcran(false)} />
        <Presence>
          {confirmerDepart && (
            <Feuille titre={"Quitter la partie\u00A0?"} fermer={fermerDepart} {...(moi && enJeu && { joueur: moi })}>
              {enJeu && <p>Un bot jouera à ta place.</p>}
              <Bouton large data-focus-initial onClick={fermerDepart}>Annuler</Bouton>
              <Bouton large variante="secondaire" onClick={() => { setConfirmerDepart(false); envoyer("quitter"); }}>Quitter</Bouton>
            </Feuille>
          )}
        </Presence>
      </main>
      </Moi>
    </LienContexte.Provider>
  );
}
