import type { ReactNode } from "react";
import { classes } from "../classes";

export interface PropsLigne {
  /** Le nom de la rangée, sur deux lignes au plus. */
  titre: ReactNode;
  /** Seconde ligne, plus discrète. */
  detail?: ReactNode;
  /** À gauche : un PionJoueur, une icône d’objet. */
  debut?: ReactNode;
  /** À droite : un état, un prix, un Bouton `compact`. */
  fin?: ReactNode;
  variante?: "pleine" | "nue";
  /** `fait` : la ligne se remplit de la couleur du joueur. `partiel` : la même, pâle. Toujours avec un mot dans la ligne qui dit la même chose. */
  accent?: "aucun" | "partiel" | "fait";
  /** Rend toute la ligne tactile. */
  surAppui?: () => void;
  /** Ligne choisie (avec `surAppui`). */
  choisie?: boolean;
  /** Bloque l’appui (avec `surAppui`). */
  desactivee?: boolean;
}

/** Une rangée : quelque chose à gauche, un titre et son détail, quelque chose à droite. */
export function Ligne({ titre, detail, debut, fin, variante = "pleine", accent = "aucun", surAppui, choisie, desactivee }: PropsLigne) {
  const nom = classes("bp-ligne", variante !== "pleine" && `bp-ligne--${variante}`, accent !== "aucun" && `bp-ligne--${accent}`);
  const contenu = (
    <>
      {debut}
      <span className="bp-ligne__texte">
        <span className="bp-ligne__titre">{titre}</span>
        {detail !== undefined && detail !== null && <span className="bp-ligne__detail">{detail}</span>}
      </span>
      {fin !== undefined && fin !== null && <span className="bp-ligne__fin">{fin}</span>}
    </>
  );
  if (!surAppui) return <div className={nom}>{contenu}</div>;
  return (
    <button type="button" className={nom} onClick={surAppui} aria-pressed={choisie} disabled={desactivee}>
      {contenu}
    </button>
  );
}
