import { FormEvent, useState } from "react";
import { io, Socket } from "socket.io-client";
import ListeResultats from "./ListeResultats";
import { Reponse, Resultats } from "./types";

type MonVote = { pollId: number; choix: string };

export default function App() {
  const [pseudo, setPseudo] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connecte, setConnecte] = useState(false);
  const [erreur, setErreur] = useState("");
  const [salles, setSalles] = useState<string[]>([]);
  const [salle, setSalle] = useState<string | null>(null);
  const [presents, setPresents] = useState<string[]>([]);
  const [sondage, setSondage] = useState<Resultats | null>(null);
  const [monVote, setMonVote] = useState<MonVote | null>(null);
  const [messageVote, setMessageVote] = useState("");
  const [messages, setMessages] = useState<string[]>([]);

  function seConnecter(evenement: FormEvent) {
    evenement.preventDefault();
    const idSession = Math.random().toString(36).slice(2);
    const nouvelleSocket = io({ auth: { pseudo, idSession } });
    let dejaConnecte = false;
    nouvelleSocket.on("connect", () => {
      dejaConnecte = true;
      setErreur("");
      setConnecte(true);
      setSocket(nouvelleSocket);
    });
    nouvelleSocket.on("connect_error", (err) => {
      if (!dejaConnecte) {
        setErreur(err.message);
        nouvelleSocket.close();
      }
    });
    nouvelleSocket.on("disconnect", () => setConnecte(false));
    nouvelleSocket.on("salle:liste", setSalles);
    nouvelleSocket.on("salle:actuelle", setSalle);
    nouvelleSocket.on("salle:presents", setPresents);
    nouvelleSocket.on("sondage:ouvert", setSondage);
    nouvelleSocket.on("sondage:resultats", setSondage);
    nouvelleSocket.on("sondage:clos", setSondage);
    nouvelleSocket.on("message:prive", (texte: string) =>
      setMessages((actuels) => [...actuels, texte])
    );
    nouvelleSocket.on("sondage:monvote", (pollId: number, choix: string) =>
      setMonVote({ pollId, choix })
    );
  }

  function rejoindre(nom: string) {
    socket?.emit("salle:rejoindre", nom, (reponse: Reponse) => {
      if (reponse.ok) {
        setErreur("");
        setSalle(nom);
        setSondage(null);
        setMessageVote("");
      } else {
        setErreur(reponse.raison);
      }
    });
  }

  function voter(choix: string) {
    if (sondage === null) {
      return;
    }
    const pollId = sondage.sondage.id;
    socket?.emit("sondage:voter", pollId, choix, (reponse: Reponse) => {
      if (reponse.ok) {
        setMessageVote("");
        setMonVote({ pollId, choix });
      } else {
        setMessageVote(reponse.raison);
      }
    });
  }

  if (socket === null) {
    return (
      <div>
        <h1>Sondages en direct</h1>
        <form onSubmit={seConnecter}>
          <input
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            placeholder="Votre pseudo"
          />
          <button type="submit">Se connecter</button>
        </form>
        {erreur !== "" && <p>{erreur}</p>}
      </div>
    );
  }

  const aVote = sondage !== null && monVote?.pollId === sondage.sondage.id;

  return (
    <div>
      <h1>Bonjour {pseudo}</h1>
      {!connecte && <p>Connexion perdue, reconnexion en cours...</p>}
      {erreur !== "" && <p>{erreur}</p>}
      <h2>Salles</h2>
      {salles.map((nom) => (
        <button key={nom} disabled={nom === salle} onClick={() => rejoindre(nom)}>
          {nom}
        </button>
      ))}
      {messages.length > 0 && (
        <div>
          <h2>Messages de l'animateur</h2>
          <ul>
            {messages.map((texte, index) => (
              <li key={index}>{texte}</li>
            ))}
          </ul>
        </div>
      )}
      {salle !== null && (
        <div>
          <h2>Présents dans {salle}</h2>
          <ul>
            {presents.map((nom) => (
              <li key={nom}>{nom}</li>
            ))}
          </ul>
        </div>
      )}
      {sondage !== null && (
        <div>
          <h2>{sondage.sondage.question}</h2>
          {sondage.sondage.open &&
            !aVote &&
            sondage.sondage.choices.map((choix) => (
              <button key={choix} onClick={() => voter(choix)}>
                {choix}
              </button>
            ))}
          {aVote && monVote !== null && <p>Votre vote : {monVote.choix}</p>}
          {messageVote !== "" && <p>{messageVote}</p>}
          <ListeResultats resultats={sondage} />
        </div>
      )}
    </div>
  );
}
