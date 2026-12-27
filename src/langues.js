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

const decimale = (x, chiffres = 1) => x.toFixed(chiffres).replace('.', T.virgule);
const UNITES = [1e12, 1e9, 1e6, 1e3];
// Trois chiffres significatifs, arrondis vers le bas : on n'annonce jamais plus que ce que l'on a.
export function nombre(n, arrondi = Math.floor) {
  if (n < 10 && n % 1 > 0.05) return decimale(n);
  if (n < 10000) return entier(arrondi(n));
  const k = UNITES.findIndex((d) => n >= d), d = UNITES[k];
  const chiffres = n >= 100 * d ? 0 : n >= 10 * d ? 1 : 2, pas = d / 10 ** chiffres;
  const r = arrondi(n / pas) * pas;
  if (r > n) return nombre(r, arrondi); // l'arrondi a pu changer de tranche : 999,9 k devient 1,00 M
  return decimale(r / d, chiffres) + T.unites[k];
}
// Un prix s'arrondit vers le haut : s'il paraît atteint, il l'est vraiment.
export const enPrix = (n) => nombre(n, Math.ceil);
export const entier = (n) => Math.floor(n).toLocaleString(T.region);
