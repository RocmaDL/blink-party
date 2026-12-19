import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { detecterPlateforme, estInstallee, pleinEcranDisponible, contenuTuto, estPlateforme, PLATEFORMES, libelleOuvrirNavigateur } = (await import(
  new URL("./plein-ecran.ts", import.meta.url).href
)) as typeof import("./plein-ecran");

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1",
  iphoneFirefox:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15",
  ipadMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  samsung:
    "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
  firefoxAndroid: "Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0",
  instagramIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 Instagram 340.0.0.12.109 (iPhone14,5; iOS 17_5; fr_FR; fr; scale=3.00; 1170x2532; 612345678)",
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UP1A.231105.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.122 Mobile Safari/537.36 Instagram 340.0.0.30.109 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 7; panther; panther; fr_FR; 612345678)",
  whatsappAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UP1A.231105.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.122 Mobile Safari/537.36",
  whatsappIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  bureau:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

describe("détection de la plateforme", () => {
  it("reconnaît Safari sur iPhone", () => assert.equal(detecterPlateforme(UA.iphoneSafari), "ios-safari"));
  it("reconnaît Chrome et Firefox sur iPhone comme autres navigateurs iOS", () => {
    assert.equal(detecterPlateforme(UA.iphoneChrome), "ios-autre");
    assert.equal(detecterPlateforme(UA.iphoneFirefox), "ios-autre");
  });
  it("reconnaît un iPad qui se présente comme un Mac", () => {
    assert.equal(detecterPlateforme(UA.ipadMac, { pointsTactiles: 5 }), "ios-safari");
    assert.equal(detecterPlateforme(UA.ipadMac, { pointsTactiles: 0 }), "bureau");
  });
  it("reconnaît Chrome, Samsung Internet et Firefox sur Android", () => {
    assert.equal(detecterPlateforme(UA.androidChrome), "android-chrome");
    assert.equal(detecterPlateforme(UA.samsung), "android-samsung");
    assert.equal(detecterPlateforme(UA.firefoxAndroid), "android-firefox");
  });
  it("reconnaît les navigateurs intégrés (Instagram, WhatsApp)", () => {
    assert.equal(detecterPlateforme(UA.instagramIos), "integre");
    assert.equal(detecterPlateforme(UA.instagramAndroid), "integre");
    assert.equal(detecterPlateforme(UA.whatsappAndroid), "integre");
    assert.equal(detecterPlateforme(UA.whatsappIos), "integre");
  });
  it("classe un navigateur de bureau à part", () => assert.equal(detecterPlateforme(UA.bureau), "bureau"));
});

describe("installation et plein écran", () => {
  it("détecte une application déjà installée", () => {
    assert.equal(estInstallee({ modeAffichage: (n) => n === "standalone" }), true);
    assert.equal(estInstallee({ modeAffichage: (n) => n === "fullscreen" }), true);
    assert.equal(estInstallee({ modeAffichage: () => false, standaloneIos: true }), true);
    assert.equal(estInstallee({ modeAffichage: () => false }), false);
  });
  it("lit la disponibilité du plein écran, préfixe webkit compris", () => {
    assert.equal(pleinEcranDisponible({ fullscreenEnabled: true }), true);
    assert.equal(pleinEcranDisponible({ webkitFullscreenEnabled: true }), true);
    assert.equal(pleinEcranDisponible({}), false);
  });
});

describe("tutos", () => {
  it("donne un tuto de trois étapes pour chaque plateforme d’installation", () => {
    for (const p of PLATEFORMES.filter((x) => x !== "integre")) assert.equal(contenuTuto(p).etapes.length, 3, p);
  });
  it("propose Safari aux autres navigateurs iOS", () => {
    assert.match(contenuTuto("ios-autre").note ?? "", /Safari/);
  });
  it("décrit l’étape du navigateur intégré sans promettre de revenir", () => {
    const tuto = contenuTuto("integre");
    assert.equal(tuto.etapes[0]?.texte, "Chrome ou Safari, selon ton téléphone.");
    assert.doesNotMatch(tuto.etapes[0]?.texte ?? "", /reviens/);
  });
  it("nomme le bouton du navigateur intégré selon ce qu’il fait", () => {
    assert.equal(libelleOuvrirNavigateur(UA.instagramAndroid), "Ouvrir dans Chrome");
    assert.equal(libelleOuvrirNavigateur(UA.instagramIos), "Copier l’adresse");
  });
  it("valide un nom de plateforme", () => {
    assert.equal(estPlateforme("ios-safari"), true);
    assert.equal(estPlateforme("windows"), false);
  });
});
