"use client";

// Connexion temps réel au serveur de jeu (Colyseus) : une Télé ou un joueur, avec reconnexion automatique.

import { useCallback, useEffect, useRef, useState } from "react";
import { Client, type Room } from "@colyseus/sdk";
import {
  CODE_FERMETURE_JOUEUR_PARTI,
  CODE_FERMETURE_JOUEUR_RETIRE,
  NOM_SALLE,
  type Evenement,
  type EtatPrive,
  type EtatPublic,
  type MessagesClient,
  type OptionsEntree,
} from "@blink/shared";
import { chargerConfig, urlServeur } from "./config";

export type StatutSalle = "connexion" | "connecte" | "reconnexion" | "introuvable" | "retire" | "parti";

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
  erreur: ErreurServeur | null;
  /** Événements reçus et pas encore joués par le plateau Godot. */
  evenements: Evenement[];
  marquerJoues: (ids: string[]) => void;
  /** Télé : le plateau a fini de jouer ces événements. Les retire de la file et prévient le serveur (`tele:fini`). */
  confirmerJoues: (ids: string[]) => void;
  /** Horloge du serveur estimée à partir du dernier état. */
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

/** Branche des écouteurs provisoires qui gardent les derniers messages reçus. */
function mettreEnTampon(room: Room): TamponSalle {
  const tampon: TamponSalle = { etat: null, prive: null, vue: null, evenements: [], detacher: () => {} };
  const desabonnements = [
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

const ATTENTES_MS = [800, 1500, 2500, 4000, 6000];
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
  const [erreur, setErreur] = useState<ErreurServeur | null>(null);
  const [evenements, setEvenements] = useState<Evenement[]>([]);
  const [numeroRejoindre, setNumeroRejoindre] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const retireRef = useRef(false);
  const demandeRejoindreRef = useRef(false);
  const decalageRef = useRef(0);
  const abonnes = useRef(new Set<(lot: Evenement[]) => void>());
  const vusRef = useRef(new Set<string>());
  const compteurErreur = useRef(0);

  useEffect(() => {
    let actif = true;
    let tentative = 0;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    let client: Client | null = null;

    const lier = (room: Room) => {
      roomRef.current = room;
      tentative = 0;
      setStatut("connecte");
      room.onMessage("etat", (e: EtatPublic) => {
        decalageRef.current = e.maintenantServeur - Date.now();
        setEtat(e);
      });
      room.onMessage("prive", (p: EtatPrive) => {
        setPrive(p);
        const profil = p.profilPropose;
        if (demandeRejoindreRef.current && profil?.pseudo) {
          room.send("profil", profil);
          demandeRejoindreRef.current = false;
        }
      });
      room.onMessage("miniJeu:vue", (v: VueMiniJeu) => setVueMiniJeu(v));
      room.onMessage("evenements", (lot: Evenement[]) => {
        const neufs = lot.filter((e) => !vusRef.current.has(e.id));
        if (neufs.length === 0) return;
        neufs.forEach((e) => vusRef.current.add(e.id));
        setEvenements((prec) => [...prec, ...neufs].slice(-MAX_EVENEMENTS));
        abonnes.current.forEach((cb) => cb(neufs));
      });
      room.onMessage("erreur", (e: { code: string; message: string }) => {
        compteurErreur.current += 1;
        setErreur({ ...e, n: compteurErreur.current });
      });
      room.onLeave((code) => {
        if (!actif || roomRef.current !== room) return;
        roomRef.current = null;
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
      if (!actif || retireRef.current) return;
      try {
        if (!client) {
          const config = await chargerConfig();
          client = new Client(urlServeur(config.portServeur));
        }
        if (!actif) return;
        const entree: OptionsEntree = role === "tele" ? { role: "tele" } : { role: "joueur", appareilId };
        const deja = role === "tele" ? sallesCreees.get(code) : undefined;
        let room: Room;
        if (deja) {
          room = deja.room;
        } else {
          room = await client.joinById(code, entree);
        }
        if (!actif) {
          if (!deja) void room.leave();
          return;
        }
        sallesCreees.delete(code);
        lier(room);
        if (deja) {
          // Rejoue ce qui est arrivé pendant la redirection, puis retire les écouteurs provisoires.
          const { tampon } = deja;
          tampon.detacher();
          if (tampon.etat) {
            decalageRef.current = tampon.etat.maintenantServeur - Date.now();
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
        if (estSalleIntrouvable(e)) {
          setStatut("introuvable");
          return;
        }
        setStatut((s) => (s === "connecte" ? "reconnexion" : s === "connexion" ? "connexion" : "reconnexion"));
        planifier();
      }
    };

    const planifier = () => {
      if (!actif || minuteur) return;
      const attente = ATTENTES_MS[Math.min(tentative, ATTENTES_MS.length - 1)] ?? 6000;
      tentative += 1;
      minuteur = setTimeout(joindre, attente);
    };

    void joindre();

    // Un téléphone qui sort de veille retente tout de suite.
    const auRetour = () => {
      if (document.visibilityState === "visible" && actif && !retireRef.current && !roomRef.current && !minuteur) {
        tentative = 0;
        void joindre();
      }
    };
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("online", auRetour);

    return () => {
      actif = false;
      if (minuteur) clearTimeout(minuteur);
      document.removeEventListener("visibilitychange", auRetour);
      window.removeEventListener("online", auRetour);
      const room = roomRef.current;
      roomRef.current = null;
      if (room) void room.leave();
    };
  }, [code, role, appareilId, numeroRejoindre]);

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

  const maintenant = useCallback(() => Date.now() + decalageRef.current, []);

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
    setStatut("connexion");
    setNumeroRejoindre((n) => n + 1);
  }, []);

  return { statut, etat, prive, vueMiniJeu, erreur, evenements, marquerJoues, confirmerJoues, maintenant, abonnerEvenements, envoyer, rejoindre, quitter };
}
