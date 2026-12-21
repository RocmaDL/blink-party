"use client";

import type { EtatPrive, EtatPublic, JoueurPublic } from "@blink/shared";
import { IconeObjet, Pion } from "../da";
import { OBJET } from "../lib/libelles";
import { NotionTel } from "./commun";
import { libellePas, rangDePassage } from "./tour";

const ETAPE: Record<string, string> = {
  annonce: "Il arrive sur le plateau",
  choix: "Il choisit un objet ou lance le dé",
  de: "Le dé roule",
  deplacement: "Son pion avance",
  route: "Il choisit sa route",
  blink: "Il hésite devant le Blink",
  station: "Il fait le plein à la Station",
  case: "Sa case s’active",
  fin: "Son tour se termine",
};

/** Ce que voit un joueur qui n’est pas (ou pas encore) le joueur actif : aucun bouton de tour. */
export function AttenteTour({ etat, prive, moi }: { etat: EtatPublic; prive: EtatPrive; moi: JoueurPublic }) {
  const actif = etat.joueurs.find((j) => j.id === etat.joueurActifId) ?? null;
  const rang = rangDePassage(etat, moi.id);
  const pas = etat.etape === "deplacement" ? libellePas(etat.pasRestants) : null;
  const quiSuit = etat.ordre.length > 0 && etat.joueurActifId ? etat.ordre[(etat.ordre.indexOf(etat.joueurActifId) + 1) % etat.ordre.length] : null;
  const jeSuis = quiSuit === moi.id && actif?.id !== moi.id;

  return (
    <div className="tel__corps ecran">
      <div className="tel__haut">
        <div className="tel__heros">
          <Pion astre={(actif ?? moi).astre} couleur={(actif ?? moi).couleur} taille={96} />
        </div>
        {actif ? (
          <>
            <h1>Au tour de {actif.pseudo}</h1>
            <p className="doux">{etat.etape ? (ETAPE[etat.etape] ?? "Regarde la télé") : "Regarde la télé"}</p>
            <NotionTel />
            {pas && <p className="pas-restants" aria-live="polite">Il lui reste {pas}</p>}
            {jeSuis && <p className="a-suivre">Tu joues juste après</p>}
          </>
        ) : (
          <>
            <h1>Regarde la télé</h1>
            {rang !== null && etat.phase === "ordre_passage" && <p className="doux">Tu joues en position {rang}</p>}
          </>
        )}
      </div>
      {(prive.inventaire.length > 0 || (rang !== null && actif)) && (
        <div className="tel__bas">
          {rang !== null && actif && <p className="doux">Tu passes en position {rang} sur {etat.ordre.length}</p>}
          {prive.inventaire.length > 0 && (
            <div className="objets-liste objets-liste--compact" aria-label="Mes objets">
              {prive.inventaire.map((id, i) => (
                <span key={`${id}-${i}`} className="puce">
                  <IconeObjet id={id} taille={32} />
                  {OBJET[id].nom}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
