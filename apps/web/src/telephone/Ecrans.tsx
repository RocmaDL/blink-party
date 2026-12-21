"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  DUREES_MINUTES,
  JOUEURS_MIN,
  type ActionAttendue,
  type DureeMinutes,
  type EtatPrive,
  type EtatPublic,
  type IdObjet,
  type JoueurPublic,
  type MessagesClient,
} from "@blink/shared";
import { Blink, IconeObjet, Piece, Pion } from "../da";
import { useFractionRestante } from "../lib/horloge";
import { formaterHeure, pluriel } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { NotionTel } from "./commun";
import { actionChoisirRoute, choixDeRoute } from "./tour";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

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
  const classe = `lobby-joueur ${moi ? "lobby-joueur--moi" : ""} ${!j.estBot && !j.connecte ? "lobby-joueur--orbite" : ""} ${retirable ? "lobby-joueur--retirable" : ""} ${j.estBot || moi || !j.connecte ? "lobby-joueur--sous-ligne" : ""}`;
  const contenu = (
    <>
      <Pion astre={j.astre} couleur={j.couleur} taille={40} vivant={false} />
      <span className="lobby-joueur__identite">
        <span className="lobby-joueur__pseudo">{j.pseudo}</span>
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
            <div className="champ">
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

// ---------- Barre de temps, objets ----------

export function Barre({ finA, dureeMs, maintenant }: { finA: number | null; dureeMs: number; maintenant: () => number }) {
  const f = useFractionRestante(finA, dureeMs, maintenant);
  const urgent = finA !== null && f * dureeMs <= 3000;
  if (finA === null) return null;
  return (
    <div className={`bp-chrono chrono ${urgent ? "chrono--urgent" : ""}`} role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f * 100)}>
      <i style={{ transform: `scaleX(${f})` }} />
    </div>
  );
}

const INVENTAIRE_MAX = 3;

/** Ligne d’objet de 80 px : pion de 40 px à gauche, nom et détail au milieu, action à droite. */
function LigneObjet({ id, detail, droite }: { id: IdObjet; detail?: ReactNode; droite?: ReactNode }) {
  return (
    <>
      <IconeObjet id={id} taille={40} />
      <span className="carte__texte">
        <b className="carte__nom">{OBJET[id].nom}</b>
        {detail}
      </span>
      {droite}
    </>
  );
}

/** Onglet « Mes objets » : les objets possédés, jamais de case vide. */
export function MesObjets({ prive }: { prive: EtatPrive }) {
  const n = prive.inventaire.length;
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <h1>Mes objets</h1>
        <p className="doux">{n === 0 ? "Aucun objet. La Station en vend." : `${n}${"\u00A0"}sur${"\u00A0"}${INVENTAIRE_MAX}`}</p>
      </div>
      {n > 0 && (
        <div className="tel__liste">
          {prive.inventaire.map((id, i) => (
            <div key={`${id}-${i}`} className="carte carte--objet">
              <LigneObjet id={id} detail={<span className="carte__detail">{OBJET[id].effet}</span>} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Onglet « Filants » : les catégories de Blinks filants de la soirée et la place du joueur dans chacune. */
export function MesFilants({ prive }: { prive: EtatPrive }) {
  const liste = prive.blinksFilants ?? [];
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <h1>Blinks filants</h1>
        <p className="doux">À la fin, chaque catégorie offre un Blink au meilleur.</p>
      </div>
      {liste.length > 0 && (
        <ul className="filants-grille" aria-label="Ta place dans chaque catégorie">
          {liste.map((c) => (
            <li key={c.id} className={`filant-case ${c.rang === 1 ? "filant-case--tete" : ""}`}>
              <span className="filant-case__nom">{c.libelle}</span>
              <span className="filant-case__rang">{c.rang === 0 ? "Pas classé" : c.rang === 1 ? "En tête" : `${c.rang}e sur${"\u00A0"}${c.sur}`}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** « Un objet avant le dé ? » : seulement les objets utilisables maintenant. */
export function ObjetsAvantDe({
  objets,
  choisi,
  onChoisir,
  valeur,
  onValeur,
  onConfirmer,
}: {
  objets: IdObjet[];
  choisi: IdObjet | null;
  onChoisir: (id: IdObjet) => void;
  valeur: number | null;
  onValeur: (v: number) => void;
  onConfirmer: () => void;
}) {
  return (
    <section className="objets-avant" aria-label="Objets utilisables">
      {!choisi && <h2>Un objet avant le dé{"\u00A0"}?</h2>}
      <div className="objets-rangee">
        {objets.map((id, i) => (
          <button key={`${id}-${i}`} type="button" className="carte-objet" aria-pressed={id === choisi} onClick={() => onChoisir(id)}>
            <IconeObjet id={id} taille={40} />
            <span>{OBJET[id].nom}</span>
          </button>
        ))}
      </div>
      {choisi && <p className="doux">{OBJET[choisi].effet}</p>}
      {choisi === "de_choisi" && (
        <div className="valeurs" role="group" aria-label="Valeur du dé">
          {[1, 2, 3, 4, 5, 6].map((v) => (
            <button key={v} type="button" aria-pressed={valeur === v} onClick={() => onValeur(v)}>{v}</button>
          ))}
        </div>
      )}
      {choisi && (
        <button type="button" className="bp-bouton bp-bouton--large" aria-label={`Utiliser ${OBJET[choisi].nom}`} disabled={choisi === "de_choisi" && !valeur} onClick={onConfirmer}>
          Utiliser
        </button>
      )}
    </section>
  );
}

// ---------- Route ----------

export function Route({ action, etat, envoyer, maintenant }: { action: Extract<ActionAttendue, { type: "route" }>; etat: EtatPublic; envoyer: Envoyer; maintenant: () => number }) {
  const [envoye, setEnvoye] = useState<string | null>(null);
  const choix = choixDeRoute(action);
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <Barre finA={etat.phaseFinA} dureeMs={8000} maintenant={maintenant} />
        <h1>Quelle route{"\u00A0"}?</h1>
        <NotionTel />
      </div>
      <div className="tel__bas">
        {choix.map((c) => (
          <button
            key={c.prochaineCase}
            type="button"
            className={`bp-bouton bp-bouton--large bp-route ${c.parDefaut ? "" : "bp-bouton--ghost"}`}
            aria-busy={envoye === c.prochaineCase}
            disabled={envoye !== null && envoye !== c.prochaineCase}
            onClick={() => {
              setEnvoye(c.prochaineCase);
              envoyer("action", actionChoisirRoute(c));
            }}
          >
            <span className="bp-route__texte">
              {envoye === c.prochaineCase ? "Envoyé" : c.libelle}
              <span className="bp-route__chemin" aria-label={`Prochaine case, puis ${c.etapes - 1} de plus`}>
                {Array.from({ length: Math.min(c.etapes, 7) }, (_, i) => (
                  <i key={i} className={i === 0 ? "prochaine" : undefined} />
                ))}
              </span>
              {c.parDefaut && envoye !== c.prochaineCase && <span className="pardefaut">route par défaut</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- Achat du Blink ----------

export function AchatBlink({ action, moi, envoyer, etat, maintenant }: { action: Extract<ActionAttendue, { type: "blink" }>; moi: JoueurPublic; envoyer: Envoyer; etat: EtatPublic; maintenant: () => number }) {
  const manque = Math.max(0, action.prix - moi.pieces);
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <Barre finA={etat.phaseFinA} dureeMs={8000} maintenant={maintenant} />
        <h1>Le Blink est là</h1>
        <NotionTel />
        <p className="tel__prix">
          <span className="tel__prix-valeur"><Piece taille={32} />{action.prix}{" "}{action.prix > 1 ? "pièces" : "pièce"}{"\u00A0"}?</span>
          <span className="doux tel__prix-reste">Tu as <Piece taille={24} />{moi.pieces}</span>
        </p>
      </div>
      <div className="tel__libre" aria-hidden="true">
        <Blink largeur={200} demo />
      </div>
      <div className="tel__bas">
        {!action.peutPayer && <p role="status" className="tel__statut">Il te manque {pluriel(manque, "pièce", "pièces")}</p>}
        <button type="button" className="bp-bouton bp-bouton--large bp-bouton--blink" disabled={!action.peutPayer} onClick={() => envoyer("action", { type: "acheter_blink", accepte: true })}>Acheter le Blink</button>
        <button type="button" className="bp-bouton bp-bouton--large bp-bouton--ghost" onClick={() => envoyer("action", { type: "acheter_blink", accepte: false })}>Garder mes pièces</button>
      </div>
    </div>
  );
}

// ---------- La Station ----------

export function Station({ action, moi, prive, envoyer, etat, maintenant }: { action: Extract<ActionAttendue, { type: "station" }>; moi: JoueurPublic; prive: EtatPrive; envoyer: Envoyer; etat: EtatPublic; maintenant: () => number }) {
  const [jette, setJette] = useState(false);
  const [aJeter, setAJeter] = useState<IdObjet | null>(null);
  const peutJeter = prive.inventaire.length > 0;
  const annuler = () => {
    setJette(false);
    setAJeter(null);
  };
  const confirmer = () => {
    if (!aJeter) return;
    envoyer("action", { type: "jeter_objet", objet: aJeter });
    annuler();
  };

  if (jette && peutJeter) {
    return (
      <div className="tel__corps ecran">
        <div className="tel__haut">
          <Barre finA={etat.phaseFinA} dureeMs={8000} maintenant={maintenant} />
          <h1>Quel objet jeter{"\u00A0"}?</h1>
        </div>
        <div className="tel__liste" role="group" aria-label="Jeter un objet" style={{ marginTop: "var(--e-3)" }}>
          {prive.inventaire.map((id, i) => (
            <button key={`${id}-${i}`} type="button" className="carte carte--objet" aria-pressed={aJeter === id} onClick={() => setAJeter(aJeter === id ? null : id)}>
              <LigneObjet id={id} detail={<span className="carte__detail">{OBJET[id].effet}</span>} />
            </button>
          ))}
        </div>
        <div className="tel__bas">
          <div className="rangee">
            <button type="button" className="bp-bouton bp-bouton--ghost tel__duo" onClick={annuler}>Annuler</button>
            <button type="button" className="bp-bouton tel__duo" disabled={!aJeter} onClick={confirmer}>Jeter</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <Barre finA={etat.phaseFinA} dureeMs={8000} maintenant={maintenant} />
        <h1>La Station</h1>
        <NotionTel />
        <p className="doux tel__ligne">Tes pièces <Piece taille={24} /> <b>{moi.pieces}</b> · {pluriel(action.achatsRestants, "achat possible", "achats possibles")}</p>
      </div>
      <div className="tel__liste" style={{ marginTop: "var(--e-3)" }}>
        {action.offres.map((o) => {
          const remise = o.prixInitial !== undefined && o.prixInitial > o.prix;
          const bloque = !o.achetable || action.achatsRestants <= 0;
          const libelle = o.achetable ? "Acheter" : o.raison === "Épuisé" ? "Épuisé" : o.raison === "Inventaire plein" ? "Plein" : o.raison === "Pas assez de pièces" ? "Trop cher" : "Acheter";
          return (
            <div key={o.objet} className="carte carte--objet">
              <LigneObjet
                id={o.objet}
                detail={
                  <span className="prix">
                    {remise && <s>{o.prixInitial}</s>}
                    <Piece taille={24} />{o.prix}
                  </span>
                }
                droite={
                  <button
                    type="button"
                    className="bp-bouton bp-bouton--carte"
                    disabled={bloque}
                    aria-label={!o.achetable && o.raison ? `${OBJET[o.objet].nom} : ${o.raison}` : undefined}
                    onClick={() => envoyer("action", { type: "station_acheter", objet: o.objet })}
                  >
                    {libelle}
                  </button>
                }
              />
            </div>
          );
        })}
      </div>
      <div className="tel__bas">
        <div className={peutJeter ? "rangee" : undefined}>
          {peutJeter && <button type="button" className="bp-bouton bp-bouton--ghost tel__duo" onClick={() => setJette(true)}>Jeter un objet</button>}
          <button type="button" className={`bp-bouton bp-bouton--ghost tel__duo ${peutJeter ? "" : "bp-bouton--large"}`} onClick={() => envoyer("action", { type: "station_fermer" })}>Rien pour moi</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Objet gratuit du gagnant du mini-jeu ----------

export function ObjetGratuit({ action, prive, envoyer }: { action: Extract<ActionAttendue, { type: "objet_gratuit" }>; prive: EtatPrive; envoyer: Envoyer }) {
  const [choisi, setChoisi] = useState<IdObjet | null>(null);
  const [aJeter, setAJeter] = useState<IdObjet | null>(null);
  const plein = !!action.inventairePlein;
  const prendre = (o: IdObjet) => {
    setChoisi(o);
    envoyer("action", { type: "choisir_objet_gratuit", objet: o, ...(plein && aJeter ? { jeter: aJeter } : {}) });
  };
  const etapeJeter = plein && !aJeter;
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <h1>Tu as gagné un objet</h1>
        <NotionTel />
        {plein && (
          <p className="doux">
            {etapeJeter ? "Inventaire plein : choisis l’objet à jeter." : (
              <>Tu jettes {OBJET[aJeter!].nom}. <button type="button" className="lien" onClick={() => setAJeter(null)}>Changer</button></>
            )}
          </p>
        )}
      </div>
      <div className="tel__liste" style={{ marginTop: "var(--e-3)" }}>
        {etapeJeter
          ? prive.inventaire.map((id, i) => (
              <button key={`${id}-${i}`} type="button" className="carte carte--objet offre" onClick={() => setAJeter(id)}>
                <LigneObjet id={id} detail={<span className="carte__detail">{OBJET[id].effet}</span>} droite={<span className="carte__verbe">Jeter</span>} />
              </button>
            ))
          : action.propositions.map((o) => (
              <button key={o} type="button" className="carte carte--objet offre" aria-busy={choisi === o} onClick={() => prendre(o)}>
                <LigneObjet id={o} detail={<span className="carte__detail">{OBJET[o].effet}</span>} droite={<span className="carte__verbe">{choisi === o ? "Envoyé" : "Prendre"}</span>} />
              </button>
            ))}
      </div>
      {plein && (
        <div className="tel__bas">
          <button type="button" className="bp-bouton bp-bouton--large bp-bouton--ghost" onClick={() => envoyer("action", { type: "refuser_objet_gratuit" })}>
            Prendre 3{" "}pièces
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- Choix d’une cible ----------

export function Cible({ action, etat, envoyer }: { action: Extract<ActionAttendue, { type: "cible" }>; etat: EtatPublic; envoyer: Envoyer }) {
  const joueurs = action.ciblesPossibles.map((id) => etat.joueurs.find((j) => j.id === id)).filter((j): j is JoueurPublic => !!j);
  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <h1>Qui vises-tu{"\u00A0"}?</h1>
        <NotionTel />
        <p className="doux tel__ligne"><IconeObjet id={action.objet} taille={28} />{OBJET[action.objet].nom}</p>
      </div>
      <div className="tel__bas">
        <div className="tel__liste tel__liste--deux">
          {joueurs.map((j) => (
            <button key={j.id} type="button" className="carte cible" onClick={() => envoyer("action", { type: "utiliser_objet", objet: action.objet, cible: j.id })}>
              <Pion astre={j.astre} couleur={j.couleur} taille={40} vivant={false} />
              <span className="carte__nom">{j.pseudo}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
