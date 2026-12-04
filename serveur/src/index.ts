import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { ClientVersServeur, DonneesSocket, ServeurVersClient } from "./evenements";
import { Participant } from "./types";

const SALLES = ["Salle 1", "Salle 2", "Salle 3"];
const TOKEN_ANIMATEUR = process.env.ANIMATEUR_TOKEN;

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientVersServeur, ServeurVersClient, Record<string, never>, DonneesSocket>(httpServer);

const participants = new Map<string, Participant>();

function envoyerPresents(salle: string) {
  const pseudos = [...participants.values()]
    .filter((participant) => participant.room === salle)
    .map((participant) => participant.pseudo);
  io.to(salle).emit("salle:presents", pseudos);
}

io.use((socket, next) => {
  const pseudo: unknown = socket.handshake.auth.pseudo;
  if (typeof pseudo !== "string" || pseudo.trim() === "") {
    next(new Error("Le pseudo est obligatoire"));
    return;
  }
  if (participants.has(pseudo.trim())) {
    next(new Error("Ce pseudo est déjà pris"));
    return;
  }
  socket.data.pseudo = pseudo.trim();
  next();
});

io.on("connection", (socket) => {
  const participant: Participant = { pseudo: socket.data.pseudo, room: null };
  participants.set(participant.pseudo, participant);

  socket.emit("salle:liste", SALLES);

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
  });

  socket.on("disconnect", () => {
    participants.delete(participant.pseudo);
    if (participant.room !== null) {
      envoyerPresents(participant.room);
    }
  });
});

io.of("/admin").use((socket, next) => {
  const token: unknown = socket.handshake.auth.token;
  if (TOKEN_ANIMATEUR === undefined || token !== TOKEN_ANIMATEUR) {
    next(new Error("Token animateur invalide"));
    return;
  }
  next();
});

const port = Number(process.env.PORT) || 4000;

httpServer.listen(port, () => {
  console.log(`Serveur démarré sur le port ${port}`);
});
