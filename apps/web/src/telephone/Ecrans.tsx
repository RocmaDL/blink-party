"use client";

import { useState } from "react";
import {
  DUREES_MINUTES,
  JOUEURS_MIN,
  type ActionAttendue,
  type ActionJoueur,
  type DureeMinutes,
  type EtatPrive,
  type EtatPublic,
  type IdObjet,
  type JoueurPublic,
  type MessagesClient,
} from "@blink/shared";
import { Blink, De, IconeObjet, Piece, Pion } from "../da";
import { useFractionRestante } from "../lib/horloge";
import { formaterHeure, pluriel } from "../lib/format";
import { OBJET } from "../lib/libelles";
import { Compteurs } from "./commun";

type Envoyer = <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;

// ---------- Attente au lobby, réglages du Capitaine ----------

export function Attente({ etat, moi, capitaine, envoyer, surProfil }: { etat: EtatPublic; moi: JoueurPublic; capitaine: boolean; envoyer: Envoyer; surProfil: () => void }) {
  const nb = etat.joueurs.length;
  const peutLancer = nb >= JOUEURS_MIN;
  const bots = etat.joueurs.filter((j) => j.estBot).length;
  const autres = etat.joueurs.filter((j) => j.id !== moi.id);
  return (
    <div className="tel__corps">
      <div className="tel__centre">
        <Pion astre={moi.astre} couleur={moi.couleur} taille={160} delai={0.2} />
        <h1>Tu es à bord</h1>
        <p className="doux">{pluriel(nb, "joueur à bord", "joueurs à bord")} sur 8</p>
      </div>
      {autres.length > 0 && (
        <div className="liste-bord" aria-label="Les autres joueurs">
          {autres.map((j) => (
            <span key={j.id} className="puce">
              <Pion astre={j.astre} couleur={j.couleur} taille={32} vivant={false} />
              {j.pseudo}
            </span>
          ))}
        </div>
      )}

      <div className="tel__bas">
        {capitaine ? (
          <>
            <div className="champ">
              <span className="etiquette" id="l-duree">Durée de la partie</span>
              <div className="segments" role="group" aria-labelledby="l-duree">
                {DUREES_MINUTES.map((d) => (
                  <button key={d} type="button" className="segment" aria-pressed={etat.reglages.dureeMinutes === d} onClick={() => envoyer("reglages", { dureeMinutes: d as DureeMinutes })}>
                    {d}{" "}min
                  </button>
                ))}
              </div>
              <p className="doux" role="status">
                {pluriel(etat.reglages.toursTotal, "tour", "tours")}
                {etat.heureFinEstimee ? `, fin vers ${formaterHeure(etat.heureFinEstimee)}` : ""}
              </p>
            </div>
            <div className="champ">
              <span className="etiquette" id="l-preset">Esprit de la partie</span>
              <div className="rangee" role="group" aria-labelledby="l-preset">
                {([["fete", "Fête"], ["competition", "Compétition"]] as const).map(([id, nom]) => (
                  <button key={id} type="button" className="segment" aria-pressed={(etat.reglages.preset ?? "fete") === id} onClick={() => envoyer("reglages", { preset: id })}>{nom}</button>
                ))}
              </div>
              <p className="doux" role="status">
                {etat.reglages.preset === "competition" ? "Sans rattrapage : l’ordre de passage est tiré au sort." : "Avec rattrapage : les derniers sont aidés."}
              </p>
            </div>
            <div className="rangee">
              <button type="button" className="bp-bouton bp-bouton--ghost bp-bouton--moyen" disabled={nb >= 8} onClick={() => envoyer("bot:ajouter")}>Ajouter un bot</button>
              <button type="button" className="bp-bouton bp-bouton--ghost bp-bouton--moyen" disabled={bots === 0} onClick={() => envoyer("bot:retirer")}>Retirer un bot</button>
            </div>
            <button type="button" className="bp-bouton bp-bouton--large" disabled={!peutLancer} onClick={() => envoyer("lancer")}>Lancer la partie</button>
            {!peutLancer && <p className="doux" style={{ textAlign: "center" }}>Il faut {JOUEURS_MIN}{" "}participants au moins ({JOUEURS_MIN - nb} de plus)</p>}
          </>
        ) : (
          <p className="doux" style={{ textAlign: "center" }}>Le Capitaine lance la partie quand tout le monde est là</p>
        )}
        <button type="button" className="bp-bouton bp-bouton--ghost bp-bouton--moyen" onClick={surProfil}>Changer mon profil</button>
      </div>
    </div>
  );
}

// ---------- Fenêtre objets et dé ----------

function Barre({ finA, dureeMs, maintenant }: { finA: number | null; dureeMs: number; maintenant: () => number }) {
  const f = useFractionRestante(finA, dureeMs, maintenant);
  const urgent = finA !== null && f * dureeMs <= 3000;
  if (finA === null) return null;
  return (
    <div className={`bp-chrono chrono ${urgent ? "chrono--urgent" : ""}`} role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f * 100)}>
      <i style={{ transform: `scaleX(${f})` }} />
    </div>
  );
}

function CarteObjet({ id, selectionne, onClick, desactive }: { id: IdObjet | null; selectionne?: boolean; onClick?: () => void; desactive?: boolean }) {
  if (!id) return <div className="bp-objet bp-objet--vide">vide</div>;
  const info = OBJET[id];
  return (
    <button type="button" className="bp-objet" aria-pressed={!!selectionne} disabled={desactive} onClick={onClick}>
      <IconeObjet id={id} />
      <span>{info.nom}</span>
    </button>
  );
}

export function Inventaire({ prive, utilisables, envoyer, titre = "Mes objets", dans = false }: { prive: EtatPrive; utilisables?: IdObjet[]; envoyer?: (a: ActionJoueur) => void; titre?: string; dans?: boolean }) {
  const [choisi, setChoisi] = useState<IdObjet | null>(null);
  const [valeur, setValeur] = useState<number | null>(null);
  const emplacements: (IdObjet | null)[] = [0, 1, 2].map((i) => prive.inventaire[i] ?? null);
  const info = choisi ? OBJET[choisi] : null;

  const confirmer = () => {
    if (!choisi || !envoyer) return;
    envoyer({ type: "utiliser_objet", objet: choisi, ...(choisi === "de_choisi" && valeur ? { valeur } : {}) });
    setChoisi(null);
    setValeur(null);
  };

  return (
    <div className="champ">
      <h2>{dans ? "Utiliser un objet ?" : titre} <span className="doux" style={{ font: "400 15px var(--police-texte)" }}>({prive.inventaire.length}{" "}sur{" "}3)</span></h2>
      <div className="objets-liste">
        {emplacements.map((id, i) => (
          <CarteObjet
            key={i}
            id={id}
            selectionne={!!id && id === choisi}
            desactive={!!id && !!utilisables && !utilisables.includes(id)}
            onClick={envoyer && id ? () => { setChoisi(id === choisi ? null : id); setValeur(null); } : undefined}
          />
        ))}
      </div>
      {!envoyer && prive.inventaire.length === 0 && <p className="doux">Tu n’as aucun objet pour l’instant. La Station en vend.</p>}
      {envoyer && choisi && info && (
        <div className="fiche-objet" role="group" aria-label={info.nom}>
          <IconeObjet id={choisi} taille={48} />
          <div>
            <b>{info.nom}</b>
            <span className="doux">{info.effet}</span>
          </div>
        </div>
      )}
      {envoyer && choisi === "de_choisi" && (
        <div className="valeurs" role="group" aria-label="Valeur du dé">
          {[1, 2, 3, 4, 5, 6].map((v) => (
            <button key={v} type="button" aria-pressed={valeur === v} onClick={() => setValeur(v)}>{v}</button>
          ))}
        </div>
      )}
      {envoyer && choisi && (
        <button type="button" className="bp-bouton bp-bouton--large" disabled={choisi === "de_choisi" && !valeur} onClick={confirmer}>
          Utiliser {OBJET[choisi].nom}
        </button>
      )}
    </div>
  );
}

export function ObjetsEtDe({
  etat,
  prive,
  moi,
  action,
  envoyer,
  maintenant,
  dureeFenetreMs = 15000,
}: {
  etat: EtatPublic;
  prive: EtatPrive;
  moi: JoueurPublic;
  action: Extract<ActionAttendue, { type: "objets_de" }>;
  envoyer: Envoyer;
  maintenant: () => number;
  dureeFenetreMs?: number;
}) {
  const [secoue, setSecoue] = useState(false);
  const [pret, setPret] = useState(false);
  const lance = action.deJaLance;
  const lancer = () => {
    if (lance) return;
    setSecoue(true);
    try {
      navigator.vibrate?.(30);
    } catch {
      /* pas de vibration */
    }
    envoyer("action", { type: "lancer_de" });
    setTimeout(() => setSecoue(false), 900);
  };
  const act = (a: ActionJoueur) => envoyer("action", a);

  return (
    <div className="tel__corps">
      <div className="tel__haut">
        <Barre finA={etat.phaseFinA} dureeMs={dureeFenetreMs} maintenant={maintenant} />
        <p className="doux" style={{ textAlign: "center" }}>Tout le monde lance en même temps</p>
      </div>
      <div className="tel__centre" style={{ flex: 1, justifyContent: "center", minHeight: 96 }}>
        {lance && prive.deTire ? (
          <>
            <span className="tel__geant de-resultat" aria-live="polite">{prive.deTire}</span>
            <p>Regarde la télé</p>
          </>
        ) : lance ? (
          <p>Envoyé. Regarde la télé</p>
        ) : null}
      </div>
      <div className="tel__bas">
        <Inventaire prive={prive} utilisables={action.objetsUtilisables} envoyer={act} dans />
        <button type="button" className={`bp-bouton-de ${secoue ? "secoue" : ""}`} disabled={lance} onClick={lancer} aria-label={lance ? "Dé lancé" : "Lancer le dé"}>
          <De valeur={prive.deTire ?? 6} taille={72} />
          <span>{lance ? "Lancé" : "Lancer"}</span>
        </button>
        {lance && (
          <button type="button" className="bp-bouton bp-bouton--large bp-bouton--ghost bp-bouton--moyen" disabled={pret} onClick={() => { setPret(true); envoyer("action", { type: "pret" }); }}>
            {pret ? "Prêt, en attente des autres" : "Je suis prêt"}
          </button>
        )}
      </div>
      <span hidden>{moi.pseudo}</span>
    </div>
  );
}

// ---------- Route ----------

export function Route({ action, etat, envoyer, maintenant }: { action: Extract<ActionAttendue, { type: "route" }>; etat: EtatPublic; envoyer: Envoyer; maintenant: () => number }) {
  const [envoye, setEnvoye] = useState<string | null>(null);
  return (
    <div className="tel__corps">
      <div className="tel__haut">
        <Barre finA={etat.phaseFinA} dureeMs={6000} maintenant={maintenant} />
        <h1>Choisis ta route</h1>
        <p className="doux">Sans choix, tu prends la route marquée.</p>
      </div>
      <div className="tel__bas">
        {action.choix.map((c) => (
          <button
            key={c.direction}
            type="button"
            className={`bp-bouton bp-bouton--large ${c.direction === action.parDefaut ? "" : "bp-bouton--ghost"}`}
            aria-busy={envoye === c.direction}
            onClick={() => {
              setEnvoye(c.direction);
              envoyer("action", { type: "choisir_route", direction: c.direction });
            }}
          >
            <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              {envoye === c.direction ? "Envoyé" : c.libelle}
              {c.direction === action.parDefaut && envoye !== c.direction && <span className="pardefaut">route par défaut</span>}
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
    <div className="tel__corps">
      <Barre finA={etat.phaseFinA} dureeMs={4000} maintenant={maintenant} />
      <div className="tel__centre" style={{ flex: 1, justifyContent: "center" }}>
        <Blink largeur={200} demo />
        <h1>Le Blink est là.<br />{action.prix}{" "}pièces{" "}?</h1>
        <p className="doux" style={{ display: "flex", alignItems: "center", gap: 8 }}>Tu as <Piece taille={24} /> {moi.pieces}</p>
      </div>
      <div className="tel__bas">
        {!action.peutPayer && <p role="status" style={{ textAlign: "center", font: "700 17px var(--police-texte)" }}>Il te manque {pluriel(manque, "pièce", "pièces")}</p>}
        <button type="button" className="bp-bouton bp-bouton--large bp-bouton--blink" disabled={!action.peutPayer} onClick={() => envoyer("action", { type: "acheter_blink", accepte: true })}>Acheter le Blink</button>
        <button type="button" className="bp-bouton bp-bouton--large bp-bouton--ghost" onClick={() => envoyer("action", { type: "acheter_blink", accepte: false })}>Garder mes pièces</button>
      </div>
    </div>
  );
}

// ---------- Jeter un objet (confirmation légère en deux temps) ----------

function Jeter({ inventaire, envoyer }: { inventaire: IdObjet[]; envoyer: Envoyer }) {
  const [ouvert, setOuvert] = useState(false);
  const [aJeter, setAJeter] = useState<IdObjet | null>(null);
  if (inventaire.length === 0) return null;
  if (!ouvert) return <button type="button" className="bp-bouton bp-bouton--moyen bp-bouton--ghost" onClick={() => setOuvert(true)}>Jeter un objet</button>;
  const confirmer = () => {
    if (!aJeter) return;
    envoyer("action", { type: "jeter_objet", objet: aJeter });
    setAJeter(null);
    setOuvert(false);
  };
  return (
    <div className="champ" role="group" aria-label="Jeter un objet">
      <span className="etiquette">Quel objet jeter{" "}?</span>
      <div className="objets-liste">
        {inventaire.map((id, i) => (
          <CarteObjet key={`${id}-${i}`} id={id} selectionne={aJeter === id} onClick={() => setAJeter(aJeter === id ? null : id)} />
        ))}
      </div>
      {aJeter && <p className="doux" role="status">{OBJET[aJeter].nom} sera jeté pour de bon.</p>}
      <div className="rangee">
        <button type="button" className="bp-bouton bp-bouton--moyen bp-bouton--ghost" onClick={() => { setOuvert(false); setAJeter(null); }}>Annuler</button>
        <button type="button" className="bp-bouton bp-bouton--moyen" disabled={!aJeter} onClick={confirmer}>Jeter</button>
      </div>
    </div>
  );
}

// ---------- La Station ----------

export function Station({ action, moi, prive, envoyer }: { action: Extract<ActionAttendue, { type: "station" }>; moi: JoueurPublic; prive: EtatPrive; envoyer: Envoyer }) {
  const remise = action.offres.some((o) => o.prixInitial !== undefined && o.prixInitial > o.prix);
  return (
    <div className="tel__corps">
      <div className="tel__haut">
        <h1>La Station</h1>
        <p className="doux" style={{ display: "flex", alignItems: "center", gap: 8 }}>Tes pièces <Piece taille={24} /> <b style={{ color: "var(--c-lampe)" }}>{moi.pieces}</b> · {pluriel(action.achatsRestants, "achat possible", "achats possibles")}</p>
        {remise && <p className="coup-de-pouce">Coup de pouce{" "}: les objets sont moins chers pour toi.</p>}
      </div>
      <div className="offres">
        {action.offres.map((o) => (
          <div key={o.objet} className="offre">
            <IconeObjet id={o.objet} taille={52} />
            <div className="offre__texte">
              <b>{OBJET[o.objet].nom}</b>
              <small>{o.achetable ? OBJET[o.objet].effet : (o.raison ?? OBJET[o.objet].effet)}</small>
              <span className="prix">
                {o.prixInitial !== undefined && o.prixInitial > o.prix && <s>{o.prixInitial}</s>}
                <Piece taille={24} />{o.prix}
              </span>
            </div>
            <button type="button" className="bp-bouton bp-bouton--moyen" disabled={!o.achetable || action.achatsRestants <= 0} onClick={() => envoyer("action", { type: "station_acheter", objet: o.objet })}>
              {o.achetable ? "Acheter" : "Trop cher"}
            </button>
          </div>
        ))}
      </div>
      <div className="tel__bas">
        <Jeter inventaire={prive.inventaire} envoyer={envoyer} />
        <button type="button" className="bp-bouton bp-bouton--large bp-bouton--ghost" onClick={() => envoyer("action", { type: "station_fermer" })}>Rien pour moi</button>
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
  return (
    <div className="tel__corps">
      <div className="tel__haut">
        <h1>Tu as gagné un objet</h1>
        <p className="doux">{plein ? "Ton inventaire est plein. Choisis l’objet à jeter, puis celui que tu prends." : "Choisis celui que tu gardes."}</p>
      </div>
      <div className="tel__bas">
        {plein && (
          <div className="champ" role="group" aria-label="Objet à jeter">
            <span className="etiquette">Objet à jeter</span>
            <div className="objets-liste">
              {prive.inventaire.map((id, i) => (
                <CarteObjet key={`${id}-${i}`} id={id} selectionne={aJeter === id} onClick={() => setAJeter(aJeter === id ? null : id)} />
              ))}
            </div>
            {aJeter && <p className="doux" role="status">{OBJET[aJeter].nom} sera jeté pour de bon.</p>}
          </div>
        )}
        <div className="offres">
          {action.propositions.map((o) => (
            <button
              key={o}
              type="button"
              className="offre"
              style={{ textAlign: "left", cursor: "pointer", color: "inherit", font: "inherit" }}
              aria-busy={choisi === o}
              disabled={plein && !aJeter}
              onClick={() => prendre(o)}
            >
              <IconeObjet id={o} taille={52} />
              <div className="offre__texte"><b>{OBJET[o].nom}</b><small>{OBJET[o].effet}</small></div>
              <span className="prix">{choisi === o ? "Envoyé" : "Prendre"}</span>
            </button>
          ))}
        </div>
        {plein && (
          <button type="button" className="bp-bouton bp-bouton--large bp-bouton--ghost" onClick={() => envoyer("action", { type: "refuser_objet_gratuit" })}>
            Garder mes objets, prendre 3{" "}pièces
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- Choix d’une cible ----------

export function Cible({ action, etat, envoyer }: { action: Extract<ActionAttendue, { type: "cible" }>; etat: EtatPublic; envoyer: Envoyer }) {
  const joueurs = action.ciblesPossibles.map((id) => etat.joueurs.find((j) => j.id === id)).filter((j): j is JoueurPublic => !!j);
  return (
    <div className="tel__corps">
      <div className="tel__haut">
        <h1>Qui vises-tu{" "}?</h1>
        <div className="fiche-objet">
          <IconeObjet id={action.objet} taille={48} />
          <div>
            <b>{OBJET[action.objet].nom}</b>
            <span className="doux">{OBJET[action.objet].effet}</span>
          </div>
        </div>
      </div>
      <div className="tel__bas">
        <div className="cibles">
          {joueurs.map((j) => (
            <button key={j.id} type="button" className="cible" onClick={() => envoyer("action", { type: "utiliser_objet", objet: action.objet, cible: j.id })}>
              <Pion astre={j.astre} couleur={j.couleur} taille={44} vivant={false} />
              <span>{j.pseudo}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export { Compteurs };
