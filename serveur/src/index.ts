import express from "express";
import { createServer } from "http";
import { Namespace, Server } from "socket.io";
import {
  AdminVersClient,
  ClientVersAdmin,
  ClientVersServeur,
  DonneesSocket,
  ServeurVersClient,
} from "./evenements";
import { calculerResultats, cloturerSondage, ouvrirSondage, sondageOuvert } from "./sondages";
import { Participant } from "./types";

const SALLES = ["Salle 1", "Salle 2", "Salle 3"];
const TOKEN_ANIMATEUR = process.env.ANIMATEUR_TOKEN;

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientVersServeur, ServeurVersClient, Record<string, never>, DonneesSocket>(httpServer);

const admin: Namespace<ClientVersAdmin, AdminVersClient, Record<string, never>, DonneesSocket> =
  io.of("/admin");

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
    if (sondageOuvert(donnees.salle) !== undefined) {
      reponse({ ok: false, raison: "Un sondage est déjà ouvert dans cette salle" });
      return;
    }
    ouvrirSondage(donnees.salle, question, choix);
    reponse({ ok: true });
  });

  socket.on("sondage:cloturer", (salle, reponse) => {
    const sondage = sondageOuvert(salle);
    if (sondage === undefined) {
      reponse({ ok: false, raison: "Aucun sondage ouvert dans cette salle" });
      return;
    }
    cloturerSondage(sondage);
    const resultats = calculerResultats(sondage);
    io.to(salle).emit("sondage:clos", resultats);
    admin.emit("sondage:clos", resultats);
    reponse({ ok: true });
  });
});

const port = Number(process.env.PORT) || 4000;

httpServer.listen(port, () => {
  console.log(`Serveur démarré sur le port ${port}`);
});
