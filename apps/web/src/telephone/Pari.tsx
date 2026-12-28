"use client";

// Parier sur le dé d’un autre pendant qu’il joue (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md). Un appui sur un choix
// suffit, avec la mise affichée. Ensuite la télé, puis le résultat, et l’écran d’attente revient seul.

import { useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { gainPari, type BaremePari, type ChoixPari, type EtatPrive, type EtatPublic, type JoueurPublic, type MonPari, type PariPrive } from "@blink/shared";
import { Bouton, EcranCentre, Icone } from "../composants";
import { Piece, Pion } from "../da";
import { nombre, pluriel } from "../lib/format";
import { APPUI_LONG_MS, DUREE_RESULTAT_MS, ecranDuPari, LIBELLE_PARI, MISE_DE_DEPART, miseAffichee, pariAffichable, pasDeMise, phraseMise, phraseSerie, RACCOURCIS_MISE, reglerMise, REPETITION_MS, surPossible, texteResultat, type EcranPari, type ReglageMise } from "./calculs-pari";
import { LienContexte, useEnvoi, vibrer } from "./commun";

// ---------- Ce qui dure plus longtemps que l’écran ----------

export interface SuiviPari {
  /** Le dé dont on parle : le tour et son joueur. */
  de: string;
  pari: PariPrive;
  ecran: EcranPari;
  reglage: ReglageMise;
  regler: Dispatch<SetStateAction<ReglageMise>>;
  /** « Changer de pari », ou parier après avoir passé. */
  rouvrir: () => void;
  refermer: () => void;
  /** Le résultat est à l’écran : ses trois secondes commencent. */
  montrer: () => void;
}

/**
 * La mise, gardée d’un dé à l’autre, et le résultat, montré une seule fois. Le compte à rebours part quand le résultat
 * s’affiche vraiment (carte refermée, page rouverte) et ne recommence pas si un duel le recouvre.
 */
export function useSuiviPari(etat: EtatPublic | null, prive: EtatPrive | null): SuiviPari | null {
  const pari = etat && prive ? pariAffichable(etat, prive) : null;
  const de = etat && pari ? `${etat.tour}:${pari.surJoueurId}` : null;
  const [reglage, regler] = useState(MISE_DE_DEPART);
  const [rouvert, setRouvert] = useState<string | null>(null);
  const [montre, setMontre] = useState<string | null>(null);
  const [vu, setVu] = useState<string | null>(null);
  // Le même dé sans son résultat : la partie est revenue en arrière (outil de secours), il se rejouera.
  if (pari && !pari.resultat && montre === de && montre !== null) {
    setMontre(null);
    setVu(null);
  }
  useEffect(() => {
    if (montre === null) return;
    const id = setTimeout(() => setVu(montre), DUREE_RESULTAT_MS);
    return () => clearTimeout(id);
  }, [montre]);
  if (!pari || de === null) return null;
  return {
    de,
    pari,
    ecran: ecranDuPari(pari, { rouvert: rouvert === de, resultatVu: vu === de }),
    reglage,
    regler,
    rouvrir: () => setRouvert(de),
    refermer: () => setRouvert(null),
    montrer: () => setMontre(de),
  };
}

// ---------- L’écran ----------

export function Pari({ suivi, etat, moi }: { suivi: SuiviPari; etat: EtatPublic; moi: JoueurPublic }) {
  const { pari, de, reglage, refermer } = suivi;
  const { mien } = pari;
  const { enCours, envoyer } = useEnvoi(`${de}:${pari.ouvert}:${pari.passe}:${mien?.choix}:${mien?.mise}`);
  const [parti, setParti] = useState<MonPari | null>(null);
  const actif = etat.joueurs.find((j) => j.id === pari.surJoueurId);

  if (suivi.ecran === "resultat" && pari.resultat) return <Resultat suivi={suivi} enPause={!!etat.pause} />;

  // Le pari s’affiche dès l’appui, sans attendre le serveur. Un refus ou une coupure ramène ici, à l’écran d’avant.
  const passe = enCours === "passer";
  const envoye = enCours !== null && !passe ? parti : null;
  if (envoye || (suivi.ecran === "mise" && mien && !passe)) {
    return (
      <div className="tel__corps attente">
        <EcranCentre titre="Regarde la télé"><b>{phraseMise((envoye ?? mien)!)}</b></EcranCentre>
        {pari.ouvert && (
          <div className="attente__bas">
            <Bouton
              variante="secondaire"
              taille="moyen"
              large
              onClick={() => {
                if (mien && !mien.offert && mien.mise !== miseAffichee(reglage, de, moi.pieces)) suivi.regler(reglerMise(mien.mise, moi.pieces));
                suivi.rouvrir();
              }}
            >
              Changer de pari
            </Bouton>
          </div>
        )}
      </div>
    );
  }

  const parier = (choix: ChoixPari, mise: number) => {
    vibrer(20);
    refermer();
    if (mien?.choix === choix && mien.mise === mise) return; // le même : rien à changer
    setParti({ choix, mise, ...(moi.pieces === 0 ? { offert: true as const } : {}) });
    envoyer("parier", { type: "parier", choix, mise });
  };
  const passer = () => {
    if (!pari.passe) envoyer("passer", { type: "passer_pari" });
    refermer();
  };
  return <Mises suivi={suivi} actif={actif} pieces={moi.pieces} surParier={parier} surPasser={passer} passe={passe} />;
}

/** Les points de la série : pleins ou vides, jamais la couleur seule. */
function Serie({ n, bareme, children }: { n: number; bareme: BaremePari; children: ReactNode }) {
  return (
    <span className="serie">
      <span className="serie__points" role="img" aria-label={`Série\u00A0: ${n}`}>
        {Array.from({ length: bareme.serieDes }, (_, i) => <i key={i} className={i < n ? "serie__plein" : undefined} />)}
      </span>
      {children}
    </span>
  );
}

function Mises({ suivi, actif, pieces, surParier, surPasser, passe }: { suivi: SuiviPari; actif: JoueurPublic | undefined; pieces: number; surParier: (choix: ChoixPari, mise: number) => void; surPasser: () => void; passe: boolean }) {
  const { enLigne } = useContext(LienContexte);
  const { de, pari, reglage, regler } = suivi;
  const { bareme } = pari;
  const mise = miseAffichee(reglage, de, pieces);
  const tout = reglage.toutSur === de;
  const sur = surPossible(mise, pieces, bareme);
  const gain = (choix: ChoixPari) => gainPari(choix, mise, bareme);
  const bouger = (sens: 1 | -1) => (rang: number) => regler((r) => reglerMise(pasDeMise(miseAffichee(r, de, pieces), sens, rang), pieces));
  const choix = (c: ChoixPari, possible = true) => (
    <Bouton key={c} taille="moyen" disabled={!possible} aria-label={`${LIBELLE_PARI[c]}\u00A0: ${possible ? `${pluriel(gain(c), "pièce", "pièces")} à gagner` : `dès ${pluriel(bareme.surTranche, "pièce", "pièces")}`}`} onClick={() => surParier(c, mise)}>
      {LIBELLE_PARI[c]}
    </Bouton>
  );
  return (
    <div className="tel__corps pari">
      <div className="pari__bloc" inert={!enLigne}>
        <div className="pari__tete">
          {actif && <Pion astre={actif.astre} couleur={actif.couleur} taille={48} estompe={!actif.estBot && !actif.connecte} />}
          <div>
            <h1 className={(actif?.pseudo.length ?? 0) > 8 ? "pari__long" : undefined}>Le dé de {actif?.pseudo}</h1>
            <Serie n={pari.serie} bareme={bareme}>{phraseSerie(pari.serie, bareme)}</Serie>
          </div>
        </div>
        {pieces > 0 ? (
          <div className="pari__reglage" role="group" aria-label="Ta mise">
            <div className="pari__mise">
              <BoutonPas nom="Miser moins" icone="moins" bloque={mise <= 1 || !enLigne} surPas={bouger(-1)} />
              <p className="pari__nombre" aria-live="polite">{mise}<Piece taille={28} /><span className="sr-only">{mise > 1 ? "pièces misées" : "pièce misée"}</span></p>
              <BoutonPas nom="Miser plus" icone="plus" bloque={mise >= pieces || !enLigne} surPas={bouger(1)} />
            </div>
            <div className="pari__raccourcis">
              {RACCOURCIS_MISE.map((n) => (
                <Bouton key={n} variante="secondaire" taille="compact" aria-pressed={!tout && mise === n} aria-label={`Miser ${pluriel(n, "pièce", "pièces")}`} disabled={n > pieces} onClick={() => regler(reglerMise(n, pieces))}>{n}</Bouton>
              ))}
              <Bouton variante="secondaire" taille="compact" aria-pressed={tout} onClick={() => regler((r) => ({ ...r, toutSur: tout ? null : de }))}>Tout miser</Bouton>
            </div>
          </div>
        ) : (
          <div className="pari__offerte">
            <p className="pari__nombre">{mise}<Piece taille={28} /><span className="sr-only">pièce misée</span></p>
            <p>Tu n’as plus de pièces{"\u00A0"}: cette mise est offerte.</p>
          </div>
        )}
        <Groupe nom="Presque sûr" note={sur ? "série inchangée" : `dès ${pluriel(bareme.surTranche, "pièce", "pièces")}`} gain={sur ? gain("sur") : null}>{choix("sur", sur)}</Groupe>
        <Groupe nom="Une chance sur deux" gain={gain("grand")} classe="pari__choix--deux">{choix("petit")}{choix("grand")}</Groupe>
        <Groupe nom="Le bon chiffre" gain={gain("6")} classe="pari__choix--six">{(["1", "2", "3", "4", "5", "6"] as const).map((c) => choix(c))}</Groupe>
        <Bouton variante="secondaire" taille="compact" large className="pari__passer" etat={passe ? "attente" : "repos"} onClick={surPasser}>Je passe</Bouton>
      </div>
    </div>
  );
}

/** Une sorte de pari : son nom, ce qu’elle rapporte avec la mise affichée, ses choix. */
function Groupe({ nom, note, gain, classe = "", children }: { nom: string; note?: string; gain: number | null; classe?: string; children: ReactNode }) {
  return (
    <div className="pari__groupe" role="group" aria-label={nom}>
      <p className="pari__ligne"><span>{nom}{note && `, ${note}`}</span>{gain !== null && <strong>+{nombre(gain)}</strong>}</p>
      <div className={`pari__choix ${classe}`}>{children}</div>
    </div>
  );
}

/** − ou + : un appui, un pas ; le doigt posé, la mise défile de plus en plus vite. */
function BoutonPas({ nom, icone, bloque, surPas }: { nom: string; icone: "plus" | "moins"; bloque: boolean; surPas: (rang: number) => void }) {
  const minuteur = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const defile = useRef(false);
  const pas = useRef(surPas);
  useEffect(() => {
    pas.current = surPas;
  });
  const lacher = () => clearTimeout(minuteur.current);
  // Arrivé au bout (ou hors ligne), le bouton se grise : il ne recevra plus la fin de l’appui.
  useEffect(() => {
    if (bloque) {
      clearTimeout(minuteur.current);
      defile.current = false;
    }
    return () => clearTimeout(minuteur.current);
  }, [bloque]);
  const poser = () => {
    lacher();
    defile.current = false;
    let rang = 0;
    const suivant = () => {
      defile.current = true;
      rang += 1;
      pas.current(rang);
      minuteur.current = setTimeout(suivant, REPETITION_MS);
    };
    minuteur.current = setTimeout(suivant, APPUI_LONG_MS);
  };
  return (
    <Bouton
      variante="secondaire"
      taille="carre"
      aria-label={nom}
      disabled={bloque}
      onPointerDown={poser}
      onPointerUp={lacher}
      onPointerCancel={lacher}
      onPointerLeave={lacher}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        // L’appui long a déjà tout fait ; son relâchement ne compte pas pour un pas de plus.
        if (!defile.current) pas.current(0);
        defile.current = false;
      }}
    >
      <Icone nom={icone} />
    </Bouton>
  );
}

function Resultat({ suivi, enPause }: { suivi: SuiviPari; enPause: boolean }) {
  const { pari, montrer } = suivi;
  const debut = useRef(montrer);
  useEffect(() => {
    if (!enPause) debut.current();
  }, [enPause]);
  if (!pari.resultat) return null;
  const t = texteResultat(pari.resultat, pari.serie);
  return (
    <div className="tel__corps attente">
      <EcranCentre
        titre={t.titre}
        geant={t.delta === null ? undefined : <span className="pari__gain"><span>{t.delta < 0 ? "−" : "+"}{nombre(Math.abs(t.delta))}</span><Piece taille={48} /><span className="sr-only">{Math.abs(t.delta) > 1 ? "pièces" : "pièce"}</span></span>}
        ton={t.delta !== null && t.delta < 0 ? "perte" : "neutre"}
        note={t.serie && <Serie n={pari.serie} bareme={pari.bareme}>{t.serie}</Serie>}
      >
        {t.detail && <b>{t.detail}</b>}
      </EcranCentre>
    </div>
  );
}
