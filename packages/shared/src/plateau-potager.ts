// Généré depuis plateaux/potager.json par game-design/simulation/tracer_plateaux.py.
import type { Plateau } from "./plateau.js";

export const PLATEAU_POTAGER: Plateau = {
  "id": "potager",
  "nom": "Potager de Saturne",
  "mecaniques": [
    "pousses",
    "tournesol",
    "citerne",
    "cueillette"
  ],
  "ouverture": {
    "rouges": 0.1,
    "paris": 0.2,
    "boutique": 0.35,
    "jardin": 0.45,
    "chaos": 0.6,
    "pie": 0.7,
    "final": 0.9
  },
  "ouvreCases": {
    "rouge": "rouges",
    "boutique": "boutique",
    "cadeau": "boutique",
    "chaos": "chaos",
    "vol_blink": "pie",
    "cueillette": "jardin"
  },
  "evenements": [
    "panier_garni",
    "blink_brade",
    "jour_bleu",
    "colis_perdu",
    "vent_dans_le_dos",
    "vote_blink",
    "un_de_pour_tous",
    "floraison",
    "grand_arrosage",
    "citrouille_geante"
  ],
  "premierBlink": "P21",
  "cases": [
    {
      "id": "D0",
      "x": -9.92,
      "y": -15.38,
      "z": 2.8,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "depart",
      "angle": 0
    },
    {
      "id": "P00",
      "x": -7.52,
      "y": -10.48,
      "z": 2.46,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "P01",
      "x": -4.08,
      "y": -11.94,
      "z": 2.52,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "P02",
      "x": -0.48,
      "y": -12.49,
      "z": 2.46,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "serre",
      "angle": 0
    },
    {
      "id": "P03",
      "x": 3.08,
      "y": -12.18,
      "z": 2.35,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 0
    },
    {
      "id": "P04",
      "x": 6.41,
      "y": -11.07,
      "z": 2.26,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "P05",
      "x": 9.36,
      "y": -9.19,
      "z": 2.2,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "chaos",
      "angle": -90
    },
    {
      "id": "P06",
      "x": 11.72,
      "y": -6.61,
      "z": 2.17,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": -90
    },
    {
      "id": "P07",
      "x": 13.25,
      "y": -3.49,
      "z": 2.13,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "boutique",
      "angle": -90
    },
    {
      "id": "P08",
      "x": 13.8,
      "y": -0.0,
      "z": 2.02,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": -90
    },
    {
      "id": "P09",
      "x": 13.24,
      "y": 3.53,
      "z": 1.84,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "cadeau",
      "angle": -90
    },
    {
      "id": "P10",
      "x": 11.6,
      "y": 6.77,
      "z": 1.62,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": -90
    },
    {
      "id": "P11",
      "x": 9.04,
      "y": 9.45,
      "z": 1.41,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": -90
    },
    {
      "id": "P12",
      "x": 5.77,
      "y": 11.36,
      "z": 1.29,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "serre",
      "angle": 180
    },
    {
      "id": "P13",
      "x": 2.04,
      "y": 12.36,
      "z": 1.3,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 180
    },
    {
      "id": "P14",
      "x": -1.87,
      "y": 12.38,
      "z": 1.41,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "chaos",
      "angle": 180
    },
    {
      "id": "P15",
      "x": -5.72,
      "y": 11.37,
      "z": 1.53,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "vol_blink",
      "angle": 180
    },
    {
      "id": "P16",
      "x": -9.16,
      "y": 9.35,
      "z": 1.59,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 180
    },
    {
      "id": "P17",
      "x": -11.85,
      "y": 6.4,
      "z": 1.63,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 90
    },
    {
      "id": "P18",
      "x": -13.46,
      "y": 2.75,
      "z": 1.69,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "boutique",
      "angle": 90
    },
    {
      "id": "P19",
      "x": -13.73,
      "y": -1.22,
      "z": 1.83,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 90
    },
    {
      "id": "P20",
      "x": -12.67,
      "y": -4.96,
      "z": 2.05,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "cueillette",
      "angle": 90
    },
    {
      "id": "P21",
      "x": -10.48,
      "y": -8.13,
      "z": 2.29,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 90
    },
    {
      "id": "CS1",
      "x": 3.75,
      "y": -7.68,
      "z": 1.8,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "CS2",
      "x": 1.61,
      "y": -3.99,
      "z": 1.35,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 0
    },
    {
      "id": "C0",
      "x": 0.0,
      "y": 0.0,
      "z": 0.9,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "citerne",
      "angle": 0
    },
    {
      "id": "CE1",
      "x": 2.57,
      "y": 3.57,
      "z": 1.07,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "chaos",
      "angle": 0
    },
    {
      "id": "CE2",
      "x": 5.59,
      "y": 6.72,
      "z": 1.24,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "CO1",
      "x": -3.66,
      "y": 2.67,
      "z": 1.14,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "cadeau",
      "angle": 0
    },
    {
      "id": "CO2",
      "x": -7.61,
      "y": 4.8,
      "z": 1.39,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    }
  ],
  "liens": [
    {
      "de": "P00",
      "vers": "P01"
    },
    {
      "de": "P01",
      "vers": "P02"
    },
    {
      "de": "P02",
      "vers": "P03"
    },
    {
      "de": "P03",
      "vers": "P04"
    },
    {
      "de": "P04",
      "vers": "P05"
    },
    {
      "de": "P05",
      "vers": "P06"
    },
    {
      "de": "P06",
      "vers": "P07"
    },
    {
      "de": "P07",
      "vers": "P08"
    },
    {
      "de": "P08",
      "vers": "P09"
    },
    {
      "de": "P09",
      "vers": "P10"
    },
    {
      "de": "P10",
      "vers": "P11"
    },
    {
      "de": "P11",
      "vers": "P12"
    },
    {
      "de": "P12",
      "vers": "P13"
    },
    {
      "de": "P13",
      "vers": "P14"
    },
    {
      "de": "P14",
      "vers": "P15"
    },
    {
      "de": "P15",
      "vers": "P16"
    },
    {
      "de": "P16",
      "vers": "P17"
    },
    {
      "de": "P17",
      "vers": "P18"
    },
    {
      "de": "P18",
      "vers": "P19"
    },
    {
      "de": "P19",
      "vers": "P20"
    },
    {
      "de": "P20",
      "vers": "P21"
    },
    {
      "de": "P21",
      "vers": "P00"
    },
    {
      "de": "D0",
      "vers": "P00",
      "sensUnique": true
    },
    {
      "de": "P04",
      "vers": "CS1"
    },
    {
      "de": "CS1",
      "vers": "CS2"
    },
    {
      "de": "CS2",
      "vers": "C0"
    },
    {
      "de": "C0",
      "vers": "CE1",
      "aiguillage": "est"
    },
    {
      "de": "CE1",
      "vers": "CE2"
    },
    {
      "de": "CE2",
      "vers": "P11"
    },
    {
      "de": "C0",
      "vers": "CO1",
      "aiguillage": "ouest"
    },
    {
      "de": "CO1",
      "vers": "CO2"
    },
    {
      "de": "CO2",
      "vers": "P17"
    }
  ],
  "emplacementsBlink": [
    "P00",
    "P01",
    "P04",
    "P06",
    "P10",
    "P11",
    "P16",
    "P17",
    "P21",
    "CS1",
    "CE2",
    "CO2"
  ],
  "nomsRoutes": {
    "P04>P05": "Route principale",
    "P04>CS1": "Vers la Clairière",
    "C0>CE1": "Vers la Serre",
    "C0>CO1": "Vers la Cueillette",
    "P11>P10": "Route principale",
    "P11>CE2": "Vers la Clairière",
    "P17>P16": "Route principale",
    "P17>CO2": "Vers la Clairière"
  }
};
