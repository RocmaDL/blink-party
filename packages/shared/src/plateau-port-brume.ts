// Généré depuis plateaux/port-brume.json par game-design/simulation/tracer_plateaux.py.
import type { Plateau } from "./plateau.js";

export const PLATEAU_PORT_BRUME: Plateau = {
  "id": "port-brume",
  "nom": "Port-Brume",
  "mecaniques": [
    "navettes"
  ],
  "ouverture": {
    "rouges": 0.1,
    "paris": 0.2,
    "boutique": 0.35,
    "pie": 0.5,
    "chaos": 0.65,
    "final": 0.9
  },
  "ouvreCases": {
    "rouge": "rouges",
    "boutique": "boutique",
    "cadeau": "boutique",
    "chaos": "chaos",
    "vol_blink": "pie"
  },
  "evenements": [
    "panier_garni",
    "blink_brade",
    "jour_bleu",
    "colis_perdu",
    "vent_dans_le_dos",
    "vote_blink",
    "un_de_pour_tous",
    "grand_depart"
  ],
  "premierBlink": "P12",
  "cases": [
    {
      "id": "D0",
      "x": 1.8,
      "y": -5.1,
      "z": 1.5,
      "quartier": "grue",
      "emplacementBlink": false,
      "type": "depart",
      "angle": 0
    },
    {
      "id": "P00",
      "x": 0.0,
      "y": 0.0,
      "z": 1.2,
      "quartier": "grue",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "P01",
      "x": 4.5,
      "y": 0.0,
      "z": 1.23,
      "quartier": "grue",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "P02",
      "x": 9.0,
      "y": 0.0,
      "z": 1.27,
      "quartier": "grue",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 0
    },
    {
      "id": "P03",
      "x": 13.5,
      "y": 0.0,
      "z": 1.3,
      "quartier": "grue",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "P04",
      "x": 18.0,
      "y": 0.0,
      "z": 1.33,
      "quartier": "grue",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 0
    },
    {
      "id": "P05",
      "x": 22.5,
      "y": 0.0,
      "z": 1.37,
      "quartier": "grue",
      "emplacementBlink": false,
      "type": "chaos",
      "angle": 0
    },
    {
      "id": "P06",
      "x": 27.0,
      "y": 0.0,
      "z": 1.4,
      "quartier": "grue",
      "emplacementBlink": false,
      "type": "boutique",
      "angle": -90
    },
    {
      "id": "P07",
      "x": 25.77,
      "y": 2.9,
      "z": 1.53,
      "quartier": "lanternes",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": -90
    },
    {
      "id": "P08",
      "x": 24.53,
      "y": 5.8,
      "z": 1.67,
      "quartier": "lanternes",
      "emplacementBlink": false,
      "type": "cadeau",
      "angle": -90
    },
    {
      "id": "P09",
      "x": 23.3,
      "y": 8.7,
      "z": 1.8,
      "quartier": "lanternes",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": -90
    },
    {
      "id": "P10",
      "x": 22.07,
      "y": 11.6,
      "z": 1.93,
      "quartier": "lanternes",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": -90
    },
    {
      "id": "P11",
      "x": 20.83,
      "y": 14.5,
      "z": 2.07,
      "quartier": "lanternes",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": -90
    },
    {
      "id": "P12",
      "x": 19.6,
      "y": 17.4,
      "z": 2.2,
      "quartier": "lanternes",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 180
    },
    {
      "id": "P13",
      "x": 16.55,
      "y": 17.4,
      "z": 2.18,
      "quartier": "lanternes",
      "emplacementBlink": false,
      "type": "chaos",
      "angle": 180
    },
    {
      "id": "P14",
      "x": 13.5,
      "y": 17.4,
      "z": 2.15,
      "quartier": "caisses",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 180
    },
    {
      "id": "P15",
      "x": 10.45,
      "y": 17.4,
      "z": 2.12,
      "quartier": "caisses",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 180
    },
    {
      "id": "P16",
      "x": 7.4,
      "y": 17.4,
      "z": 2.1,
      "quartier": "caisses",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 90
    },
    {
      "id": "P17",
      "x": 6.17,
      "y": 14.5,
      "z": 1.95,
      "quartier": "caisses",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 90
    },
    {
      "id": "P18",
      "x": 4.93,
      "y": 11.6,
      "z": 1.8,
      "quartier": "caisses",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 90
    },
    {
      "id": "P19",
      "x": 3.7,
      "y": 8.7,
      "z": 1.65,
      "quartier": "caisses",
      "emplacementBlink": false,
      "type": "boutique",
      "angle": 90
    },
    {
      "id": "P20",
      "x": 2.47,
      "y": 5.8,
      "z": 1.5,
      "quartier": "caisses",
      "emplacementBlink": false,
      "type": "cadeau",
      "angle": 90
    },
    {
      "id": "P21",
      "x": 1.23,
      "y": 2.9,
      "z": 1.35,
      "quartier": "caisses",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 90
    },
    {
      "id": "J1",
      "x": 15.9,
      "y": 21.4,
      "z": 2.4,
      "quartier": "jetee",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 180
    },
    {
      "id": "J2",
      "x": 15.9,
      "y": 24.7,
      "z": 2.6,
      "quartier": "jetee",
      "emplacementBlink": false,
      "type": "rouge",
      "angle": 180
    },
    {
      "id": "J3",
      "x": 15.9,
      "y": 28.0,
      "z": 2.8,
      "quartier": "jetee",
      "emplacementBlink": false,
      "type": "cadeau",
      "angle": 180
    },
    {
      "id": "J4",
      "x": 13.5,
      "y": 31.6,
      "z": 3.1,
      "quartier": "jetee",
      "emplacementBlink": false,
      "type": "vol_blink",
      "angle": 180
    },
    {
      "id": "J5",
      "x": 11.1,
      "y": 26.8,
      "z": 2.7,
      "quartier": "jetee",
      "emplacementBlink": false,
      "type": "chaos",
      "angle": 180
    },
    {
      "id": "J6",
      "x": 11.1,
      "y": 21.4,
      "z": 2.4,
      "quartier": "jetee",
      "emplacementBlink": true,
      "type": "bleue",
      "angle": 180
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
      "de": "P12",
      "vers": "J1"
    },
    {
      "de": "J1",
      "vers": "J2"
    },
    {
      "de": "J2",
      "vers": "J3"
    },
    {
      "de": "J3",
      "vers": "J4"
    },
    {
      "de": "J4",
      "vers": "J5"
    },
    {
      "de": "J5",
      "vers": "J6"
    },
    {
      "de": "J6",
      "vers": "P16"
    },
    {
      "de": "P03",
      "vers": "P10",
      "navette": 1,
      "sensUnique": true
    },
    {
      "de": "P09",
      "vers": "P17",
      "navette": 2,
      "sensUnique": true
    },
    {
      "de": "P18",
      "vers": "P04",
      "navette": 3,
      "sensUnique": true
    }
  ],
  "emplacementsBlink": [
    "P00",
    "P01",
    "P03",
    "P04",
    "P09",
    "P10",
    "P12",
    "P14",
    "P16",
    "P17",
    "P18",
    "J1",
    "J6"
  ],
  "nomsRoutes": {
    "P03>P04": "Route principale",
    "P03>P10": "Navette vers les Lanternes",
    "P09>P10": "Route principale",
    "P09>P17": "Navette vers les Caisses",
    "P18>P19": "Route principale",
    "P18>P04": "Navette vers la Grue",
    "P12>P13": "Route principale",
    "P12>J1": "Vers la jetée de la Pie",
    "P16>P15": "Route principale",
    "P16>J6": "Vers la jetée de la Pie"
  }
};
