# Foldling Isle

*[Read in English](README.md)*

![L'île en hiver, sous l'aurore](public/partage.jpg)

Petit jeu incrémental en papier découpé, fait avec [three.js](https://threejs.org) par 3DNX Studio. On touche une île endormie pour récolter de la lumière, on plante avec, et on ramène les quatre saisons. Une partie dure environ une heure.

- Tout ce qui s'affiche est fabriqué par le code : aucun modèle 3D ni aucune texture à télécharger.
- Se joue sur ordinateur et sur mobile, s'installe comme une application et marche hors ligne.
- Musique et sons fabriqués dans le navigateur.
- En français et en anglais.

## Lancer le jeu

Node.js 22.12 ou plus récent.

```sh
npm install
npm run dev      # jouer en local ; l'adresse « Network » s'ouvre aussi sur un téléphone du même Wi-Fi
npm test         # règles du jeu, rythme et traductions
npm run build    # version statique dans dist/
npm run preview  # essayer cette version, installation comprise, sur http://localhost:4173
```

L'installation demande `localhost` ou une adresse HTTPS.

## Ajouter une langue

Copie `src/langues/en.js`, traduis-le, puis ajoute-le dans `src/langues.js`. `npm test` signale tout texte manquant.

## Mettre en ligne sur GitHub Pages

1. Crée un dépôt vide, sans README ni licence. Avec un compte gratuit, il doit être public pour que Pages fonctionne.
2. Dans le dépôt, ouvre Settings, puis Pages, et choisis « GitHub Actions » comme source.
3. Envoie le projet :

```sh
git remote add origin https://github.com/3dnxstudio/foldling-isle.git
git push -u origin main
```

Chaque envoi sur `main` lance ensuite les tests, puis met le jeu à jour (`.github/workflows/pages.yml`).

Le rôle de chaque fichier est décrit dans le [README anglais](README.md#where-things-are).

## Licence

Le jeu est sous [licence MIT](LICENSE), © 2026 3DNX Studio. Les licences de three.js et des deux polices sont dans `public/licenses.txt`.
