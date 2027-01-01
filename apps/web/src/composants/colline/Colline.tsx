import type { CSSProperties, ReactNode } from "react";
import { classes } from "../classes";
import type { Regard } from "../../da";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface PropsColline {
  /** L’équipe, toujours dans le même ordre : on se retrouve à sa place d’un écran à l’autre. */
  joueurs: readonly JoueurAffiche[];
  /** Identifiants de ceux qui ont joué : ils sautent sur place et gardent une coche. */
  faits?: ReadonlySet<string>;
  /** Ce que veut dire la coche, pour les lecteurs d’écran. */
  statut?: string;
  /** Ce que veut dire son absence, lu aussi : « réfléchit ». */
  attente?: string;
  /** Où regardent ceux qui cherchent encore. */
  regard?: Regard;
  /** Ce que tous regardent, de 0 (bord gauche de l’écran) à 1 (bord droit) : chacun tourne les yeux de son côté. Remplace `regard`. */
  vers?: number;
  /** Ceux qui ont une autre humeur : le gagnant fait un clin d’œil, le perdant la tête. */
  regards?: ReadonlyMap<string, Regard>;
  /** Un mot au-dessus d’un pion, à la place de sa coche : « +300 », « 32 ». Six signes au plus à huit joueurs, moins au-delà. Passer une liste vide dès l’écran d’avant : personne ne change de place quand les mots arrivent. */
  mots?: ReadonlyMap<string, ReactNode>;
  /** Ils hochent la tête, l’un après l’autre : il y a de la musique. */
  danse?: boolean;
  /** Ce qu’il y a tout en haut, debout sur la colline, derrière l’équipe : le pot à compter, celui qu’on accuse. La colline monte pour lui. */
  sommet?: ReactNode;
}

/** Le bas d’un écran de télé : la colline, et l’équipe debout dessus, qui regarde ce qui se passe. */
export function Colline({ joueurs, faits, statut = "a répondu", attente, regard = "haut", vers, regards, mots, danse = false, sommet }: PropsColline) {
  const n = joueurs.length;
  return (
    <div className={classes("bp-colline", mots && "bp-colline--mots", danse && "bp-colline--danse", Boolean(sommet) && "bp-colline--haute")}>
      <svg className="bp-colline__sol" viewBox={sommet ? "0 0 1920 456" : "0 0 1920 260"} preserveAspectRatio="none" aria-hidden="true">
        <path d={sommet ? "M0 134Q960 -134 1920 134V456H0Z" : "M0 150Q960 0 1920 150V260H0Z"} />
      </svg>
      {sommet && <div className="bp-colline__sommet">{sommet}</div>}
      <ul className="bp-colline__equipe" aria-label="Les joueurs">
        {joueurs.map((j, i) => {
          const t = (i + 0.5) / n;
          const id = j.id ?? "";
          const fait = faits?.has(id) ?? false;
          const mot = mots?.get(id);
          const cherche = vers === undefined ? regard : t < vers - 0.1 ? "haut-droite" : t > vers + 0.1 ? "haut-gauche" : "haut";
          return (
            <li key={j.id ?? j.pseudo} className={classes("bp-colline__joueur", fait && "bp-colline__joueur--fait", mot !== undefined && "bp-colline__joueur--mot")} style={{ "--x": `${100 * t}%`, "--y": `${Math.round(300 * t * (1 - t))}px`, "--delai": `${(i * 370) % 900}ms` } as CSSProperties}>
              <PionJoueur joueur={j} coche={fait && mot === undefined} statut={mot !== undefined ? undefined : fait ? statut : attente} delai={(i * 0.37) % 1} regard={regards?.get(id) ?? (fait ? "bas" : cherche)} />
              {mot !== undefined && <b className="bp-colline__mot">{mot}</b>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
