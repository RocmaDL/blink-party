import type { CSSProperties, ReactNode } from "react";
import type { IssueMiniJeu } from "@blink/shared";
import { classes } from "../classes";
import { PionJoueur } from "../pion-joueur/PionJoueur";
import type { JoueurAffiche } from "../types";

export interface LigneClassement {
  joueur: JoueurAffiche;
  /** Ce qui explique le rang : « 118 (écart 11) ». */
  detail?: ReactNode;
  /** Le score. Un nombre règle aussi la longueur de la barre. */
  valeur?: ReactNode;
}

export interface PropsClassement {
  /** Du premier au dernier, dans l’ordre donné par le serveur. */
  lignes: LigneClassement[];
  /** Nom de la liste pour les lecteurs d’écran. */
  etiquette?: string;
  /** Écrit après chaque score : « pts ». */
  unite?: string;
  /** Identifiant du joueur à mettre en avant : le sien, sur son téléphone. */
  moi?: string;
  variante?: "insere" | "ecran";
  /** `issue` de la vue des résultats : personne en avant si personne n’a marqué, et ce qui départage une égalité. */
  issue?: IssueMiniJeu;
  /** Ligne au-dessus du classement (variante `ecran`) : le thème, le catalogue. */
  surtitre?: ReactNode;
  /** Ligne sous le classement (variante `ecran`). */
  note?: ReactNode;
}

/** Délais d’arrivée irréguliers (DESIGN.md § 8), du dernier au premier : on découvre le gagnant à la fin. */
const DELAIS = [0, 150, 330, 480, 690, 840, 1010, 1180, 1330, 1510];

/** Un score lisible comme un nombre : « 1 150 », 12, « −3 ». Sinon `null`. */
const enNombre = (v: ReactNode): number | null => {
  if (typeof v === "number") return v;
  const t = typeof v === "string" ? v.replace(/\s/g, "").replace("\u2212", "-").replace(",", ".") : "";
  return t !== "" && Number.isFinite(Number(t)) ? Number(t) : null;
};

/** Longueur d’un texte, en lettres moyennes : une capitale, un m ou un w en valent une et un tiers. Pour qu’un long nom tienne sur sa ligne. */
export function lettresMoyennes(texte: string): number {
  return texte.length + 0.35 * (texte.match(/[\p{Lu}mw]/gu)?.length ?? 0);
}

/** La longueur de chaque barre, de 0 à 1 : le score, ou le rang quand il n’y a pas de nombre à comparer. */
export function longueurs(valeurs: readonly ReactNode[]): number[] {
  const nombres = valeurs.map(enNombre);
  const max = Math.max(0, ...nombres.map((n) => n ?? 0));
  if (nombres.every((n) => n === null)) return valeurs.map((_, i) => 1 - i / Math.max(1, valeurs.length));
  return nombres.map((n) => (max > 0 ? Math.max(0, n ?? 0) / max : 0));
}

/** Classement final d’un mini-jeu : une course. Chaque pion pousse sa barre depuis la gauche, le premier arrive en dernier. */
export function Classement({ lignes, etiquette = "Classement du clin d’œil", unite, moi, variante = "insere", issue, surtitre, note }: PropsClassement) {
  /** Largeur du plus long score, unité comprise : la barre du premier lui laisse sa place. */
  const signesUnite = unite ? unite.length + 1 : 0;
  const chiffres = Math.max(0, ...lignes.map(({ valeur }) => (typeof valeur === "number" || typeof valeur === "string" ? String(valeur).length : 0))) + signesUnite;
  /** Le plus long nom, en lettres moyennes : la plus petite barre lui garde sa place. */
  const noms = Math.max(0, ...lignes.map((l) => lettresMoyennes(l.joueur.pseudo)));
  const gagnant = issue?.gagnant !== false;
  // Personne n’a marqué : personne n’avance, même sans nombre à comparer.
  const parts = gagnant ? longueurs(lignes.map((l) => l.valeur)) : lignes.map(() => 0);
  const liste = (
    <ol className={classes("bp-classement", moi !== undefined && "bp-classement--moi")} aria-label={etiquette} style={{ "--chiffres": chiffres, "--unite": signesUnite, "--noms": noms } as CSSProperties}>
      {lignes.map(({ joueur, detail, valeur }, i) => {
        const premier = i === 0 && gagnant;
        const aMoi = moi !== undefined && moi === joueur.id;
        const style = { "--delai": `${DELAIS[Math.min(lignes.length - 1 - i, DELAIS.length - 1)]}ms`, "--joueur": `var(--j-${joueur.couleur})`, "--part": parts[i], "--lettres": lettresMoyennes(joueur.pseudo) } as CSSProperties;
        return (
          <li key={joueur.id ?? joueur.pseudo} className={classes("bp-classement__ligne", premier && "bp-classement__ligne--premier", aMoi && "bp-classement__ligne--moi")} style={style}>
            <span className="bp-classement__rang">{i + 1}</span>
            <span className="bp-classement__piste">
              <span className="bp-classement__barre">
                <span className="bp-classement__nom">{joueur.pseudo}</span>
                <span className="bp-classement__pion" aria-hidden="true">
                  <PionJoueur joueur={joueur} delai={(i * 0.3) % 1} regard={premier ? "clin" : aMoi ? undefined : "haut-gauche"} />
                </span>
              </span>
            </span>
            <span className="bp-classement__score">
              {valeur !== undefined && valeur !== null && (
                <span className="bp-classement__valeur">
                  {valeur}
                  {unite && <small>{`\u00a0${unite}`}</small>}
                </span>
              )}
              {detail !== undefined && detail !== null && <span className="bp-classement__detail">{detail}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
  const departage = issue?.departage && <p className="bp-classement__departage">{issue.departage}</p>;
  if (variante === "insere") return departage ? <div className="bp-classement-insere">{liste}{departage}</div> : liste;
  return (
    <div className="bp-classement-ecran">
      {surtitre && <p className="bp-classement-ecran__surtitre">{surtitre}</p>}
      {liste}
      {departage}
      {note && <p className="bp-classement-ecran__note">{note}</p>}
    </div>
  );
}
