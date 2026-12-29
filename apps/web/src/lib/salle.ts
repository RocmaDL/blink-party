"use client";

// Connexion temps réel au serveur de jeu (Colyseus) : une Télé ou un joueur, avec reconnexion automatique.

import { useCallback, useEffect, useRef, useState } from "react";
import { Client, type Room } from "@colyseus/sdk";
import {
  CODE_FERMETURE_AUTRE_ONGLET as CODE_AUTRE_ONGLET_PARTAGE,
  CODE_FERMETURE_JOUEUR_PARTI,
  CODE_REFUS_JETON_TELE,
  CODE_FERMETURE_JOUEUR_RETIRE,
  NOM_SALLE,
  type Evenement,
  type EtatPrive,
  type EtatPublic,
  type MessagesClient,
  type OptionsEntree,
} from "@blink/shared";
import { chargerConfig, urlServeur } from "./config";
import { HeureServeur } from "./heure-serveur";
import { surveillerVersion } from "./version-site";
import { CODE_FERMETURE_AUTRE_ONGLET, CODE_REFUS_JETON, ENTREE_MAX_MS, attenteReconnexion, avantDelai, doitRelancerAuRetour, estPartiePleine, garderNeufs, introuvableDefinitif, quatre001Definitif, reconnecterSoiMeme, sansPlace, sonder, type DebutConnexion, estRefusJetonTele, garderJetonTele, lireJetonTele } from "./reconnexion";

export type StatutSalle = "connexion" | "connecte" | "reconnexion" | "introuvable" | "retire" | "parti" | "ailleurs" | "refuse";

export interface VueMiniJeu {
  miniJeuId: string;
  vue: unknown;
}

export interface ErreurServeur {
  code: string;
  message: string;
  /** Identifiant pour distinguer deux erreurs identiques de suite. */
  n: number;
}

export interface Salle {
  statut: StatutSalle;
  etat: EtatPublic | null;
  prive: EtatPrive | null;
  vueMiniJeu: VueMiniJeu | null;
  /** Télé : l’écran du joueur dont c’est le tour, si elle l’a demandé (`tele:telephone`). */
  telephone: EtatPrive | null;
  erreur: ErreurServeur | null;
  /** Événements reçus et pas encore joués par le plateau Godot. */
  evenements: Evenement[];
  marquerJoues: (ids: string[]) => void;
  /** Télé : le plateau a fini de jouer ces événements. Les retire de la file et prévient le serveur (`tele:fini`). */
  confirmerJoues: (ids: string[]) => void;
  /** Horloge du serveur estimée à partir du dernier état, arrêtée pendant une pause. */
  maintenant: () => number;
  /** Pour les mises en scène de l’interface : appelé à chaque lot d’événements reçu. */
  abonnerEvenements: (cb: (lot: Evenement[]) => void) => () => void;
  envoyer: <K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => void;
  rejoindre: () => void;
  quitter: () => void;
}

// Salle créée par la page d’accueil : la page /tele/<CODE> la reprend au lieu de se reconnecter.
// Le serveur envoie l’état dès l’entrée, pendant la redirection : on le garde en tampon
// jusqu’à ce que useSalle branche ses propres écouteurs, sinon il serait perdu.
interface TamponSalle {
  etat: EtatPublic | null;
  prive: EtatPrive | null;
  vue: VueMiniJeu | null;
  evenements: Evenement[];
  detacher: () => void;
}
const sallesCreees = new Map<string, { room: Room; tampon: TamponSalle }>();

function stockageSession(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

// Les constantes copiées dans reconnexion.ts (modules testés sans @blink/shared) doivent rester identiques.
if (CODE_AUTRE_ONGLET_PARTAGE !== CODE_FERMETURE_AUTRE_ONGLET || CODE_REFUS_JETON_TELE !== CODE_REFUS_JETON) {
  console.error("[salle] constantes de reconnexion désalignées avec @blink/shared");
}

/** Branche des écouteurs provisoires qui gardent les derniers messages reçus. */
function mettreEnTampon(room: Room): TamponSalle {
  const tampon: TamponSalle = { etat: null, prive: null, vue: null, evenements: [], detacher: () => {} };
  const desabonnements = [
    room.onMessage("tele:jeton", (m: { jeton: string }) => garderJetonTele(stockageSession(), room.roomId, m.jeton)),
    room.onMessage("etat", (e: EtatPublic) => { tampon.etat = e; }),
    room.onMessage("prive", (p: EtatPrive) => { tampon.prive = p; }),
    room.onMessage("miniJeu:vue", (v: VueMiniJeu) => { tampon.vue = v; }),
    room.onMessage("evenements", (lot: Evenement[]) => { tampon.evenements.push(...lot); }),
  ];
  tampon.detacher = () => desabonnements.forEach((d) => { if (typeof d === "function") d(); });
  return tampon;
}

// Une seule création à la fois : en développement, React exécute deux fois l’effet de la
// page d’accueil, ce qui créait deux parties dont une restait orpheline.
let creationEnCours: Promise<string> | null = null;

export function creerPartieTele(): Promise<string> {
  if (creationEnCours) return creationEnCours;
  creationEnCours = (async () => {
    const config = await chargerConfig();
    const client = new Client(urlServeur(config.portServeur));
    const options: OptionsEntree = { role: "tele" };
    const room = await client.create(NOM_SALLE, options);
    sallesCreees.set(room.roomId, { room, tampon: mettreEnTampon(room) });
    return room.roomId;
  })();
  // Après la création (réussie ou non), une nouvelle demande refera une partie neuve.
  creationEnCours.then(
    () => { creationEnCours = null; },
    () => { creationEnCours = null; },
  );
  return creationEnCours;
}

const MAX_EVENEMENTS = 300;

function estSalleIntrouvable(e: unknown): boolean {
  const code = (e as { code?: number })?.code;
  const texte = String((e as { message?: string })?.message ?? e);
  return code === 4212 || /not found|n’existe pas|introuvable|invalid room|no room/i.test(texte);
}

export function useSalle(options: OptionsEntree & { code: string }): Salle {
  const { code } = options;
  const role = options.role;
  const appareilId = options.role === "joueur" ? options.appareilId : "";

  const [statut, setStatut] = useState<StatutSalle>("connexion");
  const [etat, setEtat] = useState<EtatPublic | null>(null);
  const [prive, setPrive] = useState<EtatPrive | null>(null);
  const [vueMiniJeu, setVueMiniJeu] = useState<VueMiniJeu | null>(null);
  const [telephone, setTelephone] = useState<EtatPrive | null>(null);
  const [erreur, setErreur] = useState<ErreurServeur | null>(null);
  const [evenements, setEvenements] = useState<Evenement[]>([]);
  const [numeroRejoindre, setNumeroRejoindre] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const retireRef = useRef(false);
  const demandeRejoindreRef = useRef(false);
  const [heure] = useState(() => new HeureServeur());
  const abonnes = useRef(new Set<(lot: Evenement[]) => void>());
  // Tentatives de connexion de cet onglet (tous effets confondus) : sert à reconnaître un 4001 causé par soi-même.
  const debutsRef = useRef<DebutConnexion[]>([]);
  const vusRef = useRef(new Set<string>());
  const compteurErreur = useRef(0);
  const compteurConnexion = useRef(0);

  useEffect(() => {
    let actif = true;
    let tentative = 0;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    let client: Client | null = null;
    // Une seule tentative de connexion à la fois (config + joinById sont asynchrones).
    let enCours = false;
    // Début de la série d’échecs « salle introuvable » : au redémarrage du serveur, les salles reviennent après quelques secondes.
    let premierIntrouvable: number | null = null;
    // Après une coupure seulement : le site a pu être mis à jour en même temps que le serveur.
    let dejaLiee = false;
    let arreterVersion = () => {};

    // Un refus d’entrée ne reste pas à l’écran une fois la place trouvée, ou quand la panne est tout autre.
    const oublierRefus = () => setErreur((e) => (sansPlace(e?.code) ? null : e));

    const lier = (room: Room, idConnexion: number) => {
      reconnecterSoiMeme(room);
      // Le serveur envoie `prive` dès l’entrée à qui a sa place, et à lui seul.
      let aSaPlace = false;
      roomRef.current = room;
      tentative = 0;
      premierIntrouvable = null;
      // Nouvelle liaison : les identifiants d’événements d’une salle reprise par le serveur peuvent se répéter.
      vusRef.current.clear();
      setStatut("connecte");
      if (dejaLiee) {
        arreterVersion();
        arreterVersion = surveillerVersion();
      }
      dejaLiee = true;
      if (role === "tele") room.onMessage("tele:jeton", (m: { jeton: string }) => garderJetonTele(stockageSession(), room.roomId, m.jeton));
      room.onMessage("etat", (e: EtatPublic) => {
        heure.caler(e);
        setEtat(e);
      });
      room.onMessage("prive", (p: EtatPrive) => {
        if (!aSaPlace) oublierRefus();
        aSaPlace = true;
        setPrive(p);
        const profil = p.profilPropose;
        if (demandeRejoindreRef.current && profil?.pseudo) {
          room.send("profil", profil);
          demandeRejoindreRef.current = false;
        }
      });
      room.onMessage("miniJeu:vue", (v: VueMiniJeu) => setVueMiniJeu(v));
      room.onMessage("tele:telephone", (p: EtatPrive) => setTelephone(p));
      room.onMessage("evenements", (lot: Evenement[]) => {
        const neufs = garderNeufs(vusRef.current, lot);
        if (neufs.length === 0) return;
        setEvenements((prec) => [...prec, ...neufs].slice(-MAX_EVENEMENTS));
        abonnes.current.forEach((cb) => cb(neufs));
      });
      room.onMessage("erreur", (e: { code: string; message: string }) => {
        if (role === "joueur" && !aSaPlace && sansPlace(e.code)) setPrive(null);
        compteurErreur.current += 1;
        setErreur({ ...e, n: compteurErreur.current });
      });
      room.onLeave((code) => {
        if (!actif || roomRef.current !== room) return;
        roomRef.current = null;
        if (role === "joueur" && code === CODE_FERMETURE_AUTRE_ONGLET && quatre001Definitif({ debuts: debutsRef.current, idCourant: idConnexion, maintenant: Date.now() })) {
          // Le même appareil a repris la place ailleurs : on ne se reconnecte pas (sinon les deux onglets se chassent).
          retireRef.current = true;
          setStatut("ailleurs");
          return;
        }
        if (role === "joueur" && code === CODE_FERMETURE_JOUEUR_RETIRE) {
          retireRef.current = true;
          setStatut("retire");
          return;
        }
        if (role === "joueur" && code === CODE_FERMETURE_JOUEUR_PARTI) {
          retireRef.current = true;
          setStatut("parti");
          return;
        }
        setStatut("reconnexion");
        planifier();
      });
      room.onError((_c: number, message?: string) => {
        console.warn("[salle] erreur", message);
      });
    };

    const joindre = async () => {
      minuteur = undefined;
      if (!actif || retireRef.current || enCours) return;
      enCours = true;
      const idConnexion = ++compteurConnexion.current;
      debutsRef.current = [...debutsRef.current.filter((d) => Date.now() - d.t < 60_000), { id: idConnexion, t: Date.now() }];
      try {
        if (!client) {
          const config = await chargerConfig();
          client = new Client(urlServeur(config.portServeur));
        }
        if (!actif) return;
        const entree: OptionsEntree = role === "tele" ? { role: "tele", jetonTele: lireJetonTele(stockageSession(), code) } : { role: "joueur", appareilId };
        const deja = role === "tele" ? sallesCreees.get(code) : undefined;
        let room: Room;
        if (deja) {
          room = deja.room;
        } else {
          room = await avantDelai(client.joinById(code, entree), ENTREE_MAX_MS, (tardive) => void tardive.leave());
        }
        if (!actif) {
          if (!deja) void room.leave();
          return;
        }
        sallesCreees.delete(code);
        lier(room, idConnexion);
        if (deja) {
          // Rejoue ce qui est arrivé pendant la redirection, puis retire les écouteurs provisoires.
          const { tampon } = deja;
          tampon.detacher();
          if (tampon.etat) {
            heure.caler(tampon.etat);
            setEtat(tampon.etat);
          }
          if (tampon.prive) setPrive(tampon.prive);
          if (tampon.vue) setVueMiniJeu(tampon.vue);
          if (tampon.evenements.length) {
            tampon.evenements.forEach((e) => vusRef.current.add(e.id));
            setEvenements(tampon.evenements.slice(-MAX_EVENEMENTS));
          }
        }
      } catch (e) {
        if (!actif) return;
        if (role === "tele" && estRefusJetonTele(e)) {
          // Refus définitif : une autre télé a créé cette partie. Pas de boucle de reconnexion.
          retireRef.current = true;
          setStatut("refuse");
          return;
        }
        if (role === "joueur" && estPartiePleine(e)) {
          // On continue d’essayer : la place d’un joueur qui s’en va s’ouvre toute seule sur ce téléphone.
          premierIntrouvable = null;
          const n = ++compteurErreur.current;
          setPrive(null);
          setErreur((avant) => (avant?.code === "partie_pleine" ? avant : { code: "partie_pleine", message: (e as Error).message, n }));
          planifier();
          return;
        }
        oublierRefus();
        if (estSalleIntrouvable(e)) {
          const maintenantMs = Date.now();
          premierIntrouvable ??= maintenantMs;
          if (introuvableDefinitif(premierIntrouvable, maintenantMs)) {
            setStatut("introuvable");
            return;
          }
        } else {
          premierIntrouvable = null;
        }
        setStatut((s) => (s === "connecte" ? "reconnexion" : s === "connexion" ? "connexion" : "reconnexion"));
        planifier();
      } finally {
        enCours = false;
      }
    };

    const planifier = () => {
      if (!actif || minuteur) return;
      const attente = attenteReconnexion(tentative);
      tentative += 1;
      minuteur = setTimeout(joindre, attente);
    };

    void joindre();

    /** Connexion fantôme (réseau coupé sans fermeture signalée) : on la ferme, et on rejoint sans attendre. */
    const reprendre = (room: Room | null) => {
      tentative = 0;
      if (room) {
        roomRef.current = null;
        try { void room.leave(); } catch { /* déjà fermée */ }
        setStatut("reconnexion");
      }
      if (minuteur) { clearTimeout(minuteur); minuteur = undefined; }
      void joindre();
    };

    // Un téléphone qui sort de veille retente tout de suite. Sa connexion a l’air ouverte ? On demande au serveur.
    let oublierSonde = () => {};
    const auRetour = () => {
      if (document.visibilityState !== "visible") return;
      const room = roomRef.current;
      const decision = doitRelancerAuRetour({
        actif,
        definitif: retireRef.current,
        enCours,
        salleOuverte: room ? room.connection?.isOpen !== false : false,
        salleExiste: !!room,
      });
      oublierSonde();
      if (decision !== "rien") reprendre(decision === "quitter-puis-joindre" ? room : null);
      else if (room && actif && !retireRef.current) {
        oublierSonde = sonder(room, () => {
          if (actif && roomRef.current === room) reprendre(room);
        });
      }
    };
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("online", auRetour);

    return () => {
      actif = false;
      if (minuteur) clearTimeout(minuteur);
      oublierSonde();
      arreterVersion();
      document.removeEventListener("visibilitychange", auRetour);
      window.removeEventListener("online", auRetour);
      const room = roomRef.current;
      roomRef.current = null;
      if (room) void room.leave();
    };
  }, [code, role, appareilId, numeroRejoindre, heure]);

  const envoyer = useCallback(<K extends keyof MessagesClient>(type: K, message?: MessagesClient[K]) => {
    roomRef.current?.send(type, message ?? {});
  }, []);

  const marquerJoues = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const set = new Set(ids);
    setEvenements((prec) => prec.filter((e) => !set.has(e.id)));
  }, []);

  const confirmerJoues = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      if (role === "tele") roomRef.current?.send("tele:fini", { ids });
      marquerJoues(ids);
    },
    [role, marquerJoues],
  );

  const maintenant = useCallback(() => heure.lire(), [heure]);

  const abonnerEvenements = useCallback((cb: (lot: Evenement[]) => void) => {
    abonnes.current.add(cb);
    return () => {
      abonnes.current.delete(cb);
    };
  }, []);

  const quitter = useCallback(() => {
    const room = roomRef.current;
    roomRef.current = null;
    if (room) void room.leave();
  }, []);

  const rejoindre = useCallback(() => {
    retireRef.current = false;
    demandeRejoindreRef.current = true;
    setErreur(null);
    setStatut("connexion");
    setNumeroRejoindre((n) => n + 1);
  }, []);

  return { statut, etat, prive, vueMiniJeu, telephone, erreur, evenements, marquerJoues, confirmerJoues, maintenant, abonnerEvenements, envoyer, rejoindre, quitter };
}
