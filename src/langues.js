// Textes du jeu. Pour ajouter une langue : copier langues/en.js, l'ajouter ici.
import fr from './langues/fr.js';
import en from './langues/en.js';

export const LANGUES = { fr, en };
export let langue = 'fr';
export let T = fr;
// Langue choisie par le joueur, sinon la première du navigateur que le jeu connaît, sinon l'anglais.
export function choisirLangue(...voulues) {
  langue = voulues.map((l) => l?.slice(0, 2)).find((l) => Object.hasOwn(LANGUES, l)) ?? 'en';
  T = LANGUES[langue];
}

const decimale = (x) => x.toFixed(1).replace('.', T.virgule);
export function nombre(n) {
  if (n < 10 && n % 1 > 0.05) return decimale(n);
  if (n < 10000) return entier(n);
  const k = [1e12, 1e9, 1e6, 1e3].findIndex((d) => n >= d);
  const x = Math.floor((n / [1e12, 1e9, 1e6, 1e3][k]) * 10) / 10;
  return (x >= 100 ? Math.floor(x).toString() : decimale(x)) + T.unites[k];
}
export const entier = (n) => Math.floor(n).toLocaleString(T.region);
