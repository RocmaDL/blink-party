import type { ReactNode } from "react";
import { classes } from "../classes";
import { Icone, type NomIcone } from "../icone/Icone";

export interface PropsMessage {
  variante?: "info" | "succes" | "erreur";
  /** Une phrase, deux au plus. */
  children: ReactNode;
}

const ICONES: Record<NonNullable<PropsMessage["variante"]>, NomIcone> = { info: "info", succes: "coche", erreur: "alerte" };

/** Retour court après une action. Pour rejouer son arrivée, lui donner une nouvelle `key`. */
export function Message({ variante = "info", children }: PropsMessage) {
  return (
    <p className={classes("bp-message", `bp-message--${variante}`)} role={variante === "erreur" ? "alert" : "status"}>
      <span className="bp-message__signe"><Icone nom={ICONES[variante]} /></span>
      <span>{children}</span>
    </p>
  );
}
