import { FormEvent, useState } from "react";
import { io, Socket } from "socket.io-client";
import { Reponse, Resultats } from "./types";

export default function App() {
  const [pseudo, setPseudo] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [erreur, setErreur] = useState("");
  const [salles, setSalles] = useState<string[]>([]);
  const [salle, setSalle] = useState<string | null>(null);
  const [presents, setPresents] = useState<string[]>([]);
  const [clos, setClos] = useState<Resultats | null>(null);

  function seConnecter(evenement: FormEvent) {
    evenement.preventDefault();
    const nouvelleSocket = io({ auth: { pseudo } });
    nouvelleSocket.on("connect", () => {
      setErreur("");
      setSocket(nouvelleSocket);
    });
    nouvelleSocket.on("connect_error", (err) => {
      setErreur(err.message);
      nouvelleSocket.close();
    });
    nouvelleSocket.on("disconnect", () => {
      setSocket(null);
      setSalle(null);
      setPresents([]);
    });
    nouvelleSocket.on("salle:liste", setSalles);
    nouvelleSocket.on("salle:presents", setPresents);
    nouvelleSocket.on("sondage:clos", setClos);
  }

  function rejoindre(nom: string) {
    socket?.emit("salle:rejoindre", nom, (reponse: Reponse) => {
      if (reponse.ok) {
        setErreur("");
        setSalle(nom);
        setClos(null);
      } else {
        setErreur(reponse.raison);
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

  return (
    <div>
      <h1>Bonjour {pseudo}</h1>
      {erreur !== "" && <p>{erreur}</p>}
      <h2>Salles</h2>
      {salles.map((nom) => (
        <button key={nom} disabled={nom === salle} onClick={() => rejoindre(nom)}>
          {nom}
        </button>
      ))}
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
