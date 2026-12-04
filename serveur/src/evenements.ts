export type Reponse = { ok: true } | { ok: false; raison: string };

export type ClientVersServeur = {
  "salle:rejoindre": (salle: string, reponse: (resultat: Reponse) => void) => void;
};

export type ServeurVersClient = {
  "salle:liste": (salles: string[]) => void;
  "salle:presents": (pseudos: string[]) => void;
};

export type DonneesSocket = {
  pseudo: string;
};
