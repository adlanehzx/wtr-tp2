import express from "express";
import { createServer } from "http";
import { Namespace, Server, Socket } from "socket.io";
import {
  AdminVersClient,
  ClientVersAdmin,
  ClientVersServeur,
  DonneesSocket,
  ServeurVersClient,
} from "./evenements";
import {
  calculerResultats,
  cloturerSondage,
  definirFin,
  dernierSondage,
  enregistrerVote,
  nombreVotes,
  ouvrirSondage,
  sondageOuvert,
  trouverSondage,
  trouverVote,
} from "./sondages";
import { Participant, Poll } from "./types";

const SALLES = ["Salle 1", "Salle 2", "Salle 3"];
const TOKEN_ANIMATEUR = process.env.ANIMATEUR_TOKEN;

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientVersServeur, ServeurVersClient, Record<string, never>, DonneesSocket>(httpServer);

const admin: Namespace<ClientVersAdmin, AdminVersClient, Record<string, never>, DonneesSocket> =
  io.of("/admin");

type SocketParticipant = Socket<ClientVersServeur, ServeurVersClient, Record<string, never>, DonneesSocket>;
type Session = { idSession: string; socketId: string | null };

const participants = new Map<string, Participant>();
const sessions = new Map<string, Session>();

function estConnecte(pseudo: string): boolean {
  return (sessions.get(pseudo)?.socketId ?? null) !== null;
}

function presentsDe(salle: string): string[] {
  return [...participants.values()]
    .filter((participant) => participant.room === salle && estConnecte(participant.pseudo))
    .map((participant) => participant.pseudo);
}

function envoyerStats() {
  const stats = SALLES.map((salle) => {
    const sondage = sondageOuvert(salle);
    const pseudos = presentsDe(salle);
    return {
      salle,
      presents: pseudos.length,
      pseudos,
      votants: sondage === undefined ? 0 : nombreVotes(sondage.id),
    };
  });
  admin.emit("salles:stats", stats);
}

function envoyerPresents(salle: string) {
  io.to(salle).emit("salle:presents", presentsDe(salle));
  envoyerStats();
}

function cloturer(sondage: Poll) {
  cloturerSondage(sondage);
  const resultats = calculerResultats(sondage);
  io.to(sondage.room).emit("sondage:clos", resultats);
  admin.emit("sondage:clos", resultats);
  envoyerStats();
}

function envoyerSondage(socket: SocketParticipant, salle: string, restauration: boolean) {
  const sondage = restauration ? dernierSondage(salle) : sondageOuvert(salle);
  if (sondage === undefined) {
    return;
  }
  const resultats = calculerResultats(sondage);
  if (sondage.open) {
    socket.emit("sondage:ouvert", resultats);
  } else {
    socket.emit("sondage:clos", resultats);
  }
  const vote = trouverVote(sondage.id, socket.data.pseudo);
  if (vote !== undefined) {
    socket.emit("sondage:monvote", vote.pollId, vote.choice);
  }
}

io.use((socket, next) => {
  const pseudo: unknown = socket.handshake.auth.pseudo;
  const idSession: unknown = socket.handshake.auth.idSession;
  if (typeof pseudo !== "string" || pseudo.trim() === "") {
    next(new Error("Le pseudo est obligatoire"));
    return;
  }
  const nom = pseudo.trim();
  const session = sessions.get(nom);
  const memeSession = session !== undefined && session.idSession === idSession;
  if (estConnecte(nom) && !memeSession) {
    next(new Error("Ce pseudo est déjà pris"));
    return;
  }
  socket.data.pseudo = nom;
  socket.data.idSession = typeof idSession === "string" ? idSession : "";
  next();
});

io.on("connection", (socket) => {
  const participant: Participant = participants.get(socket.data.pseudo) ?? {
    pseudo: socket.data.pseudo,
    room: null,
  };
  participants.set(participant.pseudo, participant);

  const ancienneSocketId = sessions.get(participant.pseudo)?.socketId ?? null;
  sessions.set(participant.pseudo, { idSession: socket.data.idSession, socketId: socket.id });
  if (ancienneSocketId !== null) {
    io.sockets.sockets.get(ancienneSocketId)?.disconnect();
  }

  socket.emit("salle:liste", SALLES);

  if (participant.room !== null) {
    socket.join(participant.room);
    socket.emit("salle:actuelle", participant.room);
    envoyerPresents(participant.room);
    envoyerSondage(socket, participant.room, true);
  }

  socket.on("salle:rejoindre", (salle, reponse) => {
    if (!SALLES.includes(salle)) {
      reponse({ ok: false, raison: "Cette salle n'existe pas" });
      return;
    }
    const ancienneSalle = participant.room;
    if (ancienneSalle === salle) {
      reponse({ ok: true });
      return;
    }
    if (ancienneSalle !== null) {
      socket.leave(ancienneSalle);
    }
    participant.room = salle;
    socket.join(salle);
    reponse({ ok: true });
    envoyerPresents(salle);
    if (ancienneSalle !== null) {
      envoyerPresents(ancienneSalle);
    }
    envoyerSondage(socket, salle, false);
  });

  socket.on("sondage:voter", (pollId, choix, reponse) => {
    const sondage = trouverSondage(pollId);
    if (sondage === undefined) {
      reponse({ ok: false, raison: "Ce sondage n'existe pas" });
      return;
    }
    if (!sondage.open) {
      reponse({ ok: false, raison: "Le sondage est clos" });
      return;
    }
    if (participant.room !== sondage.room) {
      reponse({ ok: false, raison: "Vous n'êtes pas dans la salle de ce sondage" });
      return;
    }
    if (!sondage.choices.includes(choix)) {
      reponse({ ok: false, raison: "Ce choix n'existe pas" });
      return;
    }
    if (trouverVote(sondage.id, participant.pseudo) !== undefined) {
      reponse({ ok: false, raison: "Vous avez déjà voté" });
      return;
    }
    enregistrerVote({ pollId: sondage.id, pseudo: participant.pseudo, choice: choix });
    reponse({ ok: true });
    const resultats = calculerResultats(sondage);
    io.to(sondage.room).emit("sondage:resultats", resultats);
    admin.emit("sondage:resultats", resultats);
    envoyerStats();
  });

  socket.on("disconnect", () => {
    const session = sessions.get(participant.pseudo);
    if (session === undefined || session.socketId !== socket.id) {
      return;
    }
    session.socketId = null;
    if (participant.room !== null) {
      envoyerPresents(participant.room);
    }
  });
});

admin.use((socket, next) => {
  const token: unknown = socket.handshake.auth.token;
  if (TOKEN_ANIMATEUR === undefined || token !== TOKEN_ANIMATEUR) {
    next(new Error("Token animateur invalide"));
    return;
  }
  next();
});

admin.on("connection", (socket) => {
  socket.emit("salle:liste", SALLES);
  envoyerStats();

  socket.on("sondage:ouvrir", (donnees, reponse) => {
    const question = typeof donnees.question === "string" ? donnees.question.trim() : "";
    const choix = Array.isArray(donnees.choix)
      ? donnees.choix.map((choix) => String(choix).trim())
      : [];
    if (!SALLES.includes(donnees.salle)) {
      reponse({ ok: false, raison: "Cette salle n'existe pas" });
      return;
    }
    if (question === "") {
      reponse({ ok: false, raison: "La question est obligatoire" });
      return;
    }
    if (choix.length < 2 || choix.length > 4) {
      reponse({ ok: false, raison: "Il faut entre 2 et 4 choix" });
      return;
    }
    if (choix.some((texte) => texte === "") || new Set(choix).size !== choix.length) {
      reponse({ ok: false, raison: "Les choix doivent être non vides et différents" });
      return;
    }
    const duree = donnees.duree;
    if (duree !== undefined && (!Number.isInteger(duree) || duree < 5 || duree > 3600)) {
      reponse({ ok: false, raison: "La durée doit être comprise entre 5 et 3600 secondes" });
      return;
    }
    if (sondageOuvert(donnees.salle) !== undefined) {
      reponse({ ok: false, raison: "Un sondage est déjà ouvert dans cette salle" });
      return;
    }
    const sondage = ouvrirSondage(donnees.salle, question, choix);
    if (duree !== undefined) {
      definirFin(sondage.id, Date.now() + duree * 1000);
      setTimeout(() => {
        if (sondage.open) {
          cloturer(sondage);
        }
      }, duree * 1000);
    }
    reponse({ ok: true });
    const resultats = calculerResultats(sondage);
    io.to(sondage.room).emit("sondage:ouvert", resultats);
    admin.emit("sondage:ouvert", resultats);
    envoyerStats();
  });

  socket.on("message:envoyer", (donnees, reponse) => {
    const texte = typeof donnees.texte === "string" ? donnees.texte.trim() : "";
    if (texte === "") {
      reponse({ ok: false, raison: "Le message est vide" });
      return;
    }
    const socketId = sessions.get(donnees.pseudo)?.socketId ?? null;
    if (socketId === null || !presentsDe(donnees.salle).includes(donnees.pseudo)) {
      reponse({ ok: false, raison: "Ce participant n'est pas présent dans cette salle" });
      return;
    }
    io.to(socketId).emit("message:prive", texte);
    reponse({ ok: true });
  });

  socket.on("sondage:cloturer", (salle, reponse) => {
    const sondage = sondageOuvert(salle);
    if (sondage === undefined) {
      reponse({ ok: false, raison: "Aucun sondage ouvert dans cette salle" });
      return;
    }
    cloturer(sondage);
    reponse({ ok: true });
  });
});

const port = Number(process.env.PORT) || 4000;

httpServer.listen(port, () => {
  console.log(`Serveur démarré sur le port ${port}`);
});
