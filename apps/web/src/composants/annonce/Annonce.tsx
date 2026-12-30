import type { CSSProperties, ReactNode } from "react";
import { classes } from "../classes";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface PropsAnnonce {
  /** Le mot qui claque : « Dernier tour », le nom d’un joueur, celui d’un jeu. */
  titre: ReactNode;
  /** Petite ligne au-dessus : « C’est à », « Clin d’œil n° 2 ». */
  surtitre?: ReactNode;
  /** Une phrase, dessous. */
  children?: ReactNode;
  /** La personne dont on parle : la lentille prend sa couleur, son pion ouvre la marche. */
  joueur?: JoueurAffiche;
  /** Les joueurs qui passent la tête en bas d’un carton. */
  equipe?: readonly JoueurAffiche[];
  variante?: "mot" | "lentille" | "carton";
}

/** L’œil : deux arcs qui se rejoignent aux bords de l’écran. */
function Oeil({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 50Q50-48 100 50Q50 148 0 50Z" />
    </svg>
  );
}

/** Arrivées irrégulières, du centre vers les bords ou l’inverse : jamais en rang. */
const RETARDS = [260, 410, 180, 330, 480, 230, 540, 370];

/** Toute la table passe la tête en bas de l’écran et lève les yeux vers le milieu. Elles montent sur un carton ; sur l’écran qui le suit, elles y sont déjà. */
export function Tetes({ equipe }: { equipe: readonly JoueurAffiche[] }) {
  return (
    <div className="bp-annonce__equipe" aria-hidden="true">
      {equipe.map((j, i) => (
        <span key={j.id ?? j.pseudo} style={{ "--delai": `${RETARDS[i % RETARDS.length]}ms`, "--bas": `${Math.round(110 * Math.abs((2 * i + 1) / equipe.length - 1) ** 1.7)}px` } as CSSProperties}>
          <PionJoueur joueur={j} delai={(i * 0.37) % 1} regard={i < equipe.length / 2 ? "haut-droite" : "haut-gauche"} />
        </span>
      ))}
    </div>
  );
}

/** Une annonce : elle s’ouvre comme un œil, se lit d’un coup, et se referme. À poser dans `<Presence>` pour qu’elle se referme. */
export function Annonce({ titre, surtitre, children, joueur, equipe = [], variante = "mot" }: PropsAnnonce) {
  const mot = typeof titre === "string" ? titre : null;
  // Une jambe finale (« Jérémy ») sortirait de l’œil : elle compte pour une lettre de plus.
  const lettres = mot ? mot.length + (/[gjpqy]$/.test(mot) ? 1 : 0) : 14;
  const style = { "--lettres": lettres, ...(joueur && { "--joueur": `var(--j-${joueur.couleur})` }) } as CSSProperties;
  return (
    <div className={classes("bp-annonce", `bp-annonce--${variante}`)} data-accent={mot && /[À-Ý]/.test(mot) ? "" : undefined} role="status" style={style}>
      {variante !== "mot" && <Oeil className="bp-annonce__bord" />}
      {variante === "lentille" && <Oeil className="bp-annonce__iris" />}
      <div className="bp-annonce__corps">
        {joueur && <span className="bp-annonce__pion" aria-hidden="true"><PionJoueur joueur={joueur} regard="droite" /></span>}
        <div className="bp-annonce__mots">
          {surtitre && <p className="bp-annonce__surtitre">{surtitre}</p>}
          <p className="bp-annonce__titre">{titre}</p>
          {children && <div className="bp-annonce__texte">{children}</div>}
        </div>
      </div>
      {equipe.length > 0 && <Tetes equipe={equipe} />}
    </div>
  );
}
