"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { DUREES_MINUTES, JOUEURS_MIN, type DureeMinutes, type EtatPublic, type JoueurPublic } from "@blink/shared";
import { Pion } from "../da";
import { formaterHeure, pluriel } from "../lib/format";
import type { Envoyer } from "./commun";

// ---------- Attente au lobby, réglages du Capitaine ----------

export function Dialogue({ titreId, classe, enfants, fermer }: { titreId: string; classe: string; enfants: ReactNode; fermer: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const fermerRef = useRef(fermer);
  useEffect(() => {
    fermerRef.current = fermer;
  }, [fermer]);

  useEffect(() => {
    const dialogue = ref.current;
    if (!dialogue) return;
    dialogue.querySelector<HTMLElement>("[data-focus-initial]")?.focus();
    const clavier = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        fermerRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const cibles = [...dialogue.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!cibles.length) return;
      const premiere = cibles[0]!;
      const derniere = cibles[cibles.length - 1]!;
      if (event.shiftKey && (document.activeElement === premiere || !dialogue.contains(document.activeElement))) {
        event.preventDefault();
        derniere.focus();
      } else if (!event.shiftKey && (document.activeElement === derniere || !dialogue.contains(document.activeElement))) {
        event.preventDefault();
        premiere.focus();
      }
    };
    document.addEventListener("keydown", clavier);
    return () => document.removeEventListener("keydown", clavier);
  }, []);

  return (
    <div className="lobby-voile">
      <div ref={ref} className={`lobby-dialogue ${classe}`} role="dialog" aria-modal="true" aria-labelledby={titreId}>
        {enfants}
      </div>
    </div>
  );
}

function CarteJoueur({ joueur: j, moi, retirable, surRetirer }: { joueur: JoueurPublic; moi: boolean; retirable: boolean; surRetirer: (declencheur: HTMLButtonElement) => void }) {
  const classe = `lobby-joueur ${moi ? "lobby-joueur--moi" : ""} ${retirable ? "lobby-joueur--retirable" : ""} ${j.estBot || moi || !j.connecte ? "lobby-joueur--sous-ligne" : ""}`;
  const contenu = (
    <>
      <Pion astre={j.astre} couleur={j.couleur} taille={36} vivant={false} estompe={!j.estBot && !j.connecte} />
      <span className="lobby-joueur__identite">
        <span className={`lobby-joueur__pseudo ${j.pseudo.length > 9 ? "lobby-joueur__pseudo--long" : ""}`}>{j.pseudo}</span>
        {j.estBot ? <span className="lobby-joueur__bot">bot</span> : moi ? <span className="lobby-joueur__bot">toi</span> : !j.connecte ? <span className="lobby-joueur__bot">en orbite</span> : null}
      </span>
    </>
  );
  if (!retirable) return <div className={classe}>{contenu}</div>;
  return (
    <button type="button" className={classe} aria-label={`Retirer ${j.pseudo}`} onClick={(event) => surRetirer(event.currentTarget)}>
      {contenu}
      <svg className="lobby-joueur__croix" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export function Attente({ etat, moi, capitaine, envoyer, surInviter }: { etat: EtatPublic; moi: JoueurPublic; capitaine: boolean; envoyer: Envoyer; surInviter: (declencheur: HTMLElement) => void }) {
  // Le compteur et les cartes comptent la même chose : les joueurs à bord (la vue publique ne liste qu’eux).
  const cartes = etat.joueurs.length;
  const nb = etat.joueurs.filter((j) => j.estBot || j.connecte).length;
  const peutLancer = nb >= JOUEURS_MIN;
  const manque = JOUEURS_MIN - nb;
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [cibleAConfirmer, setCibleAConfirmer] = useState<JoueurPublic | null>(null);
  const ligneReglages = useRef<HTMLButtonElement>(null);
  const declencheurRetrait = useRef<HTMLButtonElement | null>(null);

  const fermerReglages = () => {
    ligneReglages.current?.focus();
    setReglagesOuverts(false);
  };
  const fermerConfirmation = (retire = false) => {
    if (retire) ligneReglages.current?.focus();
    else declencheurRetrait.current?.focus();
    setCibleAConfirmer(null);
  };
  const retirer = (joueur: JoueurPublic) => {
    envoyer("joueur:retirer", { joueurId: joueur.id });
    fermerConfirmation(true);
  };

  return (
    <>
      <div className={`tel__corps lobby-tel ${capitaine ? "lobby-tel--capitaine" : "lobby-tel--joueur"}`}>
        <div className="lobby-haut">
          {!capitaine && (
            <div className="lobby-joueur-principal">
              <Pion astre={moi.astre} couleur={moi.couleur} taille={120} delai={0.2} />
            </div>
          )}
          <p className="lobby-contexte">À bord · {cartes} sur 8</p>
          <div className="lobby-grille" aria-label="Les joueurs à bord">
            {etat.joueurs.map((j) => (
              <CarteJoueur
                key={j.id}
                joueur={j}
                moi={j.id === moi.id}
                retirable={capitaine && j.id !== moi.id}
                surRetirer={(declencheur) => {
                  if (j.estBot) {
                    envoyer("joueur:retirer", { joueurId: j.id });
                    return;
                  }
                  declencheurRetrait.current = declencheur;
                  setCibleAConfirmer(j);
                }}
              />
            ))}
            {capitaine && cartes < 8 && (
              <button type="button" className="lobby-ajouter" aria-label="Ajouter un bot" onClick={() => envoyer("bot:ajouter")}>
                <span aria-hidden="true">+</span> Bot
              </button>
            )}
            {cartes < 8 && (
              <button type="button" className="lobby-inviter" aria-label="Inviter quelqu’un" onClick={(e) => surInviter(e.currentTarget)}>
                <span aria-hidden="true">+</span> Inviter
              </button>
            )}
          </div>
        </div>

        <div className="lobby-bas">
          {capitaine ? (
            <>
              <button ref={ligneReglages} type="button" className="lobby-reglages" aria-haspopup="dialog" onClick={() => setReglagesOuverts(true)}>
                <span>{etat.reglages.dureeMinutes}{"\u00A0"}min · {(etat.reglages.preset ?? "fete") === "fete" ? "Fête" : "Compétition"}</span>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path d="m8 10 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="bp-bouton bp-bouton--large lobby-lancer" disabled={!peutLancer} onClick={() => envoyer("lancer")}>
                {peutLancer ? "Lancer la partie" : `Encore ${manque} joueur${manque === 1 ? "" : "s"}`}
              </button>
            </>
          ) : (
            <p className="lobby-capitaine">
              {peutLancer ? `${etat.joueurs.find((j) => j.id === etat.capitaineId)?.pseudo ?? "Le Capitaine"} lance la partie` : `Encore ${manque} joueur${manque === 1 ? "" : "s"} pour pouvoir lancer`}
            </p>
          )}
        </div>
      </div>

      {reglagesOuverts && (
        <Dialogue titreId="lobby-reglages-titre" classe="lobby-feuille" fermer={fermerReglages} enfants={
          <>
            <h2 id="lobby-reglages-titre">Réglages</h2>
            <div className="lobby-duree">
              <div className="segments" role="group" aria-label="Durée">
                {DUREES_MINUTES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="segment"
                    data-focus-initial={d === etat.reglages.dureeMinutes ? "" : undefined}
                    aria-pressed={etat.reglages.dureeMinutes === d}
                    onClick={() => envoyer("reglages", { dureeMinutes: d as DureeMinutes })}
                  >
                    {d}{" "}min
                  </button>
                ))}
              </div>
              <p className="lobby-sous-titre" role="status">
                {pluriel(etat.reglages.toursTotal, "tour", "tours")}
                {etat.heureFinEstimee ? ` · fin vers ${formaterHeure(etat.heureFinEstimee)}` : ""}
              </p>
            </div>
            <div className="lobby-presets" role="group" aria-label="Esprit de la partie">
              {([
                ["fete", "Fête", "Avec rattrapage"],
                ["competition", "Compétition", "Sans rattrapage"],
              ] as const).map(([id, nom, sousTitre]) => (
                <button
                  key={id}
                  type="button"
                  className="lobby-preset"
                  aria-pressed={(etat.reglages.preset ?? "fete") === id}
                  onClick={() => envoyer("reglages", { preset: id })}
                >
                  <span>{nom}</span>
                  <small>{sousTitre}</small>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="lobby-son"
              role="switch"
              aria-checked={etat.reglages.sonTele !== false}
              onClick={() => envoyer("reglages", { sonTele: etat.reglages.sonTele === false })}
            >
              <span>Son de la télé</span>
              <span className="lobby-son__etat">{etat.reglages.sonTele !== false ? "Activé" : "Coupé"}</span>
            </button>
            <button
              type="button"
              className="lobby-son"
              role="switch"
              aria-checked={etat.reglages.introduction !== false}
              onClick={() => envoyer("reglages", { introduction: etat.reglages.introduction === false })}
            >
              <span>Introduction</span>
              <span className="lobby-son__etat">{etat.reglages.introduction !== false ? "Activée" : "Passée"}</span>
            </button>
            <button type="button" className="bp-bouton bp-bouton--large" onClick={fermerReglages}>OK</button>
          </>
        } />
      )}

      {cibleAConfirmer && (
        <Dialogue titreId="lobby-retrait-titre" classe="lobby-confirmation" fermer={() => fermerConfirmation()} enfants={
          <>
            <h2 id="lobby-retrait-titre">Retirer {cibleAConfirmer.pseudo} de la partie{" "}?</h2>
            <div className="lobby-confirmation__actions">
              <button type="button" className="bp-bouton bp-bouton--ghost bp-bouton--moyen" data-focus-initial onClick={() => fermerConfirmation()}>Annuler</button>
              <button type="button" className="bp-bouton bp-bouton--moyen" onClick={() => retirer(cibleAConfirmer)}>Retirer</button>
            </div>
          </>
        } />
      )}
    </>
  );
}
