import { Resultats } from "./types";

export default function ListeResultats({ resultats }: { resultats: Resultats }) {
  return (
    <div>
      <h3>{resultats.sondage.open ? "Résultats en direct" : "Résultats finaux"}</h3>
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
