import { useState } from "react";
import { PLATEAU_POTAGER_SATURNE as plateau, plateauParId, type Plateau } from "@blink/shared";
import type { Exemple } from "../types";
import { MiniCarte } from "./MiniCarte";

const cases = plateau.cases.map((c) => c.id);
const placer = <J,>(joueurs: J[]) => joueurs.map((j, i) => ({ ...j, position: cases[(i * 9 + 2) % cases.length]! }));
/** Suit le plateau pas à pas, sans prendre de navette. */
const avancer = (de: string, pas: number, liens: Plateau["liens"] = plateau.liens): string[] => {
  const suite = liens.find((l) => l.de === de && l.navette === undefined);
  return pas === 0 || !suite ? [de] : [de, ...avancer(suite.vers, pas - 1, liens)];
};
const fourche = plateau.cases.find((c) => plateau.liens.filter((l) => l.de === c.id && l.navette === undefined).length > 1)!.id;
const [a, b] = plateau.liens.filter((l) => l.de === fourche && l.navette === undefined).map((l) => [fourche, ...avancer(l.vers, 4)]) as [string[], string[]];
const boite = (hauteur: number) => ({ width: "100%", maxWidth: 360, height: hauteur });

const port = plateauParId("port-brume")!;

export const exemples: Exemple[] = [
  {
    nom: "Au repos",
    surface: "telephone",
    variante: "petite",
    Rendu: ({ joueur, joueurs }) => <div style={boite(240)}><MiniCarte plateau={plateau} joueurs={placer(joueurs)} moiId={joueur.id} actifId={joueurs[1]?.id} caseBlink={cases[20]!} navettes={[1]} tournesol="est" citerne={17} pousses={([1, 2, 3] as const).map((stade, i) => ({ caseId: cases[9 + 4 * i]!, couleur: joueur.couleur, stade }))} surAppui={() => {}} etiquette="Agrandir la carte" /></div>,
  },
  {
    nom: "Plein écran",
    surface: "telephone",
    variante: "grande",
    Rendu: ({ joueur, joueurs }) => <div style={boite(340)}><MiniCarte variante="grande" plateau={plateau} joueurs={placer(joueurs)} moiId={joueur.id} actifId={joueur.id} caseBlink={cases[20]!} navettes={[1, 2]} tournesol="ouest" citerne={32} pousses={([1, 2, 3] as const).map((stade, i) => ({ caseId: cases[9 + 4 * i]!, couleur: joueur.couleur, stade }))} /></div>,
  },
  {
    nom: "Le décor de Port-Brume",
    surface: "telephone",
    variante: "grande",
    Rendu: ({ joueur, joueurs }) => <div style={boite(400)}><MiniCarte variante="grande" decor="port" plateau={port} joueurs={joueurs.map((j, i) => ({ ...j, position: port.cases[(i * 5 + 3) % port.cases.length]!.id }))} moiId={joueur.id} actifId={joueur.id} caseBlink={port.premierBlink} navettes={[1, 2]} /></div>,
  },
  {
    nom: "Une navette raccourcit la route du Blink",
    surface: "telephone",
    variante: "grande",
    Rendu: ({ joueur }) => {
      const vol = plateau.liens.find((l) => l.navette === 2)!;
      const arrivee = avancer(vol.vers, 3);
      return <div style={boite(340)}><MiniCarte variante="grande" plateau={plateau} joueurs={[{ ...joueur, position: vol.de }]} moiId={joueur.id} actifId={joueur.id} caseBlink={arrivee.at(-1)!} navettes={[1, 2]} gains={new Map([[2, 16]])} itineraire={{ cases: [vol.de, ...arrivee], blink: true }} /></div>;
    },
  },
  {
    nom: "Choisir un quartier",
    surface: "telephone",
    variante: "petite",
    Rendu: function ChoisirQuartier({ joueur, joueurs }) {
      const [choisi, setChoisi] = useState<string | null>("port");
      return <div style={boite(320)}><MiniCarte plateau={plateau} joueurs={placer(joueurs)} moiId={joueur.id} caseBlink={cases[20]!} quartiers={[{ id: "potager", nom: "Potager" }, { id: "port", nom: "Port" }, { id: "verger", nom: "Verger" }]} quartierChoisi={choisi} surQuartier={setChoisi} etiquette="Choisis un quartier" /></div>;
    },
  },
  {
    nom: "Deux trajets",
    surface: "telephone",
    variante: "petite",
    Rendu: ({ joueur }) => (
      <div style={boite(240)}>
        <MiniCarte
          plateau={plateau}
          joueurs={[{ ...joueur, position: fourche }]}
          moiId={joueur.id}
          actifId={joueur.id}
          caseBlink={a[3]!}
          trajets={[{ id: "a", repere: "A", cases: a, certaines: a.length }, { id: "b", repere: "B", cases: b, certaines: 3 }]}
          surTrajet={() => {}}
        />
      </div>
    ),
  },
];
