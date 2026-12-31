// Généré depuis plateaux/potager-saturne.json.
import type { Plateau } from "./plateau.js";

export const PLATEAU_POTAGER_SATURNE: Plateau = {
  "id": "potager-saturne",
  "nom": "Grand Saturne",
  "mecaniques": [
    "pousses",
    "tournesol",
    "citerne",
    "cueillette",
    "lunette",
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
  "premierBlink": "P11",
  "cases": [
    {
      "id": "D0",
      "x": -1,
      "y": -5.4,
      "z": 1.3,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "depart"
    },
    {
      "id": "P00",
      "x": 0,
      "y": 0,
      "z": 0.9,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P01",
      "x": 3,
      "y": 0,
      "z": 0.9,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P02",
      "x": 6,
      "y": 0,
      "z": 1.1,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P03",
      "x": 9,
      "y": 0,
      "z": 1.3,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P04",
      "x": 12,
      "y": 0,
      "z": 1.4,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "P05",
      "x": 15,
      "y": 0,
      "z": 1.5,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P06",
      "x": 18,
      "y": 0,
      "z": 1.6,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P07",
      "x": 21,
      "y": 0,
      "z": 1.7,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "boutique"
    },
    {
      "id": "P08",
      "x": 24,
      "y": 0,
      "z": 1.9,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P09",
      "x": 27,
      "y": 0,
      "z": 2.2,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P10",
      "x": 30,
      "y": 0,
      "z": 2.7,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "P11",
      "x": 30,
      "y": 3,
      "z": 3.1,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P12",
      "x": 30,
      "y": 6,
      "z": 3.4,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P13",
      "x": 30,
      "y": 9,
      "z": 3.7,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "cadeau"
    },
    {
      "id": "P14",
      "x": 30,
      "y": 12,
      "z": 3.9,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P15",
      "x": 30,
      "y": 15,
      "z": 3.9,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "P16",
      "x": 30,
      "y": 18,
      "z": 3.6,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P17",
      "x": 30,
      "y": 21,
      "z": 3.2,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "boutique"
    },
    {
      "id": "P18",
      "x": 30,
      "y": 24,
      "z": 2.7,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "P19",
      "x": 30,
      "y": 27,
      "z": 2.1,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P20",
      "x": 30,
      "y": 30,
      "z": 1.6,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P21",
      "x": 27,
      "y": 30,
      "z": 1.3,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P22",
      "x": 24,
      "y": 30,
      "z": 1.2,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P23",
      "x": 21,
      "y": 30,
      "z": 1.2,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "P24",
      "x": 18,
      "y": 30,
      "z": 1.2,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "cadeau"
    },
    {
      "id": "P25",
      "x": 15,
      "y": 30,
      "z": 1.3,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P26",
      "x": 12,
      "y": 30,
      "z": 1.4,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "boutique"
    },
    {
      "id": "P27",
      "x": 9,
      "y": 30,
      "z": 1.6,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P28",
      "x": 6,
      "y": 30,
      "z": 1.9,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P29",
      "x": 3,
      "y": 30,
      "z": 2.3,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P30",
      "x": 0,
      "y": 30,
      "z": 2.8,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P31",
      "x": 0,
      "y": 27,
      "z": 3.2,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "P32",
      "x": 0,
      "y": 24,
      "z": 3.6,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P33",
      "x": 0,
      "y": 21,
      "z": 3.9,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "P34",
      "x": 0,
      "y": 18,
      "z": 4.0,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P35",
      "x": 0,
      "y": 15,
      "z": 3.8,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "P36",
      "x": 0,
      "y": 12,
      "z": 3.4,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "boutique"
    },
    {
      "id": "P37",
      "x": 0,
      "y": 9,
      "z": 2.8,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "P38",
      "x": 0,
      "y": 6,
      "z": 2.2,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "cadeau"
    },
    {
      "id": "P39",
      "x": 0,
      "y": 3,
      "z": 1.5,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "B1a",
      "x": 9,
      "y": 5,
      "z": 1.3,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "serre"
    },
    {
      "id": "B1b",
      "x": 14,
      "y": 8,
      "z": 1.5,
      "quartier": "potager",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "B1c",
      "x": 19,
      "y": 8,
      "z": 1.7,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "cadeau"
    },
    {
      "id": "B1d",
      "x": 24,
      "y": 5,
      "z": 1.8,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "B2a",
      "x": 35,
      "y": 9,
      "z": 3.4,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "B2b",
      "x": 38,
      "y": 14,
      "z": 3.2,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "cadeau"
    },
    {
      "id": "B2c",
      "x": 38,
      "y": 19,
      "z": 3.0,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "lunette"
    },
    {
      "id": "B2d",
      "x": 35,
      "y": 24,
      "z": 2.8,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "B3a",
      "x": 21,
      "y": 35,
      "z": 1.3,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "B3b",
      "x": 16,
      "y": 38,
      "z": 1.4,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "B3c",
      "x": 11,
      "y": 38,
      "z": 1.5,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "vol_blink"
    },
    {
      "id": "B3d",
      "x": 6,
      "y": 35,
      "z": 1.7,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "B4a",
      "x": -5,
      "y": 21,
      "z": 3.5,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "B4b",
      "x": -8,
      "y": 15,
      "z": 3.2,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "cueillette"
    },
    {
      "id": "B4c",
      "x": -5,
      "y": 9,
      "z": 2.6,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "CS1",
      "x": 14.4,
      "y": 11.1,
      "z": 1.8,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "CS2",
      "x": 14.9,
      "y": 14.2,
      "z": 2.1,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "CN1",
      "x": 15,
      "y": 26.7,
      "z": 1.5,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "CN2",
      "x": 15,
      "y": 23.5,
      "z": 1.8,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "CN3",
      "x": 15,
      "y": 20.4,
      "z": 2.1,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "C0",
      "x": 15,
      "y": 17.4,
      "z": 2.3,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "citerne"
    },
    {
      "id": "CE1",
      "x": 18.7,
      "y": 17.3,
      "z": 2.6,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "CE2",
      "x": 22.4,
      "y": 17.4,
      "z": 3.0,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "CE3",
      "x": 26.2,
      "y": 17.7,
      "z": 3.3,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "CO1",
      "x": 11.4,
      "y": 16.7,
      "z": 2.5,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "CO2",
      "x": 7.9,
      "y": 15.2,
      "z": 2.8,
      "quartier": "clairiere",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "CO3",
      "x": 4.1,
      "y": 13.4,
      "z": 3.1,
      "quartier": "clairiere",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "EA1",
      "x": 31.3,
      "y": -2.8,
      "z": 2.5,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "EA2",
      "x": 35.0,
      "y": 0.0,
      "z": 2.9,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "rouge"
    },
    {
      "id": "EA3",
      "x": 36.4,
      "y": 4.4,
      "z": 3.2,
      "quartier": "observatoire",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "EB1",
      "x": 34.4,
      "y": 28.4,
      "z": 2.3,
      "quartier": "observatoire",
      "emplacementBlink": false,
      "type": "chaos"
    },
    {
      "id": "EB2",
      "x": 31.6,
      "y": 33.4,
      "z": 1.9,
      "quartier": "port",
      "emplacementBlink": false,
      "type": "boutique"
    },
    {
      "id": "EB3",
      "x": 26.6,
      "y": 35.2,
      "z": 1.6,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "EC1",
      "x": 1.0,
      "y": 34.3,
      "z": 2.1,
      "quartier": "port",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "EC2",
      "x": -3.3,
      "y": 31.0,
      "z": 2.6,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "cadeau"
    },
    {
      "id": "EC3",
      "x": -5.3,
      "y": 26.0,
      "z": 3.1,
      "quartier": "verger",
      "emplacementBlink": false,
      "type": "boutique"
    },
    {
      "id": "CV1",
      "x": 3.4,
      "y": 8.0,
      "z": 2.3,
      "quartier": "verger",
      "emplacementBlink": true,
      "type": "bleue"
    },
    {
      "id": "CV2",
      "x": 6.3,
      "y": 6.5,
      "z": 1.8,
      "quartier": "potager",
      "emplacementBlink": false,
      "type": "rouge"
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
      "vers": "P22"
    },
    {
      "de": "P22",
      "vers": "P23"
    },
    {
      "de": "P23",
      "vers": "P24"
    },
    {
      "de": "P24",
      "vers": "P25"
    },
    {
      "de": "P25",
      "vers": "P26"
    },
    {
      "de": "P26",
      "vers": "P27"
    },
    {
      "de": "P27",
      "vers": "P28"
    },
    {
      "de": "P28",
      "vers": "P29"
    },
    {
      "de": "P29",
      "vers": "P30"
    },
    {
      "de": "P30",
      "vers": "P31"
    },
    {
      "de": "P31",
      "vers": "P32"
    },
    {
      "de": "P32",
      "vers": "P33"
    },
    {
      "de": "P33",
      "vers": "P34"
    },
    {
      "de": "P34",
      "vers": "P35"
    },
    {
      "de": "P35",
      "vers": "P36"
    },
    {
      "de": "P36",
      "vers": "P37"
    },
    {
      "de": "P37",
      "vers": "P38"
    },
    {
      "de": "P38",
      "vers": "P39"
    },
    {
      "de": "P39",
      "vers": "P00"
    },
    {
      "de": "P02",
      "vers": "B1a"
    },
    {
      "de": "B1a",
      "vers": "B1b"
    },
    {
      "de": "B1b",
      "vers": "B1c"
    },
    {
      "de": "B1c",
      "vers": "B1d"
    },
    {
      "de": "B1d",
      "vers": "P08"
    },
    {
      "de": "P12",
      "vers": "B2a"
    },
    {
      "de": "B2a",
      "vers": "B2b"
    },
    {
      "de": "B2b",
      "vers": "B2c"
    },
    {
      "de": "B2c",
      "vers": "B2d"
    },
    {
      "de": "B2d",
      "vers": "P18"
    },
    {
      "de": "P22",
      "vers": "B3a"
    },
    {
      "de": "B3a",
      "vers": "B3b"
    },
    {
      "de": "B3b",
      "vers": "B3c"
    },
    {
      "de": "B3c",
      "vers": "B3d"
    },
    {
      "de": "B3d",
      "vers": "P28"
    },
    {
      "de": "P32",
      "vers": "B4a"
    },
    {
      "de": "B4a",
      "vers": "B4b"
    },
    {
      "de": "B4b",
      "vers": "B4c"
    },
    {
      "de": "B4c",
      "vers": "P38"
    },
    {
      "de": "P03",
      "vers": "P24",
      "navette": 1,
      "sensUnique": true
    },
    {
      "de": "P13",
      "vers": "P34",
      "navette": 2,
      "sensUnique": true
    },
    {
      "de": "P23",
      "vers": "P04",
      "navette": 3,
      "sensUnique": true
    },
    {
      "de": "D0",
      "vers": "P00",
      "sensUnique": true
    },
    {
      "de": "B1b",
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
      "de": "P25",
      "vers": "CN1"
    },
    {
      "de": "CN1",
      "vers": "CN2"
    },
    {
      "de": "CN2",
      "vers": "CN3"
    },
    {
      "de": "CN3",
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
      "vers": "CE3"
    },
    {
      "de": "CE3",
      "vers": "P16"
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
      "vers": "CO3"
    },
    {
      "de": "CO3",
      "vers": "P36"
    },
    {
      "de": "P09",
      "vers": "EA1"
    },
    {
      "de": "EA1",
      "vers": "EA2"
    },
    {
      "de": "EA2",
      "vers": "EA3"
    },
    {
      "de": "EA3",
      "vers": "B2a"
    },
    {
      "de": "B2d",
      "vers": "EB1"
    },
    {
      "de": "EB1",
      "vers": "EB2"
    },
    {
      "de": "EB2",
      "vers": "EB3"
    },
    {
      "de": "EB3",
      "vers": "B3a"
    },
    {
      "de": "B3d",
      "vers": "EC1"
    },
    {
      "de": "EC1",
      "vers": "EC2"
    },
    {
      "de": "EC2",
      "vers": "EC3"
    },
    {
      "de": "EC3",
      "vers": "B4a"
    },
    {
      "de": "P37",
      "vers": "CV1"
    },
    {
      "de": "CV1",
      "vers": "CV2"
    },
    {
      "de": "CV2",
      "vers": "B1a"
    }
  ],
  "emplacementsBlink": [
    "P00",
    "P01",
    "P02",
    "P05",
    "P09",
    "P11",
    "P12",
    "P14",
    "P16",
    "P20",
    "P22",
    "P27",
    "P29",
    "P30",
    "P32",
    "P34",
    "P37",
    "B1b",
    "B2a",
    "B2d",
    "B3b",
    "B3d",
    "B4a",
    "B4c",
    "CS1",
    "CN1",
    "CN3",
    "CE1",
    "CE3",
    "CO1",
    "CO3",
    "EA1",
    "EA3",
    "EB3",
    "EC1",
    "CV1"
  ],
  "nomsRoutes": {
    "P02>P03": "Route principale",
    "P02>B1a": "Vers la Serre",
    "P03>P04": "Route principale",
    "P03>P24": "Navette vers le Port",
    "P09>P10": "Route principale",
    "P09>EA1": "Vers la Lunette",
    "P12>P13": "Route principale",
    "P12>B2a": "Vers la Lunette",
    "P13>P14": "Route principale",
    "P13>P34": "Navette vers le Verger",
    "P22>P23": "Route principale",
    "P22>B3a": "Vers la Pie",
    "P23>P24": "Route principale",
    "P23>P04": "Navette vers le Potager",
    "P25>P26": "Route principale",
    "P25>CN1": "Vers la Clairière",
    "P32>P33": "Route principale",
    "P32>B4a": "Vers la Cueillette",
    "P37>P38": "Route principale",
    "P37>CV1": "Vers la Serre",
    "B1b>B1c": "Route principale",
    "B1b>CS1": "Vers la Clairière",
    "B2d>P18": "Route principale",
    "B2d>EB1": "Route extérieure",
    "B3d>P28": "Route principale",
    "B3d>EC1": "Route extérieure",
    "C0>CE1": "Vers l’Observatoire",
    "C0>CO1": "Vers le Verger",
    "P08>P07": "Route principale",
    "P08>B1d": "Vers la Serre",
    "P16>P15": "Route principale",
    "P16>CE3": "Vers la Clairière",
    "P18>P17": "Route principale",
    "P18>B2d": "Vers la Lunette",
    "P28>P27": "Route principale",
    "P28>B3d": "Vers la Pie",
    "P36>P35": "Route principale",
    "P36>CO3": "Vers la Clairière",
    "P38>P37": "Route principale",
    "P38>B4c": "Vers la Cueillette",
    "B1a>P02": "Route principale",
    "B1a>CV2": "Vers le Verger",
    "B2a>P12": "Route principale",
    "B2a>EA3": "Vers le Potager",
    "B3a>P22": "Route principale",
    "B3a>EB3": "Vers l’Observatoire",
    "B4a>P32": "Route principale",
    "B4a>EC3": "Vers le Port",
    "C0>CS2": "Vers le Potager",
    "C0>CN3": "Vers le Port"
  }
};
