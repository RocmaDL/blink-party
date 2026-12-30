import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { classes } from "../classes";

export interface Onglet {
  valeur: string;
  /** Un ou deux mots : « Carte », « Mes objets ». */
  libelle: string;
  icone: ReactNode;
  /** Un nombre à côté de l’icône : combien d’objets, de tickets. */
  compte?: number;
  /** Quelque chose attend ici : un point, et ces mots pour les lecteurs d’écran. */
  signal?: string;
}

export interface PropsOnglets {
  /** Le nom du groupe, pour les lecteurs d’écran. */
  etiquette: string;
  /** Les onglets, de gauche à droite. */
  onglets: readonly Onglet[];
  /** L’onglet ouvert. */
  valeur: string;
  /** On ouvre un onglet, au doigt ou aux flèches du clavier. */
  surChoix: (valeur: string) => void;
  /** `id` de la zone que les onglets changent (elle porte `role="tabpanel"`). */
  panneau?: string;
}

/** Barre d’onglets en bas du téléphone, sous le pouce : une icône et un mot par onglet. */
export function Onglets({ etiquette, onglets, valeur, surChoix, panneau }: PropsOnglets) {
  const barre = useRef<HTMLDivElement>(null);
  const clavier = (e: KeyboardEvent) => {
    const sens = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!sens) return;
    e.preventDefault();
    const i = onglets.findIndex((o) => o.valeur === valeur);
    const suivant = (i + sens + onglets.length) % onglets.length;
    surChoix(onglets[suivant]!.valeur);
    barre.current?.querySelectorAll<HTMLElement>("[role=tab]")[suivant]?.focus();
  };
  const place = onglets.findIndex((o) => o.valeur === valeur);
  return (
    <div ref={barre} className="bp-onglets" role="tablist" aria-label={etiquette} onKeyDown={clavier} style={{ ["--n" as string]: onglets.length, ["--i" as string]: place }}>
      {/* La forme de l’onglet ouvert glisse de l’un à l’autre. */}
      {place >= 0 && <i className="bp-onglets__curseur" aria-hidden="true" />}
      {onglets.map((o) => {
        const ouvert = o.valeur === valeur;
        return (
          <button
            key={o.valeur}
            type="button"
            role="tab"
            className={classes("bp-onglets__onglet", ouvert && "bp-onglets__onglet--ouvert")}
            aria-selected={ouvert}
            aria-controls={panneau}
            aria-label={[o.libelle, o.compte ? String(o.compte) : null, o.signal].filter(Boolean).join(", ")}
            tabIndex={ouvert ? 0 : -1}
            onClick={() => surChoix(o.valeur)}
          >
            <span className="bp-onglets__icone">
              {o.icone}
              {o.signal ? <i className="bp-onglets__signal" /> : o.compte ? <b className="bp-onglets__compte">{o.compte}</b> : null}
            </span>
            <span className="bp-onglets__mot">{o.libelle}</span>
          </button>
        );
      })}
    </div>
  );
}
