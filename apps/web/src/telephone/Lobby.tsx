"use client";

// Le lobby au téléphone. Le Capitaine invite, règle et lance ; les autres attendent, et leur pion guette les arrivées.

import { useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { DUREES_MINUTES, JOUEURS_MAX, JOUEURS_MIN, type ChoixPlateau, type EtatPublic, type JoueurPublic } from "@blink/shared";
import { Bouton, Choix, DemandeAction, EcranCentre, Feuille, Icone, Interrupteur, PionJoueur, Presence } from "../composants";
import { Casquette, coiffe, type Regard } from "../da";
import { formaterHeure, pluriel } from "../lib/format";
import { ligneReglagesLobby } from "../lib/lobby";
import { CHOIX_PLATEAU, nomDuChoix } from "../lib/plateaux";
import { LienContexte, type Envoyer } from "./commun";

/** Quelqu’un arrive : mon pion écarquille les yeux, puis les baisse vers lui. Quelqu’un part : il fait la tête. */
function useGuet(nb: number): Regard | null {
  const [avant, setAvant] = useState(nb);
  const [humeur, setHumeur] = useState<Regard | null>(null);
  if (nb !== avant) {
    setAvant(nb);
    setHumeur(nb > avant ? "surpris" : "decu");
  }
  useEffect(() => {
    if (!humeur) return;
    const surpris = humeur === "surpris";
    const t = setTimeout(() => setHumeur(surpris ? "bas" : null), surpris ? 700 : 1800);
    return () => clearTimeout(t);
  }, [humeur]);
  return humeur;
}

/** Les autres, debout sur neuf places : cinq, puis quatre. Un joueur qui arrive prend la suivante, et rien d’autre ne bouge. Chez le Capitaine (`retirer`), ils sont trois par rangée, chacun avec son nom et une croix. */
function Equipe({ etat, moi, regard, retirer }: { etat: EtatPublic; moi: JoueurPublic; regard: Regard; retirer?: (joueur: JoueurPublic) => void }) {
  const autres = etat.joueurs.filter((j) => j.id !== moi.id);
  return (
    <ul className={`lobby-equipe ${retirer ? "lobby-equipe--noms" : ""} ${autres.some((j) => j.pseudo.length > 9) ? "lobby-equipe--longs" : ""}`} aria-label="Les joueurs à bord">
      <li className="sr-only lobby-joueur--moi">{moi.pseudo}, toi</li>
      {autres.map((j, i) => (
        <li key={j.id} className="lobby-place" style={{ "--rang": i } as CSSProperties}>
          <span className="lobby-joueur" style={coiffe(j.astre)}>
            <PionJoueur joueur={j} variante={retirer ? "colonne" : "seul"} regard={regard} delai={(i * 0.37) % 1} />
            {j.id === etat.capitaineId && <Casquette />}
          </span>
          {retirer && <button type="button" className="lobby-joueur__retirer" aria-label={`Retirer ${j.pseudo}`} onClick={() => retirer(j)}><Icone nom="croix" taille={28} /></button>}
        </li>
      ))}
      {Array.from({ length: JOUEURS_MAX - etat.joueurs.length }, (_, i) => <li key={i} className="lobby-place lobby-libre" aria-hidden="true" />)}
    </ul>
  );
}

/** Le plateau de la partie. « Au hasard » se tire dès l’appui : retoucher le choix en cours n’envoie rien, sinon il changerait. */
export function ReglagePlateau({ choix, envoyer }: { choix: ChoixPlateau | undefined; envoyer: Envoyer }) {
  return <Choix etiquette="Plateau" colonnes={2} options={CHOIX_PLATEAU.map(({ id, nom }) => ({ valeur: id, libelle: nom }))} valeur={choix ?? null} surChoix={(id) => { if (choix !== id) envoyer("reglages", { plateau: id }); }} />;
}

export function Attente({ etat, moi, capitaine, envoyer, surInviter }: { etat: EtatPublic; moi: JoueurPublic; capitaine: boolean; envoyer: Envoyer; surInviter: (declencheur: HTMLElement) => void }) {
  const { enLigne } = useContext(LienContexte);
  // Le compteur et la liste comptent la même chose : les joueurs à bord (la vue publique ne liste qu’eux).
  const aBord = etat.joueurs.length;
  const manque = JOUEURS_MIN - etat.joueurs.filter((j) => j.estBot || j.connecte).length;
  const peutLancer = manque <= 0;
  const encore = `Encore ${manque}\u00A0joueur${manque === 1 ? "" : "s"}`;
  const guet = useGuet(aBord);

  if (!capitaine) {
    const plateau = nomDuChoix(etat.reglages.plateau);
    const attendu = peutLancer ? `${etat.joueurs.find((j) => j.id === etat.capitaineId)?.pseudo ?? "Le Capitaine"} lance la partie` : encore;
    return (
      <EcranCentre
        regard={guet ?? "haut-droite"}
        titre={<span key={attendu} className="bp-chiffre">{attendu}{!peutLancer && <span className="sr-only"> pour pouvoir lancer</span>}</span>}
        note={plateau && `Plateau\u00A0: ${etat.reglages.plateau === "hasard" ? "au hasard" : plateau}`}
        bas={
          <>
            <p className="sr-only">À bord · {aBord} sur {JOUEURS_MAX}</p>
            <Equipe etat={etat} moi={moi} regard="haut" />
            {aBord < JOUEURS_MAX && <Bouton large variante={peutLancer ? "secondaire" : "principal"} aria-label="Inviter quelqu’un" onClick={(e) => surInviter(e.currentTarget)}>Inviter</Bouton>}
          </>
        }
      />
    );
  }
  return <LobbyCapitaine {...{ etat, moi, envoyer, surInviter, aBord, peutLancer, encore, enLigne }} regard={guet ?? (peutLancer ? "bas" : "haut-droite")} />;
}

function LobbyCapitaine({ etat, moi, envoyer, surInviter, aBord, peutLancer, encore, enLigne, regard }: { etat: EtatPublic; moi: JoueurPublic; envoyer: Envoyer; surInviter: (declencheur: HTMLElement) => void; aBord: number; peutLancer: boolean; encore: string; enLigne: boolean; regard: Regard }) {
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [aRetirer, setARetirer] = useState<JoueurPublic | null>(null);
  const ligneReglages = useRef<HTMLButtonElement>(null);
  const { plateau, dureeMinutes, preset = "fete", toursTotal, sonTele, introduction } = etat.reglages;
  const nomPlateau = nomDuChoix(plateau);

  const retirer = (joueur: JoueurPublic) => {
    envoyer("joueur:retirer", { joueurId: joueur.id });
    setARetirer(null);
    // Sa croix part avec lui. La feuille rend d’abord le focus à cette croix, d’où le petit délai.
    setTimeout(() => ligneReglages.current?.focus({ preventScroll: true }), 0);
  };

  return (
    <div className="lobby">
      <DemandeAction
        variante="serree"
        regard={regard}
        inerte={!enLigne}
        titre={<><span className="sr-only">À bord · {aBord} sur {JOUEURS_MAX}</span><span key={aBord} className="bp-chiffre" aria-hidden="true">{aBord} à bord</span></>}
        principal={{ libelle: peutLancer ? "Lancer la partie" : encore, surAppui: () => envoyer("lancer"), desactivee: !peutLancer, appelle: peutLancer }}
      >
        {/* Un bot part tout de suite, une personne après confirmation. */}
        <Equipe etat={etat} moi={moi} regard={peutLancer ? "bas" : "haut"} retirer={(j) => (j.estBot ? retirer(j) : setARetirer(j))} />
        {aBord < JOUEURS_MAX && (
          <div className="lobby-places">
            <Bouton variante="secondaire" taille="compact" icone={<Icone nom="plus" />} aria-label="Ajouter un bot" onClick={() => envoyer("bot:ajouter")}>Bot</Bouton>
            <Bouton variante={peutLancer ? "secondaire" : "principal"} taille="compact" icone={<Icone nom="plus" />} aria-label="Inviter quelqu’un" onClick={(e) => surInviter(e.currentTarget)}>Inviter</Bouton>
          </div>
        )}
        <Bouton ref={ligneReglages} className="lobby-reglages" variante="secondaire" taille="compact" large aria-haspopup="dialog" onClick={() => setReglagesOuverts(true)}>
          {/* Le plateau a sa ligne : avec un nom long, la suite n’ouvrirait pas la seconde par un point. */}
          <span className="sr-only">Réglages{"\u00A0"}: </span><span>{nomPlateau && <>{nomPlateau}<span className="sr-only"> · </span><br /></>}{ligneReglagesLobby(dureeMinutes, preset, null)}</span><Icone nom="haut" />
        </Bouton>
      </DemandeAction>

      <Presence>
        {reglagesOuverts && (
          <Feuille titre="Réglages" fermer={() => setReglagesOuverts(false)}>
            <ReglagePlateau choix={plateau} envoyer={envoyer} />
            <Choix etiquette="Durée" options={DUREES_MINUTES.map((d) => ({ valeur: d, libelle: `${d} min` }))} valeur={dureeMinutes} surChoix={(d) => envoyer("reglages", { dureeMinutes: d })} />
            <p role="status">
              {pluriel(toursTotal, "tour", "tours")}
              {etat.heureFinEstimee ? ` · fin vers ${formaterHeure(etat.heureFinEstimee)}` : ""}
            </p>
            <Choix
              variante="cartes"
              etiquette="Esprit de la partie"
              options={[{ valeur: "fete", libelle: "Fête", detail: "Avec rattrapage" }, { valeur: "competition", libelle: "Compétition", detail: "Sans rattrapage" }]}
              valeur={preset}
              surChoix={(id) => envoyer("reglages", { preset: id })}
            />
            <div>
              <Interrupteur actif={sonTele !== false} surChange={(actif) => envoyer("reglages", { sonTele: actif })}>Son de la télé</Interrupteur>
              <Interrupteur actif={introduction !== false} surChange={(actif) => envoyer("reglages", { introduction: actif })} mots={["activée", "passée"]}>Introduction</Interrupteur>
            </div>
            <Bouton large onClick={() => setReglagesOuverts(false)}>OK</Bouton>
          </Feuille>
        )}
      </Presence>
      <Presence>
        {aRetirer && (
          <Feuille titre={`Retirer ${aRetirer.pseudo} de la partie\u00A0?`} joueur={aRetirer} regard="decu" fermer={() => setARetirer(null)}>
            <Bouton large data-focus-initial onClick={() => setARetirer(null)}>Annuler</Bouton>
            <Bouton large variante="secondaire" onClick={() => retirer(aRetirer)}>Retirer</Bouton>
          </Feuille>
        )}
      </Presence>
    </div>
  );
}
