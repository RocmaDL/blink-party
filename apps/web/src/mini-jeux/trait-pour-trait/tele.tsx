"use client";

// « Trait pour trait » à la télé : en haut, qui dessine ; la feuille en grand à gauche ; à droite, le mot qui se plante, qui a trouvé.
// Texte de 36 px au moins ; mouvement en transform et opacity seulement (voir DESIGN.md).

import { useMemo } from "react";
import type { VueTeleTrait } from "@blink/shared";
import { BandeauTour, Classement, Colonnes, ListeJoueurs, Minuteur, PionJoueur, type JoueurAffiche, type LigneListe } from "../../composants";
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
const COLONNE = 856;
/** Au-delà de quatre joueurs, la liste passe en lignes serrées. */
const SERREE = 4;
/** Ce qui reste au mot dans les 828 px : sans le haut (60), les écarts (32) et la liste. */
const placeDuMot = (n: number) => 736 - (n > SERREE ? 60 * n : 126 * n - 10);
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
  return <TeleScene key={`${v.essai}-${v.tour}`} v={v} joueur={joueur} maintenant={maintenant} />;
}

// ---------- Un dessin, du choix du mot à la révélation ----------

function TeleScene({ v, joueur, maintenant }: { v: VueJeu; joueur: TrouverJoueur; maintenant: () => number }) {
  const artiste = joueur(v.dessinateurId);
  const nom = artiste?.pseudo ?? "Un joueur";
  const trouves = v.joueurs.filter((j) => j.trouve !== null);
  useSonScene(trouves.length, v.mode === "revelation");
  useSonFin(v.mode === "dessin" ? v.finA : null, maintenant);
  const cases = useMemo(() => (v.mode === "revelation" ? casesDuMot(v.mot) : v.mode === "dessin" ? v.cases : null), [v]);
  const annonce = v.mode === "choix" ? `${nom} choisit un mot` : v.mode === "passe" ? `${nom} passe son tour` : v.mode === "dessin" && v.traits.length === 0 ? `${nom} réfléchit` : null;

  return (
    <div className="tpt-tele">
      <TeleBandeau v={v} joueur={joueur} artiste={artiste} nom={nom} />
      <div className="tpt-tele-scene">
        <TeleFeuille traits={"traits" in v ? v.traits : undefined} etiquette={v.mode === "revelation" ? `${v.mot}, dessin de ${nom}` : `Le dessin de ${nom}`}>
          {annonce && (
            <div className="tpt-tele-attente">
              {artiste && <span aria-hidden="true"><PionJoueur joueur={artiste} taille={300} /></span>}
              <p>{annonce}</p>
            </div>
          )}
        </TeleFeuille>

        <div className="tpt-tele-colonne">
          <div className="tpt-tele-tete">
            <p>{v.titre}</p>
            {(v.mode === "choix" || v.mode === "dessin") && <Minuteur key={v.mode} discret variante="chiffre" finA={v.finA} maintenant={maintenant} />}
          </div>
          {v.mode === "choix" && v.essai && <p className="tpt-tele-consigne">Un seul dessin pour essayer. Il ne rapporte rien.</p>}
          {/* Même place pendant le dessin et la révélation : les lettres déjà plantées ne bougent pas. */}
          {cases && <TeleSillon key="sillon" cases={cases} largeur={COLONNE} hauteur={placeDuMot(v.joueurs.length)} revele={v.mode === "revelation"} />}
          <TeleJoueurs v={v} joueur={joueur} />
        </div>
      </div>
      <p className="sr-only" role="status">{v.mode === "revelation" ? `Le mot était ${v.mot}.` : trouves.length > 0 ? `${pluriel(trouves.length, "joueur a trouvé", "joueurs ont trouvé")}.` : ""}</p>
    </div>
  );
}

/** Qui a le crayon, et ce que font les autres. À la révélation : qui a trouvé le premier. */
function TeleBandeau({ v, joueur, artiste, nom }: { v: VueJeu; joueur: TrouverJoueur; artiste: JoueurAffiche | undefined; nom: string }) {
  if (v.mode === "passe") return <BandeauTour variante="attente" consigne="Le crayon change de main" />;
  if (v.mode === "revelation") {
    const premier = joueur(v.joueurs.find((j) => j.trouve === 1)?.joueurId ?? "");
    return <BandeauTour variante="attente" consigne={premier ? `${premier.pseudo} trouve en premier` : "Personne n’a trouvé"} />;
  }
  return <BandeauTour joueur={artiste} consigne={v.mode === "choix" ? "Les autres, prenez vos téléphones" : `${nom} dessine, écrivez le mot`} />;
}

/** Pendant le dessin : les bulles de ceux qui cherchent, le rang de ceux qui ont trouvé. Entre deux dessins, les points ; à la fin, les gains. */
function TeleJoueurs({ v, joueur }: { v: VueJeu; joueur: TrouverJoueur }) {
  const lignes = v.joueurs.flatMap((j): LigneListe[] => {
    const affiche = joueur(j.joueurId);
    if (!affiche) return [];
    const auCrayon = j.joueurId === v.dessinateurId;
    if (v.mode === "choix" || v.mode === "passe") return [{ joueur: affiche, valeur: nombre(j.points) }];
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
  const etiquette = v.mode === "choix" || v.mode === "passe" ? "Points" : v.mode === "revelation" ? "Points de ce dessin" : "Les joueurs";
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
