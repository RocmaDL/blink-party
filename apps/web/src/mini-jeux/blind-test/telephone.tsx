// Blind test, le téléphone : un champ libre, deux cases qui se remplissent, le dernier indice de la télé. Puis les points.

import { useRef, useState } from "react";
import { BLIND_TEST_TEXTE_MAX, type CaseBlindTest, type MessageBlindTest, type VueTelephoneBlindTest } from "@blink/shared";
import { BandeauTour, Bouton, Champ, classes, EcranCentre, Gabarit, Icone, Message, Minuteur } from "../../composants";
import { nombre, pluriel, rangOrdinal } from "../../lib/format";
import { useApresLaTele } from "../apres-la-tele";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { ceQuonCherche, nomCategorie, nomExtrait, retourEssai } from "./textes";
import "./telephone-blind-test.css";

type VueSaisie = Extract<VueTelephoneBlindTest, { etape: "saisie" }>;
type VueRevelation = Extract<VueTelephoneBlindTest, { etape: "revelation" }>;

export function Telephone({ vue, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneBlindTest>(vue, ["intro", "annonce", "saisie", "revelation", "classement", "resultats"]);
  if (v?.etape === "saisie") return <TelephoneSaisie key={`${v.entrainement}-${v.manche}`} v={v} maintenant={maintenant} envoyer={envoyer} />;
  return (
    <>
      <BandeauTour variante="attente" moi={false} consigne={v?.etape === "annonce" ? "Écoute la télé" : "Regarde la télé"} />
      {!v || v.etape === "intro" ? (
        <EcranCentre variante="intro" titre="Blind test" note="Monte le son de la télé">
          <span className="sr-only">{v ? `${v.regle} ${pluriel(v.manches, "extrait", "extraits")}, une catégorie différente à chaque fois.` : "Écris le titre et l’artiste de la musique qui passe à la télé."}</span>
        </EcranCentre>
      ) : v.etape === "annonce" ? (
        <EcranCentre variante="intro" surtitre={<span className="sr-only">{nomExtrait(v)}</span>} titre={v.categorie.nom} note={v.categorie.precision}>
          <span className="sr-only">{v.categorie.demande}</span>
        </EcranCentre>
      ) : v.etape === "revelation" ? (
        <TelephoneRevelation v={v} />
      ) : (
        <EcranCentre
          variante={v.rang === 1 ? "envoye" : "resultat"}
          regard={v.rang === 1 ? "clin" : "haut"}
          surtitre={<span className="sr-only">Ton rang{v.etape === "classement" && " pour l’instant"}</span>}
          geant={rangOrdinal(v.rang)}
          note={v.etape === "classement" ? `Encore ${pluriel(v.manches - v.joues, "extrait", "extraits")}` : v.issue.gagnant ? null : v.issue.departage}
        >
          <b>{nombre(v.score)}{"\u00a0"}{v.score > 1 ? "points" : "point"}</b>
          {v.etape === "resultats" && <span className="sr-only"> Trouvés{"\u00a0"}: {pluriel(v.titres, "titre", "titres")} et {pluriel(v.artistes, "artiste", "artistes")}</span>}
        </EcranCentre>
      )}
    </>
  );
}

/** La pochette s’ouvre d’abord à la télé : le téléphone retient son souffle. */
function TelephoneRevelation({ v }: { v: VueRevelation }) {
  const montre = useApresLaTele(900);
  if (!montre) return <EcranCentre geant="…" />;
  const { oeuvre, titre, artiste } = v.morceau;
  return (
    <EcranCentre
      key="montre"
      variante={v.points > 0 ? "envoye" : "resultat"}
      geant={v.points > 0 ? `+${nombre(v.points)}` : "Raté"}
      ton={v.points > 0 ? "neutre" : "perte"}
      regard={v.points > 0 ? "clin" : "decu"}
      note={!v.entrainement && `Total\u00a0: ${nombre(v.score)}`}
    >
      {oeuvre ? <><b>{oeuvre}</b><span className="sr-only">, {titre}, {artiste}</span></> : <><b>{titre}</b>, <span className="bt-tel-artiste">{artiste}</span></>}
    </EcranCentre>
  );
}

/** Près de la fin, le téléphone dit au serveur que son joueur écrit encore : la réponse attend qu’il ait fini. */
const FIN_PROCHE_MS = 6_000;
const SIGNAL_MS = 2_000;

function TelephoneSaisie({ v, maintenant, envoyer }: { v: VueSaisie } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  const [texte, setTexte] = useState("");
  const signaleA = useRef(0);
  const toutTrouve = v.cases.every((c) => c.trouve !== null);
  const valide = texte.trim().length > 0 && !toutTrouve;
  const retour = retourEssai(v);
  // La case qui se remplit suffit à dire « trouvé » ; un essai raté, lui, a besoin de mots.
  const muet = retour?.variante === "succes" && !v.dernier?.presque;
  // Le dernier indice qui sert encore : celui de l’artiste ne dit plus rien à qui l’a trouvé.
  const indice = v.complet ? undefined : v.indices.filter((i) => !v.cases.some((c) => c.trouve !== null && c.nom === i.etiquette)).at(-1);
  const classe = classes("bt-tel-saisie", retour && !muet && "bt-tel-saisie--retour");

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

  if (toutTrouve) {
    return (
      <>
        <BandeauTour variante="tous" moi={false} />
        <EcranCentre variante="envoye" coche regard="clin" geant={`+${nombre(v.points)}`}>
          <b>{v.cases[0]?.trouve}</b>, <span className="bt-tel-artiste">{v.cases[1]?.trouve}</span>
          <span className="sr-only">. {retour?.texte}</span>
        </EcranCentre>
      </>
    );
  }

  return (
    <>
      <BandeauTour variante="tous" moi />
      <Gabarit
        variante="clavier"
        envoye={v.points > 0}
        consigne={
          <>
            {/* À l’entraînement, une étape à la fois. */}
            <b>{v.pas.find((p) => !p.fait)?.texte ?? (v.complet ? "Le bonus, si tu le connais" : ceQuonCherche(v.categorie))}</b>
            <span className="sr-only">{nomCategorie(v.categorie)}, {nomExtrait(v).toLowerCase()}</span>
          </>
        }
        minuteur={<Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={v.entrainement && !retour && !indice && <p>Autant d’essais que tu veux, une erreur ne coûte rien.</p>}
      >
        <div className={classe}>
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
          <ul className="bt-cases" aria-label="Ce que tu as trouvé">
            {v.cases.map((c) => <TelephoneCase key={c.cle} c={c} />)}
          </ul>
          {retour && (muet ? <p className="sr-only" role="status">{retour.texte}</p> : <Message key={`essai-${v.essais}`} variante={retour.variante}>{retour.texte}</Message>)}
          {indice && <p className="bt-tel-indice" key={`indice-${v.indices.length}`}>{indice.etiquette}{"\u00a0"}: <b>{indice.texte}</b></p>}
        </div>
      </Gabarit>
    </>
  );
}

/** « Titre » ou « Bonus : chanson ou interprète » : une case vide, puis ce qui est trouvé, écrit juste ; la consigne n’y est plus. */
function TelephoneCase({ c }: { c: CaseBlindTest }) {
  if (c.trouve === null) return <li className="bt-case">{c.nom}<span className="sr-only"> à trouver</span></li>;
  return (
    <li className="bt-case bt-case--faite">
      <span className="bt-case__nom"><Icone nom="coche" />{c.nom.split("\u00a0:")[0]}<b>+{nombre(c.points)}</b></span>
      <span className="bt-case__texte">{c.trouve}</span>
    </li>
  );
}
