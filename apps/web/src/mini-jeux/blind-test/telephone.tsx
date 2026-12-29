// Blind test, le téléphone : deux cases qui se cochent, un champ libre, les indices de la télé recopiés à la même heure.

import { useRef, useState } from "react";
import { BLIND_TEST_TEXTE_MAX, type CaseBlindTest, type IndiceBlindTest, type MessageBlindTest, type PasBlindTest, type VueTelephoneBlindTest } from "@blink/shared";
import { BandeauTour, Bouton, Champ, EcranCentre, Gabarit, Icone, Message, Minuteur } from "../../composants";
import { nombre, pluriel } from "../../lib/format";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { nomCategorie, nomExtrait, retourEssai } from "./textes";
import "./telephone-blind-test.css";

export function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneBlindTest>(vue, ["intro", "annonce", "saisie", "revelation", "classement", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Blind test" note="Monte le son de la télé">
        <p>{v?.etape === "intro" ? v.regle : "Écris le titre et l’artiste de la musique qui passe à la télé."}</p>
        {v?.etape === "intro" && <p><b>{pluriel(v.manches, "extrait", "extraits")}, une catégorie différente à chaque fois</b></p>}
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre
        surtitre="Ton rang"
        geant={v.rang}
        note={v.issue.gagnant ? `Trouvés\u00a0: ${pluriel(v.titres, "titre", "titres")} et ${pluriel(v.artistes, "artiste", "artistes")}` : v.issue.departage}
      >
        <b>{nombre(v.score)}</b> {v.score > 1 ? "points" : "point"}
      </EcranCentre>
    );
  }

  if (v.etape === "classement") {
    return (
      <EcranCentre surtitre="Ton rang pour l’instant" geant={v.rang} note={`Encore ${pluriel(v.manches - v.joues, "extrait", "extraits")}`}>
        <b>{nombre(v.score)}</b> {v.score > 1 ? "points" : "point"}
      </EcranCentre>
    );
  }

  if (v.etape === "annonce") {
    return (
      <>
        <BandeauTour variante="attente" moi={false} consigne="Écoute la télé" />
        <EcranCentre surtitre={nomExtrait(v)} titre={v.categorie.nom} note={v.categorie.demande}>
          {v.categorie.precision && <p>{v.categorie.precision}</p>}
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "revelation") {
    const { oeuvre, titre, artiste, annee } = v.morceau;
    return (
      <>
        <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
        <EcranCentre surtitre={nomExtrait(v)} geant={v.points > 0 ? `+${nombre(v.points)}` : "Raté"} ton={v.points > 0 ? "neutre" : "perte"} note={v.entrainement ? "Pour s’exercer, ça ne compte pas" : `Total\u00a0: ${nombre(v.score)}`}>
          <p><b>{oeuvre ?? titre}</b></p>
          <p>{oeuvre ? `«\u00a0${titre}\u00a0», ${artiste}` : `${artiste}, ${annee}`}</p>
          <Cases cases={v.cases} finies />
        </EcranCentre>
      </>
    );
  }

  return <Saisie key={`${v.entrainement}-${v.manche}`} v={v} maintenant={maintenant} envoyer={envoyer} />;
}

type VueSaisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;

/** Près de la fin, le téléphone dit au serveur que son joueur écrit encore : la réponse attend qu’il ait fini. */
const FIN_PROCHE_MS = 6_000;
const SIGNAL_MS = 2_000;

function Saisie({ v, maintenant, envoyer }: { v: VueSaisie } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  const [texte, setTexte] = useState("");
  const signaleA = useRef(0);
  const toutTrouve = v.cases.every((c) => c.trouve !== null);
  const valide = texte.trim().length > 0 && !toutTrouve;
  const retour = retourEssai(v);
  const indices = v.indices.length > 0 && !v.complet;
  // Dès qu’un essai a répondu ou qu’un indice est là, la règle est comprise : la place leur revient.
  const note = toutTrouve ? "Regarde la télé" : v.complet ? "Le bonus, si tu le connais." : retour || indices ? null : "Autant d’essais que tu veux, une erreur ne coûte rien.";

  const ecrire = (suite: string) => {
    setTexte(suite);
    const a = maintenant();
    if (!suite.trim() || v.complet || v.finA - a > FIN_PROCHE_MS || a - signaleA.current < SIGNAL_MS) return;
    signaleA.current = a;
    envoyer({ manche: v.manche, ecrit: true } satisfies MessageBlindTest);
  };

  const valider = () => {
    if (!valide) return;
    envoyer({ manche: v.manche, texte: texte.trim() } satisfies MessageBlindTest);
    setTexte("");
  };

  return (
    <>
      <BandeauTour variante="tous" moi={!v.complet} repondu={v.complets} attendus={v.attendus} consigne={v.complet ? undefined : v.categorie.demande} />
      <Gabarit
        variante="clavier"
        consigne={v.pas.length > 0 ? <Etape pas={v.pas} /> : <><b>{nomCategorie(v.categorie)}</b><span className="bt-tel-extrait">, {nomExtrait(v).toLowerCase()}</span></>}
        minuteur={<Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={note && <p>{note}</p>}
      >
        <div className={`bt-tel-saisie${retour ? " bt-tel-saisie--retour" : ""}`}>
          {!toutTrouve && (
            <Champ
              etiquette="Ta réponse"
              etiquetteMasquee
              valeur={texte}
              surChange={ecrire}
              surValide={valider}
              maxLength={BLIND_TEST_TEXTE_MAX}
              autoCapitalize="off"
              placeholder={`ex.\u00a0: ${v.exemple}`}
              action={<Bouton taille="carre" aria-label="Envoyer" disabled={!valide} onPointerDown={(e) => e.preventDefault()} onClick={valider}><Icone nom="droite" /></Bouton>}
            />
          )}
          <Cases cases={v.cases} />
          {retour && <Message key={v.essais} variante={retour.variante}>{retour.texte}</Message>}
          {indices && <Indices indices={v.indices} />}
        </div>
      </Gabarit>
    </>
  );
}

/** « Titre » et « Artiste » : elles se cochent et montrent ce qui est trouvé. */
function Cases({ cases, finies = false }: { cases: CaseBlindTest[]; finies?: boolean }) {
  return (
    <ul className={`bt-cases${finies ? " bt-cases--finies" : ""}`} aria-label="Ce que tu as trouvé">
      {cases.map((c) => (
        <li key={c.cle} className={`bt-case${c.trouve === null ? "" : " bt-case--faite"}`}>
          <span className="bt-case__nom">
            <Icone nom={c.trouve === null ? "autre" : "coche"} />
            {c.nom}
            {c.points > 0 && <b>+{nombre(c.points)}</b>}
          </span>
          <span className="bt-case__texte">{c.trouve ?? (finies ? "pas trouvé" : c.bonus ? "chanson ou interprète" : "à trouver")}</span>
        </li>
      ))}
    </ul>
  );
}

function Indices({ indices }: { indices: IndiceBlindTest[] }) {
  return (
    <dl className="bt-tel-indices" aria-label="Indices">
      {indices.map((i, n) => (
        <div key={n}>
          <dt>{i.etiquette}{"\u00a0"}:</dt>
          <dd>{i.texte}</dd>
        </div>
      ))}
    </dl>
  );
}

/** L’entraînement : une étape à la fois, à la place de la catégorie. Le clavier cache la moitié de l’écran, la liste entière est à la télé. */
function Etape({ pas }: { pas: PasBlindTest[] }) {
  const n = Math.max(0, pas.findIndex((p) => !p.fait));
  const fini = pas.every((p) => p.fait);
  return fini ? <b>Bravo, tu as tout trouvé.</b> : <><b>{`Étape\u00a0${n + 1} sur\u00a0${pas.length}\u00a0:`}</b> {pas[n]?.texte}</>;
}
