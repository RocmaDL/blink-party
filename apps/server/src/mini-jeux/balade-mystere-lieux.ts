// Lieux du mini-jeu « Balade mystère » : une balade filmée sur YouTube par lieu.
// Chaque vidéo a été vérifiée le 21/12/2026 : elle existe et accepte l’intégration (réponse 200 de l’oEmbed YouTube,
// titre et chaîne relevés). Les coordonnées sont celles du centre-ville ou du quartier filmé quand le titre le nomme.
// La seconde de départ est tirée au hasard par le jeu entre 15 % et 70 % de la durée, pour éviter le générique.
// Ajouter un lieu : vérifier l’oEmbed (https://www.youtube.com/oembed?format=json&url=…), puis l’ajouter ici.

export interface LieuVideo {
  ville: string;
  pays: string;
  lat: number;
  lon: number;
  /** Identifiant de la vidéo YouTube. */
  video: string;
  /** Durée de la vidéo en secondes. */
  dureeS: number;
  /** Chaîne qui a filmé la balade (crédit affiché à la révélation). */
  chaine: string;
}

export const LIEUX_BALADE: readonly LieuVideo[] = [
  { ville: "Lisbonne", pays: "Portugal", lat: 38.7107, lon: -9.1366, video: "-vDgWvpkK8w", dureeS: 11084, chaine: "Tourister" },
  { ville: "New York", pays: "États-Unis", lat: 40.758, lon: -73.9855, video: "1aedKShR1rA", dureeS: 14368, chaine: "WALKS and the CITY" },
  { ville: "Paris", pays: "France", lat: 48.8566, lon: 2.3522, video: "wGyppW5i59I", dureeS: 5184, chaine: "City Walk Tours" },
  { ville: "Londres", pays: "Royaume-Uni", lat: 51.5074, lon: -0.1278, video: "qdQDdyufVHc", dureeS: 4336, chaine: "Meri Walks in LONDON" },
  { ville: "Rome", pays: "Italie", lat: 41.9028, lon: 12.4964, video: "KddgxG8u4W4", dureeS: 3438, chaine: "Roma Walks | Roma Walking Tours" },
  { ville: "Barcelone", pays: "Espagne", lat: 41.3874, lon: 2.1686, video: "4OQ9_NPdr7Q", dureeS: 6941, chaine: "Ambient Explorers" },
  { ville: "Amsterdam", pays: "Pays-Bas", lat: 52.3676, lon: 4.9041, video: "EtxCpMzu1GY", dureeS: 3224, chaine: "Atmos Walks" },
  { ville: "Prague", pays: "Tchéquie", lat: 50.0875, lon: 14.4213, video: "VZrcZLJ0HUM", dureeS: 13768, chaine: "HP Walking Tours" },
  { ville: "Istanbul", pays: "Turquie", lat: 41.0082, lon: 28.9784, video: "rwrJZgHHRi8", dureeS: 7291, chaine: "Walking OZ" },
  { ville: "Marrakech", pays: "Maroc", lat: 31.6295, lon: -7.9811, video: "cYEW3sjXZhY", dureeS: 4845, chaine: "LADmob" },
  { ville: "Le Caire", pays: "Égypte", lat: 30.0477, lon: 31.2623, video: "2mGAKmK2zTk", dureeS: 16228, chaine: "World Wanderings – 4K Walking Tours" },
  { ville: "Le Cap", pays: "Afrique du Sud", lat: -33.9249, lon: 18.4241, video: "BSxV9nUfDAU", dureeS: 2606, chaine: "Atmos Walks" },
  { ville: "Nairobi", pays: "Kenya", lat: -1.2864, lon: 36.8172, video: "RXWjAdAVZRE", dureeS: 2041, chaine: "Anthony Walks" },
  { ville: "Bombay", pays: "Inde", lat: 18.94, lon: 72.8347, video: "DFQO7Zn-KM4", dureeS: 11454, chaine: "LADmob" },
  { ville: "Bangkok", pays: "Thaïlande", lat: 13.7563, lon: 100.5018, video: "I0dwuTwaegc", dureeS: 2268, chaine: "VISUAL THAILAND" },
  { ville: "Hanoï", pays: "Viêt Nam", lat: 21.0341, lon: 105.8516, video: "xId3cHWsta4", dureeS: 12877, chaine: "World Wanderings – 4K Walking Tours" },
  { ville: "Séoul", pays: "Corée du Sud", lat: 37.5636, lon: 126.9826, video: "fzckrXp4zIg", dureeS: 11023, chaine: "Seoul Walker" },
  { ville: "Hong Kong", pays: "Chine", lat: 22.2819, lon: 114.1589, video: "NLubGdhZRk8", dureeS: 9777, chaine: "Walking OZ" },
  { ville: "Singapour", pays: "Singapour", lat: 1.2903, lon: 103.852, video: "0XiEnht3keI", dureeS: 6469, chaine: "Walking OZ" },
  { ville: "Sydney", pays: "Australie", lat: -33.8688, lon: 151.2093, video: "g87CX6rro3o", dureeS: 5314, chaine: "Atmos Walks" },
  { ville: "Melbourne", pays: "Australie", lat: -37.8136, lon: 144.9631, video: "Prz2VJOdtEE", dureeS: 12285, chaine: "HP Walking Tours" },
  { ville: "Rio de Janeiro", pays: "Brésil", lat: -22.9068, lon: -43.1729, video: "pSIioH1wdDY", dureeS: 2423, chaine: "TravelFlow WalkingTour" },
  { ville: "Buenos Aires", pays: "Argentine", lat: -34.6037, lon: -58.3816, video: "O_xXKUQVu2Q", dureeS: 7712, chaine: "BLA BLA WALKER 🐧 Tokyo Walking Tour" },
  { ville: "Mexico", pays: "Mexique", lat: 19.4326, lon: -99.1332, video: "G1rf62BvpuE", dureeS: 9703, chaine: "World Walking Tours" },
  { ville: "La Havane", pays: "Cuba", lat: 23.1367, lon: -82.3576, video: "63ARQhtaUPs", dureeS: 3050, chaine: "Walking Tours" },
  { ville: "Lima", pays: "Pérou", lat: -12.0464, lon: -77.0428, video: "xOrmMjRcLeg", dureeS: 8586, chaine: "Wandering Pete" },
  { ville: "San Francisco", pays: "États-Unis", lat: 37.7749, lon: -122.4194, video: "kQy6UV5IflY", dureeS: 6895, chaine: "Walking OZ" },
  { ville: "Chicago", pays: "États-Unis", lat: 41.8817, lon: -87.6278, video: "m5W2XMu69Cg", dureeS: 2889, chaine: "GWE" },
  { ville: "Montréal", pays: "Canada", lat: 45.5075, lon: -73.5544, video: "Vo8sbc7H630", dureeS: 9075, chaine: "World Wanderings – 4K Walking Tours" },
  { ville: "Vancouver", pays: "Canada", lat: 49.2827, lon: -123.1207, video: "faUNhaRLpMc", dureeS: 13932, chaine: "Prowalk Tours" },
  { ville: "Reykjavik", pays: "Islande", lat: 64.1466, lon: -21.9426, video: "9ujfdvob5XQ", dureeS: 5581, chaine: "POPtravel" },
  { ville: "Stockholm", pays: "Suède", lat: 59.3293, lon: 18.0686, video: "h2T4KRDsFlc", dureeS: 1312, chaine: "Scandi Travel – Walking in Stockholm 4K" },
  { ville: "Dubaï", pays: "Émirats arabes unis", lat: 25.078, lon: 55.134, video: "FneGZU96QpU", dureeS: 9626, chaine: "Walking OZ" },
  { ville: "Kyoto", pays: "Japon", lat: 34.9967, lon: 135.78, video: "SKJG4xqdH_0", dureeS: 7612, chaine: "Ambient Exploration" },
  { ville: "Venise", pays: "Italie", lat: 45.4375, lon: 12.3358, video: "2BfHMnDOteA", dureeS: 14187, chaine: "Prowalk Tours" },
  { ville: "Édimbourg", pays: "Royaume-Uni", lat: 55.9533, lon: -3.1883, video: "BEt5ld_Eflk", dureeS: 9394, chaine: "Tourister" },
  { ville: "Dublin", pays: "Irlande", lat: 53.3498, lon: -6.2603, video: "snsrj6CWPzI", dureeS: 11547, chaine: "World Wanderings – 4K Walking Tours" },
  { ville: "Berlin", pays: "Allemagne", lat: 52.52, lon: 13.405, video: "SQFtqpuA-mQ", dureeS: 2776, chaine: "Atmos Walks" },
  { ville: "Vienne", pays: "Autriche", lat: 48.2082, lon: 16.3738, video: "OCZnmT9y2Wc", dureeS: 5021, chaine: "Walking OZ" },
  { ville: "Budapest", pays: "Hongrie", lat: 47.4979, lon: 19.0402, video: "VvBy52kYmAQ", dureeS: 13392, chaine: "HP Walking Tours" },
  { ville: "Cracovie", pays: "Pologne", lat: 50.0614, lon: 19.9366, video: "DnF8dTLdkqU", dureeS: 3561, chaine: "Mostly Walking" },
  { ville: "Athènes", pays: "Grèce", lat: 37.9755, lon: 23.7348, video: "XCkagLmMWto", dureeS: 1202, chaine: "Wanna Walk" },
  { ville: "Taipei", pays: "Taïwan", lat: 25.033, lon: 121.5654, video: "qcNXcFD9jRU", dureeS: 3669, chaine: "World Wanderings – 4K Walking Tours" },
  { ville: "Bogota", pays: "Colombie", lat: 4.711, lon: -74.0721, video: "gb10D12nyOw", dureeS: 3620, chaine: "Camino Sombra" },
  { ville: "Carthagène des Indes", pays: "Colombie", lat: 10.4236, lon: -75.5478, video: "wJDXOqniU2M", dureeS: 6824, chaine: "World Watcher" },
  { ville: "Québec", pays: "Canada", lat: 46.8123, lon: -71.2145, video: "MVpHKNVqh58", dureeS: 5107, chaine: "Tingo Tango Walks" },
  { ville: "Séville", pays: "Espagne", lat: 37.3891, lon: -5.9845, video: "UPgPuvgZ-xA", dureeS: 5820, chaine: "European Walking Tours" },
  { ville: "Porto", pays: "Portugal", lat: 41.1496, lon: -8.611, video: "0x_iFgCuzNE", dureeS: 5537, chaine: "THE WALKING EUROPE" },
  { ville: "Naples", pays: "Italie", lat: 40.8518, lon: 14.2681, video: "lBVf-hd4f8c", dureeS: 3329, chaine: "PixelPulse Travels" },
  { ville: "Copenhague", pays: "Danemark", lat: 55.6761, lon: 12.5683, video: "AQqPG14QjJM", dureeS: 9098, chaine: "4K Urban Life" },
  { ville: "Oslo", pays: "Norvège", lat: 59.9139, lon: 10.7522, video: "qK8gxK0OAoM", dureeS: 1803, chaine: "NorwegianLarsen" },
  { ville: "Helsinki", pays: "Finlande", lat: 60.1699, lon: 24.9384, video: "J8W_LB6YqcI", dureeS: 3563, chaine: "Atmos Walks" },
  { ville: "Tokyo", pays: "Japon", lat: 35.6762, lon: 139.6503, video: "28ZjrtD_iL0", dureeS: 12604, chaine: "World Wanderings – 4K Walking Tours" },
];
