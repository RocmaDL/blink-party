// Blind test, la télé : la catégorie en grand, la pochette cachée, les indices, qui a trouvé quoi. Jamais la réponse avant la fin.

import { useEffect, useState } from "react";
import type { ExtraitBlindTest, IndiceBlindTest, PasBlindTest, TrouveBlindTest, VueTeleBlindTest } from "@blink/shared";
import { BandeauTour, BlocTitre, CadreMedia, Classement, Colonnes, Icone, ListeJoueurs, Message, Minuteur } from "../../composants";
import { nombre, pluriel } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import { jouerSon } from "../../lib/sons";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { arreterTout, precharger, useLecteurExtrait, type EtatLecture } from "./lecteur";
import { nomCategorie, nomExtrait, resumeTrouve } from "./textes";
import "./tele-blind-test.css";

/** La musique ne part pas : au-delà de ce délai après l’heure prévue, la télé montre tous les indices. */
const LENT_MS = 4000;
/** Côté de la pochette, cachée puis dévoilée à la même place. */
const POCHETTE = 380;
/** Sans son, un message s’ajoute dessous : la pochette lui laisse la place, le temps restant doit tenir dans l’écran. */
const POCHETTE_SILENCE = 280;

/** Hauteur de chaque barre au repos, en % : une silhouette de musique, pas des plots alignés. */
const REPOS = [34, 58, 82, 52, 94, 66, 40];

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
  if (lecture === "muet") return "Le son de la télé est coupé. Devine avec les indices.";
  return "L’extrait ne se lance pas. Devine avec les indices.";
}

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleBlindTest>(vue, ["intro", "annonce", "ecoute", "revelation", "classement", "resultats"]);
  // L’extrait en cours reste en mémoire pendant la révélation : la musique continue jusqu’à l’annonce suivante.
  // Mise à jour pendant le rendu (motif React « état dérivé d’une prop »), sans effet.
  const [extrait, setExtrait] = useState<ExtraitBlindTest | null>(null);
  const voulu = v?.etape === "ecoute" ? v.extrait : v?.etape === "revelation" ? extrait : null;
  if (voulu?.url !== extrait?.url || voulu?.debutA !== extrait?.debutA) setExtrait(voulu);
  const lecture = useLecteurExtrait(extrait, maintenant);
  const patience = useCompteARebours(v?.etape === "ecoute" ? v.extrait.debutA + LENT_MS : null, maintenant);
  const silence = lecture === "attente" ? patience === 0 : lecture !== "lecture";

  const prochain = v && "prochainExtrait" in v ? v.prochainExtrait : null;
  useEffect(() => precharger(prochain), [prochain]);
  useEffect(() => arreterTout, []);
  // Les deux secondes entre deux extraits : un souffle et un accord, sinon la télé paraît en panne de son.
  const annonce = v?.etape === "annonce" ? v.finA : null;
  useEffect(() => {
    if (annonce !== null) jouerSon("annonce_tour");
  }, [annonce]);

  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="bt-intro">
        <Egaliseur actif={false} />
        <BlocTitre centre titre={v ? pluriel(v.manches, "extrait", "extraits") : "Blind test"} sousTitre={v && `${v.categories.slice(0, 3).join(", ")}…`} />
      </div>
    );
  }

  if (v.etape === "classement") {
    return (
      <Classement
        variante="ecran"
        etiquette="Classement provisoire"
        surtitre={`Après ${pluriel(v.joues, "extrait", "extraits")}`}
        unite="pts"
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, valeur: nombre(c.score) }] : [];
        })}
        note={`Encore ${pluriel(v.manches - v.joues, "extrait", "extraits")}`}
      />
    );
  }

  if (v.etape === "resultats") {
    return (
      <Classement
        variante="ecran"
        surtitre={v.faitsMarquants[0] ?? pluriel(v.manches, "extrait joué", "extraits joués")}
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, detail: `${pluriel(c.titres, "titre", "titres")}, ${pluriel(c.artistes, "artiste", "artistes")}`, valeur: nombre(c.score) }] : [];
        })}
      />
    );
  }

  if (v.etape === "annonce") {
    return (
      <div className="bt-ecran">
        <BandeauTour variante="attente" consigne={nomExtrait(v)} />
        <BlocTitre centre variante="chiffre" surtitre={v.categorie.precision} titre={v.categorie.nom} sousTitre={v.categorie.demande} />
      </div>
    );
  }

  const { ecran } = v.categorie;
  if (v.etape === "ecoute") {
    return (
      <div className="bt-ecran">
        {/* Sans consigne : à huit joueurs, elle couperait le titre. L’annonce l’a dite, et chaque téléphone la garde. */}
        <BandeauTour variante="tous" repondu={v.complets} attendus={v.attendus} />
        <Colonnes
          variante="large"
          gauche={
            <div className="bt-ecoute">
              {v.pas.length > 0 ? <Etapes pas={v.pas} titre={nomCategorie(v.categorie)} /> : <BlocTitre surtitre={nomExtrait(v)} titre={v.categorie.nom} sousTitre={v.categorie.precision} />}
              <div className="bt-devinette">
                <div className="bt-pochette" style={{ width: silence ? POCHETTE_SILENCE : POCHETTE, height: silence ? POCHETTE_SILENCE : POCHETTE }}>
                  <Egaliseur actif={lecture === "lecture"} />
                </div>
                <Indices indices={silence ? v.secours : v.indices} total={v.indicesTotal} />
              </div>
              {silence && <div data-repli><Message variante="erreur">{raisonSilence(lecture)}</Message></div>}
              <Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
            </div>
          }
          droite={
            <ListeJoueurs
              chargee
              etiquette="Qui a trouvé"
              lignes={v.joueurs.flatMap(({ joueurId, trouve }) => {
                const j = joueur(joueurId);
                return j ? [{ joueur: j, valeur: <Moities trouve={trouve} ecran={ecran} />, accent: accentDe(trouve, ecran) }] : [];
              })}
            />
          }
        />
      </div>
    );
  }

  const { oeuvre, titre, artiste, annee, pochette } = v.morceau;
  return (
    <div className="bt-ecran">
      <BandeauTour variante="attente" consigne="La réponse" />
      <Colonnes
        variante="large"
        gauche={
          <BlocTitre
            variante="reponse"
            surtitre={v.entrainement ? nomCategorie(v.categorie) : `${v.categorie.nom}, ${nomExtrait(v).toLowerCase()}`}
            media={<div className="bt-devoile"><CadreMedia src={pochette} taille={POCHETTE} repli="Pochette indisponible" /></div>}
            titre={oeuvre ?? titre}
            sousTitre={oeuvre ? `«\u00a0${titre}\u00a0», ${artiste}` : `${artiste}, ${annee}`}
          />
        }
        droite={
          <ListeJoueurs
            chargee
            etiquette="Points de l’extrait"
            lignes={v.pointsManche.flatMap(({ joueurId, points, trouve }) => {
              const j = joueur(joueurId);
              return j ? [{ joueur: j, statut: resumeTrouve(trouve, ecran), valeur: points > 0 ? `+${nombre(points)}` : undefined, accent: accentDe(trouve, ecran) }] : [];
            })}
          />
        }
      />
    </div>
  );
}

const accentDe = (t: TrouveBlindTest, ecran: boolean) => (t.principal && (t.second || ecran) ? "fait" : t.principal || t.second ? "partiel" : "aucun");

/** Les deux moitiés d’un joueur, cochées au fur et à mesure, sans montrer ce qu’il a écrit. Les deux trouvées n’en font plus qu’une : le pseudo garde sa place. */
function Moities({ trouve, ecran }: { trouve: TrouveBlindTest; ecran: boolean }) {
  const une = (nom: string, fait: boolean) => (
    <span className={`bt-moitie${fait ? " bt-moitie--faite" : ""}`}>
      {fait && <Icone nom="coche" />}
      {nom}
      <span className="sr-only">{fait ? " trouvé" : " pas encore"}</span>
    </span>
  );
  if (trouve.principal && trouve.second) return <span className="bt-moities">{une("Tout", true)}</span>;
  return <span className="bt-moities">{une(ecran ? "Nom" : "Titre", trouve.principal)}{une(ecran ? "Bonus" : "Artiste", trouve.second)}</span>;
}

/** Les indices déjà donnés. La place des suivants est gardée : rien ne saute quand ils arrivent. */
function Indices({ indices, total }: { indices: IndiceBlindTest[]; total: number }) {
  return (
    <dl className="bt-indices" aria-label="Indices">
      {Array.from({ length: Math.max(total, indices.length) }, (_, i) => {
        const indice = indices[i];
        return (
          <div key={i} className={indice ? "bt-indices__un" : "bt-indices__un bt-indices__un--attendu"}>
            <dt>{indice ? indice.etiquette : `Indice\u00a0${i + 1}`}</dt>
            <dd>{indice ? indice.texte : "bientôt"}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** L’entraînement : la règle, une étape à la fois. */
function Etapes({ pas, titre }: { pas: PasBlindTest[]; titre: string }) {
  return (
    <div className="bt-pas">
      <p>{titre}</p>
      <ol>
        {pas.map((p) => (
          <li key={p.texte} data-fait={p.fait || undefined}>
            {p.texte}
            {p.fait && <Icone nom="coche" />}
          </li>
        ))}
      </ol>
    </div>
  );
}
