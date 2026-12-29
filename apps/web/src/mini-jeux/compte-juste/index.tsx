"use client";

// Mini-jeu « Compte juste » : modèle à copier pour un nouveau mini-jeu (voir ../README.md).
// Types de la vue et des messages : @blink/shared (mini-jeux/compte-juste.ts), écrits par le module serveur.
// Interface : composants de la bibliothèque (src/composants, REGISTRE.md). Seuls le pot et son établi sont dessinés, dans ./bocal.tsx.

import { useCallback, useState, type CSSProperties } from "react";
import {
  COMPTE_JUSTE_MAX,
  COMPTE_JUSTE_MIN,
  type EpreuveCompteJuste,
  type MessageCompteJuste,
  type PotCompteJuste,
  type VueTeleCompteJuste,
  type VueTelephoneCompteJuste,
} from "@blink/shared";
import { BandeauTour, BlocTitre, Bouton, Champ, Classement, Colonnes, EcranCentre, Gabarit, Icone, ListeJoueurs, Minuteur } from "../../composants";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { nombre } from "../../lib/format";
import { useApresLaTele } from "../apres-la-tele";
import { useBrouillon } from "../brouillon";
import { useEnvoi } from "../envoi";
import { useSonFin } from "../notes";
import { lireVue } from "../vue";
import { Bocal, CHUTE, COMPTE_DEPART_MS, COMPTE_MS, Compteur, Contenu, Decor, GRAND, Objet, QUESTION as BOCAL_QUESTION, REPONSE } from "./bocal";
import { useSonCompte, useSonReponses } from "./son-compte";
import "./tele-compte-juste.css";

// ---------- Le pot, à chaque instant (dessin : ./bocal.tsx) ----------

const auDepart = (n: number) => `${n}\u00a0pièces au départ`;

/** Le pot percé rappelle ce qu’il contenait au départ : sans ce nombre, le compte est impossible. */
const texteFerme = (depart: number | null) => (depart === null ? "Pot fermé" : <>{depart}{"\u00a0"}pièces<br />au départ</>);

type Montre = Extract<VueTeleCompteJuste, { etape: "montre" }>;

/** Quatre couloirs pour ce qui entre et quatre pour ce qui sort : deux pièces qui se suivent ne se cachent jamais. */
const ENTREES = [-0.75, 0.25, -0.25, 0.75] as const;
const SORTIES = [-620, 330, -330, 620] as const;

/** Le pot qui s’ouvre puis se referme, ou les pièces qui y entrent et en sortent. Tout part de l’heure du serveur. */
function Epreuve({ v, maintenant }: { v: Montre; maintenant: () => number }) {
  // Une télé qui arrive en route reprend l’animation là où elle en est : le retard devient un délai négatif.
  const [avance] = useState(() => v.debutA - maintenant());
  const apres = (ms: number) => `${Math.round(avance + ms)}ms`;

  if (v.mouvements.length === 0) {
    return (
      <Bocal forme={GRAND} toile="bouge" delais={`${apres(v.ouvre)}, ${apres(v.ferme)}`} etiquette={"Prêt\u00a0?"}>
        <Contenu pieces={v.pieces} des={v.des} graine={v.pot} forme={GRAND} />
      </Bocal>
    );
  }
  const piece = (sens: 1 | -1) =>
    v.mouvements.flatMap((m, i) => {
      if (m.sens !== sens) return [];
      const entre = sens > 0;
      const x = entre ? (ENTREES[i % 4] ?? 0) * (CHUTE.col - 56) : 0;
      const style = { left: `calc(50% + ${Math.round(x)}px)`, animationDelay: apres(m.a), "--cj-x": `${SORTIES[i % 4]}px` } as CSSProperties;
      return [<span key={i} className={entre ? "cj-piece cj-piece--entre" : "cj-piece cj-piece--sort"} style={style}><Objet pose={i} taille={112} /></span>];
    });
  return (
    <div className="cj-chute">
      <Bocal forme={CHUTE} toile="posee" troue={v.mode === "perce"} etiquette={texteFerme(v.depart)}>{piece(1)}</Bocal>
      {piece(-1)}
    </div>
  );
}

// ---------- Textes ----------

const points = (n: number) => `${nombre(n)}\u00a0${n >= 2 ? "points" : "point"}`;
const nomDuPot = (v: PotCompteJuste) => (v.essai ? "Pot d’essai" : `${v.dernier ? "Dernier pot" : `Pot\u00a0${v.pot} sur\u00a0${v.pots}`}, ${points(v.points)}`);

const CONSIGNE: Record<EpreuveCompteJuste, string> = {
  "coup-d-oeil": "Compte les pièces du pot",
  "une-par-une": "Compte les pièces qui tombent",
  tri: "Compte les pièces, pas les dés",
  perce: "Combien de pièces à la fin\u00a0?",
};
const QUESTION: Record<EpreuveCompteJuste, string> = {
  "coup-d-oeil": "Combien de pièces dans le pot\u00a0?",
  "une-par-une": "Combien de pièces sont tombées\u00a0?",
  tri: "Combien de pièces, sans les dés\u00a0?",
  perce: "Combien de pièces à la fin\u00a0?",
};
const ecartEnClair = (valeur: number | null, ecart: number | null) => (valeur === null ? "pas de réponse" : ecart ? `${valeur} (écart ${ecart})` : `${valeur}, compte juste`);
const annonce = (n: number) => `Le dernier pot vaut ${points(n)}, le double pour un compte juste.`;
const comptesJustes = (n: number) => (n === 0 ? null : `${n}\u00a0${n >= 2 ? "comptes justes" : "compte juste"}`);

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleCompteJuste>(vue, ["intro", "montre", "saisie", "revelation", "classement", "resultats"]);
  const [saisie, revele] = [v?.etape === "saisie" ? v : null, v?.etape === "revelation" ? v : null];
  useSonReponses(saisie?.repondus.length ?? 0);
  useSonFin(saisie?.finA ?? null, maintenant);
  useSonCompte(revele?.pot ?? null, revele?.reponses.filter((r) => r.ecart === 0).length ?? 0);
  const lignes = (classement: { joueurId: string; points: number; justes?: number }[]) => {
    /** « 0 pt », « 825 pts » : l’unité suit chaque score, et les scores restent alignés d’une ligne à l’autre. */
    const chiffres = Math.max(...classement.map((c) => nombre(c.points).length));
    return classement.flatMap((c) => {
      const joueur = etat.joueurs.find((j) => j.id === c.joueurId);
      const valeur = <><span className="cj-score" style={{ minWidth: `${chiffres}ch` }}>{nombre(c.points)}</span><small className="cj-unite">{`\u00a0${c.points >= 2 ? "pts" : "pt"}`}</small></>;
      return joueur ? [{ joueur, detail: comptesJustes(c.justes ?? 0), valeur }] : [];
    });
  };

  if (!v || v.etape === "intro") {
    return (
      <div className="cj-intro">
        <Decor><Bocal forme={REPONSE}><Contenu pieces={28} graine={1} forme={REPONSE} /></Bocal></Decor>
      </div>
    );
  }

  if (v.etape === "montre") {
    return (
      <>
        <Decor />
        <div className="cj-tele">
          <BandeauTour variante="tous" consigne={nomDuPot(v)} />
          <div className="cj-montre">
            <BlocTitre centre titre={CONSIGNE[v.mode]} />
            <Epreuve key={`${v.essai}-${v.pot}`} v={v} maintenant={maintenant} />
          </div>
        </div>
      </>
    );
  }

  if (v.etape === "saisie") {
    return (
      <>
        <Decor voile="question" />
        <div className="cj-tele">
          <BandeauTour variante="tous" repondu={v.repondus.length} attendus={v.repondus.length + v.attendus.length} consigne="Réponds sur ton téléphone" />
          <Colonnes
            gauche={<div className="cj-cote"><BlocTitre surtitre={nomDuPot(v)} titre={QUESTION[v.mode]} /><Bocal forme={BOCAL_QUESTION} toile="posee" troue={v.mode === "perce"} etiquette={texteFerme(v.depart)} /><div className="cj-minuteur"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div></div>}
            droite={
              <ListeJoueurs
                etiquette="Réponses"
                lignes={etat.joueurs.filter((j) => v.repondus.includes(j.id) || v.attendus.includes(j.id)).map((joueur) => {
                  const repondu = v.repondus.includes(joueur.id);
                  return { joueur, statut: repondu ? "a répondu" : "réfléchit", accent: repondu ? "fait" : "aucun" };
                })}
              />
            }
          />
        </div>
      </>
    );
  }

  if (v.etape === "revelation") {
    return (
      <>
        <Decor voile="question" />
        <div className="cj-tele">
          <BandeauTour variante="attente" consigne={v.essai ? "Le plus proche l’emporte" : "Le bon compte"} />
          <Colonnes
            variante="etroite"
            gauche={<div className="cj-cote"><BlocTitre variante="chiffre" titre={<Compteur key={`${v.essai}-${v.pot}`} total={v.bonNombre} />} /><Bocal forme={REPONSE} toile="leve"><Contenu pieces={v.bonNombre} des={v.des} graine={v.pot} forme={REPONSE} compte /></Bocal></div>}
            droite={
              <div className="cj-apres"><ListeJoueurs
                etiquette="Réponses, de la plus proche à la plus lointaine"
                lignes={v.reponses.flatMap((r) => {
                  const joueur = etat.joueurs.find((j) => j.id === r.joueurId);
                  return joueur ? [{ joueur, statut: ecartEnClair(r.valeur, r.ecart), valeur: r.gain > 0 ? `+${nombre(r.gain)}` : null, accent: r.ecart === 0 ? ("fait" as const) : r.gain > 0 ? ("partiel" as const) : ("aucun" as const) }] : [];
                })}
              /></div>
            }
          />
        </div>
      </>
    );
  }

  if (v.etape === "classement") {
    return (
      <>
        <Decor voile="classement" />
        <div className="cj-tele">
          <BandeauTour variante="attente" consigne="Avant le dernier pot" />
          <Classement variante="ecran" etiquette="Classement provisoire" lignes={lignes(v.classement)} note={annonce(v.points)} />
        </div>
      </>
    );
  }

  return <><Decor voile="classement" /><Classement variante="ecran" issue={v.issue} lignes={lignes(v.classement)} /></>;
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneCompteJuste>(vue, ["intro", "montre", "saisie", "revelation", "classement", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Compte juste" note="Regarde la télé">
        {v?.etape === "intro" ? v.regle : "Compte les pièces du pot avant qu’il se ferme\u00a0: le plus proche emporte les points."}
      </EcranCentre>
    );
  }

  if (v.etape === "montre") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} />
        <EcranCentre surtitre={nomDuPot(v)} titre={CONSIGNE[v.mode]} note={v.essai ? "Ensuite, tu écriras ton nombre ici." : null}>
          {v.depart !== null && `${auDepart(v.depart)}.`}
          <span className="cj-mini"><Bocal forme={BOCAL_QUESTION} toile="posee" troue={v.mode === "perce"} /></span>
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "revelation") return <><BandeauTour variante="attente" moi={false} /><TelephoneCompte key={`${v.essai}-${v.pot}`} v={v} /></>;

  if (v.etape === "classement") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} />
        <EcranCentre surtitre="Ton rang avant le dernier pot" geant={v.rang} note={annonce(v.points)}>
          {points(v.total)}
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "resultats") {
    const justes = comptesJustes(v.justes);
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? null : v.issue.departage}>
        {points(v.total)}{justes && `, ${justes}`}
      </EcranCentre>
    );
  }

  return <TelephoneSaisie key={`${v.essai}-${v.pot}`} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

/** Le compte grimpe d’abord à la télé : le téléphone ne donne le résultat qu’une fois le bon nombre atteint. */
function TelephoneCompte({ v }: { v: Extract<VueTelephoneCompteJuste, { etape: "revelation" }> }) {
  const compte = useApresLaTele(COMPTE_DEPART_MS + COMPTE_MS);
  if (!compte) return <EcranCentre surtitre={v.maReponse === null ? "Tu n’as pas répondu" : "Tu as dit"} geant={v.maReponse} />;
  return (
    <EcranCentre
      surtitre={v.ecart === 0 ? "Compte juste\u00a0!" : `Le bon compte\u00a0: ${v.bonNombre}`}
      geant={v.essai ? (v.ecart ?? "–") : `+${nombre(v.gain)}`}
      note={v.essai ? "Le plus petit écart l’emporte. Cette fois, rien ne compte." : `Total\u00a0: ${points(v.total)}`}
    >
      {v.maReponse === null ? "Tu n’as pas répondu." : v.ecart === 0 ? `Il y avait bien ${v.bonNombre}\u00a0pièces.` : v.essai ? `d’écart\u00a0: tu as dit ${v.maReponse}.` : `Tu as dit ${v.maReponse}, écart ${v.ecart}.`}
    </EcranCentre>
  );
}

function TelephoneSaisie({ v, maintenant, envoyer, joueur }: { v: Extract<VueTelephoneCompteJuste, { etape: "saisie" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">) {
  const [saisie, setSaisie] = useState(() => (v.brouillon === null ? "" : String(v.brouillon)));
  const [valeurEnvoyee, noterEnvoi] = useEnvoi(v.valeurEnvoyee);
  /** Clavier ouvert : sur un petit téléphone, il ne reste pas la place d’un bouton sous le champ. Il passe à côté. */
  const [clavier, setClavier] = useState(false);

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

  const valider = () => {
    if (!valide || envoye) return;
    const message: MessageCompteJuste = { valeur: compte };
    envoyer(message);
    noterEnvoi(compte);
  };

  return (
    <>
      <BandeauTour variante="tous" moi={!envoye} consigne={envoye ? null : "Écris ton compte"} />
      <Gabarit
        consigne={<><b>{QUESTION[v.mode]}</b>{v.depart !== null && ` ${auDepart(v.depart)}.`}</>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={
          clavier && !envoye ? undefined : (
            <Bouton large etat={envoye ? "fait" : "repos"} disabled={!valide && !envoye} onClick={valider}>
              {envoye ? "Envoyé" : "Envoyer"}
            </Bouton>
          )
        }
      >
        {envoye ? (
          <EcranCentre variante="envoye" joueur={joueur} geant={valeurEnvoyee}>
            Réponse envoyée.
          </EcranCentre>
        ) : (
          <Champ
            variante="nombre"
            etiquette="Ton compte"
            valeur={saisie}
            surChange={setSaisie}
            surValide={valider}
            maxLength={3}
            erreur={trop ? `${max} au plus.` : null}
            aide={v.essai ? "Le nombre de pièces que tu as vues." : null}
            onFocus={() => setClavier(true)}
            onBlur={() => setClavier(false)}
            action={clavier && (
              // Garder le champ actif : si le clavier se ferme entre l’appui et le relâchement, le bouton bouge sous le doigt.
              <Bouton taille="carre" aria-label="Envoyer" disabled={!valide} onPointerDown={(e) => e.preventDefault()} onClick={valider}>
                <Icone nom="droite" />
              </Bouton>
            )}
          />
        )}
      </Gabarit>
    </>
  );
}

export const compteJuste: ModuleMiniJeu = { Tele, Telephone };
