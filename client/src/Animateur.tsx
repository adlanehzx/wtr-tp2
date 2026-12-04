import { FormEvent, useState } from "react";
import { io, Socket } from "socket.io-client";

export default function Animateur() {
  const [token, setToken] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [erreur, setErreur] = useState("");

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
      <p>Accès autorisé</p>
    </div>
  );
}
