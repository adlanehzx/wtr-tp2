import { Poll } from "./types";

export type Reponse = { ok: true } | { ok: false; raison: string };

export type Resultats = {
  sondage: Poll;
  comptes: Record<string, number>;
  secondesRestantes: number | null;
};

export type StatSalle = {
  salle: string;
  presents: number;
  pseudos: string[];
  votants: number;
};

export type DonneesMessage = {
  salle: string;
  pseudo: string;
  texte: string;
};

export type DonneesSondage = {
  salle: string;
  question: string;
  choix: string[];
  duree?: number;
};

export type ClientVersServeur = {
  "salle:rejoindre": (salle: string, reponse: (resultat: Reponse) => void) => void;
  "sondage:voter": (pollId: number, choix: string, reponse: (resultat: Reponse) => void) => void;
};

export type ServeurVersClient = {
  "salle:liste": (salles: string[]) => void;
  "salle:actuelle": (salle: string) => void;
  "salle:presents": (pseudos: string[]) => void;
  "sondage:monvote": (pollId: number, choix: string) => void;
  "message:prive": (texte: string) => void;
  "sondage:ouvert": (resultats: Resultats) => void;
  "sondage:resultats": (resultats: Resultats) => void;
  "sondage:clos": (resultats: Resultats) => void;
};

export type ClientVersAdmin = {
  "sondage:ouvrir": (donnees: DonneesSondage, reponse: (resultat: Reponse) => void) => void;
  "sondage:cloturer": (salle: string, reponse: (resultat: Reponse) => void) => void;
  "message:envoyer": (donnees: DonneesMessage, reponse: (resultat: Reponse) => void) => void;
};

export type AdminVersClient = {
  "salle:liste": (salles: string[]) => void;
  "sondage:ouvert": (resultats: Resultats) => void;
  "sondage:resultats": (resultats: Resultats) => void;
  "sondage:clos": (resultats: Resultats) => void;
  "salles:stats": (stats: StatSalle[]) => void;
};

export type DonneesSocket = {
  pseudo: string;
  idSession: string;
};
