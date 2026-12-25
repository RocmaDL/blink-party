"use client";

import { useContext, useEffect, useState } from "react";
import { dureeMs, type ActionAttendue, type EtatPrive, type EtatPublic, type IdObjet, type JoueurPublic } from "@blink/shared";
import { Bouton, Choix } from "../composants";
import { DUREE_DE_ORDRE_MS } from "../lib/introduction";
import { OBJET } from "../lib/libelles";
import { BoutonsVues, type Vue } from "./AttenteTour";
import { CartePartie, plateauDe } from "./CartePartie";
import type { Cliche } from "./carte";
import { EcranAction, ImageObjet, LienContexte, rappelEvenement, Tuile, useEnvoi } from "./commun";
import { BoutonDe, Cube } from "./De3D";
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

export function DeOrdre({ etat, prive, ouvrir }: { etat: EtatPublic; prive: EtatPrive; ouvrir: (vue: Vue) => void }) {
  const attendu = prive.actionAttendue?.type === "de_ordre";
  // Relance après une égalité : toute nouvelle demande, ou tout nouveau tirage pendant qu’on attend, réarme le dé.
  const { enCours, envoyer } = useEnvoi(`${attendu}:${prive.deTire}:${etat.ordre.length}`);
  const egalite = attendu && prive.deTire !== null;
  if (attendu) {
    return (
      <EcranAction titre={"Qui commence\u00A0?"} sousTitre={egalite ? "Égalité\u00A0: relance" : "Le plus haut commence"} finA={etat.phaseFinA} dureeMs={DUREE_DE_ORDRE_MS} centre>
        <BoutonDe neutre nom="Lancer le dé d’ordre" parti={enCours !== null} surLancer={() => envoyer("de", { type: "lancer_de" })} />
      </EcranAction>
    );
  }
  return (
    <EcranAction titre={"Qui commence\u00A0?"} sousTitre="Les autres lancent encore" centre>
      {prive.deTire === null ? <p className="tel__statut">Regarde la télé</p> : <Resultat valeur={prive.deTire} retardMs={0} nom="Ton dé" />}
      <BoutonsVues prive={prive} ouvrir={ouvrir} />
    </EcranAction>
  );
}

// ---------- À toi de jouer : objet facultatif, puis le dé ----------

/** Objets à montrer avant le dé, dans l’ordre du sac. La Graine y est toujours, avec sa raison quand la case ne va pas. */
export const objetsAJouer = (etat: EtatPublic, moi: JoueurPublic, action: Extract<ActionAttendue, { type: "mon_tour" }>, prive: EtatPrive) =>
  objetsDuTour(action, prive.inventaire, raisonGraine(plateauDe(etat), moi.position, etat.plateau.pousses ?? []));

/** La carte au-dessus, là où elle est aussi quand j’attends ; dessous, mes objets et le dé. */
export function MonTour({ etat, prive, moi, action, montre, ouvrir }: { etat: EtatPublic; prive: EtatPrive; moi: JoueurPublic; action: Extract<ActionAttendue, { type: "mon_tour" }>; montre: Cliche; ouvrir: (vue: Vue) => void }) {
  const { enLigne } = useContext(LienContexte);
  const [choisi, setChoisi] = useState<IdObjet | null>(null);
  const [valeur, setValeur] = useState<number | null>(null);
  const lance = action.deJaLance;
  const objets = objetsAJouer(etat, moi, action, prive);
  const vu = objets.find((o) => o.id === choisi) ?? null;
  const objet = vu?.id ?? null;
  const { enCours, envoyer } = useEnvoi(`${etat.tour}:${lance}:${prive.inventaire.join()}:${action.objetsUtilisables.join()}`);
  const parti = enCours === "de";
  const titre = "À toi de jouer";
  const rappel = rappelEvenement(etat);

  const carte = (
    <div className={`tour-carte ${objets.length > 0 ? "tour-carte--si-haut" : ""}`}><CartePartie etat={etat} montre={montre} moiId={moi.id} surAppui={() => ouvrir("carte")} /></div>
  );

  if (lance) {
    // Frappé, mais les autres parient encore : le serveur garde le dé, cinq secondes au plus.
    if (etat.etape === "choix" && prive.deTire === null) {
      return (
        <EcranAction titre="Ton dé attend" sousTitre="Les autres parient" centre>
          {carte}
          <span className="de-pose"><Cube /></span>
        </EcranAction>
      );
    }
    return (
      <EcranAction titre={titre} sousTitre="Regarde la télé" centre>
        {carte}
        <Resultat valeur={prive.deTire} retardMs={dureeMs("de") * RETARD_RESULTAT} nom="Ton dé" />
      </EcranAction>
    );
  }

  const poser = () => {
    setChoisi(null);
    setValeur(null);
  };
  return (
    <EcranAction titre={titre} sousTitre={rappel} finA={parti ? null : etat.phaseFinA} dureeMs={dureeMs("choix_max")} centre>
      {carte}
      {objets.length > 0 && !parti && (
        <div className="tuiles tuiles--objets" role="group" aria-label="Jouer un objet avant le dé">
          {objets.map(({ id, raison }, i) => (
            <Tuile key={`${id}-${i}`} visuel={<ImageObjet id={id} />} nom={OBJET[id].nom} eteinte={raison !== null} choisie={id === objet} desactivee={enCours !== null} surAppui={() => { if (id === objet) poser(); else { setChoisi(id); setValeur(null); } }} />
          ))}
        </div>
      )}
      {objet ? (
        <div className="fiche fiche--bas">
          <p className="fiche__effet" aria-live="polite">{vu?.raison ?? OBJET[objet].effet}</p>
          {objet === "de_choisi" && <Choix etiquette="Valeur du dé" options={VALEURS} valeur={valeur} surChoix={setValeur} colonnes={3} />}
          <div className="duo">
            <Bouton variante="secondaire" taille="moyen" onClick={poser}>Garder</Bouton>
            <Bouton
              aria-label={`${objet === "graine" ? "Planter" : "Utiliser"} ${OBJET[objet].nom}`}
              etat={enCours === objet ? "attente" : "repos"}
              disabled={!enLigne || !!vu?.raison || (objet === "de_choisi" && !valeur)}
              onClick={() => envoyer(objet, { type: "utiliser_objet", objet, ...(objet === "de_choisi" && valeur ? { valeur } : {}) })}
            >
              {objet === "graine" ? "Planter" : "Utiliser"}
            </Bouton>
          </div>
        </div>
      ) : (
        <BoutonDe nom="Lancer le dé" parti={parti} surLancer={() => envoyer("de", { type: "lancer_de" })} />
      )}
    </EcranAction>
  );
}
