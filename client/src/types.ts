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
};
