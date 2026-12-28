// « Ça va sauter » : le clavier, les lettres mises en valeur, le débit des messages, la place des joueurs.
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const m = (await import(new URL("./ca-va-sauter/logique.ts", import.meta.url).href)) as typeof import("./ca-va-sauter/logique");

describe("Ça va sauter : le clavier", () => {
  it("lit un clavier d’ordinateur sans accent, et ignore les autres touches", () => {
    assert.deepEqual(["a", "É", "ç", "ù", "Z"].map(m.lettreDeTouche), ["A", "E", "C", "U", "Z"]);
    assert.deepEqual(["Shift", "1", "-", " ", "œ", "Dead", ""].map(m.lettreDeTouche), [null, null, null, null, null, null, null]);
  });

  it("s’arrête à la longueur maximale et efface la dernière lettre", () => {
    assert.equal(m.ajouterLettre("TAB", "L", 4), "TABL");
    assert.equal(m.ajouterLettre("TABL", "E", 4), "TABL");
    assert.equal(m.effacerLettre("TAB"), "TA");
    assert.equal(m.effacerLettre(""), "");
  });

  it("dit quelles lettres manquent pour la vie bonus", () => {
    assert.deepEqual(m.lettresManquantes("ABCDE", "BD"), ["A", "C", "E"]);
    assert.deepEqual(m.lettresManquantes("ABC", "ABC"), []);
  });
});

describe("Ça va sauter : les lettres mises en valeur", () => {
  const ecrire = (mot: string, lettres: string) => m.mettreEnValeur(mot, lettres).map((x) => (x.cle ? `[${x.texte}]` : x.texte)).join("");

  it("au début, au milieu, à la fin, ou tout le mot", () => {
    assert.equal(ecrire("TABLEAU", "TAB"), "[TAB]LEAU");
    assert.equal(ecrire("ETABLIR", "TAB"), "E[TAB]LIR");
    assert.equal(ecrire("PLAGE", "GE"), "PLA[GE]");
    assert.equal(ecrire("OUI", "OUI"), "[OUI]");
  });

  it("une seule fois, dans l’ordre et à la suite seulement", () => {
    assert.equal(ecrire("TENTENTE", "TEN"), "[TEN]TENTE");
    assert.equal(ecrire("BATEAU", "TAB"), "BATEAU");
    assert.deepEqual(m.mettreEnValeur("", "TAB"), []);
    assert.deepEqual(m.mettreEnValeur("MOT", ""), [{ texte: "MOT", cle: false }]);
  });
});

/** Une horloge à la main : `avancer` lance ce qui est dû. */
function fausseHorloge() {
  let t = 0;
  let taches: { a: number; action: () => void }[] = [];
  return {
    maintenant: () => t,
    apres: (ms: number, action: () => void) => {
      const tache = { a: t + ms, action };
      taches.push(tache);
      return () => {
        taches = taches.filter((x) => x !== tache);
      };
    },
    avancer(ms: number) {
      const fin = t + ms;
      for (;;) {
        const prochaine = taches.filter((x) => x.a <= fin).sort((a, b) => a.a - b.a)[0];
        if (!prochaine) break;
        t = prochaine.a;
        taches = taches.filter((x) => x !== prochaine);
        prochaine.action();
      }
      t = fin;
    },
  };
}

describe("Ça va sauter : le débit des messages", () => {
  const monter = () => {
    const h = fausseHorloge();
    const envois: { t: number; valeur: string }[] = [];
    return { h, envois, debit: m.creerDebit((valeur) => envois.push({ t: h.maintenant(), valeur }), 170, h) };
  };

  it("envoie la première frappe tout de suite, et toujours la dernière", () => {
    const { h, envois, debit } = monter();
    for (const f of ["T", "TA", "TAB"]) {
      debit.pousser(f);
      h.avancer(40);
    }
    assert.deepEqual(envois.map((e) => e.valeur), ["T"]);
    h.avancer(500);
    assert.deepEqual(envois, [{ t: 0, valeur: "T" }, { t: 170, valeur: "TAB" }]);
  });

  it("ne dépasse jamais six messages par seconde, même en tapant sans arrêt", () => {
    const { h, envois, debit } = monter();
    for (let i = 0; i < 200; i++) {
      debit.pousser("A".repeat(i % 25));
      h.avancer(23);
    }
    h.avancer(1000);
    for (const e of envois) assert.ok(envois.filter((x) => x.t >= e.t && x.t < e.t + 1000).length <= 6);
    assert.equal(envois.at(-1)?.valeur, "A".repeat(199 % 25));
  });

  it("vide la frappe retenue avant le mot, sans la renvoyer ensuite", () => {
    const { h, envois, debit } = monter();
    debit.pousser("T");
    debit.pousser("TA");
    debit.vider();
    debit.vider();
    h.avancer(1000);
    assert.deepEqual(envois.map((e) => e.valeur), ["T", "TA"]);
  });

  it("n’envoie plus rien une fois arrêté", () => {
    const { h, envois, debit } = monter();
    debit.pousser("T");
    debit.pousser("TA");
    debit.arreter();
    h.avancer(1000);
    assert.deepEqual(envois.map((e) => e.valeur), ["T"]);
  });
});

describe("Ça va sauter : la mèche", () => {
  it("quatre temps, dans l’ordre, et la peur ne redescend jamais", () => {
    assert.deepEqual([1, 0.51, 0.5, 0.25, 0.24, 0.001, 0].map(m.tempsDe), ["calme", "calme", "inquiet", "inquiet", "panique", "panique", "dedans"]);
    for (let r = 1; r > 0; r -= 0.01) {
      const apres = r - 0.01;
      assert.ok(m.chaleur(apres) >= m.chaleur(r));
      assert.ok(m.gonfle(apres) >= m.gonfle(r));
      assert.ok(m.entreDeuxTics(apres) <= m.entreDeuxTics(r));
      assert.ok(m.hauteurDuTic(apres) >= m.hauteurDuTic(r));
    }
    assert.equal(m.chaleur(1), 0);
    assert.equal(m.chaleur(0), 1);
  });

  it("la flamme descend à vitesse constante jusqu’au bouchon de la bombe", () => {
    const pas = Array.from({ length: 101 }, (_, i) => m.boutDeMeche(1 - i / 100));
    for (let i = 1; i <= 100; i++) {
      assert.ok(pas[i]!.y > pas[i - 1]!.y, "jamais vers le haut");
      const d = Math.hypot(pas[i]!.x - pas[i - 1]!.x, pas[i]!.y - pas[i - 1]!.y);
      assert.ok(d > 2.5 && d < 4.5, `pas de ${d.toFixed(2)} px`);
    }
    // Le bouchon va de 50 à 104 px : la flamme finit derrière lui.
    assert.ok(pas[100]!.y > 50 && pas[100]!.y < 104);
  });
});

describe("Ça va sauter : le cercle", () => {
  const cercle = m.CERCLE;

  it("tourne dans le sens des aiguilles d’une montre, sans personne juste au-dessus de la bombe", () => {
    for (let n = 2; n <= 8; n++) {
      const places = m.placesDuCercle(n, cercle);
      assert.equal(places.length, n);
      assert.ok(places.every((p) => p.y > cercle.y || Math.abs(p.x - cercle.x) >= 200), `${n} joueurs`);
      const angles = places.map((p) => (p.angle + 360) % 360);
      assert.deepEqual(angles, [...angles].sort((a, b) => a - b));
    }
  });

  it("de 3 à 8 joueurs, deux blocs voisins (300 × 164) ne se touchent jamais", () => {
    for (let n = 3; n <= 8; n++) {
      const places = m.placesDuCercle(n, cercle);
      places.forEach((a, i) =>
        places.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.x - b.x) >= 300 || Math.abs(a.y - b.y) >= 164, `${n} joueurs`)),
      );
      assert.ok(places.every((p) => p.x >= 150 && p.x <= 1728 - 150), `${n} joueurs : pseudos dans la zone sûre`);
      // Sous le centre : 82 px de pion et de pseudo, puis le mot (70 px) et la raison d’un refus (40 px).
      assert.ok(places.every((p) => p.y + 82 + 110 <= 972), `${n} joueurs : mot et raison dans la zone sûre`);
    }
  });

  it("dit ce qui a départagé une manche finie au temps", () => {
    assert.equal(m.finAuTemps([0, 2, 0]), null);
    assert.equal(m.finAuTemps([1, 2, 0]), "vies");
    assert.equal(m.finAuTemps([1, 0, 1]), "mots");
    assert.equal(m.finAuTemps([0, 0]), null);
  });

  it("laisse voir l’aiguille entre la bombe et le joueur juste dessous", () => {
    for (const n of [3, 5, 7]) {
      const dessous = m.placesDuCercle(n, cercle).find((p) => p.x === cercle.x)!;
      assert.equal(Math.abs(dessous.angle), 180);
      // Pion actif : 132 px au plus, agrandi de 28 %, posé 38 px sous le point du joueur. Aiguille : 40 px de pointe.
      assert.ok(m.hauteurBombe(n) + m.rayonAiguille(180) + 40 <= dessous.y + 38 - 132 * 1.28, `${n} joueurs`);
    }
  });

  it("les lettres les plus larges restent entre les deux mains de la pancarte", () => {
    assert.equal(m.tailleDesLettres("US"), 112);
    assert.ok(m.tailleDesLettres("CHA") >= 104);
    // « MON » fait 3,23 fois la taille de la police (mesuré) : 316 px au plus.
    assert.ok(m.tailleDesLettres("MON") * 3.23 <= 316 && m.tailleDesLettres("MON") >= 90);
    assert.ok(m.tailleDesLettres("MMM") >= 72);
  });

  it("la bombe bondit vers le joueur sans que la mèche couvre personne", () => {
    for (let n = 2; n <= 8; n++) {
      const places = m.placesDuCercle(n, cercle);
      places.forEach((chez, i) => {
        const b = m.bondVers(chez, n, cercle);
        assert.ok(b.x * (chez.x - cercle.x) >= 0, "vers lui");
        const colonne = cercle.x + b.x;
        places.forEach((p, k) => {
          const vu = m.ecarter(p, { x: colonne });
          // Le nom d’un joueur du haut, jusqu’à 12 lettres (264 px), reste hors de la mèche et de sa flamme (60 px de chaque côté).
          if (m.enHaut(vu) && p.x !== cercle.x) assert.ok(Math.abs(vu.x - colonne) >= 60 + 132, `${n} joueurs, bombe chez ${i}, nom ${k}`);
          assert.ok(vu.x >= 150 && vu.x <= 1728 - 150);
          // Et ce pas de côté ne le colle pas à un autre joueur du haut.
          for (const [q, autre] of places.entries()) {
            const voisin = m.ecarter(autre, { x: colonne });
            if (q !== k && Math.abs(voisin.y - vu.y) < 120) assert.ok(Math.abs(voisin.x - vu.x) >= 270, `${n} joueurs, bombe chez ${i}, noms ${k} et ${q}`);
          }
        });
        // Pointe et coins de l’aiguille, contour compris : hors de la colonne de la mèche tant qu’elle vise plus bas.
        const a = (chez.angle * Math.PI) / 180;
        const r = m.rayonAiguille(chez.angle);
        for (const [x = 0, h = 0] of [[0, r + 44], [-40, r - 4], [40, r - 4]]) {
          const [ax, ay] = [x * Math.cos(a) + h * Math.sin(a), x * Math.sin(a) - h * Math.cos(a)];
          if (ay < -100) assert.ok(Math.abs(ax) >= 60, `${n} joueurs, angle ${Math.round(chez.angle)}`);
        }
      });
    }
  });

  it("en duel, les deux derniers se font face, le plus à gauche reste à gauche, les autres regardent", () => {
    const places = m.placesDuDuel(m.placesDuCercle(8, cercle), [1, 5], cercle);
    assert.ok(places[5]!.x < cercle.x && places[1]!.x > cercle.x);
    assert.equal(places[5]!.y, places[1]!.y);
    const autres = places.filter((_, i) => i !== 1 && i !== 5);
    assert.ok(autres.every((p) => p.y === m.DUEL.spectateurs));
    assert.equal(new Set(autres.map((p) => p.x)).size, 6);
  });

  it("l’aiguille avance toujours, même en repassant par le haut", () => {
    assert.equal(m.angleSuivant(0, 90), 90);
    assert.equal(m.angleSuivant(350, 10), 370);
    assert.equal(m.angleSuivant(370, -30), 690);
    assert.equal(m.angleSuivant(90, 90), 90);
    assert.equal(m.angleSuivant(90, 89.9999), 90);
  });

  it("garde le mot tapé dans la zone sûre, même à 25 lettres", () => {
    for (const x of [150, 864, 1578]) {
      for (const n of [1, 12, 13, 18, 25]) {
        const centre = x + m.decalageDuMot(x, n, 1728);
        const demi = (n * m.tailleDuMot(n) * 0.7 + 40) / 2;
        assert.ok(centre - demi >= -1 && centre + demi <= 1729, `${x}, ${n} lettres`);
        assert.ok(m.tailleDuMot(n) >= 36);
        // Un joueur du haut : le mot ne passe pas devant la mèche, sauf s’il dépasse 17 lettres.
        if (x !== 864 && n <= 17) {
          const c = x + m.decalageDuMot(x, n, 1728, 864);
          assert.ok(Math.abs(c - 864) - demi >= m.DEMI_COLONNE - 1 || Math.abs(c - x) < 1, `${x}, ${n} lettres`);
        }
      }
    }
    assert.equal(m.decalageDuMot(864, 7, 1728), 0);
  });
});
