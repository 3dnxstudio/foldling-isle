# Foldling Isle

*[Lire en français](README.fr.md)*

![The island in winter, under the aurora](public/partage.jpg)

A little paper-cut incremental game by 3DNX Studio, made with [three.js](https://threejs.org). Tap a sleeping island to gather light, plant with it, and bring back the four seasons. A full game lasts about an hour.

- Everything on screen is built in code: no 3D models, no textures to download.
- Plays on desktop and mobile, installs as an app and works offline.
- Music and sounds are generated in the browser.
- In English and French.

## Run it

Node.js 22.12 or later.

```sh
npm install
npm run dev      # play locally; the "Network" address also opens on a phone on the same Wi-Fi
npm test         # game rules, pacing and translations
npm run build    # static version in dist/
npm run preview  # try that version, installation included, on http://localhost:4173
```

Installing the game needs `localhost` or an HTTPS address.

## Add a language

Copy `src/langues/en.js`, translate it, then add it to `src/langues.js`. `npm test` reports any missing text.

## Put it online with GitHub Pages

1. Create an empty repository, without a README or a licence. On a free account it must be public for Pages to work.
2. In the repository, open Settings, then Pages, and choose "GitHub Actions" as the source.
3. Push the project:

```sh
git remote add origin https://github.com/3dnxstudio/foldling-isle.git
git push -u origin main
```

Every push to `main` then runs the tests and updates the game (`.github/workflows/pages.yml`).

## Where things are

Code and comments are in French.

| File | Role |
| --- | --- |
| `src/nom.js` | The name of the game |
| `src/game.js` | Rules, prices and pacing, with no display |
| `src/langues.js`, `src/langues/` | Texts and number formats |
| `src/terrain.js` | Shape of the island and where plants grow |
| `src/papier.js`, `src/modeles.js` | Paper material and cut-out patterns |
| `src/ile.js`, `src/theatre.js`, `src/scene.js` | Island, stage, camera, image quality |
| `src/vivants.js` | Birds, fireflies, aurora, petals, leaves and snow |
| `src/rendu.js` | Depth of field, fine shadows, glow |
| `src/interface.js`, `src/style.css` | Interface |
| `src/son.js` | Music and sounds |

## Licence

The game is released under the [MIT licence](LICENSE), © 2026 3DNX Studio. Licences for three.js and the two fonts are in `public/licenses.txt`.
