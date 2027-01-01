"use client";

// « Trait pour trait » à la télé : la feuille est la scène, plantée au milieu, le mot au-dessus. À gauche, celui qui dessine et son
// crayon ; à droite, ceux qui cherchent. Texte de 36 px au moins ; mouvement en transform et opacity seulement (voir DESIGN.md).

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { TRAIT_GRILLE, type VueTeleTrait } from "@blink/shared";
import { classes, Classement, Colline, Colonnes, Icone, lettresMoyennes, Minuteur, PionJoueur, type JoueurAffiche } from "../../composants";
import type { Regard } from "../../da";
import { de, nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { DESSIN_EXEMPLE } from "./dessin-exemple";
import { TeleFeuille } from "./feuille";
import { casesDuMot, ecrireReponse } from "./logique";
import { lireTraits } from "./palette";
import { TeleSillon } from "./sillon";
import { useSonFin } from "../notes";
import { useSonScene } from "./son-trait";
import "./tele-trait.css";

type VueJeu = Extract<VueTeleTrait, { etape: "jeu" }>;
type TrouverJoueur = (id: string) => JoueurAffiche | undefined;

const EXEMPLE = { traits: DESSIN_EXEMPLE, dureeMs: 5200 };
const MOT_EXEMPLE = casesDuMot("SATURNE");
/** Les lettres de l’introduction tombent dans le désordre, comme en jeu. */
const RETARDS_EXEMPLE = [5600, 1900, 3600, 1100, 4900, 2800, 4300];

/** Ceux qui cherchent, en pyramide devant la feuille : [colonne, étage] de chacun, du haut vers le bas. */
const PLACES: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[0, 0]],
  [[-0.5, 0], [0.5, 0]],
  [[0, 1], [-0.5, 0], [0.5, 0]],
  [[-0.3, 1], [0.7, 1], [-0.7, 0], [0.3, 0]],
  [[-0.5, 1], [0.5, 1], [-1, 0], [0, 0], [1, 0]],
  [[0, 2], [-0.5, 1], [0.5, 1], [-1, 0], [0, 0], [1, 0]],
  [[-0.5, 2], [0.5, 2], [-0.5, 1], [0.5, 1], [-1, 0], [0, 0], [1, 0]],
  [[-0.5, 2], [0.5, 2], [-1.2, 1], [-0.2, 1], [0.8, 1], [-0.8, 0], [0.2, 0], [1.2, 0]],
  [[-0.8, 2], [0.2, 2], [1.2, 2], [-1.2, 1], [-0.2, 1], [0.8, 1], [-0.8, 0], [0.2, 0], [1.2, 0]],
];
/** Côté d’un pion selon leur nombre. */
const COTES = [0, 320, 235, 230, 200, 170, 170, 170, 148, 148];

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleTrait>(vue, ["intro", "jeu", "resultats"]);
  const joueur: TrouverJoueur = (id) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="tpt-tele-intro">
        <TeleFeuille crayon reprise={EXEMPLE} etiquette="Une planète à anneau se dessine" />
        <TeleSillon cases={MOT_EXEMPLE} largeur={350} max={56} retards={RETARDS_EXEMPLE} muet />
      </div>
    );
  }
  if (v.etape === "resultats") return <TeleResultats v={v} joueur={joueur} />;
  return <TeleScene key={`${v.essai}-${v.tour}`} v={v} joueur={joueur} maintenant={maintenant} />;
}

// ---------- Un dessin, du choix du mot à la révélation ----------

/** Quand le mot révélé est tombé : jusque-là on le regarde, ensuite seulement on se réjouit, ou pas. Les points arrivent avec. */
const MOT_TOMBE_MS = 1400;

function useMotTombe(revele: boolean): boolean {
  const [tombe, setTombe] = useState(false);
  useEffect(() => {
    if (!revele) return;
    const id = window.setTimeout(() => setTombe(true), MOT_TOMBE_MS);
    return () => window.clearTimeout(id);
  }, [revele]);
  return tombe;
}

function TeleScene({ v, joueur, maintenant }: { v: VueJeu; joueur: TrouverJoueur; maintenant: () => number }) {
  const artiste = joueur(v.dessinateurId);
  const nom = artiste?.pseudo ?? "Un joueur";
  const trouves = v.joueurs.filter((j) => j.trouve !== null);
  const premier = joueur(v.joueurs.find((j) => j.trouve === 1)?.joueurId ?? "");
  useSonScene(trouves.length, v.mode === "revelation");
  useSonFin(v.mode === "dessin" ? v.finA : null, maintenant);
  const cases = useMemo(() => (v.mode === "revelation" ? casesDuMot(v.mot) : v.mode === "dessin" ? v.cases : null), [v]);
  const titre = v.mode === "choix" ? `${nom} choisit un mot` : v.mode === "passe" ? `${nom} passe son tour` : "";
  const blanche = v.mode === "choix" || (v.mode === "dessin" && v.traits.length === 0);
  const tombe = useMotTombe(v.mode === "revelation");
  const regard: Regard = v.mode === "passe" || (tombe && !premier) ? "decu" : tombe ? "malin" : blanche || v.mode === "revelation" ? "haut-droite" : "concentre";

  return (
    <div className={`tpt-tele tpt-tele--${v.mode}`} data-blanche={blanche || undefined}>
      {/* La colline seule : ici, ceux qui cherchent se serrent à droite de la feuille. */}
      <div aria-hidden="true"><Colline joueurs={[]} /></div>

      <header className="tpt-tele-haut">
        <p>
          {!v.essai && v.mode !== "revelation" && <span aria-hidden="true">{v.titre.match(/\d+/g)?.join("/")}</span>}
          <span className="sr-only">{v.titre}</span>
        </p>
        {/* Même place pendant le dessin et la révélation : les lettres déjà plantées ne bougent pas. */}
        {cases ? <TeleSillon key="sillon" cases={cases} largeur={1328} max={96} revele={v.mode === "revelation"} /> : <h2 key={titre} style={{ "--m": lettresMoyennes(titre) } as CSSProperties}>{titre}</h2>}
        {(v.mode === "choix" || v.mode === "dessin") && <Minuteur key={v.mode} discret variante="chiffre" finA={v.finA} maintenant={maintenant} />}
      </header>

      {v.mode === "dessin" && <h2 className="tpt-tele-verbe">Devinez <br />le mot</h2>}
      <div className="tpt-tele-artiste">
        {v.mode === "dessin" && (
          <p style={{ "--m": lettresMoyennes(nom) } as CSSProperties}>
            <span>Au tour {de(nom)}</span>
            <b>{nom}</b>
            <span className="sr-only">{`${nom} dessine, écrivez le mot`}</span>
          </p>
        )}
        {artiste && <TelePion v={v} id={v.dessinateurId} joueur={artiste} regard={regard} />}
      </div>

      <TeleFeuille crayon traits={"traits" in v ? v.traits : undefined} etiquette={v.mode === "revelation" ? `${v.mot}, dessin ${de(nom)}${nom}` : `Le dessin ${de(nom)}${nom}`}>
        {blanche && <><i /><i /><i /></>}
      </TeleFeuille>

      <TeleSalle v={v} joueur={joueur} tombe={tombe} />

      <p className="sr-only" role="status">
        {v.mode === "choix" && "Les autres, prenez vos téléphones."}
        {v.mode === "passe" && "Le crayon change de main."}
        {v.mode === "dessin" && blanche && `${nom} réfléchit.`}
        {v.mode === "dessin" && trouves.length > 0 && `${pluriel(trouves.length, "joueur a trouvé", "joueurs ont trouvé")}.`}
        {v.mode === "revelation" && `Le mot était ${v.mot}. ${premier ? `${premier.pseudo} trouve en premier.` : "Personne n’a trouvé."}`}
      </p>
    </div>
  );
}

/** Un pion et son écriteau : son rang dès qu’il a trouvé, ce que le dessin lui rapporte à la fin, ses points entre deux dessins. */
function TelePion({ v, id, joueur, regard }: { v: VueJeu; id: string; joueur: JoueurAffiche; regard: Regard }) {
  const j = v.joueurs.find((x) => x.joueurId === id);
  let ecriteau: ReactNode = null;
  if (v.mode === "revelation") {
    const gain = v.gains.find((g) => g.joueurId === id)?.gain ?? 0;
    if (gain > 0) ecriteau = signe(gain);
  } else if (v.mode === "dessin") {
    if (j && j.trouve !== null) ecriteau = <><Icone nom="coche" />{rangOrdinal(j.trouve)}</>;
  } else if (!v.essai) ecriteau = <>{nombre(j?.points ?? 0)}<span className="sr-only"> points</span></>;
  return (
    <>
      <PionJoueur joueur={joueur} regard={regard} statut={v.mode === "dessin" && j?.trouve ? "a trouvé" : undefined} delai={(Number(id.replace(/\D/g, "")) * 0.37) % 1} />
      {ecriteau && <b key={v.mode} className="tpt-tele-ecriteau">{ecriteau}</b>}
    </>
  );
}

/**
 * Ceux qui cherchent, les yeux sur le crayon. Celui qui trouve bondit et reste debout, l’air de rien ; une réponse fausse sort de la
 * foule, au-dessus de son auteur qui secoue la tête.
 */
function TeleSalle({ v, joueur, tombe }: { v: VueJeu; joueur: TrouverJoueur; tombe: boolean }) {
  const autres = v.joueurs.flatMap((j) => {
    const affiche = j.joueurId === v.dessinateurId ? undefined : joueur(j.joueurId);
    return affiche ? [{ ...j, affiche }] : [];
  });
  const places = PLACES[autres.length] ?? PLACES[9]!;
  const etages = Math.max(0, ...places.map(([, y]) => y));
  const dessin = v.mode === "dessin" ? v : null;
  const essais = dessin?.essais.slice(-3) ?? [];
  /** Où le crayon vient de passer, de haut en bas. */
  const y = lireTraits(dessin?.traits.slice(-1) ?? [])[0]?.points.at(-1) ?? 0;
  const cherche: Regard = v.mode === "revelation" && tombe ? "decu" : v.mode === "revelation" || (dessin && y < TRAIT_GRILLE / 2) ? "haut-gauche" : "gauche";
  return (
    <div className="tpt-tele-salle" style={{ "--pion": `${COTES[autres.length] ?? COTES[9]}px`, "--etages": etages } as CSSProperties}>
      {dessin && (
        <ul className="tpt-tele-essais" aria-label="Dernières réponses">
          {essais.map((e, i) => {
            const k = autres.findIndex((j) => j.joueurId === e.joueurId);
            const cote = places[k]?.[0] ?? 0;
            return (
              <li key={e.id} style={{ "--rang": essais.length - 1 - i, justifySelf: cote < 0 ? "start" : cote > 0 ? "end" : "center" } as CSSProperties}>
                <div>
                  {/* Sur un seul rang, la réponse est juste au-dessus de son auteur : inutile de redire qui. */}
                  {etages > 0 && autres[k] && <PionJoueur joueur={autres[k].affiche} regard="decu" />}
                  <b style={{ "--n": e.mot.length } as CSSProperties}>{ecrireReponse(dessin.cases, e.mot)}</b>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ul className="tpt-tele-foule" aria-label="Ceux qui cherchent">
        {autres.map((j, i) => {
          const [x, etage] = places[i] ?? [0, 0];
          const trouve = j.trouve !== null;
          const faux = essais.findLast((e) => e.joueurId === j.joueurId)?.id;
          return (
            <li key={j.joueurId} style={{ "--x": x, "--y": etage, "--delai": `${(i * 370) % 900}ms` } as CSSProperties}>
              <div key={faux} className={classes("tpt-tele-foule__corps", !!trouve && "tpt-tele-foule__corps--debout")} data-faux={faux}>
                <TelePion v={v} id={j.joueurId} joueur={j.affiche} regard={trouve && (dessin || tombe) ? "malin" : cherche} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- Les résultats ----------

function TeleResultats({ v, joueur }: { v: Extract<VueTeleTrait, { etape: "resultats" }>; joueur: TrouverJoueur }) {
  const traits = v.meilleur?.traits;
  const reprise = useMemo(() => (traits ? { traits: lireTraits(traits), dureeMs: 7000 } : null), [traits]);
  const lignes = v.classement.flatMap((c) => {
    const j = joueur(c.joueurId);
    return j ? [{ joueur: j, valeur: nombre(c.points) }] : [];
  });
  if (!v.meilleur || !reprise) return <Classement variante="ecran" issue={v.issue} lignes={lignes} />;
  const artiste = joueur(v.meilleur.dessinateurId);
  return (
    <Colonnes
      variante="classement"
      gauche={
        <div className="tpt-tele-meilleur">
          <p>Le dessin le mieux deviné</p>
          <TeleFeuille crayon reprise={reprise} etiquette={`${v.meilleur.mot}, le dessin le mieux deviné`} />
          <b style={{ "--n": v.meilleur.mot.length } as CSSProperties}>{v.meilleur.mot}</b>
          {artiste && <PionJoueur joueur={artiste} regard="haut-droite" />}
          {artiste && <span className="sr-only">{`Dessin\u00a0: ${artiste.pseudo}`}</span>}
        </div>
      }
      droite={<Classement issue={v.issue} lignes={lignes} />}
    />
  );
}
