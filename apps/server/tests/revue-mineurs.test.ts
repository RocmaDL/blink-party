// Défauts mineurs de la revue : télé qui arrive pendant une attente, joueur qui décroche à la Station.
import { dureeMs } from "@blink/shared";
import { describe, expect, it } from "vitest";
import { avancerJusquaEtape, banc3, entrerALaHalte, installer, lancerDeImpose } from "./aides.js";

describe("télé et Station", () => {
  it("tele_arrive_pendant_attente : l’attente passe en mode « attendre la télé » avec le délai de secours", () => {
    const banc = banc3();
    banc.partie.agir("j1", { type: "lancer_de" });
    expect(banc.partie.s.etape).toBe("de");
    const prevue = dureeMs("de");
    const secours = dureeMs("secours_marge");
    banc.horloge.avancer(prevue - 500); // avant la durée prévue, sans télé
    banc.partie.teleArrivee();
    banc.horloge.avancer(1000); // après la durée prévue : sans la correction, l’étape serait déjà passée
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(secours - 600); // 0,1 s avant prévue + secours
    expect(banc.partie.s.etape).toBe("de");
    banc.horloge.avancer(200);
    expect(banc.partie.s.etape).not.toBe("de");
  });

  it("station_apres_deconnexion : elle se ferme 1,5 s après le départ, sauf si le joueur revient à temps", () => {
    const banc = banc3();
    banc.partie.s.caseBlink = "A1";
    installer(banc, { j1: { position: "A2", pieces: 30 } });
    lancerDeImpose(banc, 6);
    avancerJusquaEtape(banc, "route", "j1");
    banc.partie.agir("j1", { type: "choisir_route", direction: "A4" });
    entrerALaHalte(banc);
    expect(banc.partie.s.station?.ouverte).toBe(true);
    const depuis = banc.partie.etatPublic().attente?.depuis;
    banc.horloge.avancer(2000);
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(1000);
    banc.partie.rejoindre("appareil-1");
    banc.horloge.avancer(60_000);
    expect(banc.partie.s.station?.ouverte).toBe(true);
    expect(banc.partie.etatPublic().attente).toEqual({ joueurs: ["j1"], depuis }); // l’attente garde son heure
    banc.partie.deconnecter("j1");
    banc.horloge.avancer(1600);
    expect(banc.partie.s.station?.ouverte).not.toBe(true);
  });
});
