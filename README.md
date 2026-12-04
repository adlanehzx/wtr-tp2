# Sondages en direct

Dépôt Git : https://github.com/adlanehzx/wtr-tp2

Outil de sondages en direct pour un salon de conférences, avec socket.io.

## Lancement

```
docker compose up --build -d
```

- Participants : http://localhost:3000
- Animateur : http://localhost:3000/admin

Le token de l'animateur est lu dans la variable d'environnement `ANIMATEUR_TOKEN` (voir `.env.example`).
Token de test : `token-test`

## Structure

- `serveur/` : Node.js, Express 5, TypeScript, socket.io
- `client/` : React (Vite), servi par nginx qui transmet `/socket.io` au serveur

Salles : `Salle 1`, `Salle 2`, `Salle 3`.

## Exigences

Terminées : F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, B1, B2, B3, B4.

Non terminées : aucune.

## Événements socket.io

Toutes les réponses directes (acquittements) ont la forme `{ ok: true }` ou `{ ok: false, raison: string }`.

Un résultat (`Resultats`) a la forme :

```
{
  sondage: { id, room, question, choices, open },
  comptes: { [choix]: nombre de votes },
  secondesRestantes: nombre | null
}
```

### Participants (espace de noms `/`)

Connexion : le client envoie `auth: { pseudo, idSession }`. Le serveur refuse la connexion (`connect_error`) si le pseudo est absent, vide ou déjà pris par un participant connecté. `idSession` permet de reprendre sa place après une coupure réseau.

Client vers serveur :

| Événement | Données | Sens |
|---|---|---|
| `salle:rejoindre` | `salle: string`, acquittement | Rejoint une salle (quitte l'ancienne). Refus si la salle n'existe pas. |
| `sondage:voter` | `pollId: number`, `choix: string`, acquittement | Vote. Refus : sondage inconnu, clos, participant hors de la salle, choix inconnu, vote déjà fait. |

Serveur vers client :

| Événement | Données | Sens |
|---|---|---|
| `salle:liste` | `string[]` | Liste des salles, envoyée à la connexion. |
| `salle:actuelle` | `string` | Salle du participant restaurée après une reconnexion. |
| `salle:presents` | `string[]` | Pseudos présents dans la salle, à chaque arrivée, départ ou déconnexion. |
| `sondage:ouvert` | `Resultats` | Sondage ouvert dans la salle, envoyé à l'ouverture et aux arrivants. |
| `sondage:resultats` | `Resultats` | Résultats mis à jour après chaque vote accepté. |
| `sondage:clos` | `Resultats` | Résultats finaux à la clôture. |
| `sondage:monvote` | `pollId: number`, `choix: string` | Choix déjà voté, envoyé à la reconnexion. |
| `message:prive` | `string` | Message envoyé par l'animateur à ce participant seul. |

### Animateur (espace de noms `/admin`)

Connexion : le client envoie `auth: { token }`. Le serveur refuse la connexion (`connect_error`) si le token est faux.

Client vers serveur :

| Événement | Données | Sens |
|---|---|---|
| `sondage:ouvrir` | `{ salle, question, choix: string[], duree?: number }`, acquittement | Ouvre un sondage (2 à 4 choix, durée facultative de 5 à 3600 secondes). Refus : salle inconnue, question vide, choix invalides, durée invalide, sondage déjà ouvert dans la salle. |
| `sondage:cloturer` | `salle: string`, acquittement | Clôt le sondage ouvert de la salle. Refus s'il n'y en a pas. |
| `message:envoyer` | `{ salle, pseudo, texte }`, acquittement | Envoie un message à un seul participant présent dans la salle. |

Serveur vers client :

| Événement | Données | Sens |
|---|---|---|
| `salle:liste` | `string[]` | Liste des salles. |
| `sondage:ouvert` | `Resultats` | Un sondage vient d'être ouvert (dans n'importe quelle salle). |
| `sondage:resultats` | `Resultats` | Résultats en direct après chaque vote. |
| `sondage:clos` | `Resultats` | Résultats finaux (clôture manuelle ou à la fin de la durée). |
| `salles:stats` | `{ salle, presents, pseudos, votants }[]` | Pour chaque salle : présents et nombre de votes du sondage ouvert. |
