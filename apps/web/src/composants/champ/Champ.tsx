import { useId, type ComponentProps, type ReactNode } from "react";
import { classes } from "../classes";
import { Icone } from "../icone/Icone";

export interface PropsChamp extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "children" | "type"> {
  /** Ce qu’on demande : « Ton estimation (0 à 999) ». Toujours là, même masquée. */
  etiquette: string;
  /** Cache l’étiquette à l’écran ; elle reste lue par les lecteurs d’écran. */
  etiquetteMasquee?: boolean;
  valeur: string;
  /** Reçoit la nouvelle valeur (déjà réduite aux chiffres pour la variante `nombre`). */
  surChange: (valeur: string) => void;
  /** Touche « Entrée » du clavier. */
  surValide?: () => void;
  variante?: "texte" | "nombre";
  /** Un bouton sur la même ligne que le champ : avec le clavier ouvert, il reste visible. */
  action?: ReactNode;
  /** Une ligne d’aide sous le champ. */
  aide?: ReactNode;
  /** Message d’erreur : remplace l’aide et marque le champ. */
  erreur?: string | null;
}

/** Champ de saisie du téléphone. Accepte aussi les attributs de `<input>`. */
export function Champ({ etiquette, etiquetteMasquee = false, valeur, surChange, surValide, variante = "texte", action, aide, erreur, className, id, maxLength, onKeyDown, ...reste }: PropsChamp) {
  const auto = useId();
  const idChamp = id ?? auto;
  const idNote = `${idChamp}-note`;
  const note = erreur ?? aide;
  const nombre = variante === "nombre";
  const saisie = (
    <input
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint={surValide ? "send" : undefined}
      {...(nombre ? { inputMode: "numeric" as const, pattern: "[0-9]*", placeholder: "?" } : {})}
      {...reste}
      id={idChamp}
      type="text"
      className="bp-champ__saisie"
      value={valeur}
      maxLength={maxLength}
      aria-invalid={erreur ? true : undefined}
      aria-describedby={note ? idNote : undefined}
      onChange={(e) => {
        const v = nombre ? e.target.value.replace(/\D/g, "") : e.target.value;
        surChange(maxLength === undefined ? v : v.slice(0, maxLength));
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Enter" && surValide && !e.defaultPrevented) {
          e.preventDefault();
          surValide();
        }
      }}
    />
  );
  return (
    <div className={classes("bp-champ", nombre && "bp-champ--nombre", erreur && "bp-champ--erreur", className)}>
      <label className={etiquetteMasquee ? "sr-only" : "bp-champ__etiquette"} htmlFor={idChamp}>
        {etiquette}
      </label>
      {/* Toujours dans la rangée : un bouton qui arrive avec le clavier ne doit pas recréer le champ, qui perdrait le curseur. */}
      <div className="bp-champ__rangee">{saisie}{action}</div>
      {note && (
        <p className="bp-champ__note" id={idNote} role={erreur ? "alert" : undefined}>
          {erreur && <Icone nom="alerte" />}
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}
