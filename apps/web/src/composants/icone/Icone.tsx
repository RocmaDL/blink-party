import type { ReactNode } from "react";

const TRAIT = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const DESSINS = {
  coche: <path d="M5 12.5 10 17.5 19 7" {...TRAIT} />,
  croix: <path d="M6 6 18 18M18 6 6 18" {...TRAIT} />,
  plus: <path d="M12 5v14M5 12h14" {...TRAIT} />,
  moins: <path d="M5 12h14" {...TRAIT} />,
  alerte: (
    <>
      <path d="M12 3 2.5 20h19Z" {...TRAIT} strokeWidth={2.4} />
      <path d="M12 10v4.5M12 17.4v.2" {...TRAIT} strokeWidth={2.4} />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9.3" {...TRAIT} strokeWidth={2.4} />
      <path d="M12 11.2v5.3M12 7.4v.2" {...TRAIT} strokeWidth={2.4} />
    </>
  ),
  carte: <path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5ZM9 4v13.5M15 6.5V20" {...TRAIT} strokeWidth={2.4} />,
  autre: <path d="M4 11a8 8 0 0 1 14-4.6L20.5 9M20.5 3.5V9H15M20 13a8 8 0 0 1-14 4.6L3.5 15M3.5 20.5V15H9" {...TRAIT} strokeWidth={2.6} />,
  sac: <path d="M5.2 9h13.6l1.2 11H4ZM8.6 12V7.4a3.4 3.4 0 0 1 6.8 0V12" {...TRAIT} strokeWidth={2.4} />,
  ticket: (
    <>
      <path d="M3 6.5h18v3.4a2.2 2.2 0 0 0 0 4.2v3.4H3v-3.4a2.2 2.2 0 0 0 0-4.2Z" {...TRAIT} strokeWidth={2.4} />
      <path d="M14.5 9.4v.2M14.5 14.4v.2" {...TRAIT} strokeWidth={2.4} />
    </>
  ),
  viser: (
    <>
      <circle cx="12" cy="12" r="5.6" {...TRAIT} strokeWidth={2.4} />
      <path d="M12 2.5v3.9M12 17.6v3.9M2.5 12h3.9M17.6 12h3.9" {...TRAIT} strokeWidth={2.4} />
    </>
  ),
  enregistrer: <path d="M12 3.5v11.5M7 10.5l5 5 5-5M4.5 20.5h15" {...TRAIT} strokeWidth={2.6} />,
  tele: (
    <>
      <rect x="2.4" y="4.2" width="19.2" height="12.8" rx="2.6" {...TRAIT} strokeWidth={2.4} />
      <path d="M8 20.6h8" {...TRAIT} strokeWidth={2.4} />
    </>
  ),
  telephone: (
    <>
      <rect x="6.2" y="2.4" width="11.6" height="19.2" rx="2.8" {...TRAIT} strokeWidth={2.4} />
      <path d="M10.7 18.2h2.6" {...TRAIT} strokeWidth={2.4} />
    </>
  ),
  bas: <path d="m6 9 6 6 6-6" {...TRAIT} />,
  haut: <path d="m6 15 6-6 6 6" {...TRAIT} />,
  gauche: <path d="m15 6-6 6 6 6" {...TRAIT} />,
  droite: <path d="m9 6 6 6-6 6" {...TRAIT} />,
} satisfies Record<string, ReactNode>;

export type NomIcone = keyof typeof DESSINS;
export const NOMS_ICONES = Object.keys(DESSINS) as NomIcone[];

export interface PropsIcone {
  /** `coche`, `croix`, `plus`, `moins`, `alerte`, `info`, `carte`, `autre`, `sac`, `ticket`, `viser`, `enregistrer`, `tele`, `telephone`, `bas`, `haut`, `gauche`, `droite`. */
  nom: NomIcone;
  /** Côté en pixels. Par défaut, la taille du texte autour (1,2 em). */
  taille?: number;
  /** Texte lu par les lecteurs d’écran. Sans lui, l’icône est décorative. */
  etiquette?: string;
}

/** Icône au trait, dans la couleur du texte. */
export function Icone({ nom, taille, etiquette }: PropsIcone) {
  const cote = taille ?? "1.2em";
  return (
    <svg className="bp-icone" viewBox="0 0 24 24" width={cote} height={cote} {...(etiquette ? { role: "img", "aria-label": etiquette } : { "aria-hidden": true })}>
      {DESSINS[nom]}
    </svg>
  );
}
