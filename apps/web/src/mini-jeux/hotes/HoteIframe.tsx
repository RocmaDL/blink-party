"use client";

// Hôte de rendu « iframe » : un mini-jeu HTML, canvas ou Godot vit dans une iframe isolée et parle au cœur par le
// protocole `blink-hote/1` (voir protocole-hote.ts et docs/mini-jeux/protocole-blink-hote.md).
//
// Sécurité : `sandbox="allow-scripts"` SANS `allow-same-origin` (origine opaque : le jeu ne lit ni les cookies, ni le
// stockage, ni le jeton de session du site) ; aucun accès au serveur, il ne reçoit que sa vue ; ses messages sont limités
// en taille et en débit puis transmis au serveur, qui les valide avec le schéma du jeu.
// La télé n’envoie rien au serveur (comme pour un jeu React) : `envoyer` y est désactivé.

import { useEffect, useRef, useState } from "react";
import { Colline, EcranCentre } from "../../composants";
import JETONS from "../../composants/jetons.json";
import { seJoue } from "../../lib/presentation";
import { jouerSon, type NomSon } from "../../lib/sons";
import type { PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { DEBIT_MAX_PAR_SECONDE, DELAI_PRET_MS, PROTOCOLE, limiteurDebit, lireMessageJeu, type MessageHote, type SansProtocole, type Surface } from "./protocole-hote";

export interface ConfigIframe {
  /** Adresse de la page du jeu. Servie par le site (chemin absolu) : jamais une adresse saisie par un joueur. */
  url: string;
  /** Titre accessible de l’iframe. */
  titre: string;
  /** Sons du cœur que le jeu peut demander (`son { id }`). Aucun par défaut. */
  sons?: readonly NomSon[];
  /** Délai de `pret` avant l’écran de repli (ms). Défaut : 10 s. */
  delaiPretMs?: number;
}

type Statut = "chargement" | "actif" | "repli";

interface Commun {
  surface: Surface;
  config: ConfigIframe;
  vue: unknown;
  etat: PropsMiniJeuTele["etat"];
  maintenant: () => number;
  /** Absent sur la télé. */
  envoyer?: (message: unknown) => void;
  joueur?: PropsMiniJeuTelephone["joueur"];
}

let vitesseHorloge = 1;
/** Développement seulement : vitesse de l’horloge annoncée aux jeux (la page /dev/mini-jeu accélère le temps). */
export function fixerVitesseHorloge(v: number): void {
  vitesseHorloge = v > 0 ? v : 1;
}

/** Le protocole des jeux embarqués ne connaît pas l’entraînement : pour eux, c’est un jeu comme un autre. */
function sousPhase(etat: Commun["etat"]): "intro" | "jeu" | "resultats" {
  const s = etat.miniJeu?.sousPhase ?? etat.sousPhase ?? "intro";
  return seJoue(s) ? "jeu" : s === "resultats" ? s : "intro";
}

/** Pas encore de page, ou plus de page. À la télé, l’équipe attend en bas, puis fait la tête : à l’intro, elle entoure déjà le cadre. */
function SansPage({ surface, etat, panne = false }: { surface: Surface; etat: Commun["etat"]; panne?: boolean }) {
  const cadre = sousPhase(etat) === "intro";
  let ecran = <EcranCentre regard="haut" note="Chargement du mini-jeu…" />;
  if (panne && surface === "telephone") ecran = <EcranCentre titre="Ce mini-jeu ne se charge pas" regard="decu">Regarde la télé{"\u00a0"}: la partie continue.</EcranCentre>;
  else if (panne && cadre) ecran = <EcranCentre>L’écran de ce mini-jeu ne répond pas. La partie continue.</EcranCentre>;
  else if (panne) ecran = <EcranCentre titre="L’écran de ce mini-jeu ne répond pas">La partie continue.</EcranCentre>;
  return (
    <div role={panne ? "alert" : "status"} style={{ display: "flex", flexDirection: "column", flex: 1, width: "100%", height: "100%", minHeight: 0 }}>
      {ecran}
      {surface === "tele" && !cadre && <Colline joueurs={etat.joueurs} regard={panne ? "decu" : "haut"} />}
    </div>
  );
}

export function HoteIframe({ surface, config, vue, etat, maintenant, envoyer, joueur }: Commun) {
  const refIframe = useRef<HTMLIFrameElement>(null);
  const refPort = useRef<MessagePort | null>(null);
  const refPret = useRef(false);
  const refSeq = useRef(0);
  const dernier = useRef({ vue, etat, envoyer, config, surface });
  const refDelai = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [statut, setStatut] = useState<Statut>("chargement");
  // Nouvelle adresse (même après un repli) : on recharge, l’iframe est remontée.
  const [urlVue, setUrlVue] = useState(config.url);
  if (config.url !== urlVue) {
    setUrlVue(config.url);
    setStatut("chargement");
  }
  const phase = sousPhase(etat);
  /** Dans le cadre blanc de l’introduction, à la télé. Une page qui peint son fond en prend la couleur et l’arrondi. */
  const encadre = surface === "tele" && phase === "intro";
  const finA = etat.phaseFinA;

  useEffect(() => {
    dernier.current = { vue, etat, envoyer, config, surface };
  });

  const poster = (m: SansProtocole<MessageHote>) => {
    try {
      refPort.current?.postMessage({ protocole: PROTOCOLE, ...m });
    } catch {
      // port fermé : le jeu a disparu, le délai ou l’erreur s’en chargera
    }
  };

  // Délai de `pret` : sans réponse, écran de repli. Réarmé à chaque chargement de la page du jeu (première
  // ouverture, changement d’adresse, rechargement fait par le jeu lui-même).
  const armerDelai = () => {
    if (refDelai.current) clearTimeout(refDelai.current);
    refDelai.current = setTimeout(() => {
      if (!refPret.current) setStatut("repli");
    }, dernier.current.config.delaiPretMs ?? DELAI_PRET_MS);
  };

  useEffect(() => {
    refPret.current = false;
    armerDelai();
    return () => {
      if (refDelai.current) clearTimeout(refDelai.current);
      refDelai.current = null;
      refPort.current?.close();
      refPort.current = null;
    };
  }, [config.url, config.delaiPretMs]);

  // Dernière vue, à chaque changement, une fois le jeu prêt.
  useEffect(() => {
    if (statut === "actif" && vue !== null && vue !== undefined) poster({ type: "vue", seq: ++refSeq.current, vue });
  }, [vue, statut]);

  useEffect(() => {
    if (statut === "actif") poster({ type: "phase", nom: phase, finA });
  }, [phase, finA, statut]);

  // Onglet masqué : pause (le serveur continue, le jeu peut suspendre ses animations).
  useEffect(() => {
    const surVisibilite = () => poster({ type: document.hidden ? "pause" : "reprise" });
    document.addEventListener("visibilitychange", surVisibilite);
    return () => document.removeEventListener("visibilitychange", surVisibilite);
  }, []);

  const surChargement = () => {
    const iframe = refIframe.current;
    if (!iframe?.contentWindow) return;
    refPort.current?.close();
    refPret.current = false;
    setStatut("chargement");
    armerDelai();
    const canal = new MessageChannel();
    const permis = limiteurDebit(DEBIT_MAX_PAR_SECONDE);
    canal.port1.onmessage = (e: MessageEvent) => {
      const m = lireMessageJeu(e.data);
      if (!m) return;
      const courant = dernier.current;
      switch (m.type) {
        case "pret":
          refPret.current = true;
          setStatut("actif");
          // onglet déjà masqué à l’activation : le jeu doit le savoir tout de suite
          if (document.hidden) canal.port1.postMessage({ protocole: PROTOCOLE, type: "pause" });
          break;
        case "envoyer":
          // Télé : jamais de message vers le serveur. Téléphone : taille déjà vérifiée, débit limité ici.
          if (courant.surface === "telephone" && courant.envoyer && permis.permis()) courant.envoyer(m.message);
          break;
        case "son":
          // même plafond de débit que les messages : un jeu qui boucle sur `son` ne sature pas la télé
          if (courant.surface === "tele" && courant.config.sons?.includes(m.id as NomSon) && permis.permis()) jouerSon(m.id as NomSon);
          break;
        case "erreur":
          console.error(`[mini-jeu iframe] ${courant.config.titre} : ${m.texte}`);
          setStatut("repli");
          break;
      }
    };
    refPort.current = canal.port1;
    // Le fond, tel qu’il est derrière la page : le papier du cadre à l’intro, puis le sol du jeu. Une page n’hérite de rien.
    const fond = getComputedStyle(iframe);
    const sol = encadre ? JETONS.papier : fond.getPropertyValue("--sol").trim();
    const init: MessageHote = {
      protocole: PROTOCOLE,
      type: "init",
      contrat: 1,
      surface,
      ...(surface === "telephone" && joueur ? { joueur: { id: joueur.id, pseudo: joueur.pseudo, astre: joueur.astre, couleur: joueur.couleur } } : {}),
      langue: "fr",
      reduireMouvements: typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
      taille: { largeur: iframe.clientWidth, hauteur: iframe.clientHeight },
      decalageHorloge: maintenant() - Date.now(),
      vitesseHorloge: vitesseHorloge,
      finA,
      jetons: { ...JETONS, sol, "sol-vif": fond.getPropertyValue("--sol-vif").trim() },
    };
    // Origine « * » : l’iframe sandbox n’a pas d’origine. Ce message ne contient rien de secret ; le port le reste.
    iframe.contentWindow.postMessage(init, "*", [canal.port2]);
  };

  if (statut === "repli") return <SansPage surface={surface} etat={etat} panne />;

  // `--coin` : au téléphone, la hauteur du menu, posé en haut à droite. La page du jeu ne le connaît pas : elle commence dessous.
  // Aucun fond ici : à travers la page, on voit le sol du jeu à la télé, la couleur du joueur au téléphone.
  return (
    <div style={{ position: "relative", boxSizing: "border-box", display: "flex", flexDirection: "column", width: "100%", height: "100%", flex: surface === "telephone" ? 1 : undefined, minHeight: 0, paddingTop: "var(--coin, 0px)" }}>
      <iframe
        ref={refIframe}
        src={config.url}
        title={config.titre}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        onLoad={surChargement}
        style={{ flex: 1, minHeight: 0, width: "100%", border: 0, borderRadius: encadre ? "var(--r-panneau)" : undefined, background: "transparent", visibility: statut === "actif" ? "visible" : "hidden" }}
      />
      {statut === "chargement" && (
        <div style={{ position: "absolute", inset: 0, display: "flex" }}>
          <SansPage surface={surface} etat={etat} />
        </div>
      )}
    </div>
  );
}

/** Composants `Tele` et `Telephone` d’un mini-jeu rendu par une iframe. */
export function composantsIframe(config: ConfigIframe) {
  function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
    return <HoteIframe surface="tele" config={config} vue={vue} etat={etat} maintenant={maintenant} />;
  }
  function Telephone({ vue, etat, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
    return <HoteIframe surface="telephone" config={config} vue={vue} etat={etat} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
  }
  return { Tele, Telephone };
}
