"use client";

import { useContext, useEffect, useState } from "react";
import { dureeMs, type ActionAttendue, type EtatPrive, type EtatPublic, type IdObjet, type JoueurPublic } from "@blink/shared";
import { Bouton, Choix, DemandeAction } from "../composants";
import { OBJET } from "../lib/libelles";
import { phraseBlink, phraseRaccourci, plateauDe } from "./CartePartie";
import type { Cliche } from "./carte";
import { EcranAction, LienContexte, rappelEvenement, useEnvoi } from "./commun";
import { BoutonDe, Cube } from "./De3D";
import { FicheObjet } from "./FicheObjet";
import { objetsDuTour, raisonGraine } from "./tour";

const VALEURS = [1, 2, 3, 4, 5, 6].map((v) => ({ valeur: v, libelle: v }));

/** À la télé, le dé ralentit et s’arrête vers 58 % de `rythme.de`. À 75 %, tout le monde l’a vu : le téléphone peut le dire. */
const RETARD_RESULTAT = 0.75;

/** Le résultat attend que le dé se soit posé sur la télé. Le compte part à l’arrivée de la valeur, même si l’écran est là avant. */
function useResultat(valeur: number | null, retardMs: number): number | null {
  const [vu, setVu] = useState<number | null>(retardMs ? null : valeur);
  useEffect(() => {
    if (valeur === null) return;
    const id = setTimeout(() => setVu(valeur), retardMs);
    return () => clearTimeout(id);
  }, [valeur, retardMs]);
  return valeur === null ? null : vu;
}

function Resultat({ valeur, retardMs, nom }: { valeur: number | null; retardMs: number; nom: string }) {
  const vu = useResultat(valeur, retardMs);
  return (
    <span className="de-pose">
      {vu === null ? (
        <span className="de-pose__attente" role="img" aria-label="Le dé roule"><i /><i /><i /></span>
      ) : (
        <span className="de-pose__valeur" role="img" aria-label={`${nom}\u00A0: ${vu}`}>{vu}</span>
      )}
    </span>
  );
}

// ---------- Dé d’ordre de passage (début de partie) ----------

export function DeOrdre({ etat, prive }: { etat: EtatPublic; prive: EtatPrive }) {
  const { enLigne } = useContext(LienContexte);
  const attendu = prive.actionAttendue?.type === "de_ordre";
  // Relance après une égalité : toute nouvelle demande, ou tout nouveau tirage pendant qu’on attend, réarme le dé.
  const cle = `${attendu}:${prive.deTire}:${etat.ordre.length}`;
  const { enCours, envoyer } = useEnvoi(cle);
  if (attendu) {
    return (
      <DemandeAction cle={cle} inerte={!enLigne} phrase={"Qui commence\u00A0?"} detail={prive.deTire !== null ? "Égalité\u00A0: relance ton dé." : "Le plus haut commence."}>
        <div className="demande-de"><BoutonDe neutre nom="Lancer le dé d’ordre" parti={enCours !== null} surLancer={() => envoyer("de", { type: "lancer_de" })} /></div>
      </DemandeAction>
    );
  }
  return (
    <EcranAction titre={"Qui commence\u00A0?"} sousTitre="Les autres lancent encore" centre>
      {prive.deTire === null ? <p className="tel__statut">Regarde la télé</p> : <Resultat valeur={prive.deTire} retardMs={0} nom="Ton dé" />}
    </EcranAction>
  );
}

// ---------- À toi de jouer : objet facultatif, puis le dé ----------

/** Mes objets jouables, expliqués, juste au-dessus du dé. Ouvrir une fiche met le dé de côté : un geste à la fois. */
export function MonTour({ etat, prive, moi, action, montre }: { etat: EtatPublic; prive: EtatPrive; moi: JoueurPublic; action: Extract<ActionAttendue, { type: "mon_tour" }>; montre: Cliche }) {
  const { enLigne } = useContext(LienContexte);
  const [choisi, setChoisi] = useState<number | null>(null);
  const [valeur, setValeur] = useState<number | null>(null);
  const lance = action.deJaLance;
  // Un objet joué quitte le sac : la fiche ouverte se referme, le dé revient.
  const sac = prive.inventaire.join();
  const [sacAvant, setSacAvant] = useState(sac);
  if (sac !== sacAvant) {
    setSacAvant(sac);
    setChoisi(null);
    setValeur(null);
  }
  // La Graine est toujours là, avec sa raison quand la case ne va pas.
  const objets = objetsDuTour(action, prive.inventaire, raisonGraine(plateauDe(etat), moi.position, etat.plateau.pousses ?? []));
  const vu = choisi === null ? null : (objets[choisi] ?? null);
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${lance}:${prive.inventaire.join()}:${action.objetsUtilisables.join()}`);
  const parti = enCours === "de";

  if (lance) {
    // Frappé, mais les autres parient encore : le serveur garde le dé, cinq secondes au plus.
    if (etat.etape === "choix" && prive.deTire === null) {
      return <EcranAction titre="Ton dé attend" sousTitre="Les autres parient" centre><span className="de-pose"><Cube /></span></EcranAction>;
    }
    return (
      <EcranAction titre="Regarde la télé" sousTitre="Ton dé est parti" centre>
        <Resultat valeur={prive.deTire} retardMs={dureeMs("de") * RETARD_RESULTAT} nom="Ton dé" />
      </EcranAction>
    );
  }

  const jouer = (id: IdObjet) => envoyer(id, { type: "utiliser_objet", objet: id, ...(id === "de_choisi" && valeur ? { valeur } : {}) });
  const details = [rappelEvenement(etat), phraseRaccourci(etat, montre, moi) ?? (objets.length === 0 ? phraseBlink(etat, montre, moi.id) : null)].filter(Boolean);
  return (
    <DemandeAction
      cle={`tour:${etat.tour}`}
      variante={objets.length > 0 ? "serree" : "ample"}
      inerte={!enLigne}
      phrase={objets.length > 0 ? "Joue un objet, ou lance ton dé" : "Lance ton dé"}
      detail={details.length > 0 ? details.map((d) => `${d}.`).join(" ") : undefined}
    >
      {objets.length > 0 && !parti && (
        <div className="objets" role="group" aria-label="Jouer un objet avant le dé">
          {objets.map(({ id, raison }, i) =>
            choisi !== null && choisi !== i ? null : (
              <FicheObjet
                key={`${id}-${i}`}
                id={id}
                ouverte={choisi === i}
                refus={raison}
                desactivee={enCours !== null}
                surAppui={() => {
                  setChoisi(choisi === i ? null : i);
                  setValeur(null);
                }}
              >
                {id === "de_choisi" && <Choix etiquette="Valeur du dé" options={VALEURS} valeur={valeur} surChoix={setValeur} colonnes={3} />}
                <Bouton
                  large
                  aria-label={`${id === "graine" ? "Planter" : "Utiliser"} ${OBJET[id].nom}`}
                  etat={enCours === id ? "attente" : "repos"}
                  disabled={raison !== null || (id === "de_choisi" && !valeur)}
                  onClick={() => jouer(id)}
                >
                  {id === "graine" ? "Planter" : id === "de_choisi" && valeur ? `Faire un ${valeur}` : "Utiliser"}
                </Bouton>
                <Bouton large variante="secondaire" taille="moyen" onClick={() => setChoisi(null)}>Le garder</Bouton>
              </FicheObjet>
            ),
          )}
        </div>
      )}
      {vu === null && <div className={`demande-de ${objets.length > 0 ? "demande-de--serre" : ""}`}><BoutonDe nom="Lancer le dé" parti={parti} surLancer={() => envoyer("de", { type: "lancer_de" })} /></div>}
    </DemandeAction>
  );
}
