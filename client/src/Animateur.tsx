import { FormEvent, useState } from "react";
import { io, Socket } from "socket.io-client";
import { Reponse, Resultats } from "./types";

export default function Animateur() {
  const [token, setToken] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [salles, setSalles] = useState<string[]>([]);
  const [salle, setSalle] = useState("");
  const [question, setQuestion] = useState("");
  const [choix, setChoix] = useState(["", "", "", ""]);
  const [clos, setClos] = useState<Resultats | null>(null);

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
    nouvelleSocket.on("sondage:clos", setClos);
  }

  function afficher(reponse: Reponse, succes: string) {
    setMessage(reponse.ok ? succes : reponse.raison);
  }

  function ouvrir(evenement: FormEvent) {
    evenement.preventDefault();
    setClos(null);
    const choixRemplis = choix.filter((texte) => texte.trim() !== "");
    socket?.emit("sondage:ouvrir", { salle, question, choix: choixRemplis }, (reponse: Reponse) =>
      afficher(reponse, "Sondage ouvert")
    );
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
        <button type="submit">Ouvrir le sondage</button>
        <button type="button" onClick={cloturer}>
          Clôturer le sondage
        </button>
      </form>
      {message !== "" && <p>{message}</p>}
      {clos !== null && (
        <div>
          <h2>Résultats finaux : {clos.sondage.question}</h2>
          <ul>
            {Object.entries(clos.comptes).map(([nom, nombre]) => (
              <li key={nom}>
                {nom} : {nombre}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
