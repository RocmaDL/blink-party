"use client";

// Créé par « npm run nouveau-mini-jeu » : écrans web du mini-jeu « __NOM__ » (Télé et téléphone).
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/__ID__.ts). Guide : docs/ajouter-un-mini-jeu.md.
// Règles : texte Télé 36 px au moins, cibles tactiles 48 px au moins, aucun calcul de score ici,
// mouvement en transform et opacity seulement (voir DESIGN.md).

import { useState } from "react";
import {
  __UPPER___MAX,
  __UPPER___MIN,
  type Message__PASCAL__,
  type VueTele__PASCAL__,
  type VueTelephone__PASCAL__,
} from "@blink/shared";
import { Pion } from "../../da";
import { useCompteARebours, useFractionRestante } from "../../lib/horloge";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";

// ---------- Lecture défensive de la vue (forme libre côté serveur : on ne fait pas confiance au type) ----------

function lireVueTele(vue: unknown): VueTele__PASCAL__ | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "jeu" || e === "resultats" ? (vue as VueTele__PASCAL__) : null;
}

function lireVueTelephone(vue: unknown): VueTelephone__PASCAL__ | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "saisie" || e === "resultats" ? (vue as VueTelephone__PASCAL__) : null;
}

// ---------- Télé : TODO dessiner votre jeu (grand, lisible à trois mètres) ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVueTele(vue);
  const secondes = useCompteARebours(v?.etape === "jeu" ? v.finA : null, maintenant);

  if (!v || v.etape === "intro") {
    // L’hôte affiche déjà le nom et la règle autour de ce cadre : on ne montre ici que l’illustration.
    return (
      <div style={{ display: "grid", placeItems: "center", height: "100%" }}>
        <p className="t-titre" style={{ fontSize: 96 }}>__NOM__</p>
      </div>
    );
  }

  if (v.etape === "jeu") {
    return (
      <div>
        <p className="t-titre" style={{ fontSize: 80 }}>Devine le nombre caché&nbsp;!</p>
        <ul aria-label="Réponses" style={{ display: "flex", flexWrap: "wrap", gap: 24, marginTop: 32 }}>
          {etat.joueurs.map((j, i) => {
            const repondu = v.repondus.includes(j.id);
            return (
              <li key={j.id} style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36 }}>
                <Pion astre={j.astre} couleur={j.couleur} taille={64} delai={(i * 0.3) % 1} />
                <span>{j.pseudo}</span>
                <span className="t-doux">{repondu ? "a répondu" : "réfléchit"}</span>
              </li>
            );
          })}
        </ul>
        {secondes !== null && <span className="sr-only" aria-live="off">{secondes} secondes</span>}
      </div>
    );
  }

  return (
    <div>
      <p className="t-consigne">Le nombre caché</p>
      <p className="t-chiffre" style={{ fontSize: 136, lineHeight: 1 }}>{v.cible}</p>
      <ol aria-label="Classement du clin d’œil" style={{ marginTop: 24 }}>
        {v.classement.map((c, i) => {
          const j = etat.joueurs.find((x) => x.id === c.joueurId);
          if (!j) return null;
          return (
            <li key={c.joueurId} style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36 }}>
              <span>{i + 1}</span>
              <Pion astre={j.astre} couleur={j.couleur} taille={i === 0 ? 84 : 64} />
              <span>{j.pseudo}</span>
              <span className="t-doux">
                {c.valeur === null ? "pas de réponse" : `${c.valeur}${c.ecart ? ` (écart ${c.ecart})` : " (pile)"}`}
              </span>
            </li>
          );
        })}
      </ol>
      {v.faitsMarquants.slice(0, 2).map((f) => (
        <p key={f} className="t-consigne t-doux" style={{ marginTop: 12 }}>{f}</p>
      ))}
    </div>
  );
}

// ---------- Téléphone : gabarit en trois bandes (haut : règle et minuteur, milieu : jeu, bas : action) ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVueTelephone(vue);

  if (!v || v.etape === "intro") {
    return (
      <div className="tel__corps">
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <Pion astre={joueur.astre} couleur={joueur.couleur} taille={120} />
          <h1>__NOM__</h1>
          <p>{v?.etape === "intro" ? v.regle : "Regarde la télé."}</p>
          <p className="doux">Regarde la télé</p>
        </div>
      </div>
    );
  }

  if (v.etape === "resultats") {
    return (
      <div className="tel__corps">
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <p className="doux">Ton rang</p>
          <span className="tel__geant">{v.rang}</span>
          <p>Le nombre caché était <b>{v.cible}</b></p>
          <p className="doux">
            {v.maReponse === null ? "Tu n’as pas répondu." : `Tu as dit ${v.maReponse}${v.ecart ? `, écart ${v.ecart}` : ", pile"}.`}
          </p>
        </div>
      </div>
    );
  }

  return <Saisie v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

// TODO : remplacer la saisie par l’interaction de votre jeu (boutons, glisser, secouer…).
function Saisie({ v, maintenant, envoyer, joueur }: { v: Extract<VueTelephone__PASCAL__, { etape: "saisie" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">) {
  const [saisie, setSaisie] = useState("");
  const [envoyeLocal, setEnvoyeLocal] = useState<number | null>(null);
  // Durée totale connue à l’arrivée sur l’écran, pour dessiner la barre qui se vide.
  const [duree] = useState(() => Math.max(1000, v.finA - maintenant()));
  const fraction = useFractionRestante(v.finA, duree, maintenant);

  const valeurEnvoyee = v.valeurEnvoyee ?? envoyeLocal;
  const nombre = Number(saisie);
  const min = Math.max(v.min, __UPPER___MIN);
  const max = Math.min(v.max, __UPPER___MAX);
  const valide = saisie !== "" && Number.isInteger(nombre) && nombre >= min && nombre <= max;

  const valider = () => {
    if (!valide || valeurEnvoyee !== null) return;
    const message: Message__PASCAL__ = { valeur: nombre };
    envoyer(message);
    setEnvoyeLocal(nombre);
  };

  return (
    <div className="tel__corps">
      <div className="mj-gabarit">
        <div className="mj-gabarit__haut">
          <p><b>Devine le nombre caché&nbsp;!</b> Le plus proche gagne.</p>
          <div className={`bp-chrono chrono ${fraction * duree <= 3000 ? "chrono--urgent" : ""}`} role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}>
            <i style={{ transform: `scaleX(${fraction})` }} />
          </div>
        </div>
        <div className="mj-gabarit__milieu">
          {valeurEnvoyee !== null ? (
            <>
              <Pion astre={joueur.astre} couleur={joueur.couleur} taille={96} />
              <span className="tel__geant">{valeurEnvoyee}</span>
              <p>Réponse envoyée. Regarde la télé</p>
            </>
          ) : (
            <label className="champ" style={{ width: "100%" }}>
              <span className="etiquette">Ton estimation ({min} à {max})</span>
              <input
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={saisie}
                placeholder="?"
                aria-label="Ton estimation"
                style={{ height: 88, fontSize: 48, textAlign: "center", fontFamily: "var(--police-titre)" }}
                onChange={(e) => setSaisie(e.target.value.replace(/\D/g, "").slice(0, 3))}
                onKeyDown={(e) => e.key === "Enter" && valider()}
              />
            </label>
          )}
        </div>
        <div className="mj-gabarit__bas">
          <button type="button" className="bp-bouton bp-bouton--large" disabled={!valide || valeurEnvoyee !== null} onClick={valider}>
            {valeurEnvoyee !== null ? "Envoyé" : "Envoyer"}
          </button>
        </div>
      </div>
    </div>
  );
}

export const __CAMEL__: ModuleMiniJeu = { Tele, Telephone };
