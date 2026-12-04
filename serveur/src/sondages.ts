import { Resultats } from "./evenements";
import { Poll, Vote } from "./types";

const sondages: Poll[] = [];
const votes: Vote[] = [];
const fins = new Map<number, number>();
let prochainId = 1;

export function sondageOuvert(salle: string): Poll | undefined {
  return sondages.find((sondage) => sondage.room === salle && sondage.open);
}

export function trouverSondage(id: number): Poll | undefined {
  return sondages.find((sondage) => sondage.id === id);
}

export function trouverVote(pollId: number, pseudo: string): Vote | undefined {
  return votes.find((vote) => vote.pollId === pollId && vote.pseudo === pseudo);
}

export function dernierSondage(salle: string): Poll | undefined {
  return [...sondages].reverse().find((sondage) => sondage.room === salle);
}

export function enregistrerVote(vote: Vote) {
  votes.push(vote);
}

export function definirFin(pollId: number, fin: number) {
  fins.set(pollId, fin);
}

export function nombreVotes(pollId: number): number {
  return votes.filter((vote) => vote.pollId === pollId).length;
}

function secondesRestantes(sondage: Poll): number | null {
  const fin = fins.get(sondage.id);
  if (!sondage.open || fin === undefined) {
    return null;
  }
  return Math.max(0, Math.ceil((fin - Date.now()) / 1000));
}

export function ouvrirSondage(salle: string, question: string, choix: string[]): Poll {
  const sondage: Poll = { id: prochainId, room: salle, question, choices: choix, open: true };
  prochainId += 1;
  sondages.push(sondage);
  return sondage;
}

export function cloturerSondage(sondage: Poll) {
  sondage.open = false;
}

export function calculerResultats(sondage: Poll): Resultats {
  const comptes: Record<string, number> = {};
  for (const choix of sondage.choices) {
    comptes[choix] = votes.filter((vote) => vote.pollId === sondage.id && vote.choice === choix).length;
  }
  return { sondage, comptes, secondesRestantes: secondesRestantes(sondage) };
}
