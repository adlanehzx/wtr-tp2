export type Reponse = { ok: true } | { ok: false; raison: string };

export type Resultats = {
  sondage: {
    id: number;
    room: string;
    question: string;
    choices: string[];
    open: boolean;
  };
  comptes: Record<string, number>;
  secondesRestantes: number | null;
};

export type StatSalle = {
  salle: string;
  presents: number;
  pseudos: string[];
  votants: number;
};
