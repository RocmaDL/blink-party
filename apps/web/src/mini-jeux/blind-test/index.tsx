"use client";

// Mini-jeu « Blind test » : la télé joue un extrait, chacun tape le titre sur son téléphone (l’artiste vaut la moitié).
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/blind-test.ts). Lecture audio : ./lecteur.ts.
// Règles : texte Télé 36 px au moins, cibles tactiles 48 px au moins, aucun calcul de score ici,
// mouvement en transform et opacity seulement (voir DESIGN.md).

import { useEffect, useState } from "react";
import {
  BLIND_TEST_TEXTE_MAX,
  type ExtraitBlindTest,
  type MessageBlindTest,
  type TrouveBlindTest,
  type VueTeleBlindTest,
  type VueTelephoneBlindTest,
} from "@blink/shared";
import { Pion } from "../../da";
import { useFractionRestante } from "../../lib/horloge";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { arreterTout, precharger, useLecteurExtrait } from "./lecteur";
import "./tele-blind-test.css";
import "./telephone-blind-test.css";

const ECOUTE_MS = 20_000;

// ---------- Lecture défensive de la vue (forme libre côté serveur : on ne fait pas confiance au type) ----------

function lireVueTele(vue: unknown): VueTeleBlindTest | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "ecoute" || e === "revelation" || e === "resultats" ? (vue as VueTeleBlindTest) : null;
}

function lireVueTelephone(vue: unknown): VueTelephoneBlindTest | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "saisie" || e === "revelation" || e === "resultats" ? (vue as VueTelephoneBlindTest) : null;
}

/** Ce qu’un joueur a trouvé, en mots (la couleur ne porte jamais seule l’information). */
function libelleTrouve(trouve: TrouveBlindTest, enCours: boolean): string {
  if (trouve === "titre") return "titre trouvé";
  if (trouve === "artiste") return "artiste trouvé";
  return enCours ? "cherche" : "raté";
}

// ---------- Égaliseur : barres qui dansent (transform seulement), immobiles sans son ----------

function Egaliseur({ actif }: { actif: boolean }) {
  return (
    <div className={`bt-egaliseur${actif ? " bt-egaliseur--actif" : ""}`} aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} style={{ animationDelay: `${(i * 137) % 600}ms`, animationDuration: `${520 + ((i * 89) % 380)}ms` }} />
      ))}
    </div>
  );
}

function ChronoTele({ finA, maintenant }: { finA: number; maintenant: () => number }) {
  const fraction = useFractionRestante(finA, ECOUTE_MS, maintenant);
  return (
    <div className={`bp-chrono chrono bt-chrono ${fraction * ECOUTE_MS <= 3000 ? "chrono--urgent" : ""}`} role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}>
      <i style={{ transform: `scaleX(${fraction})` }} />
    </div>
  );
}

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVueTele(vue);
  // L’extrait en cours reste en mémoire pendant la révélation : la musique continue jusqu’au suivant.
  // Mise à jour pendant le rendu (motif React « état dérivé d’une prop »), sans effet.
  const [extrait, setExtrait] = useState<ExtraitBlindTest | null>(null);
  const voulu = v?.etape === "resultats" ? null : v?.etape === "ecoute" ? v.extrait : extrait;
  if (voulu?.url !== extrait?.url || voulu?.debutA !== extrait?.debutA) setExtrait(voulu);
  const lecture = useLecteurExtrait(extrait, maintenant);

  const prochain = v && "prochainExtrait" in v ? v.prochainExtrait : null;
  useEffect(() => precharger(prochain), [prochain]);
  useEffect(() => arreterTout, []);

  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="bt-tele bt-tele--intro">
        <Egaliseur actif={false} />
        {v && <p className="t-titre bt-catalogue">{v.catalogue}</p>}
        <p className="t-consigne t-doux">{v ? `${v.manches} extraits. Le titre vaut tous les points, l’artiste la moitié.` : "Blind test"}</p>
      </div>
    );
  }

  if (v.etape === "resultats") {
    return (
      <div className="bt-tele bt-tele--resultats">
        <p className="clin__num bt-resultats__catalogue">{v.catalogue}</p>
        <ol className="bt-classement" aria-label="Classement du clin d’œil">
          {v.classement.map((c, i) => {
            const j = joueur(c.joueurId);
            if (!j) return null;
            return (
              <li key={c.joueurId} className={i === 0 ? "bt-premier" : ""} style={{ animationDelay: `${(v.classement.length - 1 - i) * 170}ms` }}>
                <span className="bt-rang">{i + 1}</span>
                <Pion astre={j.astre} couleur={j.couleur} taille={i === 0 ? 84 : 64} />
                <span className="bt-nom">{j.pseudo}</span>
                <span className="bt-detail">
                  {c.titres} titre{c.titres > 1 ? "s" : ""}, {c.artistes} artiste{c.artistes > 1 ? "s" : ""}
                </span>
                <span className="bt-score">{c.score}</span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const enEcoute = v.etape === "ecoute";
  const lignes = enEcoute ? v.joueurs.map((j) => ({ ...j, points: 0 })) : v.pointsManche;
  return (
    <div className="bt-tele">
      <div className="bt-tele__gauche">
        <p className="clin__num">
          Extrait {v.manche} sur {v.manches}
        </p>
        {enEcoute ? (
          <>
            <Egaliseur actif={lecture === "lecture"} />
            <ChronoTele finA={v.finA} maintenant={maintenant} />
            <p className="t-consigne">Tape le titre sur ton téléphone.</p>
            {lecture === "bloque" && <p className="t-consigne bt-alerte">Touche l’écran de la télé pour lancer le son.</p>}
            {lecture === "erreur" && <p className="t-consigne bt-alerte">Extrait illisible sur cette télé.</p>}
            {lecture === "muet" && <p className="t-consigne t-doux">Son de la télé coupé par le Capitaine.</p>}
          </>
        ) : (
          <div className="bt-revele">
            {/* eslint-disable-next-line @next/next/no-img-element -- pochette hébergée par Apple, taille fixe */}
            <img className="bt-pochette" src={v.morceau.pochette} alt="" width={360} height={360} />
            <p className="t-titre bt-revele__titre">{v.morceau.titre}</p>
            <p className="t-consigne t-doux">{v.morceau.artiste}</p>
          </div>
        )}
      </div>
      <ul className="bt-joueurs" aria-label={enEcoute ? "Qui a trouvé" : "Points de l’extrait"}>
        {lignes.map((l) => {
          const j = joueur(l.joueurId);
          if (!j) return null;
          return (
            <li key={l.joueurId} className={`bt-joueur bt-joueur--${l.trouve ?? "rien"}`}>
              <Pion astre={j.astre} couleur={j.couleur} taille={64} />
              <span className="bt-nom">{j.pseudo}</span>
              <span className="bt-joueur__etat">
                {libelleTrouve(l.trouve, enEcoute)}
                {!enEcoute && l.points > 0 ? ` +${l.points}` : ""}
              </span>
            </li>
          );
        })}
      </ul>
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
          <h1>Blind test</h1>
          {v?.etape === "intro" && (
            <p>
              <b>{v.catalogue}</b>
            </p>
          )}
          <p>{v?.etape === "intro" ? v.regle : "La télé joue un extrait\u00A0: tape le titre. L’artiste ne rapporte que la moitié des points."}</p>
          <p className="doux">Monte le son de la télé</p>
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
          <p>
            <b>{v.score}</b> points
          </p>
          <p className="doux">
            {v.titres} titre{v.titres > 1 ? "s" : ""} et {v.artistes} artiste{v.artistes > 1 ? "s" : ""} sur {v.manches} extraits
          </p>
        </div>
      </div>
    );
  }

  if (v.etape === "revelation") {
    const verdict = v.trouve === "titre" ? `+${v.points}` : v.trouve === "artiste" ? `+${v.points}` : "Raté";
    return (
      <div className="tel__corps">
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <p className="doux">
            Extrait {v.manche} sur {v.manches}
          </p>
          <span className={`tel__geant bt-tel-verdict${v.trouve ? "" : " bt-tel-verdict--rate"}`}>{verdict}</span>
          {v.trouve && <p className="doux">{v.trouve === "titre" ? "Titre trouvé" : "Artiste trouvé, moitié des points"}</p>}
          <p>
            <b>{v.titre}</b>
          </p>
          <p className="doux">{v.artiste}</p>
          <p>Total{"\u00A0"}: {v.score}</p>
        </div>
      </div>
    );
  }

  return <Saisie key={v.manche} v={v} maintenant={maintenant} envoyer={envoyer} />;
}

function Saisie({ v, maintenant, envoyer }: { v: Extract<VueTelephoneBlindTest, { etape: "saisie" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  const [texte, setTexte] = useState("");
  const fraction = useFractionRestante(v.finA, ECOUTE_MS, maintenant);
  const fini = v.trouve === "titre";
  const valide = texte.trim().length > 0 && !fini;

  const valider = () => {
    if (!valide) return;
    const message: MessageBlindTest = { manche: v.manche, texte: texte.trim() };
    envoyer(message);
    setTexte("");
  };

  const retour = (() => {
    if (v.trouve === "titre") return { classe: "bt-retour--titre", texte: `Titre trouvé\u00A0! +${v.points}` };
    if (v.dernier?.verdict === "artiste" || (v.trouve === "artiste" && v.dernier?.verdict !== "rate")) {
      return { classe: "bt-retour--artiste", texte: `C’est l’artiste\u00A0: +${v.points}, la moitié. Et le titre\u00A0?` };
    }
    if (v.dernier?.verdict === "rate") {
      return { classe: "bt-retour--rate", texte: `« ${v.dernier.texte} »\u00A0: non, essaie encore.${v.trouve === "artiste" ? ` (artiste déjà trouvé\u00A0: +${v.points})` : ""}` };
    }
    return null;
  })();

  return (
    <div className="tel__corps">
      <div className="mj-gabarit bt-tel-gabarit">
        <div className="mj-gabarit__haut">
          <p>
            <b>Quel est ce titre{"\u00A0"}?</b> Extrait {v.manche} sur {v.manches}
          </p>
          <div className={`bp-chrono chrono ${fraction * ECOUTE_MS <= 3000 ? "chrono--urgent" : ""}`} role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}>
            <i style={{ transform: `scaleX(${fraction})` }} />
          </div>
        </div>
        <div className="mj-gabarit__milieu bt-tel-saisie">
          {fini ? (
            <span className="tel__geant bt-tel-verdict">+{v.points}</span>
          ) : (
            <form
              className="champ bt-tel-formulaire"
              onSubmit={(e) => {
                e.preventDefault();
                valider();
              }}
            >
              <label className="etiquette" htmlFor="bt-reponse">
                Titre (ou artiste, pour la moitié)
              </label>
              <input
                id="bt-reponse"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="send"
                maxLength={BLIND_TEST_TEXTE_MAX}
                value={texte}
                placeholder="Tape ta réponse"
                onChange={(e) => setTexte(e.target.value)}
              />
              <button type="submit" className="bp-bouton bp-bouton--large" disabled={!valide}>
                Envoyer
              </button>
            </form>
          )}
          {retour && (
            <p className={`bt-retour ${retour.classe}`} role="status">
              {retour.texte}
            </p>
          )}
        </div>
        <div className="mj-gabarit__bas">
          <p className="doux">{fini ? "Regarde la télé" : v.essais ? `${v.essais} essai${v.essais > 1 ? "s" : ""} pour cet extrait` : "Aucune pénalité pour une erreur"}</p>
        </div>
      </div>
    </div>
  );
}

export const blindTest: ModuleMiniJeu = { Tele, Telephone };
