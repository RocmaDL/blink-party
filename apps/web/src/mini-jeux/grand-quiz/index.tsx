"use client";

// Écrans web du mini-jeu « Grand quiz » (télé et téléphone) : version minimale, les vrais écrans viennent ensuite.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/grand-quiz.ts).

import { type ChoixQuiz, type IndexChoixQuiz, type MessageGrandQuiz, type VueTeleGrandQuiz, type VueTelephoneGrandQuiz } from "@blink/shared";
import { BandeauTour, BlocTitre, Choix, Classement, Colonnes, EcranCentre, Gabarit, ListeJoueurs, Minuteur } from "../../composants";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";

const nomQuestion = (v: { numero: number; total: number; categorie: string }) => (v.total > 1 ? `Question\u00a0${v.numero} sur ${v.total}, ${v.categorie}` : `Question d’essai, ${v.categorie}`);
const pts = (n: number) => `${n}\u00a0${n > 1 ? "points" : "point"}`;
const libelle = (c: ChoixQuiz) => ("texte" in c ? c.texte : c.drapeau.toUpperCase());

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleGrandQuiz>(vue, ["intro", "annonce", "question", "revelation", "resultats"]);

  if (!v || v.etape === "intro") return <BlocTitre centre surtitre="Grand quiz" titre="Quatre réponses, une seule juste" />;

  if (v.etape === "annonce") return <BlocTitre centre surtitre={nomQuestion(v)} titre={v.categorie} />;

  if (v.etape === "question" || v.etape === "revelation") {
    const ids = v.etape === "question" ? [...v.repondus, ...v.attendus] : v.gains.map((g) => g.joueurId);
    const joueurs = etat.joueurs.filter((j) => ids.includes(j.id));
    return (
      <Colonnes
        gauche={
          <>
            {v.etape === "question" && <BandeauTour variante="tous" repondu={v.repondus.length} attendus={joueurs.length} />}
            <BlocTitre surtitre={nomQuestion(v)} titre={v.enonce} />
            {v.etape === "question" ? <Minuteur discret finA={v.fermeA} maintenant={maintenant} /> : <BlocTitre variante="reponse" titre={libelle(v.choix[v.bonne])} />}
          </>
        }
        droite={
          <ListeJoueurs
            etiquette="Réponses"
            lignes={joueurs.map((joueur) => {
              if (v.etape === "question") {
                const repondu = v.repondus.includes(joueur.id);
                return { joueur, statut: repondu ? "a répondu" : "réfléchit", accent: repondu ? ("fait" as const) : ("aucun" as const) };
              }
              const g = v.gains.find((x) => x.joueurId === joueur.id);
              return { joueur, statut: g?.juste ? "juste" : "raté", valeur: g && g.points > 0 ? `+${g.points}` : undefined };
            })}
          />
        }
      />
    );
  }

  return (
    <Classement
      variante="ecran"
      issue={v.issue}
      lignes={v.classement.flatMap((c) => {
        const joueur = etat.joueurs.find((j) => j.id === c.joueurId);
        return joueur ? [{ joueur, valeur: pts(c.points) }] : [];
      })}
    />
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneGrandQuiz>(vue, ["intro", "attente", "question", "revelation", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Grand quiz" note="Regarde la télé">
        {v?.etape === "intro" ? v.regle : null}
      </EcranCentre>
    );
  }

  if (v.etape === "attente") return <EcranCentre surtitre={nomQuestion(v)} titre="Prépare-toi" note="Regarde la télé" />;

  if (v.etape === "revelation") {
    return (
      <EcranCentre surtitre={v.juste ? "Juste\u00a0!" : "Raté"} geant={v.points > 0 ? `+${v.points}` : "0"} note={`${pts(v.total)} en tout`}>
        {v.maReponse === null ? "Tu n’as pas répondu." : null}
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? null : v.issue.departage}>
        <b>{pts(v.total)}</b> en tout
      </EcranCentre>
    );
  }

  const choisir = (reponse: IndexChoixQuiz) => {
    const message: MessageGrandQuiz = { reponse, question: v.numero };
    envoyer(message);
  };
  const envoye = v.maReponse !== null;
  return (
    <Gabarit
      consigne={<><BandeauTour variante="tous" moi={!envoye} consigne={envoye ? undefined : v.enonce} />{nomQuestion(v)}</>}
      minuteur={<Minuteur discret finA={v.fermeA} maintenant={maintenant} />}
    >
      {envoye ? (
        <EcranCentre variante="envoye" joueur={joueur}>
          Réponse envoyée. Regarde la télé.
        </EcranCentre>
      ) : (
        <Choix<IndexChoixQuiz> variante="reponses" etiquette={v.enonce} valeur={v.maReponse} surChoix={choisir} options={v.choix.map((c, i) => ({ valeur: i as IndexChoixQuiz, libelle: libelle(c) }))} />
      )}
    </Gabarit>
  );
}

export const grandQuiz: ModuleMiniJeu = { Tele, Telephone };
