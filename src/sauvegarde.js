import { valider } from './game.js';
const CLE = 'ile-qui-renait'; // à garder même si le jeu change de nom, sinon les parties sont perdues

export function lire() {
  try {
    const b = JSON.parse(localStorage.getItem(CLE));
    const partie = valider(b?.partie);
    return partie && { partie, le: Number(b.le) || Date.now(), son: b.son !== false, vu: b.vu === true, langue: typeof b.langue === 'string' ? b.langue : null, qualite: [0, 1, 2].includes(b.qualite) ? b.qualite : null };
  } catch { return null; }
}
export function ecrire(partie, reglages) {
  try { localStorage.setItem(CLE, JSON.stringify({ partie, le: Date.now(), ...reglages })); return true; } catch { return false; }
}
export const enCode = (partie) => btoa(JSON.stringify(partie));
export function depuisCode(code) {
  try { return valider(JSON.parse(atob(code.trim()))); } catch { return null; }
}
