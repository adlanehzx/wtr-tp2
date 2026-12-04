import { FormEvent, useState } from "react";
import { io, Socket } from "socket.io-client";
import ListeResultats from "./ListeResultats";
import { Reponse, Resultats, StatSalle } from "./types";

export default function Animateur() {
  const [token, setToken] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [salles, setSalles] = useState<string[]>([]);
  const [salle, setSalle] = useState("");
  const [question, setQuestion] = useState("");
  const [duree, setDuree] = useState("");
  const [destinataire, setDestinataire] = useState("");
  const [texte, setTexte] = useState("");
  const [stats, setStats] = useState<StatSalle[]>([]);
  const [choix, setChoix] = useState(["", "", "", ""]);
  const [sondages, setSondages] = useState<Record<string, Resultats>>({});

  function seConnecter(evenement: FormEvent) {
    evenement.preventDefault();
    const nouvelleSocket = io("/admin", { auth: { token } });
    nouvelleSocket.on("connect", () => {
      setErreur("");
      setSocket(nouvelleSocket);
    });
    nouvelleSocket.on("connect_error", (err) => {
      setErreur(err.message);
      nouvelleSocket.close();
    });
    nouvelleSocket.on("disconnect", () => setSocket(null));
    nouvelleSocket.on("salle:liste", (liste: string[]) => {
      setSalles(liste);
      setSalle(liste[0]);
    });
    const memoriser = (resultats: Resultats) =>
      setSondages((actuels) => ({ ...actuels, [resultats.sondage.room]: resultats }));
    nouvelleSocket.on("salles:stats", setStats);
    nouvelleSocket.on("sondage:ouvert", memoriser);
    nouvelleSocket.on("sondage:resultats", memoriser);
    nouvelleSocket.on("sondage:clos", memoriser);
  }

  function afficher(reponse: Reponse, succes: string) {
    setMessage(reponse.ok ? succes : reponse.raison);
  }

  function ouvrir(evenement: FormEvent) {
    evenement.preventDefault();
    const choixRemplis = choix.filter((texte) => texte.trim() !== "");
    socket?.emit(
      "sondage:ouvrir",
      {
        salle,
        question,
        choix: choixRemplis,
        duree: duree.trim() === "" ? undefined : Number(duree),
      },
      (reponse: Reponse) => afficher(reponse, "Sondage ouvert")
    );
  }

  function envoyerMessage(evenement: FormEvent) {
    evenement.preventDefault();
    socket?.emit("message:envoyer", { salle, pseudo: destinataire, texte }, (reponse: Reponse) => {
      afficher(reponse, "Message envoyé");
      if (reponse.ok) {
        setTexte("");
      }
    });
  }

  function cloturer() {
    socket?.emit("sondage:cloturer", salle, (reponse: Reponse) =>
      afficher(reponse, "Sondage clos")
    );
  }

  function changerChoix(index: number, texte: string) {
    setChoix(choix.map((valeur, i) => (i === index ? texte : valeur)));
  }

  if (socket === null) {
    return (
      <div>
        <h1>Espace animateur</h1>
        <form onSubmit={seConnecter}>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Token"
          />
          <button type="submit">Accéder</button>
        </form>
        {erreur !== "" && <p>{erreur}</p>}
      </div>
    );
  }

  return (
    <div>
      <h1>Espace animateur</h1>
      <form onSubmit={ouvrir}>
        <select value={salle} onChange={(e) => setSalle(e.target.value)}>
          {salles.map((nom) => (
            <option key={nom}>{nom}</option>
          ))}
        </select>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Question"
        />
        {choix.map((texte, index) => (
          <input
            key={index}
            value={texte}
            onChange={(e) => changerChoix(index, e.target.value)}
            placeholder={`Choix ${index + 1}`}
          />
        ))}
        <input
          type="number"
          value={duree}
          onChange={(e) => setDuree(e.target.value)}
          placeholder="Durée en secondes (facultatif)"
        />
        <button type="submit">Ouvrir le sondage</button>
        <button type="button" onClick={cloturer}>
          Clôturer le sondage
        </button>
      </form>
      {message !== "" && <p>{message}</p>}
      <h2>Salles</h2>
      <table>
        <thead>
          <tr>
            <th>Salle</th>
            <th>Présents</th>
            <th>Ont voté</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((stat) => (
            <tr key={stat.salle}>
              <td>{stat.salle}</td>
              <td>{stat.presents}</td>
              <td>{stat.votants}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Message privé ({salle})</h2>
      <form onSubmit={envoyerMessage}>
        <select value={destinataire} onChange={(e) => setDestinataire(e.target.value)}>
          <option value="">Choisir un participant</option>
          {(stats.find((stat) => stat.salle === salle)?.pseudos ?? []).map((pseudo) => (
            <option key={pseudo}>{pseudo}</option>
          ))}
        </select>
        <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Message" />
        <button type="submit">Envoyer</button>
      </form>
      {sondages[salle] !== undefined && (
        <div>
          <h2>{sondages[salle].sondage.question}</h2>
          <ListeResultats resultats={sondages[salle]} />
        </div>
      )}
    </div>
  );
}
