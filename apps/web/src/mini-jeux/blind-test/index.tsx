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
  type SerieBlindTest,
  type TourBlindTest,
  type TrouveBlindTest,
  type VueTeleBlindTest,
  type VueTelephoneBlindTest,
} from "@blink/shared";
import { BlocTitre, Bouton, CadreMedia, Champ, Classement, Colonnes, EcranCentre, Gabarit, Icone, ListeJoueurs, Message, Minuteur } from "../../composants";
import { nombre, pluriel } from "../../lib/format";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { useCompteARebours } from "../../lib/horloge";
import { arreterTout, precharger, useLecteurExtrait, type EtatLecture } from "./lecteur";
import "./tele-blind-test.css";
import "./telephone-blind-test.css";

const POINTS: Record<SerieBlindTest, string> = { premiere: "", double: ", points doubles", finale: ", points triples" };
/** « Extrait 9, points doubles ». Le nombre d’extraits dépend de la vitesse des joueurs : on ne l’annonce pas. */
const nomExtrait = (v: TourBlindTest) => `${v.mode === "finale" ? "Dernier extrait" : `Extrait\u00a0${v.manche}`}${POINTS[v.mode]}`;
/** Ce qui vient après un classement provisoire. */
const annonce = (v: { mode: SerieBlindTest; catalogue: string }) =>
  v.mode === "finale" ? "Un dernier extrait, points triples." : `Seconde série\u00a0: ${v.catalogue}. Moins de temps, points doubles.`;

/** Ce qu’un joueur a trouvé, en mots (la couleur ne porte jamais seule l’information). */
function libelleTrouve(trouve: TrouveBlindTest, enCours: boolean): string {
  if (trouve === null) return enCours ? "cherche" : "raté";
  // À la révélation, les points suivent : un seul mot laisse la place au plus long pseudo.
  return enCours ? `${trouve} trouvé` : trouve;
}

/** La musique ne part pas : au-delà de ce délai après l’heure prévue, la télé montre l’indice. */
const LENT_MS = 4000;

// ---------- Égaliseur : barres qui montent et descendent, immobiles sans son ----------

/** Hauteur de chaque barre au repos, en % : une silhouette de musique, pas neuf plots alignés. */
const REPOS = [34, 58, 82, 52, 94, 66, 40, 74, 46];

function Egaliseur({ actif }: { actif: boolean }) {
  return (
    <div className={`bt-egaliseur${actif ? " bt-egaliseur--actif" : ""}`} aria-hidden="true">
      {REPOS.map((h, i) => (
        <i key={i} style={{ transform: `translateY(${100 - h}%)`, animationDelay: `-${(i * 137) % 600}ms`, animationDuration: `${520 + ((i * 89) % 380)}ms` }} />
      ))}
    </div>
  );
}

/** Pourquoi on n’entend rien, et quoi faire. */
function raisonSilence(lecture: EtatLecture): string {
  if (lecture === "bloque") return "Touche l’écran de la télé pour lancer le son.";
  if (lecture === "muet") return "Le son de la télé est coupé. Devine avec ces lettres.";
  return "L’extrait ne se lance pas. Devine avec ces lettres.";
}

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleBlindTest>(vue, ["intro", "ecoute", "revelation", "classement", "resultats"]);
  // L’extrait en cours reste en mémoire pendant la révélation : la musique continue jusqu’au suivant, ou au classement.
  // Mise à jour pendant le rendu (motif React « état dérivé d’une prop »), sans effet.
  const [extrait, setExtrait] = useState<ExtraitBlindTest | null>(null);
  const voulu = v?.etape === "resultats" || v?.etape === "classement" ? null : v?.etape === "ecoute" ? v.extrait : extrait;
  if (voulu?.url !== extrait?.url || voulu?.debutA !== extrait?.debutA) setExtrait(voulu);
  const lecture = useLecteurExtrait(extrait, maintenant);
  const patience = useCompteARebours(v?.etape === "ecoute" ? v.extrait.debutA + LENT_MS : null, maintenant);
  const silence = lecture === "attente" ? patience === 0 : lecture !== "lecture";
  const avantIndice = useCompteARebours(v?.etape === "ecoute" ? v.indiceA : null, maintenant);

  const prochain = v && "prochainExtrait" in v ? v.prochainExtrait : null;
  useEffect(() => precharger(prochain), [prochain]);
  useEffect(() => arreterTout, []);

  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="bt-intro">
        <Egaliseur actif={false} />
        <BlocTitre centre titre={v?.catalogues[0] ?? "Blind test"} sousTitre={v?.catalogues[1] && `Puis ${v.catalogues[1]}, points doubles`} />
      </div>
    );
  }

  if (v.etape === "classement") {
    return (
      <Classement
        variante="ecran"
        etiquette="Classement provisoire"
        surtitre={v.mode === "finale" ? "Avant le dernier extrait" : "À la fin de la première série"}
        unite="pts"
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, valeur: nombre(c.score) }] : [];
        })}
        note={annonce(v)}
      />
    );
  }

  if (v.etape === "resultats") {
    return (
      <Classement
        variante="ecran"
        surtitre={pluriel(v.manches, "extrait joué", "extraits joués")}
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, detail: `${pluriel(c.titres, "titre", "titres")}, ${pluriel(c.artistes, "artiste", "artistes")}`, valeur: nombre(c.score) }] : [];
        })}
      />
    );
  }

  const enEcoute = v.etape === "ecoute";
  const surtitre = nomExtrait(v);
  const indice = avantIndice === 0;
  const lignes = enEcoute ? v.joueurs.map((j) => ({ ...j, points: 0 })) : v.pointsManche;
  return (
    <Colonnes
      gauche={
        enEcoute ? (
          <div className="bt-ecoute">
            <BlocTitre surtitre={surtitre} titre={"Quel est ce titre\u00a0?"} sousTitre="Tape-le sur ton téléphone." />
            {silence || indice ? (
              <div className="bt-indice" data-repli={silence || undefined} role="status">
                <p className="bt-indice__titre" aria-label="Titre, lettres cachées">{v.indice.titre}</p>
                <p className="bt-indice__artiste" aria-label="Artiste, lettres cachées">{v.indice.artiste}</p>
                {silence ? <Message variante="erreur">{raisonSilence(lecture)}</Message> : <Message>Un indice{"\u00a0"}: la première lettre de chaque mot.</Message>}
              </div>
            ) : (
              <Egaliseur actif={lecture === "lecture"} />
            )}
            <Minuteur finA={v.finA} dureeMs={v.ecouteMs} maintenant={maintenant} />
          </div>
        ) : (
          <BlocTitre variante="reponse" surtitre={surtitre} media={<CadreMedia src={v.morceau.pochette} taille={440} repli="Pochette indisponible" />} titre={v.morceau.titre} sousTitre={v.morceau.artiste} />
        )
      }
      droite={
        <ListeJoueurs
          etiquette={enEcoute ? "Qui a trouvé" : "Points de l’extrait"}
          lignes={lignes.flatMap((l) => {
            const j = joueur(l.joueurId);
            if (!j) return [];
            return [{ joueur: j, statut: libelleTrouve(l.trouve, enEcoute), valeur: l.points > 0 ? `+${nombre(l.points)}` : undefined, accent: l.trouve === "titre" ? "fait" : l.trouve === "artiste" ? "partiel" : "aucun" }];
          })}
        />
      }
    />
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneBlindTest>(vue, ["intro", "saisie", "revelation", "classement", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Blind test" note="Monte le son de la télé">
        {v?.etape === "intro" && <p><b>{v.catalogues.join(", puis ")}</b></p>}
        <p>{v?.etape === "intro" ? v.regle : "Tape le titre de la chanson qui passe à la télé, le plus vite possible."}</p>
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre
        surtitre="Ton rang"
        geant={v.rang}
        note={v.issue.gagnant ? `${pluriel(v.titres, "titre", "titres")} et ${pluriel(v.artistes, "artiste", "artistes")} sur ${pluriel(v.manches, "extrait", "extraits")}` : v.issue.departage}
      >
        <b>{nombre(v.score)}</b> {v.score > 1 ? "points" : "point"}
      </EcranCentre>
    );
  }

  if (v.etape === "classement") {
    return (
      <EcranCentre surtitre="Ton rang pour l’instant" geant={v.rang} note={annonce(v)}>
        <b>{nombre(v.score)}</b> {v.score > 1 ? "points" : "point"}
      </EcranCentre>
    );
  }

  if (v.etape === "revelation") {
    return (
      <EcranCentre surtitre={nomExtrait(v)} geant={v.trouve ? `+${nombre(v.points)}` : "Raté"} ton={v.trouve ? "neutre" : "perte"} note={`Total\u00a0: ${nombre(v.score)}`}>
        {v.trouve && <p>{v.trouve === "titre" ? "Titre trouvé" : "Artiste trouvé, moitié des points"}</p>}
        <p><b>{v.titre}</b></p>
        <p>{v.artiste}</p>
      </EcranCentre>
    );
  }

  return <TelephoneSaisie key={v.manche} v={v} maintenant={maintenant} envoyer={envoyer} />;
}

type VueSaisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;

/** Retour du serveur sur le dernier essai. */
function messageEssai(v: VueSaisie): { variante: "succes" | "info" | "erreur"; texte: string } | null {
  if (v.trouve === "titre") return { variante: "succes", texte: `Titre trouvé\u00a0! +${nombre(v.points)}` };
  if (v.dernier?.verdict === "artiste" || (v.trouve === "artiste" && v.dernier?.verdict !== "rate")) {
    return { variante: "info", texte: `C’est l’artiste\u00a0: +${nombre(v.points)}, la moitié. Et le titre\u00a0?` };
  }
  if (v.dernier?.verdict === "rate") {
    return { variante: "erreur", texte: `«\u00a0${v.dernier.texte}\u00a0»\u00a0: non, essaie encore.${v.trouve === "artiste" ? ` (artiste déjà trouvé\u00a0: +${nombre(v.points)})` : ""}` };
  }
  return null;
}

function TelephoneSaisie({ v, maintenant, envoyer }: { v: VueSaisie } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  const [texte, setTexte] = useState("");
  const fini = v.trouve === "titre";
  const valide = texte.trim().length > 0 && !fini;
  const retour = messageEssai(v);

  const valider = () => {
    if (!valide) return;
    const message: MessageBlindTest = { manche: v.manche, texte: texte.trim() };
    envoyer(message);
    setTexte("");
  };

  return (
    <Gabarit
      variante="clavier"
      consigne={<><b>Quel est ce titre{"\u00a0"}?</b> {nomExtrait(v)}</>}
      minuteur={<Minuteur finA={v.finA} dureeMs={v.ecouteMs} maintenant={maintenant} />}
      bas={<p>{fini ? "Regarde la télé" : v.essais ? `${pluriel(v.essais, "essai", "essais")} pour cet extrait` : "Aucune pénalité pour une erreur"}</p>}
    >
      {fini ? (
        <EcranCentre variante="envoye" geant={`+${nombre(v.points)}`} />
      ) : (
        <>
        {/* Le même indice qu’à la télé, à la même heure : on tape sans relever la tête. */}
        {v.indice && <p className="bt-tel-indice" role="status"><b>{v.indice.titre}</b> <span>{v.indice.artiste}</span></p>}
        <Champ
          etiquette="Titre (ou artiste, pour la moitié)"
          valeur={texte}
          surChange={setTexte}
          surValide={valider}
          maxLength={BLIND_TEST_TEXTE_MAX}
          autoCapitalize="off"
          placeholder="Tape ta réponse"
          action={<Bouton taille="carre" aria-label="Envoyer" disabled={!valide} onClick={valider}><Icone nom="droite" /></Bouton>}
        />
        </>
      )}
      {retour && <Message key={`${v.essais}-${retour.texte}`} variante={retour.variante}>{retour.texte}</Message>}
    </Gabarit>
  );
}

export const blindTest: ModuleMiniJeu = { Tele, Telephone };
