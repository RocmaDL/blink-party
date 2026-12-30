import { useContext, useEffect, useId, useState, type ReactNode } from "react";
import type { Regard } from "../../da";
import { Bouton } from "../bouton/Bouton";
import { classes } from "../classes";
import { Moi } from "../moi";
import { PionJoueur } from "../pion-joueur/PionJoueur";

/** L’écran vient d’arriver sous le doigt : un appui destiné au précédent ne doit rien déclencher ici. */
const GARDE_MS = 350;

export interface ReponseDemande {
  /** Le verbe, et le prix s’il y en a un : « Acheter », « Laisser ». */
  libelle: ReactNode;
  surAppui: () => void;
  /** Nom complet pour les lecteurs d’écran, si le libellé ne suffit pas seul. */
  etiquette?: string;
  /** `attente` : la réponse du serveur n’est pas arrivée. */
  etat?: "repos" | "attente" | "fait";
  desactivee?: boolean;
  /** Jaune : seulement pour acheter le Blink. */
  blink?: boolean;
  /** L’écran n’attend que lui : il cligne deux fois, puis se tait. */
  appelle?: boolean;
}

export interface PropsDemandeAction {
  /** Une phrase courte, si le titre ne suffit pas. */
  phrase?: ReactNode;
  /** La question posée : « Quelle route ? ». Par défaut « À toi ! », en très grand : seulement quand c’est son tour. */
  titre?: ReactNode;
  /** Une seconde ligne, plus calme : ce qu’il faut savoir avant de répondre. */
  detail?: ReactNode;
  /** `ample` : le haut occupe l’écran, avec un grand dessin. `serree` : le haut tient en deux lignes, le contenu a la place. */
  variante?: "ample" | "serree";
  /** Le dessin de la demande, en grand. Sans lui, le pion du joueur dépasse derrière la feuille. */
  visuel?: ReactNode;
  /** Où regarde le pion. Par défaut, les réponses. */
  regard?: Regard;
  /** Ce qui aide à choisir, juste au-dessus des boutons. */
  children?: ReactNode;
  /** Le gros bouton. Sans lui, la réponse est dans `children` (un dé, une liste). */
  principal?: ReponseDemande;
  /** Le bouton calme, dessous : dire non, ou plus tard. */
  secondaire?: ReponseDemande;
  /** Change à chaque nouvelle demande : les boutons ne répondent qu’après un court instant, contre les doubles appuis. */
  cle?: string;
  /** Hors ligne, ou la télé joue la scène : tout reste lisible, rien ne répond. */
  inerte?: boolean;
}

function Reponse({ r, calme = false }: { r: ReponseDemande; calme?: boolean }) {
  return (
    <Bouton
      large
      variante={calme ? "secondaire" : r.blink ? "blink" : "principal"}
      etat={r.etat}
      disabled={r.desactivee}
      appelle={r.appelle}
      aria-label={r.etiquette}
      onClick={r.surAppui}
    >
      {r.libelle}
    </Bouton>
  );
}

/** Le jeu attend ce joueur : sa couleur, « À toi ! » ou la question, puis une feuille avec un gros bouton et un bouton calme. */
export function DemandeAction({ phrase, titre, detail, variante = "ample", visuel, regard = "bas", children, principal, secondaire, cle = "", inerte = false }: PropsDemandeAction) {
  const id = useId();
  const moi = useContext(Moi);
  const [pret, setPret] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setPret(cle), GARDE_MS);
    return () => clearTimeout(t);
  }, [cle]);
  return (
    <section className={classes("bp-demande-action", `bp-demande-action--${variante}`, titre !== undefined && "bp-demande-action--question")} data-suite={pret !== null && pret !== cle ? "" : undefined} aria-labelledby={id}>
      <div key={cle} className="bp-demande-action__haut">
        <h1 className="bp-demande-action__titre" id={id}>{titre ?? "À toi\u00A0!"}</h1>
        {phrase && <p className="bp-demande-action__phrase">{phrase}</p>}
        {detail && <p className="bp-demande-action__detail">{detail}</p>}
        {visuel ? <div className="bp-demande-action__visuel">{visuel}</div> : moi && <span className="bp-demande-action__pion" aria-hidden="true"><PionJoueur joueur={moi} regard={regard} /></span>}
      </div>
      <div className="bp-demande-action__feuille bp-papier" inert={inerte || pret !== cle}>
        {children && <div className="bp-demande-action__contenu">{children}</div>}
        {(principal || secondaire) && (
          <div className="bp-demande-action__reponses">
            {principal && <Reponse r={principal} />}
            {secondaire && <Reponse r={secondaire} calme />}
          </div>
        )}
      </div>
    </section>
  );
}
