// Grand quiz, la télé : la catégorie, puis la question et ses quatre réponses avec le temps qui file, puis la bonne réponse et
// les points de chacun ; à la fin, le classement et le tableau question par question. Jamais la réponse avant la révélation.

import type { ChoixQuiz, IndexChoixQuiz, JoueurPublic, SupportQuiz, VueTeleGrandQuiz } from "@blink/shared";
import { BandeauTour, BlocTitre, CadreMedia, Classement, Colonnes, Icone, Ligne, ListeJoueurs, Minuteur, PionJoueur } from "../../composants";
import { nombre } from "../../lib/format";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { CartePays } from "./carte-pays";
import { drapeau, enMots, LETTRES, nomQuestion } from "./textes";
import "./grand-quiz.css";

const NIVEAUX = { facile: "Facile", moyen: "Moyen", difficile: "Difficile" } as const;

type Revelation = Extract<VueTeleGrandQuiz, { etape: "revelation" }>;
type Resultats = Extract<VueTeleGrandQuiz, { etape: "resultats" }>;

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleGrandQuiz>(vue, ["intro", "annonce", "question", "revelation", "resultats"]);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="gq-ecran">
        <BandeauTour variante="attente" consigne="Bientôt la première question" />
        <BlocTitre centre variante="chiffre" titre="Dix questions" sousTitre="Quatre réponses, une seule juste. Le plus rapide marque le plus." />
      </div>
    );
  }

  if (v.etape === "annonce") {
    return (
      <div className="gq-ecran">
        <BandeauTour variante="attente" consigne="Prends ton téléphone" />
        <BlocTitre centre variante="chiffre" surtitre={nomQuestion(v)} titre={v.categorie} sousTitre={NIVEAUX[v.niveau]} />
      </div>
    );
  }

  if (v.etape === "revelation") return <TeleRevelation v={v} joueur={joueur} />;
  if (v.etape === "resultats") return <TeleResultats v={v} joueur={joueur} />;

  const media = v.support.forme === "drapeau" || v.support.forme === "carte";
  const drapeaux = v.choix.every((c) => "drapeau" in c);
  return (
    <div className="gq-ecran gq-ecran--pied">
      {/* Les attendus de la vue, jamais etat.joueurs : un joueur arrivé pendant le jeu n’est pas attendu. */}
      <BandeauTour variante="tous" repondu={v.repondus.length} attendus={v.repondus.length + v.attendus.length} consigne="Réponds sur ton téléphone" />
      <div className={media ? "gq-question gq-question--media" : "gq-question"}>
        <TeleSupport support={v.support} />
        <div className="gq-cote">
          <BlocTitre surtitre={`${nomQuestion(v)}, ${v.categorie}`} titre={v.enonce} />
          {drapeaux ? <TeleDrapeaux choix={v.choix} /> : <TeleReponses choix={v.choix} une={media} />}
        </div>
      </div>
      <div className="gq-pied">
        <ListeJoueurs
          variante="rangee"
          etiquette="Réponses"
          lignes={[...v.repondus, ...v.attendus].flatMap((id) => {
            const j = joueur(id);
            const fait = v.repondus.includes(id);
            return j ? [{ joueur: j, statut: fait ? "a répondu" : "réfléchit", accent: fait ? ("fait" as const) : ("aucun" as const) }] : [];
          })}
        />
        <div className="gq-temps">
          <Minuteur finA={v.fermeA} dureeMs={v.fermeA - v.ouverteA} maintenant={maintenant} />
        </div>
      </div>
    </div>
  );
}

/** Le drapeau ou la carte de la question. Rien pour une question en mots ou un calcul : l’énoncé suffit. */
function TeleSupport({ support }: { support: SupportQuiz }) {
  if (support.forme === "drapeau") return <div className="gq-support"><CadreMedia variante="libre"><TeleDrapeau iso2={support.iso2} alt="Le drapeau à reconnaître" /></CadreMedia></div>;
  if (support.forme === "carte") return <div className="gq-support"><CadreMedia variante="libre"><CartePays numerique={support.numerique} /></CadreMedia></div>;
  return null;
}

function TeleDrapeau({ iso2, alt }: { iso2: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- drapeau SVG local, à sa taille : rien à optimiser.
  return <img className="gq-drapeau" src={drapeau(iso2)} alt={alt} />;
}

/** Les quatre réponses en mots, avec leur lettre : la même que sur les téléphones. */
function TeleReponses({ choix, une }: { choix: readonly ChoixQuiz[]; une: boolean }) {
  return (
    <div className={une ? "gq-choix gq-choix--une" : "gq-choix"}>
      {choix.map((c, i) => (
        <Ligne key={i} debut={<span className="gq-lettre" aria-hidden="true">{LETTRES[i]}</span>} titre={enMots(c, i)} />
      ))}
    </div>
  );
}

/** Quatre drapeaux côte à côte, chacun avec sa lettre. */
function TeleDrapeaux({ choix }: { choix: readonly ChoixQuiz[] }) {
  return (
    <div className="gq-drapeaux">
      {choix.map((c, i) => (
        <CadreMedia key={i} variante="libre" legende={<span className="gq-legende">{LETTRES[i]}</span>}>
          {"drapeau" in c && <TeleDrapeau iso2={c.drapeau} alt={`Drapeau\u00a0${LETTRES[i]}`} />}
        </CadreMedia>
      ))}
    </div>
  );
}

type Trouver = (id: string) => JoueurPublic | undefined;

function TeleRevelation({ v, joueur }: { v: Revelation; joueur: Trouver }) {
  const bonne = v.choix[v.bonne];
  const media = v.support.forme === "drapeau" || v.support.forme === "carte" ? <TeleSupport support={v.support} /> : bonne && "drapeau" in bonne ? <div className="gq-support"><CadreMedia variante="libre"><TeleDrapeau iso2={bonne.drapeau} alt="Le bon drapeau" /></CadreMedia></div> : undefined;
  return (
    <div className="gq-ecran">
      <BandeauTour variante="attente" consigne="La bonne réponse" />
      <Colonnes
        variante="large"
        gauche={
          <div className="gq-revele">
            <BlocTitre variante="reponse" surtitre={`${nomQuestion(v)}, ${v.categorie}`} media={media} titre={bonne ? <TeleBonne choix={bonne} i={v.bonne} /> : LETTRES[v.bonne]} sousTitre={v.enonce} />
          </div>
        }
        droite={
          <ListeJoueurs
            variante="compacte"
            etiquette="Points de la question"
            lignes={v.totaux.flatMap(({ joueurId }) => {
              const j = joueur(joueurId);
              const g = v.gains.find((x) => x.joueurId === joueurId);
              if (!j || !g) return [];
              const statut = g.juste ? (v.plusRapide === joueurId ? "le plus rapide" : "juste") : g.ms === null ? "sans réponse" : "raté";
              return [{ joueur: j, statut, valeur: g.points > 0 ? `+${nombre(g.points)}` : undefined, accent: g.juste ? ("fait" as const) : ("aucun" as const) }];
            })}
          />
        }
      />
    </div>
  );
}

function TeleBonne({ choix, i }: { choix: ChoixQuiz; i: IndexChoixQuiz }) {
  return (
    <span className="gq-bonne">
      <Icone nom="coche" etiquette="Bonne réponse" />
      {enMots(choix, i)}
    </span>
  );
}

/** Le classement, et à côté les points de chacun question par question (une colonne par joueur, dans l’ordre du classement). */
function TeleResultats({ v, joueur }: { v: Resultats; joueur: Trouver }) {
  const colonnes = v.tableau.flatMap((t) => {
    const j = joueur(t.joueurId);
    return j ? [{ joueur: j, points: t.points }] : [];
  });
  const questions = Math.max(0, ...colonnes.map((c) => c.points.length));
  return (
    <div className="gq-ecran">
      <BandeauTour variante="attente" consigne="Résultats du Grand quiz" />
      <Colonnes
        variante="classement"
        gauche={
          <table className="gq-tableau" aria-label="Points question par question">
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Question</span></th>
                {colonnes.map((c) => <th key={c.joueur.id} scope="col"><PionJoueur joueur={c.joueur} taille={48} /></th>)}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: questions }, (_, q) => (
                <tr key={q}>
                  <th scope="row">{q + 1}</th>
                  {colonnes.map((c) => {
                    const p = c.points[q] ?? 0;
                    return <td key={c.joueur.id} className={p > 0 ? undefined : "gq-zero"}>{nombre(p)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        }
        droite={
          <Classement
            variante="ecran"
            issue={v.issue}
            unite="pts"
            lignes={v.classement.flatMap((c) => {
              const j = joueur(c.joueurId);
              // Sans détail : à huit, un pseudo de douze lettres doit tenir en entier ; le tableau dit déjà qui a trouvé quoi.
              return j ? [{ joueur: j, valeur: nombre(c.points) }] : [];
            })}
          />
        }
      />
    </div>
  );
}
