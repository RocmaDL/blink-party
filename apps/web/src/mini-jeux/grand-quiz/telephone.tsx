// Grand quiz, le téléphone : les quatre réponses à toucher, en mots ou en drapeaux, avec le temps qui file. Une seule touche :
// la réponse part tout de suite et ne change plus. Puis juste ou raté, et les points.

import { useState } from "react";
import { GRAND_QUIZ_REPONSE_MS, type IndexChoixQuiz, type MessageGrandQuiz, type VueTelephoneGrandQuiz } from "@blink/shared";
import { BandeauTour, Choix, EcranCentre, Gabarit, Message, Minuteur } from "../../composants";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { drapeau, LETTRES, nomQuestion, points } from "./textes";
import "./grand-quiz.css";

type Question = Extract<VueTelephoneGrandQuiz, { etape: "question" }>;

export function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneGrandQuiz>(vue, ["intro", "attente", "question", "revelation", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} consigne="Bientôt la première question" />
        <EcranCentre variante="intro" joueur={joueur} titre="Grand quiz" note="Regarde la télé">
          {v?.etape === "intro" ? v.regle : "Quatre réponses, une seule juste."}
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "attente") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
        <EcranCentre surtitre={nomQuestion(v)} titre={v.categorie} note="Prépare-toi à répondre" />
      </>
    );
  }

  if (v.etape === "revelation") {
    const titre = v.juste ? "Bonne réponse" : v.maReponse === null ? "Pas de réponse" : "Mauvaise réponse";
    return (
      <>
        <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
        <EcranCentre surtitre={titre} geant={v.points > 0 ? `+${v.points}` : v.juste ? "Juste\u00a0!" : "Raté"} ton={v.juste ? "neutre" : "perte"} note={`${points(v.cumul)} en tout`}>
          {v.juste ? <>C’était la réponse <b>{LETTRES[v.bonne]}</b>.</> : <>La bonne réponse était la <b>{LETTRES[v.bonne]}</b>{v.maReponse === null ? "." : `, tu as touché la ${LETTRES[v.maReponse]}.`}</>}
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "resultats") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
        <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? null : v.issue.departage}>
          <b>{points(v.cumul)}</b> en tout
        </EcranCentre>
      </>
    );
  }

  return <TelephoneQuestion key={v.numero} v={v} maintenant={maintenant} envoyer={envoyer} />;
}

function TelephoneQuestion({ v, maintenant, envoyer }: { v: Question } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  // La touche se verrouille tout de suite, sans attendre la vue suivante du serveur.
  const [touche, setTouche] = useState<IndexChoixQuiz | null>(null);
  const choisie = v.maReponse ?? touche;
  const drapeaux = v.choix.every((c) => "drapeau" in c);
  const choisir = (reponse: IndexChoixQuiz) => {
    if (choisie !== null) return;
    setTouche(reponse);
    envoyer({ reponse, question: v.numero } satisfies MessageGrandQuiz);
  };
  const options = v.choix.map((c, i) => {
    const valeur = i as IndexChoixQuiz;
    // eslint-disable-next-line @next/next/no-img-element -- drapeau SVG local, à sa taille : rien à optimiser.
    if ("drapeau" in c) return { valeur, libelle: <img src={drapeau(c.drapeau)} alt={`Drapeau\u00a0${LETTRES[i]}`} />, detail: LETTRES[i] };
    return { valeur, libelle: c.texte };
  });

  return (
    <>
      <BandeauTour variante="tous" moi={choisie === null} consigne={choisie === null ? "Touche la bonne réponse" : undefined} />
      <Gabarit
        variante={drapeaux ? "plein" : "centre"}
        consigne={<><b>{v.enonce}</b> <span className="gq-tel-categorie">{nomQuestion(v)}, {v.categorie}</span></>}
        minuteur={<Minuteur finA={v.fermeA} dureeMs={GRAND_QUIZ_REPONSE_MS} maintenant={maintenant} />}
        bas={choisie !== null && <Message>Réponse envoyée. Regarde la télé.</Message>}
      >
        {drapeaux ? (
          <div className="gq-vignettes">
            <Choix<IndexChoixQuiz> variante="vignettes" etiquette={v.enonce} valeur={choisie} surChoix={choisir} verrouille={choisie !== null} options={options} />
          </div>
        ) : (
          <Choix<IndexChoixQuiz> variante="reponses" etiquette={v.enonce} valeur={choisie} surChoix={choisir} verrouille={choisie !== null} options={options} />
        )}
      </Gabarit>
    </>
  );
}
