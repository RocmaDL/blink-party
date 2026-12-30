// Grand quiz, le téléphone : les quatre réponses à toucher, en mots ou en drapeaux, avec le temps qui file. Une seule touche :
// la réponse part tout de suite et ne change plus. Puis juste ou raté, et les points.

import { useState } from "react";
import { type IndexChoixQuiz, type MessageGrandQuiz, type VueTelephoneGrandQuiz } from "@blink/shared";
import { BandeauTour, Choix, EcranCentre, Gabarit, Minuteur } from "../../composants";
import { nombre, rangOrdinal } from "../../lib/format";
import { useApresLaTele } from "../apres-la-tele";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { drapeau, LETTRES, nomQuestion, points } from "./textes";
import "./grand-quiz.css";

type Question = Extract<VueTelephoneGrandQuiz, { etape: "question" }>;
type Revelation = Extract<VueTelephoneGrandQuiz, { etape: "revelation" }>;

export function Telephone({ vue, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneGrandQuiz>(vue, ["intro", "attente", "question", "revelation", "resultats"]);
  if (v?.etape === "question") return <TelephoneQuestion key={v.numero} v={v} maintenant={maintenant} envoyer={envoyer} />;
  return (
    <>
      <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
      {!v || v.etape === "intro" ? (
        <EcranCentre variante="intro" titre="Grand quiz">
          <span className="sr-only">{v?.regle ?? "Quatre réponses, une seule juste."}</span>
        </EcranCentre>
      ) : v.etape === "attente" ? (
        <EcranCentre variante="intro" titre={v.categorie} note={nomQuestion(v)} />
      ) : v.etape === "revelation" ? (
        <TelephoneRevelation v={v} />
      ) : (
        <EcranCentre variante={v.rang === 1 ? "envoye" : "resultat"} regard={v.rang === 1 ? "clin" : "haut"} surtitre={<span className="sr-only">Ton rang</span>} geant={rangOrdinal(v.rang)} note={v.issue.gagnant ? null : v.issue.departage}>
          <b>{points(v.cumul)}</b>
        </EcranCentre>
      )}
    </>
  );
}

/** La bonne réponse s’ouvre d’abord à la télé : le téléphone retient son souffle. */
function TelephoneRevelation({ v }: { v: Revelation }) {
  const montre = useApresLaTele(900);
  if (!montre) return <EcranCentre geant="…" />;
  return (
    <EcranCentre
      key="montre"
      variante={v.juste ? "envoye" : "resultat"}
      surtitre={<span className="sr-only">{v.juste ? "Bonne réponse" : v.maReponse === null ? "Pas de réponse" : "Mauvaise réponse"}</span>}
      geant={v.points > 0 ? `+${nombre(v.points)}` : v.juste ? "Juste\u00a0!" : "Raté"}
      ton={v.juste ? "neutre" : "perte"}
      regard={v.juste ? "clin" : "decu"}
      note={points(v.cumul)}
    >
      {!v.juste && <>C’était <b>{LETTRES[v.bonne]}</b></>}
    </EcranCentre>
  );
}

function TelephoneQuestion({ v, maintenant, envoyer }: { v: Question } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  // La touche se verrouille tout de suite, sans attendre la vue suivante du serveur.
  const [touche, setTouche] = useState<IndexChoixQuiz | null>(null);
  const choisie = v.maReponse ?? touche;
  const drapeaux = v.choix.every((c) => "drapeau" in c);
  // Une ligne en 26 px, même quand la coche vient se poser au bout : le texte ne bouge pas sous le doigt.
  const courtes = v.choix.every((c) => "texte" in c && c.texte.length <= 16);
  const choisir = (reponse: IndexChoixQuiz) => {
    if (choisie !== null) return;
    setTouche(reponse);
    envoyer({ reponse, question: v.numero } satisfies MessageGrandQuiz);
  };
  const options = v.choix.map((c, i) => {
    const valeur = i as IndexChoixQuiz;
    // eslint-disable-next-line @next/next/no-img-element -- drapeau SVG local, à sa taille : rien à optimiser.
    if ("drapeau" in c) return { valeur, libelle: <img src={drapeau(c.drapeau)} alt="" />, detail: LETTRES[i] };
    return { valeur, libelle: courtes ? <span className="gq-tel-courte">{c.texte}</span> : c.texte };
  });

  return (
    <>
      <BandeauTour variante="tous" moi={choisie === null} />
      <Gabarit
        variante="plein"
        envoye={choisie !== null}
        consigne={
          <>
            {v.enonce.length > 65 ? <span className="gq-tel-longue">{v.enonce}</span> : <b>{v.enonce}</b>}
            <span className="sr-only">{nomQuestion(v)}, {v.categorie}. {choisie === null && "Touche la bonne réponse."}</span>
          </>
        }
        minuteur={<Minuteur finA={v.fermeA} dureeMs={v.fermeA - v.ouverteA} maintenant={maintenant} />}
        bas={choisie !== null && <span className="sr-only" role="status">Réponse envoyée. Regarde la télé.</span>}
      >
        {drapeaux ? (
          <div className="gq-vignettes">
            <Choix<IndexChoixQuiz> variante="vignettes" remplir="contenir" etiquette={v.enonce} valeur={choisie} surChoix={choisir} verrouille={choisie !== null} options={options} />
          </div>
        ) : (
          <div className="gq-touches">
            <Choix<IndexChoixQuiz> variante="reponses" etiquette={v.enonce} valeur={choisie} surChoix={choisir} verrouille={choisie !== null} options={options} />
          </div>
        )}
      </Gabarit>
    </>
  );
}
