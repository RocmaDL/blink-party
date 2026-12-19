"use client";

// Mini-jeu « Passager clandestin » : écrans Télé et téléphone.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/passager-clandestin.ts).
// Règles : texte Télé 36 px au moins, cibles tactiles 48 px au moins, aucun calcul de score ici,
// mouvement en transform et opacity seulement (voir DESIGN.md).

import { useState } from "react";
import {
  PC_MOT_MAX,
  type Elimine,
  type MessagePassagerClandestin,
  type VueTelePassagerClandestin,
  type VueTelephonePassagerClandestin,
} from "@blink/shared";
import { Pion } from "../../da";
import { useCompteARebours, useFractionRestante } from "../../lib/horloge";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";

const NBSP = "\u00A0";
const ETAPES_TELE = ["intro", "indices", "vote", "revelation", "derniereChance", "resultats"];

// ---------- Lecture défensive de la vue (forme libre côté serveur : on ne fait pas confiance au type) ----------

function lireEtape<T>(vue: unknown): T | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  return ETAPES_TELE.includes((vue as { etape: unknown }).etape as string) ? (vue as T) : null;
}
const lireVueTele = (vue: unknown) => lireEtape<VueTelePassagerClandestin>(vue);
const lireVueTelephone = (vue: unknown) => lireEtape<VueTelephonePassagerClandestin>(vue);

const libelleRole = (r: Elimine["role"]) => (r === "passager" ? "passager clandestin" : "équipage");
const chrono = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVueTele(vue);
  const finA = v && "finA" in v ? v.finA : null;
  const secondes = useCompteARebours(finA, maintenant);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);
  const nom = (id: string) => joueur(id)?.pseudo ?? "?";

  const entete = (manche: number) => (
    <header className="pc-tele__entete">
      <span>Manche {manche}/3</span>
      {secondes !== null && <span className="pc-tele__chrono">{chrono(secondes)}</span>}
    </header>
  );

  if (!v || v.etape === "intro") {
    return (
      <div className="pc-tele pc-tele--centre">
        <p className="t-titre" style={{ fontSize: 80 }}>Passager clandestin</p>
        <p className="t-consigne">{v?.etape === "intro" ? v.regle : "Démasquez le passager clandestin en trois manches."}</p>
      </div>
    );
  }

  if (v.etape === "indices" || v.etape === "vote") {
    const elimines = new Map(v.elimines.map((e) => [e.joueurId, e]));
    const fait = v.etape === "indices" ? v.ontEnvoye : v.aVote;
    const lignes = etat.joueurs.filter((j) => v.enJeu.includes(j.id) || elimines.has(j.id));
    return (
      <div className="pc-tele">
        {entete(v.manche)}
        <p className="t-consigne">
          {v.etape === "indices"
            ? "Donnez un indice d’un seul mot"
            : v.egalite
              ? `Égalité${NBSP}! Nouveau vote entre ${v.egalite.map(nom).join(" et ")}`
              : `Qui est le passager clandestin${NBSP}?`}
        </p>
        <ul className="pc-tele__liste" aria-label={v.etape === "indices" ? "Indices" : "Votes"}>
          {lignes.map((j, rang) => {
            const el = elimines.get(j.id);
            const indices = v.historique.find((h) => h.joueurId === j.id)?.indices ?? [];
            return (
              <li key={j.id} className={el ? "pc-elimine" : fait.includes(j.id) ? "pc-ok" : ""}>
                <Pion astre={j.astre} couleur={j.couleur} taille={64} />
                <span className="pc-nom">{j.pseudo}</span>
                {el ? (
                  <span className="pc-indices">éliminé, {libelleRole(el.role)}</span>
                ) : v.etape === "vote" ? (
                  <span className="pc-indices">
                    {Array.from({ length: v.manche - 1 }, (_, i) => `${indices[i] ?? "—"} · `).join("")}
                    {/* L’indice de la manche apparaît joueur après joueur (pas au second vote : déjà vu). */}
                    <span
                      key={`${v.manche}-${v.egalite ? "bis" : "1"}`}
                      className={v.egalite ? undefined : "pc-apparait"}
                      style={v.egalite ? undefined : { animationDelay: `${rang * 0.7}s` }}
                    >
                      {indices[v.manche - 1] ?? "—"}
                    </span>
                    {fait.includes(j.id) ? " ✓" : ""}
                  </span>
                ) : (
                  <span className="pc-indices">{fait.includes(j.id) ? "a envoyé ✓" : "réfléchit"}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  if (v.etape === "revelation") {
    return (
      <div className="pc-tele pc-tele--centre">
        {entete(v.manche)}
        <ul className="pc-tele__liste" aria-label="Voix">
          {v.voix.map((x) => (
            <li key={x.joueurId}>
              <span className="pc-nom">{nom(x.joueurId)}</span>
              <span className="pc-indices">{x.voix} voix</span>
            </li>
          ))}
        </ul>
        <p className="t-titre" style={{ fontSize: 64 }}>
          {v.elimine ? `${nom(v.elimine.joueurId)} descend${NBSP}: ${libelleRole(v.elimine.role)}` : v.voix.every((x) => x.voix === 0) ? `Aucun vote${NBSP}: personne ne descend` : `Égalité${NBSP}: personne ne descend`}
        </p>
      </div>
    );
  }

  if (v.etape === "derniereChance") {
    return (
      <div className="pc-tele pc-tele--centre">
        <header className="pc-tele__entete">
          <span>Dernière chance</span>
          {secondes !== null && <span className="pc-tele__chrono">{chrono(secondes)}</span>}
        </header>
        <p className="t-titre" style={{ fontSize: 72 }}>Le passager clandestin tente sa chance…</p>
        <p className="t-consigne">{nom(v.passager)} cherche le mot de l’équipage</p>
      </div>
    );
  }

  return (
    <div className="pc-tele">
      <header className="pc-tele__entete">
        <span>{v.gagnant === "passager" ? "Le passager clandestin gagne" : "L’équipage gagne"}</span>
      </header>
      <p className="t-consigne">
        Le mot était <b>{v.mot}</b> · le passager{NBSP}: <b>{nom(v.passager)}</b>
        {v.proposition ? ` (proposition${NBSP}: ${v.proposition})` : ""}
      </p>
      <ol className="pc-tele__liste" aria-label="Classement">
        {v.classement.map((id, i) => {
          const j = joueur(id);
          if (!j) return null;
          return (
            <li key={id} className={i === 0 ? "pc-ok" : ""}>
              <span className="pc-rang">{i + 1}</span>
              <Pion astre={j.astre} couleur={j.couleur} taille={64} />
              <span className="pc-nom">{j.pseudo}</span>
            </li>
          );
        })}
      </ol>
      {v.faitsMarquants.length > 0 && <p className="t-consigne t-doux">{v.faitsMarquants[v.faitsMarquants.length - 1]}</p>}
    </div>
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, etat, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVueTelephone(vue);
  const nom = (id: string) => etat.joueurs.find((j) => j.id === id)?.pseudo ?? "?";
  const envoi = (m: MessagePassagerClandestin) => envoyer(m);

  if (!v || v.etape === "intro") {
    return (
      <div className="tel__corps">
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <Pion astre={joueur.astre} couleur={joueur.couleur} taille={120} />
          <h1>Passager clandestin</h1>
          <p>{v?.etape === "intro" ? v.regle : "Démasquez le passager clandestin en trois manches."}</p>
          {v?.etape === "intro" && <Bandeau role={v.role} mot={v.mot} />}
          <p className="doux">Regarde la télé</p>
        </div>
      </div>
    );
  }

  if (v.etape === "resultats") {
    return (
      <div className="tel__corps">
        <Bandeau role={v.role} mot={v.mot} />
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <p className="doux">Ton rang</p>
          <span className="tel__geant">{v.rang}</span>
          <p>{v.gagnant === "passager" ? "Le passager clandestin a gagné." : "L’équipage a gagné."}</p>
          <p className="doux">Le mot était <b>{v.mot}</b></p>
        </div>
      </div>
    );
  }

  let corps;
  if (v.etape === "revelation") {
    corps = (
      <p>
        {v.elimine ? `${nom(v.elimine.joueurId)} descend${NBSP}: ${libelleRole(v.elimine.role)}.` : "Personne ne descend."}
      </p>
    );
  } else if (v.etape === "derniereChance") {
    corps = v.moi ? <Proposition v={v} maintenant={maintenant} envoi={envoi} /> : <p>Le passager clandestin tente sa chance. Regarde la télé</p>;
  } else if (!v.enJeu) {
    corps = <p>Tu es éliminé. Regarde la télé</p>;
  } else if (v.etape === "indices") {
    corps = <Indice v={v} maintenant={maintenant} envoi={envoi} />;
  } else {
    corps = <Vote key={`${v.manche}-${v.egalite}`} v={v} nom={nom} envoi={envoi} />;
  }

  const sous = "manche" in v ? `Manche ${v.manche}/3 · ${v.etape === "vote" ? (v.egalite ? "second vote" : "vote") : v.etape === "indices" ? "indice" : "révélation"}` : "Dernière chance";
  return (
    <div className="tel__corps">
      <Bandeau role={v.role} mot={v.mot} />
      <p className="doux">{sous}</p>
      <div className="mj-gabarit__milieu" style={{ flex: 1, justifyContent: "flex-start" }}>{corps}</div>
    </div>
  );
}

function Bandeau({ role, mot }: { role: string; mot: string | null }) {
  return (
    <p className="pc-bandeau">
      {role === "passager" || mot === null ? <>Tu es le passager clandestin{NBSP}: tu n’as pas de mot</> : <>Ton mot{NBSP}: <b>{mot.toLocaleUpperCase("fr")}</b></>}
    </p>
  );
}

function Indice({ v, maintenant, envoi }: { v: Extract<VueTelephonePassagerClandestin, { etape: "indices" }>; maintenant: () => number; envoi: (m: MessagePassagerClandestin) => void }) {
  const [saisie, setSaisie] = useState("");
  const [duree] = useState(() => Math.max(1000, v.finA - maintenant()));
  const fraction = useFractionRestante(v.finA, duree, maintenant);
  const envoye = v.monIndice;
  const mot = saisie.trim();
  const valide = mot.length > 0 && /\p{L}/u.test(mot) && !/\s/.test(mot);
  const valider = () => valide && envoi({ type: "indice", mot });
  return (
    <>
      <Barre fraction={fraction} duree={duree} />
      {envoye !== null ? (
        <p>Indice envoyé{NBSP}: <b>{envoye}</b></p>
      ) : (
        <>
      <label className="champ" style={{ width: "100%" }}>
        <span className="etiquette">Un seul mot</span>
        <input
          maxLength={PC_MOT_MAX}
          autoComplete="off"
          autoCapitalize="none"
          value={saisie}
          aria-label="Ton indice"
          style={{ height: 64, fontSize: 28, textAlign: "center" }}
          onChange={(e) => setSaisie(e.target.value.replace(/\s/g, ""))}
          onKeyDown={(e) => e.key === "Enter" && valider()}
        />
      </label>
      <button type="button" className="bp-bouton bp-bouton--large" disabled={!valide} onClick={valider}>
        Envoyer
      </button>
        </>
      )}
    </>
  );
}

function Vote({ v, nom, envoi }: { v: Extract<VueTelephonePassagerClandestin, { etape: "vote" }>; nom: (id: string) => string; envoi: (m: MessagePassagerClandestin) => void }) {
  const [local, setLocal] = useState<string | null>(null);
  const choisi = local ?? v.monVote;
  return (
    <>
      <p>{v.egalite ? <>Égalité{NBSP}! Revote entre eux</> : <>Qui est le passager clandestin{NBSP}?</>}</p>
      <div style={{ display: "grid", gap: 12, width: "100%" }}>
        {v.candidats.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={choisi === id}
            className={`bp-bouton bp-bouton--large ${choisi === id ? "" : "bp-bouton--secondaire"}`}
            style={{ minHeight: 56 }}
            onClick={() => {
              setLocal(id);
              envoi({ type: "vote", cible: id });
            }}
          >
            {nom(id)}
          </button>
        ))}
      </div>
      {choisi && <p className="doux">Tu peux changer ton vote jusqu’à la fin du temps.</p>}
    </>
  );
}

function Proposition({ v, maintenant, envoi }: { v: Extract<VueTelephonePassagerClandestin, { etape: "derniereChance" }>; maintenant: () => number; envoi: (m: MessagePassagerClandestin) => void }) {
  const [saisie, setSaisie] = useState("");
  const [duree] = useState(() => Math.max(1000, v.finA - maintenant()));
  const fraction = useFractionRestante(v.finA, duree, maintenant);
  const mot = saisie.trim();
  const valide = mot.length > 0;
  return (
    <>
      <Barre fraction={fraction} duree={duree} />
      <p>Devine le mot de l’équipage</p>
      {v.maProposition !== null && <p>Envoyé{NBSP}: <b>{v.maProposition}</b></p>}
      <label className="champ" style={{ width: "100%" }}>
        <span className="etiquette">Ta proposition</span>
        <input
          maxLength={PC_MOT_MAX}
          autoComplete="off"
          value={saisie}
          aria-label="Ta proposition"
          style={{ height: 64, fontSize: 28, textAlign: "center" }}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && valide && envoi({ type: "deviner", mot })}
        />
      </label>
      <button type="button" className="bp-bouton bp-bouton--large" disabled={!valide} onClick={() => envoi({ type: "deviner", mot })}>
        Proposer
      </button>
    </>
  );
}

function Barre({ fraction, duree }: { fraction: number; duree: number }) {
  return (
    <div className={`bp-chrono chrono ${fraction * duree <= 3000 ? "chrono--urgent" : ""}`} role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)} style={{ width: "100%" }}>
      <i style={{ transform: `scaleX(${fraction})` }} />
    </div>
  );
}

export const passagerClandestin: ModuleMiniJeu = { Tele, Telephone };
