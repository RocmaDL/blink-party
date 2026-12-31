// Généré depuis game-design/plateaux/anneau-navettes.json (voir les règles des navettes dans ce fichier).
import type { Plateau } from "./plateau.js";

export const PLATEAU_ANNEAU_NAVETTES: Plateau = {
  "id": "anneau-navettes",
  "nom": "Anneau et navettes",
  "mecaniques": [
    "navettes"
  ],
  "ouverture": {
    "rouges": 0.15,
    "paris": 0.25,
    "navettes": 0.3,
    "boutique": 0.45,
    "chaos": 0.6,
    "attractions": 0.75,
    "final": 0.9
  },
  "ouvreCases": {
    "rouge": "rouges",
    "boutique": "boutique",
    "cadeau": "boutique",
    "chaos": "chaos",
    "serre": "attractions",
    "lunette": "attractions",
    "cueillette": "attractions",
    "vol_blink": "attractions"
  },
  "premierBlink": "",
  "cases": [
    {
      "id": "A0",
      "type": "boutique",
      "x": 0.5,
      "y": 0.08,
      "emplacementBlink": false
    },
    {
      "id": "A1",
      "type": "bleue",
      "x": 0.609,
      "y": 0.094,
      "emplacementBlink": true
    },
    {
      "id": "A2",
      "type": "rouge",
      "x": 0.71,
      "y": 0.136,
      "emplacementBlink": false
    },
    {
      "id": "A3",
      "type": "bleue",
      "x": 0.797,
      "y": 0.203,
      "emplacementBlink": false
    },
    {
      "id": "A4",
      "type": "chaos",
      "x": 0.864,
      "y": 0.29,
      "emplacementBlink": false
    },
    {
      "id": "A5",
      "type": "bleue",
      "x": 0.906,
      "y": 0.391,
      "emplacementBlink": true
    },
    {
      "id": "A6",
      "type": "bleue",
      "x": 0.92,
      "y": 0.5,
      "emplacementBlink": false
    },
    {
      "id": "A7",
      "type": "rouge",
      "x": 0.906,
      "y": 0.609,
      "emplacementBlink": false
    },
    {
      "id": "A8",
      "type": "boutique",
      "x": 0.864,
      "y": 0.71,
      "emplacementBlink": false
    },
    {
      "id": "A9",
      "type": "bleue",
      "x": 0.797,
      "y": 0.797,
      "emplacementBlink": true
    },
    {
      "id": "A10",
      "type": "boutique",
      "x": 0.71,
      "y": 0.864,
      "emplacementBlink": false
    },
    {
      "id": "A11",
      "type": "bleue",
      "x": 0.609,
      "y": 0.906,
      "emplacementBlink": false
    },
    {
      "id": "A12",
      "type": "chaos",
      "x": 0.5,
      "y": 0.92,
      "emplacementBlink": false
    },
    {
      "id": "A13",
      "type": "bleue",
      "x": 0.391,
      "y": 0.906,
      "emplacementBlink": true
    },
    {
      "id": "A14",
      "type": "boutique",
      "x": 0.29,
      "y": 0.864,
      "emplacementBlink": false
    },
    {
      "id": "A15",
      "type": "rouge",
      "x": 0.203,
      "y": 0.797,
      "emplacementBlink": false
    },
    {
      "id": "A16",
      "type": "bleue",
      "x": 0.136,
      "y": 0.71,
      "emplacementBlink": true
    },
    {
      "id": "A17",
      "type": "cadeau",
      "x": 0.094,
      "y": 0.609,
      "emplacementBlink": false
    },
    {
      "id": "A18",
      "type": "rouge",
      "x": 0.08,
      "y": 0.5,
      "emplacementBlink": false
    },
    {
      "id": "A19",
      "type": "bleue",
      "x": 0.094,
      "y": 0.391,
      "emplacementBlink": false
    },
    {
      "id": "A20",
      "type": "boutique",
      "x": 0.136,
      "y": 0.29,
      "emplacementBlink": false
    },
    {
      "id": "A21",
      "type": "bleue",
      "x": 0.203,
      "y": 0.203,
      "emplacementBlink": true
    },
    {
      "id": "A22",
      "type": "boutique",
      "x": 0.29,
      "y": 0.136,
      "emplacementBlink": false
    },
    {
      "id": "A23",
      "type": "chaos",
      "x": 0.391,
      "y": 0.094,
      "emplacementBlink": false
    },
    {
      "id": "N1a",
      "type": "bleue",
      "x": 0.628,
      "y": 0.423,
      "emplacementBlink": false
    },
    {
      "id": "N1b",
      "type": "rouge",
      "x": 0.459,
      "y": 0.643,
      "emplacementBlink": false
    },
    {
      "id": "N2a",
      "type": "chaos",
      "x": 0.502,
      "y": 0.649,
      "emplacementBlink": false
    },
    {
      "id": "N2b",
      "type": "bleue",
      "x": 0.396,
      "y": 0.393,
      "emplacementBlink": false
    },
    {
      "id": "N3a",
      "type": "vol_blink",
      "x": 0.37,
      "y": 0.428,
      "emplacementBlink": false
    },
    {
      "id": "N3b",
      "type": "bleue",
      "x": 0.645,
      "y": 0.464,
      "emplacementBlink": false
    }
  ],
  "liens": [
    {
      "de": "A0",
      "vers": "A1"
    },
    {
      "de": "A1",
      "vers": "A2"
    },
    {
      "de": "A2",
      "vers": "A3"
    },
    {
      "de": "A3",
      "vers": "A4"
    },
    {
      "de": "A4",
      "vers": "A5"
    },
    {
      "de": "A5",
      "vers": "A6"
    },
    {
      "de": "A6",
      "vers": "A7"
    },
    {
      "de": "A7",
      "vers": "A8"
    },
    {
      "de": "A8",
      "vers": "A9"
    },
    {
      "de": "A9",
      "vers": "A10"
    },
    {
      "de": "A10",
      "vers": "A11"
    },
    {
      "de": "A11",
      "vers": "A12"
    },
    {
      "de": "A12",
      "vers": "A13"
    },
    {
      "de": "A13",
      "vers": "A14"
    },
    {
      "de": "A14",
      "vers": "A15"
    },
    {
      "de": "A15",
      "vers": "A16"
    },
    {
      "de": "A16",
      "vers": "A17"
    },
    {
      "de": "A17",
      "vers": "A18"
    },
    {
      "de": "A18",
      "vers": "A19"
    },
    {
      "de": "A19",
      "vers": "A20"
    },
    {
      "de": "A20",
      "vers": "A21"
    },
    {
      "de": "A21",
      "vers": "A22"
    },
    {
      "de": "A22",
      "vers": "A23"
    },
    {
      "de": "A23",
      "vers": "A0"
    },
    {
      "de": "A3",
      "vers": "N1a",
      "navette": 1
    },
    {
      "de": "N1a",
      "vers": "N1b"
    },
    {
      "de": "N1b",
      "vers": "A14",
      "navetteRetour": 1
    },
    {
      "de": "A11",
      "vers": "N2a",
      "navette": 2
    },
    {
      "de": "N2a",
      "vers": "N2b"
    },
    {
      "de": "N2b",
      "vers": "A22",
      "navetteRetour": 2
    },
    {
      "de": "A19",
      "vers": "N3a",
      "navette": 3
    },
    {
      "de": "N3a",
      "vers": "N3b"
    },
    {
      "de": "N3b",
      "vers": "A6",
      "navetteRetour": 3
    }
  ],
  "emplacementsBlink": [
    "A1",
    "A5",
    "A9",
    "A13",
    "A16",
    "A21"
  ]
};
