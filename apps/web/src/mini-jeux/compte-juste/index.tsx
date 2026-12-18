"use client";

// Mini-jeu « Compte juste » : modèle à copier pour un nouveau mini-jeu (voir ../README.md).
// Types de la vue et des messages : @blink/shared (mini-jeux/compte-juste.ts), écrits par le module serveur.

import { useState } from "react";
import {
  COMPTE_JUSTE_MAX,
  COMPTE_JUSTE_MIN,
  type MessageCompteJuste,
  type VueTeleCompteJuste,
  type VueTelephoneCompteJuste,
} from "@blink/shared";
import { Piece, Pion } from "../../da";
import { useCompteARebours, useFractionRestante } from "../../lib/horloge";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";

// ---------- Lecture défensive de la vue (forme libre côté serveur : on ne fait pas confiance au type) ----------

function lireVueTele(vue: unknown): VueTeleCompteJuste | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "jeu" || e === "resultats" ? (vue as VueTeleCompteJuste) : null;
}

function lireVueTelephone(vue: unknown): VueTelephoneCompteJuste | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "saisie" || e === "resultats" ? (vue as VueTelephoneCompteJuste) : null;
}

// ---------- Dessin du pot : un bocal et des pièces (aplats, pas de flou) ----------

function Pot({ pieces }: { pieces: number }) {
  const n = Math.min(56, Math.max(0, pieces));
  return (
    <div className="cj-pot" aria-hidden="true">
      <div className="cj-pot__bocal">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} style={{ left: `${3 + (i % 7) * 13 + ((i * 7) % 4)}%`, bottom: `${2 + Math.floor(i / 7) * 11 + ((i * 5) % 4)}%` }}>
            <Piece taille={40} />
          </span>
        ))}
        {pieces <= 0 && <div className="cj-pot__point">Le nombre est caché</div>}
      </div>
    </div>
  );
}

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVueTele(vue);
  const secondes = useCompteARebours(v?.etape === "jeu" ? v.finA : null, maintenant);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="cj-tele-intro">
        <Pot pieces={28} />
      </div>
    );
  }

  if (v.etape === "jeu") {
    return (
      <div className="cj-tele">
        <div className="cj-tele__pot">
          <p className="t-titre" style={{ fontSize: 80 }}>Combien de pièces dans le pot{" "}?</p>
          <Pot pieces={0} />
        </div>
        <ul className="cj-tele__liste" aria-label="Réponses">
          {etat.joueurs.map((j, i) => {
            const repondu = v.repondus.includes(j.id);
            return (
              <li key={j.id} className={repondu ? "cj-ok" : ""}>
                <Pion astre={j.astre} couleur={j.couleur} taille={64} delai={(i * 0.3) % 1} />
                <span className="cj-nom">{j.pseudo}</span>
                <span className="cj-etat">{repondu ? "a répondu" : "réfléchit"}</span>
              </li>
            );
          })}
        </ul>
        {secondes !== null && <span className="sr-only" aria-live="off">{secondes} secondes</span>}
      </div>
    );
  }

  return (
    <div className="cj-tele cj-tele--resultats">
      <div className="cj-tele__pot">
        <p className="clin__num">Le bon nombre</p>
        <p className="t-chiffre" style={{ fontSize: 136, lineHeight: 1 }}>{v.bonNombre}</p>
        <Pot pieces={v.bonNombre} />
      </div>
      <div>
        <ol className="cj-tele__liste" aria-label="Classement du clin d’œil">
          {v.classement.map((c, i) => {
            const j = joueur(c.joueurId);
            if (!j) return null;
            return (
              <li key={c.joueurId} className={i === 0 ? "cj-premier" : ""} style={{ animationDelay: `${(v.classement.length - 1 - i) * 170}ms` }}>
                <span className="cj-rang">{i + 1}</span>
                <Pion astre={j.astre} couleur={j.couleur} taille={i === 0 ? 84 : 64} />
                <span className="cj-nom">{j.pseudo}</span>
                <span className="cj-etat">
                  {c.valeur === null ? "pas de réponse" : `${c.valeur}${c.ecart ? ` (écart ${c.ecart})` : " (pile)"}`}
                </span>
              </li>
            );
          })}
        </ol>
        {v.faitsMarquants.slice(0, 2).map((f) => (
          <p key={f} className="t-consigne t-doux" style={{ marginTop: 12 }}>{f}</p>
        ))}
      </div>
    </div>
  );
}

// ---------- Téléphone : gabarit en trois bandes (haut, milieu, bas) ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVueTelephone(vue);

  if (!v || v.etape === "intro") {
    return (
      <div className="tel__corps">
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <Pion astre={joueur.astre} couleur={joueur.couleur} taille={120} />
          <h1>Compte juste</h1>
          <p>{v?.etape === "intro" ? v.regle : "Devine le nombre de pièces dans le pot : le plus proche gagne."}</p>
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
          <p>Le bon nombre était <b>{v.bonNombre}</b></p>
          <p className="doux">
            {v.maReponse === null ? "Tu n’as pas répondu." : `Tu as dit ${v.maReponse}${v.ecart ? `, écart ${v.ecart}` : ", pile"}.`}
          </p>
        </div>
      </div>
    );
  }

  return <Saisie v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

function Saisie({ v, maintenant, envoyer, joueur }: { v: Extract<VueTelephoneCompteJuste, { etape: "saisie" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">) {
  const [saisie, setSaisie] = useState("");
  const [envoyeLocal, setEnvoyeLocal] = useState<number | null>(null);
  // Durée totale connue à l’arrivée sur l’écran de saisie, pour dessiner la barre qui se vide.
  const [duree] = useState(() => Math.max(1000, v.finA - maintenant()));
  const fraction = useFractionRestante(v.finA, duree, maintenant);

  const valeurEnvoyee = v.valeurEnvoyee ?? envoyeLocal;
  const nombre = Number(saisie);
  const min = Math.max(v.min, COMPTE_JUSTE_MIN);
  const max = Math.min(v.max, COMPTE_JUSTE_MAX);
  const valide = saisie !== "" && Number.isInteger(nombre) && nombre >= min && nombre <= max;

  const valider = () => {
    if (!valide || valeurEnvoyee !== null) return;
    const message: MessageCompteJuste = { valeur: nombre };
    envoyer(message);
    setEnvoyeLocal(nombre);
  };

  return (
    <div className="tel__corps">
      <div className="mj-gabarit">
        <div className="mj-gabarit__haut">
          <p><b>Combien de pièces dans le pot{"\u00A0"}?</b> Le nombre est caché, le plus proche gagne.</p>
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

export const compteJuste: ModuleMiniJeu = { Tele, Telephone };
