"use client";

// « Trait pour trait » à la télé : la feuille en grand à gauche ; à droite, qui dessine, le mot qui se plante, qui a trouvé.
// Texte de 36 px au moins ; mouvement en transform et opacity seulement (voir DESIGN.md).

import { useMemo } from "react";
import type { VueTeleTrait } from "@blink/shared";
import { Classement, Colonnes, ListeJoueurs, Minuteur, PionJoueur, type JoueurAffiche, type LigneListe } from "../../composants";
import { nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { DESSIN_EXEMPLE } from "./dessin-exemple";
import { TeleFeuille } from "./feuille";
import { casesDuMot } from "./logique";
import { lireTraits } from "./palette";
import { TeleSillon } from "./sillon";
import { useSonFin } from "../notes";
import { useSonScene } from "./son-trait";
import "./tele-trait.css";

type VueJeu = Extract<VueTeleTrait, { etape: "jeu" }>;
type TrouverJoueur = (id: string) => JoueurAffiche | undefined;

/** Largeur de la colonne de droite (tele-trait.css). */
const COLONNE = 712;
/** Au-delà de quatre joueurs, la liste passe en lignes serrées. */
const SERREE = 4;
/** Ce qui reste au mot dans les 972 px : sans le haut (60), l’annonce sur trois lignes (145), les écarts (48) et la liste. */
const placeDuMot = (n: number) => 719 - (n > SERREE ? 60 * n : 126 * n - 10);
const EXEMPLE = { traits: DESSIN_EXEMPLE, dureeMs: 5200 };
const MOT_EXEMPLE = casesDuMot("SATURNE");
/** Les lettres de l’introduction tombent dans le désordre, comme en jeu. */
const RETARDS_EXEMPLE = [5600, 1900, 3600, 1100, 4900, 2800, 4300];

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleTrait>(vue, ["intro", "jeu", "resultats"]);
  const joueur: TrouverJoueur = (id) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="tpt-tele-intro">
        <TeleFeuille reprise={EXEMPLE} etiquette="Une planète à anneau se dessine" />
        <TeleSillon cases={MOT_EXEMPLE} largeur={350} max={56} retards={RETARDS_EXEMPLE} muet />
      </div>
    );
  }
  if (v.etape === "resultats") return <TeleResultats v={v} joueur={joueur} />;
  return <TeleScene key={v.tour} v={v} joueur={joueur} maintenant={maintenant} />;
}

// ---------- Un dessin, du choix du mot à la révélation ----------

function TeleScene({ v, joueur, maintenant }: { v: VueJeu; joueur: TrouverJoueur; maintenant: () => number }) {
  const artiste = joueur(v.dessinateurId);
  const nom = artiste?.pseudo ?? "Un joueur";
  const blanche = v.mode === "dessin" && v.traits.length === 0;
  const trouves = v.joueurs.filter((j) => j.trouve !== null);
  useSonScene(trouves.length, v.mode === "revelation");
  useSonFin(v.mode === "dessin" ? v.finA : null, maintenant);
  const cases = useMemo(() => (v.mode === "revelation" ? casesDuMot(v.mot) : v.mode === "dessin" ? v.cases : null), [v]);

  return (
    <div className="tpt-tele">
      <TeleFeuille traits={v.mode === "choix" ? undefined : v.traits} etiquette={v.mode === "revelation" ? `${v.mot}, dessin de ${nom}` : `Le dessin de ${nom}`}>
        {(v.mode === "choix" || blanche) && (
          <div className="tpt-tele-attente">
            {artiste && <span aria-hidden="true"><PionJoueur joueur={artiste} taille={300} /></span>}
            <p>{nom} {v.mode === "choix" ? "choisit son mot" : "réfléchit"}</p>
          </div>
        )}
      </TeleFeuille>

      <div className="tpt-tele-colonne">
        <div className="tpt-tele-tete">
          <p>{v.titre}</p>
          {v.mode !== "revelation" && <Minuteur variante="chiffre" finA={v.finA} maintenant={maintenant} />}
        </div>
        {v.mode === "choix" && <p className="tpt-tele-consigne">Les autres, tenez-vous prêts{"\u00a0"}: le mot s’écrit au téléphone.</p>}
        {v.mode === "dessin" && artiste && <TeleQui joueur={artiste} phrase={`${nom} dessine`} detail={`Thème\u00a0: ${v.theme}`} />}
        {v.mode === "revelation" && <TeleVerdict v={v} joueur={joueur} nom={nom} />}
        {/* Même place pendant le dessin et la révélation : les lettres déjà plantées ne bougent pas. */}
        {cases && <TeleSillon key="sillon" cases={cases} largeur={COLONNE} hauteur={placeDuMot(v.joueurs.length)} revele={v.mode === "revelation"} />}
        <TeleJoueurs v={v} joueur={joueur} />
      </div>
      <p className="sr-only" role="status">{v.mode === "revelation" ? `Le mot était ${v.mot}.` : trouves.length > 0 ? `${pluriel(trouves.length, "joueur a trouvé", "joueurs ont trouvé")}.` : ""}</p>
    </div>
  );
}

function TeleQui({ joueur, phrase, detail }: { joueur: JoueurAffiche; phrase: string; detail: string }) {
  return (
    <div className="tpt-tele-qui">
      <span aria-hidden="true"><PionJoueur joueur={joueur} taille={104} /></span>
      <p><b>{phrase}</b><span>{detail}</span></p>
    </div>
  );
}

/** La révélation : le plus rapide d’abord. */
function TeleVerdict({ v, joueur, nom }: { v: Extract<VueJeu, { mode: "revelation" }>; joueur: TrouverJoueur; nom: string }) {
  const premier = v.joueurs.find((j) => j.trouve === 1);
  const affiche = joueur(premier?.joueurId ?? v.dessinateurId);
  const trouves = v.joueurs.filter((j) => j.trouve !== null).length;
  if (!affiche) return null;
  return (
    <div className="tpt-tele-verdict">
      <TeleQui
        joueur={affiche}
        phrase={premier ? `${affiche.pseudo} trouve en premier` : "Personne n’a trouvé"}
        detail={premier ? (trouves > 1 ? `${trouves}\u00a0bonnes réponses` : "Seule bonne réponse") : `Dessin\u00a0: ${nom}`}
      />
      {premier && FEUILLES.map(([x, y, tour], i) => <i key={i} className="tpt-feuillage" style={{ ["--x" as string]: `${x}px`, ["--y" as string]: `${y}px`, ["--tour" as string]: `${tour}deg`, animationDelay: `${(i * 53) % 190}ms` }} />)}
    </div>
  );
}

/** Où s’envole chaque feuille : distances et angles inégaux, réglés à la main. */
const FEUILLES = [[-34, -78, 150], [6, -96, 220], [38, -72, 80], [70, -104, -160], [104, -66, 120], [-36, 26, -110], [132, -88, 190], [60, 70, -80]] as const;

/** Pendant le dessin : les bulles de ceux qui cherchent, le rang de ceux qui ont trouvé. Au choix, les points ; à la fin, les gains. */
function TeleJoueurs({ v, joueur }: { v: VueJeu; joueur: TrouverJoueur }) {
  const lignes = v.joueurs.flatMap((j): LigneListe[] => {
    const affiche = joueur(j.joueurId);
    if (!affiche) return [];
    const auCrayon = j.joueurId === v.dessinateurId;
    if (v.mode === "choix") return [{ joueur: affiche, valeur: nombre(j.points) }];
    if (v.mode === "revelation") {
      const gain = v.gains.find((g) => g.joueurId === j.joueurId)?.gain ?? 0;
      return [{ joueur: affiche, statut: auCrayon ? "dessin" : j.trouve !== null ? rangOrdinal(j.trouve) : undefined, valeur: gain > 0 ? signe(gain) : "0", accent: gain > 0 ? "fait" : "aucun" }];
    }
    // Une ligne par joueur du début à la fin du dessin : le mot ne change pas de place à la révélation.
    if (auCrayon) return [{ joueur: affiche, valeur: <span className="tpt-tele-crayon">au crayon</span> }];
    if (j.trouve !== null) return [{ joueur: affiche, statut: "trouvé", valeur: rangOrdinal(j.trouve), accent: "fait" }];
    const essai = v.essais.findLast((e) => e.joueurId === j.joueurId);
    return [{ joueur: affiche, valeur: essai && <TeleBulle key={essai.id} mot={essai.mot} /> }];
  });
  const etiquette = v.mode === "choix" ? "Points" : v.mode === "revelation" ? "Points de ce dessin" : "Les joueurs";
  return <ListeJoueurs variante={lignes.length > SERREE ? "compacte" : "cartes"} etiquette={etiquette} lignes={lignes} />;
}

/** Une réponse fausse : une bulle au bout de la ligne de son auteur, qui s’efface toute seule. */
function TeleBulle({ mot }: { mot: string }) {
  return <span className="tpt-bulle"><span>{mot}</span></span>;
}

// ---------- Les résultats ----------

function TeleResultats({ v, joueur }: { v: Extract<VueTeleTrait, { etape: "resultats" }>; joueur: TrouverJoueur }) {
  const traits = v.meilleur?.traits;
  const reprise = useMemo(() => (traits ? { traits: lireTraits(traits), dureeMs: 7000 } : null), [traits]);
  const lignes = v.classement.flatMap((c) => {
    const j = joueur(c.joueurId);
    return j ? [{ joueur: j, valeur: nombre(c.points) }] : [];
  });
  if (!v.meilleur || !reprise) return <Classement variante="ecran" issue={v.issue} unite="pts" lignes={lignes} />;
  const artiste = joueur(v.meilleur.dessinateurId)?.pseudo;
  return (
    <Colonnes
      variante="classement"
      gauche={
        <div className="tpt-tele-meilleur">
          <p>Le dessin le mieux deviné</p>
          <TeleFeuille reprise={reprise} etiquette={`${v.meilleur.mot}, le dessin le mieux deviné`} />
          <p><b style={{ ["--taille" as string]: v.meilleur.mot.length > 14 ? "40px" : "56px" }}>{v.meilleur.mot}</b>{artiste && <span>Dessin{"\u00a0"}: {artiste}</span>}</p>
        </div>
      }
      droite={<Classement issue={v.issue} unite="pts" lignes={lignes} />}
    />
  );
}
