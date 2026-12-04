import { useEffect, useState } from "react";
import { Resultats } from "./types";

export default function ListeResultats({ resultats }: { resultats: Resultats }) {
  const [reste, setReste] = useState(resultats.secondesRestantes);

  useEffect(() => {
    setReste(resultats.secondesRestantes);
    const minuteur = setInterval(() => {
      setReste((actuel) => (actuel === null ? null : Math.max(0, actuel - 1)));
    }, 1000);
    return () => clearInterval(minuteur);
  }, [resultats]);

  return (
    <div>
      <h3>{resultats.sondage.open ? "Résultats en direct" : "Résultats finaux"}</h3>
      {resultats.sondage.open && reste !== null && <p>Temps restant : {reste} s</p>}
      <ul>
        {Object.entries(resultats.comptes).map(([nom, nombre]) => (
          <li key={nom}>
            {nom} : {nombre}
          </li>
        ))}
      </ul>
    </div>
  );
}
