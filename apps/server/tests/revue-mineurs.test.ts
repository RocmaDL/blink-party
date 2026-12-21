// Défauts mineurs de la revue : télé qui arrive pendant une attente, échéance de la Station.
import { describe, expect, it } from "vitest";
import { avancerJusquaEtape, banc3, installer, lancerDeImpose } from "./aides.js";

describe("télé et échéance de la Station", () => {
  it("tele_arrive_pendant_attente : l’attente passe en mode « attendre la télé » avec le délai de secours", () => {
    const banc = banc3();
    banc.partie.agir("j1", { type: "lancer_de" });
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(1000); // durée prévue 1,5 s, sans télé
    banc.partie.teleArrivee();
    banc.horloge.avancer(1000); // 2 s : sans la correction, l’étape serait déjà passée
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(2400); // 4,4 s < 1,5 + 3 s
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("station_echeance_apres_deconnexion : l’échéance suit le nouveau minuteur, le retour reprend l’échéance d’origine", () => {
    const banc = banc3();
    banc.partie.s.caseBlink = "A1";
    installer(banc, { j1: { position: "A2", pieces: 30 } });
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "route", "j1");
    banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
    avancerJusquaEtape(banc, "station", "j1");
    const station = banc.partie.s.station;
    expect(station?.ouverte).toBe(true);
    const echeance = station?.fenetreFinA;
    expect(echeance).toBe(banc.horloge.maintenant() + 8000);
    banc.horloge.avancer(2000);
    banc.partie.deconnecter("j1");
    expect(station?.fenetreFinA).toBe(banc.horloge.maintenant() + 1500);
    banc.horloge.avancer(500);
    banc.partie.rejoindre("appareil-1");
    // Le retour ne rallonge pas la fenêtre : elle se ferme à l’échéance d’origine.
    expect(station?.fenetreFinA).toBe(echeance);
  });
});
