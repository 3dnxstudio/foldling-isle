# L'île qui renaît

Petit jeu incrémental en papier découpé, fait avec three.js par 3DNX Studio.

```sh
npm install
npm run dev      # jouer en local ; l'adresse « Network » s'ouvre aussi sur un téléphone du même Wi-Fi
npm test         # règles du jeu et rythme de la partie
npm run build    # version statique dans dist/, prête pour GitHub Pages
npm run preview  # essayer cette version, installation comprise, sur http://localhost:4173
```

L'installation demande `localhost` ou une adresse HTTPS : elle ne marche pas par l'adresse « Network ».

| Fichier | Rôle |
| --- | --- |
| `src/game.js` | Règles, prix et rythme, sans affichage |
| `src/terrain.js` | Forme de l'île et emplacement des plantes |
| `src/papier.js`, `src/modeles.js` | Matière papier et patrons des objets |
| `src/ile.js`, `src/theatre.js`, `src/scene.js` | Île, décor, caméra, qualité d'image |
| `src/vivants.js` | Oiseaux, lucioles, aurore, pétales, feuilles et neige |
| `src/rendu.js` | Flou de profondeur, ombres fines, halo de lumière |
| `src/interface.js`, `src/style.css` | Interface |
| `src/son.js` | Musique et sons fabriqués dans le navigateur |

Une partie dure environ une heure : quatre saisons, puis un final sous l'aurore et un mode contemplation avec photo.
