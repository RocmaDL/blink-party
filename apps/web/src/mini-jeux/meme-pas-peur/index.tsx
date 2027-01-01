"use client";

// Mini-jeu « Mème pas peur » : chacun pose un texte sur un mème animé, la télé les montre, la table vote, puis chacun donne un
// coup de cœur à son préféré de la manche.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/meme-pas-peur.ts). Un mème à l’écran : ./meme.tsx. La voix : ./voix.ts.
// Règles : texte Télé 36 px au moins, cibles tactiles 48 px au moins, aucun calcul de score ici,
// mouvement en transform et opacity seulement (voir DESIGN.md).

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  MEME_POINTS_COEUR,
  VOTES_MEME,
  type MancheMeme,
  type MemeMontre,
  type MemeSigne,
  type MessageMemePasPeur,
  type SupportMeme,
  type VoteMeme,
  type VueTeleMemePasPeur,
  type VueTelephoneMemePasPeur,
} from "@blink/shared";
import { BandeauTour, Bouton, Champ, Choix, classes, Classement, Colline, Colonnes, EcranCentre, Feuille, Gabarit, Icone, Minuteur, Presence } from "../../composants";
import { Pion, type Regard } from "../../da";
import { insecables, nombre, pluriel, rangOrdinal } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import { useApresLaTele } from "../apres-la-tele";
import { useBrouillon } from "../brouillon";
import { useSonFin } from "../notes";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { DessinCoeur, DessinVote } from "./dessins";
import { classesZone, hautDuMeme, Meme, MemeEnCase, MemeSansTexte, MemeSeul, poserTexte, Precharge, useSupport, type SuiviSupport } from "./meme";
import { largeurTexte } from "./texte";
import "./tele-meme.css";
import "./telephone-meme.css";

const NOM_VOTE = Object.fromEntries(VOTES_MEME.map((v) => [v.vote, v.nom])) as Record<VoteMeme, string>;
/** Un gain, milliers séparés. Le serveur n’envoie jamais moins de 0. */
const points = (n: number) => (n > 0 ? `+${nombre(n)}` : nombre(n));
const unite = (n: number) => (n > 1 ? "points" : "point");
const enCoeurs = (n: number) => (n === 0 ? "Aucun coup de cœur" : pluriel(n, "coup de cœur", "coups de cœur"));

const nomManche = (m: MancheMeme): string => (m.essai ? m.titre : `${m.titre} sur ${m.manches}`);

// ---------- Télé ----------

/** Un mème qui n’a pas toute la télé : ses textes se lisent à trois mètres (`--tv-min`). */
const TEXTE_TELE = 36;

type JoueurVu = PropsMiniJeuTele["etat"]["joueurs"][number];
type Trouver = (id: string | null) => JoueurVu | undefined;
type VueDe<E extends VueTeleMemePasPeur["etape"]> = Extract<VueTeleMemePasPeur, { etape: E }>;

/** Le modèle ne s’est pas chargé : on dit pourquoi l’image n’est pas celle du téléphone. */
function TelePanne({ suivi }: { suivi: SuiviSupport }) {
  return suivi.etat === "secours" ? <p className="mpp-tele-petit" data-repli>Image de secours</p> : null;
}

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleMemePasPeur>(vue, ["intro", "ecriture", "passage", "coeur", "auteurs", "resultats"]);
  useSonFin(v && "finA" in v ? v.finA : null, maintenant);
  const joueur: Trouver = (id) => etat.joueurs.find((j) => j.id === id);
  if (!v) return null;
  // L’hôte agrandit l’introduction d’un tiers au moins : 28 px en font 37.
  if (v.etape === "intro") return <div className="mpp-tele-intro"><MemeEnCase meme={v.exemple} place={{ largeur: 760, hauteur: 428 }} taille={28} /></div>;
  if (v.etape === "resultats") return <TeleResultats v={v} joueur={joueur} />;
  return (
    <div className="mpp-tele">
      {v.etape === "ecriture" && <TeleEcriture v={v} joueur={joueur} maintenant={maintenant} />}
      {v.etape === "passage" && <TelePassage key={`${v.manche.essai}-${v.manche.numero}-${v.passage}`} v={v} table={etat.joueurs} maintenant={maintenant} />}
      {/* Même liste, même place : au dévoilement, les mèmes ne bougent pas. */}
      {(v.etape === "coeur" || v.etape === "auteurs") && <TeleGrille v={v} table={etat.joueurs} joueur={joueur} maintenant={maintenant} />}
    </div>
  );
}

/** Le plus long mot du thème tient dans la colonne de 664 px : un mot long n’est jamais plus large en police des titres qu’en Winky, que `largeurTexte` connaît. */
const corpsTheme = (theme: string): number => Math.min(120, Math.floor(650 / Math.max(...theme.split(" ").map(largeurTexte))));

function TeleEcriture({ v, joueur, maintenant }: { v: VueDe<"ecriture">; joueur: Trouver; maintenant: () => number }) {
  const suivi = useSupport(v.modele.support);
  const auteur = joueur(v.modele.auteurId);
  const theme = v.manche.theme ?? "Faites rire la table";
  const prets = v.joueurs.filter((j) => j.pret).map((j) => j.joueurId);
  return (
    <>
      <div className="mpp-tele-sujet">
        <TeleRepere manche={v.manche} court={`${v.manche.titre}/${v.manche.manches}`} long={nomManche(v.manche)} />
        <h2 style={{ fontSize: `${corpsTheme(theme)}px` }}>{theme}</h2>
        <p>Écrivez votre mème<span className="sr-only"> sur vos téléphones</span></p>
        <p className="sr-only">Tout le monde joue. {prets.length} sur {v.attendus}</p>
      </div>
      <div className="mpp-tele-modele" style={{ ["--rapport" as string]: v.modele.support.largeur / v.modele.support.hauteur }}>
        <MemeEnCase meme={v.modele} suivi={suivi} place={{ largeur: 992, hauteur: 558 }} taille={TEXTE_TELE} />
        <div className="mpp-tele-legende">
          {auteur ? (
            <p>Le meilleur{"\u00a0"}: {auteur.pseudo}<span className="sr-only">, {points(v.modele.points)}</span></p>
          ) : (
            <p><span aria-hidden="true">Exemple</span><span className="sr-only">Un exemple. Les vôtres sont sur vos téléphones.</span></p>
          )}
          <TelePanne suivi={suivi} />
          {/* Une fois par manche, ici : le nom du site qui prête les modèles. */}
          {suivi.etat !== "secours" && v.modele.support.credit && <p className="mpp-tele-petit">Images{"\u00a0"}: {v.modele.support.credit}</p>}
        </div>
      </div>
      <Colline
        joueurs={v.joueurs.flatMap((l) => joueur(l.joueurId) ?? [])}
        faits={new Set(prets)}
        statut="prêt"
        attente="écrit"
        regard="concentre"
        regards={new Map(prets.map((id) => [id, id === auteur?.id ? "clin" : "haut"]))}
      />
      <div className="mpp-tele-temps mpp-tele-temps--coin"><Minuteur variante="chiffre" discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
      <Precharge supports={v.aCharger} />
    </>
  );
}

/** Où en est-on : « Mème 3/6 » de loin, en toutes lettres pour qui écoute l’écran. À l’entraînement, le bandeau de l’hôte suffit. */
function TeleRepere({ manche, court, long }: { manche: MancheMeme; court: string; long: string }) {
  return <p className={manche.essai ? "sr-only" : "mpp-tele-repere"}><span aria-hidden="true">{court}</span><span className="sr-only">{long}</span></p>;
}

/** Ce que la table pense du mème, d’après ce qu’il gagne par vote : elle rit, elle sourit en coin, ou elle s’endort. */
function humeur({ votes, points: gagnes }: NonNullable<VueDe<"passage">["verdict"]>): Regard {
  const part = gagnes / (100 * Math.max(1, votes.pour + votes.bof + votes.contre));
  return part >= 0.6 ? "surpris" : part > 0.25 ? "malin" : "dort";
}

/** Où se pose celui du dessus, et le vide sous ses pieds, en part de sa boîte : les dessins n’ont pas tous la même hauteur. */
const TOTEM: Record<JoueurVu["astre"], readonly [assise: number, pied: number]> = {
  anneau: [0.24, 0.18], croissant: [0.12, 0.05], comete: [0.28, 0.1], caillou: [0.18, 0.12], soleil: [0.08, 0.01], nuage: [0.24, 0.21], satellite: [0.08, 0.2], fusee: [0.1, 0.03], soucoupe: [0.12, 0.08], ballon: [0.06, 0.01],
};
const PION_TOTEM = 196;

/**
 * La moitié de la table, les uns sur les autres, d’un côté du mème. Sans pseudo et tous de la même humeur : rien ne dit qui a
 * écrit, ni qui a voté. Ils lisent, puis ils rient ; au verdict, ils regardent tomber les votes, puis donnent leur avis.
 */
function TeleTotem({ v, joueurs, vers }: { v: VueDe<"passage">; joueurs: readonly JoueurVu[]; vers: "gauche" | "droite" }) {
  const lu = useApresLaTele(v.mode === "verdict" ? 1_300 : 2_300);
  const attente: Regard = v.verdict ? `haut-${vers}` : vers;
  const regard: Regard = !lu || v.mode === "vote" ? attente : v.verdict ? humeur(v.verdict) : "surpris";
  return (
    <div className={regard === "surpris" ? "mpp-tele-totem mpp-tele-totem--rit" : "mpp-tele-totem"} aria-hidden="true">
      {joueurs.map((j, i) => {
        const rang = 2 * i + (vers === "gauche" ? 1 : 0);
        const [assise, pied] = TOTEM[j.astre];
        return (
          <span key={j.id} style={{ height: PION_TOTEM * (1 - assise - pied), ["--rang" as string]: rang, ["--pied" as string]: `${PION_TOTEM * pied}px` }}>
            <Pion astre={j.astre} couleur={j.couleur} taille={PION_TOTEM} delai={(rang * 0.37) % 1} regard={regard} />
          </span>
        );
      })}
    </div>
  );
}

/** Combien ont répondu, jamais qui : une place par joueur attendu, remplie à chaque vote. */
function TeleVoix({ recus, attendus, dessin }: { recus: number; attendus: number; dessin: ReactNode }) {
  return (
    <>
      <p className="mpp-tele-voix" aria-hidden="true">{Array.from({ length: attendus }, (_, i) => <span key={i} data-recu={i < recus || undefined}>{dessin}</span>)}</p>
      <p className="sr-only">{recus} sur {attendus}</p>
    </>
  );
}

function TelePassage({ v, table, maintenant }: { v: VueDe<"passage">; table: readonly JoueurVu[]; maintenant: () => number }) {
  const suivi = useSupport(v.meme.support);
  const moitie = Math.ceil(table.length / 2);
  return (
    <>
      <header className="mpp-tele-haut">
        {v.verdict ? <TeleVerdict {...v.verdict} /> : (
          <>
            <div className="mpp-tele-question">
              <TeleRepere manche={v.manche} court={`Mème\u00a0${v.passage + 1}/${v.passages}`} long={`Mème\u00a0${v.passage + 1} sur\u00a0${v.passages}`} />
              <TelePanne suivi={suivi} />
              <h2>{v.mode === "vote" ? "Drôle ou pas drôle\u00a0?" : "Lisez-le à voix haute"}</h2>
            </div>
            {v.mode === "vote" && <TeleVoix recus={v.votes} attendus={v.attendus} dessin={<Icone nom="coche" />} />}
            {v.mode === "vote" && <p className="sr-only">Votez sur vos téléphones</p>}
            {v.finA !== null && <div className="mpp-tele-temps"><Minuteur variante="chiffre" discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>}
          </>
        )}
      </header>
      <Colline joueurs={[]} />
      <div className="mpp-tele-scene" style={{ ["--rapport" as string]: v.meme.support.largeur / v.meme.support.hauteur }}>
        <TeleTotem key={`${v.mode}-1`} v={v} joueurs={table.slice(0, moitie)} vers="droite" />
        <Meme {...v.meme} suivi={suivi} parEtapes />
        <TeleTotem key={`${v.mode}-2`} v={v} joueurs={table.slice(moitie)} vers="gauche" />
      </div>
      {v.suivant && <Precharge supports={[v.suivant]} />}
    </>
  );
}

/** Du pire au meilleur : les rires arrivent en dernier. */
const DU_PIRE = [...VOTES_MEME].reverse();

/** Ce que la table a voté, un rond par vote, puis ce que ça rapporte. L’auteur reste secret jusqu’à la fin de la manche. */
function TeleVerdict({ votes, points: gagnes }: NonNullable<VueDe<"passage">["verdict"]>) {
  return (
    <>
      <p className="sr-only">La table a voté</p>
      <p className="mpp-tele-points">{points(gagnes)}</p>
      <ul className="sr-only">{VOTES_MEME.map(({ vote, nom }) => <li key={vote}>{votes[vote]} {nom}</li>)}</ul>
      <p className="mpp-tele-avis" aria-hidden="true">
        {DU_PIRE.flatMap(({ vote }) => Array.from({ length: votes[vote] }, () => vote)).map((vote, i) => (
          <span key={i} style={{ ["--rang" as string]: i }}><DessinVote vote={vote} /></span>
        ))}
      </p>
    </>
  );
}

const COLONNES = [1, 1, 2, 3, 4, 3, 3, 4, 4, 5, 5] as const;

/** Place de l’image dans sa case, en px : la largeur partagée entre les colonnes, la hauteur entre les rangées (voir tele-meme.css). */
function placeCase(n: number): { largeur: number; hauteur: number } {
  const colonnes = COLONNES[n] ?? 4;
  return { largeur: (1728 - 24 * (colonnes - 1)) / colonnes, hauteur: n <= colonnes ? 420 : colonnes < 5 ? 276 : 244 };
}

/** De quel côté tourner les yeux, depuis la case `ici`, pour voir la case `la`. Incomplète, la dernière rangée est centrée. */
function vers(ici: number, la: number, colonnes: number, n: number): Regard {
  const x = (i: number) => (i % colonnes) + (i >= n - (n % colonnes) ? (colonnes - (n % colonnes)) / 2 : 0);
  const [dx, dy] = [x(la) - x(ici), Math.floor(la / colonnes) - Math.floor(ici / colonnes)];
  const cote = dx < 0 ? "gauche" : "droite";
  if (dy < 0) return dx === 0 ? "haut" : `haut-${cote}`;
  return dx === 0 ? "bas" : cote;
}

/** Tous les mèmes de la manche ensemble. Un numéro dépasse derrière chacun ; au dévoilement il plonge, et l’auteur sort à sa place. */
function TeleGrille({ v, table, joueur, maintenant }: { v: VueDe<"coeur"> | VueDe<"auteurs">; table: readonly JoueurVu[]; joueur: Trouver; maintenant: () => number }) {
  const signes: readonly (MemeMontre & Partial<MemeSigne>)[] = v.memes;
  const plus = Math.max(1, ...signes.map((m) => m.coeurs ?? 0));
  const prefere = signes.findIndex((m) => m.coeurs === plus);
  const place = placeCase(v.memes.length);
  const colonnes = COLONNES[v.memes.length] ?? 4;
  const enRangee = v.memes.length <= colonnes;
  return (
    <>
      <header className="mpp-tele-haut mpp-tele-haut--grille">
        {v.etape === "coeur" ? (
          <>
            <h2>Votre coup de cœur{"\u00a0"}?</h2>
            <TeleVoix recus={v.votes} attendus={v.attendus} dessin={<DessinCoeur />} />
            <div className="mpp-tele-temps"><Minuteur variante="chiffre" discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
          </>
        ) : (
          <h2 className="mpp-tele-bareme"><DessinCoeur /><span aria-hidden="true">+{MEME_POINTS_COEUR}</span><span className="sr-only">Un cœur vaut {MEME_POINTS_COEUR}{"\u00a0"}points</span></h2>
        )}
      </header>
      {/* Une seule rangée laisse le bas de l’écran : la table y regarde. Au dévoilement, chacun passe derrière son mème ; qui n’en a pas reste là. */}
      {enRangee && <Colline joueurs={table.filter((j) => !signes.some((m) => m.auteurId === j.id)).map((j) => ({ ...j, pseudo: "" }))} />}
      {/* Deux rangées le prennent : elle passe juste la tête, puis plonge. */}
      <Presence>
        {!enRangee && v.etape === "coeur" && (
          <div className="mpp-tele-public" aria-hidden="true">
            {table.map((j, i) => <Pion key={j.id} astre={j.astre} couleur={j.couleur} taille={144} delai={(i * 0.37) % 1} regard={i < table.length / 2 ? "haut-droite" : "haut-gauche"} />)}
          </div>
        )}
      </Presence>
      <ol className={classes("mpp-tele-grille", !enRangee && "mpp-tele-grille--serree", colonnes > 4 && "mpp-tele-grille--cinq")} style={{ ["--colonnes" as string]: colonnes, ["--image" as string]: `${place.hauteur}px` }}>
        {signes.map((m, i) => {
          const auteur = joueur(m.auteurId ?? null);
          return (
            <li key={i} className={auteur && m.coeurs === plus ? "mpp-tele-case mpp-tele-case--premiere" : "mpp-tele-case"} style={{ ["--rang" as string]: i, ["--rapport" as string]: m.support.largeur / m.support.hauteur, ["--texte" as string]: `${hautDuMeme(m, place, TEXTE_TELE)}px` }}>
              {auteur && <span className="mpp-tele-auteur" aria-hidden="true"><Pion astre={auteur.astre} couleur={auteur.couleur} taille={132} delai={(i * 0.37) % 1} regard={m.coeurs === plus ? "clin" : prefere < 0 ? undefined : vers(i, prefere, colonnes, signes.length)} /></span>}
              <p className="mpp-tele-numero" data-plonge={auteur && ""}>{i + 1}</p>
              <MemeEnCase meme={m} place={place} taille={TEXTE_TELE} />
              {auteur && m.coeurs !== undefined && m.points !== undefined && (
                <>
                  {m.coeurs > 0 && <p className="mpp-tele-coeurs"><DessinCoeur /><b>{m.coeurs}</b></p>}
                  <p className="mpp-tele-signature"><span>{auteur.pseudo}</span><b>{points(m.points)}</b></p>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function TeleResultats({ v, joueur }: { v: VueDe<"resultats">; joueur: Trouver }) {
  const lignes = v.classement.flatMap((c) => {
    const j = joueur(c.joueurId);
    // Sans aucun mème, pas de score : on n’a pas perdu, on n’a pas joué.
    return j ? [{ joueur: j, valeur: c.memes === 0 && c.score === 0 ? <span aria-label="aucun mème">–</span> : nombre(c.score) }] : [];
  });
  const auteur = joueur(v.meilleur?.auteurId ?? null);
  return (
    <Colonnes
      variante="classement"
      gauche={v.meilleur && auteur ? <TeleMeilleur meme={v.meilleur} auteur={auteur} /> : <div className="mpp-tele-meilleur"><h2>Aucun mème</h2></div>}
      droite={<Classement issue={v.issue} lignes={lignes} />}
    />
  );
}

/** Le mème de la partie : son auteur sort encore une fois de derrière. */
function TeleMeilleur({ meme, auteur }: { meme: MemeSigne; auteur: JoueurVu }) {
  const suivi = useSupport(meme.support);
  return (
    <div className="mpp-tele-meilleur">
      <h2>Le mème de la partie</h2>
      <div className="mpp-tele-case" style={{ ["--rapport" as string]: meme.support.largeur / meme.support.hauteur }}>
        <span className="mpp-tele-auteur" aria-hidden="true"><Pion astre={auteur.astre} couleur={auteur.couleur} taille={190} regard="clin" /></span>
        <MemeEnCase meme={meme} suivi={suivi} place={{ largeur: 720, hauteur: 440 }} taille={TEXTE_TELE} />
        <p className="mpp-tele-signature"><span>{auteur.pseudo}</span><b>{points(meme.points)}</b></p>
      </div>
      <TelePanne suivi={suivi} />
    </div>
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneMemePasPeur>(vue, ["intro", "ecriture", "lecture", "vote", "verdict", "coeur", "auteurs", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Mème pas peur" note="Regarde la télé">
        <span className="sr-only">{v?.regle}</span>
      </EcranCentre>
    );
  }
  if (v.etape === "ecriture") return <TelephoneEcriture key={`${v.manche.essai}-${v.manche.numero}`} v={v} maintenant={maintenant} envoyer={envoyer} />;
  if (v.etape === "vote") return <TelephoneVote v={v} maintenant={maintenant} envoyer={envoyer} />;
  if (v.etape === "coeur") return <TelephoneCoeur key={`${v.manche.essai}-${v.manche.numero}`} v={v} maintenant={maintenant} envoyer={envoyer} />;
  const gagne = v.etape === "resultats" && v.rang === 1 && v.issue.gagnant;
  return (
    <>
      <BandeauTour variante="attente" moi={false} />
      {v.etape === "lecture" && (
        // Le même écran pour tous : à distance, rien ne trahit l’auteur. Seule la petite phrase change.
        <EcranCentre regard="haut" titre={`Mème\u00a0${v.passage + 1} sur\u00a0${v.passages}`}>
          {v.mien ? "C’est le tien. Fais comme si de rien n’était." : "Tu votes juste après, sur ton téléphone."}
        </EcranCentre>
      )}
      {v.etape === "verdict" && <TelephoneVerdict v={v} />}
      {v.etape === "auteurs" && <TelephoneAuteurs v={v} />}
      {v.etape === "resultats" && (
        <EcranCentre variante={gagne ? "envoye" : "resultat"} regard={gagne ? "clin" : "haut"} surtitre={<span className="sr-only">Ton rang</span>} geant={rangOrdinal(v.rang)} note={v.issue.gagnant ? <TelephoneCoeurs n={v.coeurs} /> : v.issue.departage}>
          <b>{nombre(v.score)} {unite(v.score)}</b>
        </EcranCentre>
      )}
    </>
  );
}

/** Ses coups de cœur, dessinés un par un : sept au plus, un par autre joueur. */
function TelephoneCoeurs({ n }: { n: number }) {
  return <span className="mpp-telephone-coeurs"><span className="sr-only">{enCoeurs(n)}</span>{Array.from({ length: n }, (_, i) => <DessinCoeur key={i} />)}</span>;
}

type VueSans<E extends VueTelephoneMemePasPeur["etape"]> = Extract<VueTelephoneMemePasPeur, { etape: E }>;

/** Le vote de chacun, l’auteur compris : il a voté pour brouiller les pistes. Ses points sont écrits petit, pour lui seul. */
function TelephoneVerdict({ v }: { v: VueSans<"verdict"> }) {
  const montre = useApresLaTele(1_300);
  return (
    <EcranCentre regard="haut" surtitre={v.vote && "Ton vote"} geant={v.vote ? NOM_VOTE[v.vote] : undefined} titre={v.vote ? undefined : "Tu n’as pas voté"}>
      {v.mien ? <>Chut{"\u00a0"}! Ton mème{"\u00a0"}: {montre ? points(v.points) : "…"}</> : "Les auteurs se dévoilent plus tard."}
    </EcranCentre>
  );
}

function TelephoneAuteurs({ v }: { v: VueSans<"auteurs"> }) {
  const montre = useApresLaTele(1_600);
  const total = v.manche.essai ? null : `Total\u00a0: ${nombre(v.total)}`;
  if (!v.mien) return <EcranCentre regard="haut" titre={"Qui a écrit quoi\u00a0?"} note={total} />;
  if (!montre) return <EcranCentre regard="haut" geant="…" />;
  return (
    <EcranCentre key="montre" surtitre={<span className="sr-only">Ton mème</span>} geant={points(v.mien.points)} note={total}>
      <TelephoneCoeurs n={v.mien.coeurs} />
    </EcranCentre>
  );
}

type PropsJeu = Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">;

const ID_SAISIE = "mpp-saisie";
const memesTextes = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((t, i) => t.trim() === b[i]?.trim());

function TelephoneEcriture({ v, maintenant, envoyer }: { v: VueSans<"ecriture"> } & PropsJeu) {
  // Une page rechargée reprend le mème déjà envoyé, ou ce qui était en train de s’écrire.
  const depart = v.brouillon ?? v.envoye;
  const [repris, setRepris] = useState(depart?.choix ?? null);
  const [brouillon, setBrouillon] = useState<readonly string[]>(depart?.textes ?? []);
  const [active, setActive] = useState(0);
  const [clavier, setClavier] = useState(false);
  /** Il reprend un mème déjà envoyé. */
  const [retouche, setRetouche] = useState(false);
  const saisie = useRef<HTMLInputElement>(null);

  // Sans choix de sa part, le modèle affiché est le dernier donné par le serveur.
  const choix = Math.min(repris ?? v.supports.length, v.supports.length - 1);
  const support = v.supports[choix] as SupportMeme;
  const suivi = useSupport(support);
  const secours = suivi.etat === "secours";
  const { zones } = support;
  const zone = zones[Math.min(active, zones.length - 1)] as SupportMeme["zones"][number];
  const rang = zones.indexOf(zone);
  // Un autre modèle peut avoir moins de zones, ou de plus petites : le texte se coupe, sans perdre ce qui est tapé.
  const textes = zones.map((z, i) => (brouillon[i] ?? "").slice(0, z.max));
  const vide = textes.every((t) => t.trim() === "");
  const envoye = v.envoye !== null && v.envoye.choix === choix && memesTextes(v.envoye.textes, textes);
  const suivante = zones.findIndex((_, i) => i > rang && !textes[i]);

  const envoyerMeme = () => {
    if (vide || envoye) return;
    const message: MessageMemePasPeur = { manche: v.manche.numero, choix, textes: textes.map((t) => t.trim()), secours };
    envoyer(message);
    setRetouche(false);
  };
  // Tant que rien n’est validé, le serveur garde ce qui est tapé : le temps peut s’arrêter, le téléphone se verrouiller.
  const { numero } = v.manche;
  const garder = useCallback((tape: string) => {
    const [rangTape, tapes] = tape === "" ? [0, []] : (JSON.parse(tape) as [number, string[]]);
    const message: MessageMemePasPeur = { manche: numero, choix: rangTape, textes: tapes, secours, brouillon: true };
    envoyer(message);
  }, [envoyer, numero, secours]);
  useBrouillon(vide ? "" : JSON.stringify([choix, textes]), v.brouillon ? JSON.stringify([v.brouillon.choix, v.brouillon.textes]) : "", garder, v.envoye === null);

  const avancer = () => {
    if (suivante > 0 && !envoye) setActive(suivante);
    else envoyerMeme();
  };

  // Cinq relances ; ensuite, le même bouton fait défiler les modèles déjà vus.
  const [nomChanger, detailChanger] = v.relances > 0 ? ["Autre mème", `encore ${v.relances}`] : ["Tes mèmes", "les revoir"];
  const peutChanger = v.relances > 0 || v.supports.length > 1;
  const changer = () => {
    if (v.relances === 0) return setRepris((choix + 1) % v.supports.length);
    setRepris(null);
    const message: MessageMemePasPeur = { manche: v.manche.numero, relance: v.supports.length };
    envoyer(message);
  };

  // Le temps est presque fini : ce qui est tapé part tout seul, même une retouche d’un mème déjà envoyé. Regarder un autre
  // modèle après l’envoi n’est pas une retouche : le mème envoyé reste, sur son image.
  const reste = useCompteARebours(v.finA - 1_200, maintenant);
  const auto = useRef(envoyerMeme);
  useEffect(() => {
    auto.current = () => {
      if (v.envoye === null || v.envoye.choix === choix) envoyerMeme();
    };
  });
  useEffect(() => {
    if (reste === 0) auto.current();
  }, [reste]);

  if (envoye && !retouche) {
    return (
      <>
        <BandeauTour variante="tous" moi={false} />
        <EcranCentre
          variante="envoye"
          coche
          bas={
            <Bouton large variante="secondaire" taille="moyen" onClick={() => {
              // Le champ a disparu clavier ouvert : son `onBlur` n’est pas venu.
              setClavier(false);
              setRetouche(true);
            }}>Retoucher</Bouton>
          }
        >
          <span className="sr-only">Envoyé. Tu peux encore le changer.</span>
          <div className="mpp-telephone-envoye" style={{ ["--rapport" as string]: support.largeur / support.hauteur }}><Meme support={support} textes={textes} suivi={suivi} /></div>
        </EcranCentre>
      </>
    );
  }

  return (
    <>
      <BandeauTour variante="tous" moi consigne={v.manche.essai ? "Écris sur l’image" : "Écris ton mème"} />
      <Gabarit
        variante="clavier"
        consigne={v.manche.essai ? <b>Touche l’image et écris</b> : <><b>{v.manche.theme ?? "Fais rire la table"}</b><span className="sr-only">. {nomManche(v.manche)}.</span></>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={
          clavier ? undefined : (
            <>
              {(peutChanger || (support.credit && !secours)) && (
                <div className="mpp-telephone-bas">
                  {peutChanger ? (
                    <Bouton variante="secondaire" taille="compact" onClick={changer}>
                      <Icone nom="autre" />
                      <span className="mpp-telephone-relance">{nomChanger}<span className="sr-only">, {detailChanger}</span></span>
                      {v.relances > 0 && <b className="mpp-telephone-reste" aria-hidden="true">{v.relances}</b>}
                    </Bouton>
                  ) : <span />}
                  {support.credit && !secours && <a className="mpp-telephone-credit" href={`https://${support.credit}`} target="_blank" rel="noreferrer"><span className="sr-only">Images{"\u00a0"}: </span>{support.credit}</a>}
                </div>
              )}
              {!vide && <Bouton large onClick={envoye ? () => setRetouche(false) : envoyerMeme}>{envoye ? "Garder comme ça" : "Envoyer"}</Bouton>}
            </>
          )
        }
      >
        <div className={clavier ? "mpp-telephone-image mpp-telephone-image--cadre" : "mpp-telephone-image"} style={{ ["--rapport" as string]: support.largeur / support.hauteur, ["--part" as string]: zone.y / Math.max(1, 100 - zone.h) }}>
          <Meme
            support={support}
            textes={textes}
            suivi={suivi}
            zones={zones.map((z, i) => {
              const texte = textes[i] ?? "";
              // Les espaces insécables que le serveur posera : le texte se coupe déjà comme sur la télé.
              const { style, lignes } = poserTexte(z, insecables(texte) || (clavier ? "" : z.nom), support.largeur / support.hauteur);
              const place = classesZone(z, secours, texte ? z.ancre : "centre");
              return (
                <label
                  key={z.nom}
                  htmlFor={ID_SAISIE}
                  className={`${place} mpp-telephone-zone${i === rang ? " mpp-telephone-zone--active" : ""}`}
                  style={style}
                  onClick={() => setActive(i)}
                >
                  <span>{lignes}</span>
                </label>
              );
            })}
          />
        </div>
        <div className="mpp-telephone-saisie">
          {/* Clavier ouvert, le bas de l’écran disparaît : changer de mème reste à côté du champ, comme envoyer. */}
          {clavier && peutChanger && (
            <Bouton variante="secondaire" taille="carre" aria-label={`${nomChanger}, ${detailChanger}`} onPointerDown={(e) => e.preventDefault()} onClick={changer}>
              <Icone nom="autre" />
            </Bouton>
          )}
          <Champ
            ref={saisie}
            id={ID_SAISIE}
            etiquette={zone.nom}
            etiquetteMasquee
            valeur={textes[rang] ?? ""}
            surChange={(t) => setBrouillon(zones.map((_, i) => (i === rang ? t : (brouillon[i] ?? ""))))}
            surValide={avancer}
            maxLength={zone.max}
            placeholder={zone.nom}
            autoCapitalize="sentences"
            enterKeyHint={suivante > 0 && !envoye ? "next" : "send"}
            onFocus={() => setClavier(true)}
            onBlur={() => setClavier(false)}
            action={
              // Clavier fermé, le grand bouton est là. Garder le champ actif : si le clavier se ferme entre l’appui et le relâchement,
              // le bouton bouge sous le doigt.
              clavier && <Bouton taille="carre" aria-label={suivante > 0 && !envoye ? `Texte suivant\u00a0: ${zones[suivante]?.nom}` : "Envoyer"} disabled={vide || envoye} onPointerDown={(e) => e.preventDefault()} onClick={avancer}>
                <Icone nom={envoye ? "coche" : suivante > 0 ? "bas" : "droite"} />
              </Bouton>
            }
          />
        </div>
        {v.prochain && <Precharge supports={[v.prochain]} />}
      </Gabarit>
    </>
  );
}

function TelephoneVote({ v, maintenant, envoyer }: { v: VueSans<"vote"> } & PropsJeu) {
  const voter = (vote: VoteMeme) => {
    const message: MessageMemePasPeur = { manche: v.manche.numero, passage: v.passage, vote };
    envoyer(message);
  };
  return (
    <>
      <BandeauTour variante="tous" moi={v.vote === null} />
      <Gabarit
        variante="plein"
        envoye={v.vote !== null}
        // Le même écran pour l’auteur : son voisin de canapé ne voit pas de différence.
        consigne={<><b>Il t’a fait rire{"\u00a0"}?</b><span className="sr-only"> {v.mien ? "C’est le tien\u00a0: ça ne compte pas." : "Le mème est à la télé."}</span></>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={v.vote && <span className="sr-only" role="status">Tu peux encore changer d’avis.</span>}
      >
        <p className="sr-only">{v.alt}. {v.textes.filter(Boolean).join(". ")}</p>
        <div className="mpp-telephone-votes">
          <Choix
            variante="cartes"
            etiquette="Ton vote"
            colonnes={1}
            valeur={v.vote}
            surChoix={voter}
            options={VOTES_MEME.map(({ vote, nom }) => ({ valeur: vote, libelle: <span className="mpp-telephone-vote"><i><DessinVote vote={vote} /></i>{nom}</span> }))}
          />
        </div>
      </Gabarit>
    </>
  );
}

/** Tous les mèmes de la manche. Un appui agrandit ; le cœur se donne depuis le mème agrandi, et peut changer jusqu’à la fin. */
function TelephoneCoeur({ v, maintenant, envoyer }: { v: VueSans<"coeur"> } & PropsJeu) {
  const [ouvert, setOuvert] = useState<number | null>(null);
  const grand = ouvert === null ? undefined : v.memes[ouvert];
  const fermer = () => setOuvert(null);
  return (
    <>
      <BandeauTour variante="tous" moi={v.choix === null} consigne={v.choix === null ? "Un seul cœur" : null} />
      <Gabarit
        variante="plein"
        envoye={v.choix !== null}
        consigne={<><b>Ton préféré{"\u00a0"}?</b><span className="sr-only">Touche pour agrandir.</span></>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={v.choix !== null && <span className="sr-only" role="status">Tu peux encore changer d’avis.</span>}
      >
        <div className="mpp-telephone-galerie">
          <Choix
            variante="vignettes"
            etiquette="Les mèmes de la manche"
            valeur={v.choix}
            surChoix={setOuvert}
            options={v.memes.map((m, i) => ({
              valeur: i,
              libelle: <MemeSansTexte meme={m} />,
              detail: <>{v.choix === i && <DessinCoeur />}{i + 1}{m.mien && ", le tien"}</>,
            }))}
          />
        </div>
      </Gabarit>
      <Presence>
        {ouvert !== null && grand && (
          <Feuille titre={`Mème\u00a0${ouvert + 1}`} fermer={fermer}>
            <div className="mpp-telephone-grand" style={{ ["--rapport" as string]: grand.support.largeur / grand.support.hauteur }}><MemeSeul meme={grand} /></div>
            {grand.mien ? <p>C’est le tien{"\u00a0"}: ton cœur va à un autre.</p> : (
              <Bouton
                large
                etat={v.choix === ouvert ? "fait" : "repos"}
                icone={<DessinCoeur />}
                onClick={() => {
                  const message: MessageMemePasPeur = { manche: v.manche.numero, coeur: ouvert };
                  envoyer(message);
                  fermer();
                }}
              >
                {v.choix === ouvert ? "Ton coup de cœur" : "Donner mon cœur"}
              </Bouton>
            )}
            <Bouton large variante="secondaire" taille="moyen" onClick={fermer}>Revoir les autres</Bouton>
          </Feuille>
        )}
      </Presence>
    </>
  );
}

export const memePasPeur: ModuleMiniJeu = { Tele, Telephone };
