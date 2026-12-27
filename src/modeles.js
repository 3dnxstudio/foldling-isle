// Patrons de papier : chaque modèle renvoie une géométrie prête à être plantée.
import { Shape } from 'three';
import { alea } from './terrain.js';
import { decoupe as couper, forme, poser, plier, coller } from './papier.js';

// Sur un petit objet, une tranche trop claire ternit la couleur.
const decoupe = (s, c, d, k) => couper(s, c, d, k, 0.2);

export function petales(n, a, b, finesse = 8) {
  const s = new Shape(), N = n * finesse;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2, q = a + b * Math.abs(Math.cos((t * n) / 2));
    i ? s.lineTo(Math.cos(t) * q, Math.sin(t) * q) : s.moveTo(q, 0);
  }
  return s;
}
function eventail(n, w, h, graine) {
  const q = alea(graine), s = new Shape();
  s.moveTo(-w * 0.35, 0);
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    s.quadraticCurveTo(u * w * 0.55, h * 0.4, u * w * 1.15, h * (1 - 0.35 * u * u) * (0.8 + q() * 0.3));
    s.lineTo((u + 1 / n) * w * 0.4, h * 0.22);
  }
  s.lineTo(w * 0.35, 0);
  return s;
}
export function nuee(w, h, n, graine) {
  const q = alea(graine), s = new Shape(), p = [];
  s.moveTo(-w * 0.25, 0);
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * 1.18 - (i / n) * Math.PI * 1.36;
    p.push([Math.cos(a) * w * (0.92 + q() * 0.14), h * 0.45 + Math.sin(a) * h * 0.55]);
  }
  s.lineTo(...p[0]);
  for (let i = 1; i < p.length; i++) {
    const mx = (p[i - 1][0] + p[i][0]) / 2, my = (p[i - 1][1] + p[i][1]) / 2;
    s.quadraticCurveTo(mx * 1.42, my + (my - h * 0.42) * 0.42, ...p[i]);
  }
  s.lineTo(w * 0.25, 0);
  return s;
}
const croix = (faire, couleurs, n = 3, decal = 0) =>
  [...Array(n)].map((_, i) =>
    plier(poser(decoupe(faire(i), couleurs[i % couleurs.length], 0.028, 4), [0, 0, -0.014]), decal + (i * Math.PI) / n));
const tronc = (a, b, h) => croix(() => forme([[-a, 0], [a, 0], [b, h], [-b, h]]), ['#5a1f4d'], 2);

const mousse = (c) =>
  coller(c.map((k, i) =>
    plier(poser(decoupe(eventail(7, 0.2 - i * 0.03, 0.3 - i * 0.065, i + 2), k, 0.018, 3), [0, 0, i * 0.035], [0.1 * i, 0, 0]), i * 1.05)));

function fleur(c, c2, n, h = 0.42) {
  const tete = coller(
    decoupe(petales(n, 0.06, 0.11), c, 0.02),
    poser(decoupe(petales(n, 0.035, 0.06, 6), c2, 0.02), [0, 0, 0.03], [0, 0, 0.5]),
    poser(decoupe(petales(6, 0.03, 0.012, 3), '#ffd23f', 0.03), [0, 0, 0.055]));
  return coller(
    decoupe(forme([[-0.013, 0], [0.013, 0], [0.013, h], [-0.013, h]]), '#0b6e62', 0.018),
    plier(decoupe(eventail(3, 0.12, 0.17, 4), '#17a58d', 0.014, 3), 0.9),
    poser(tete, [0, h, 0.02], [-0.65, 0, 0]));
}
const buisson = (c) => coller(croix((i) => nuee(0.27, 0.36, 6, i + 3), c));
const arbre = (c, h, graine) =>
  coller(tronc(0.055, 0.03, h * 0.6),
    [[0.36, 0.5, 0.36], [0.29, 0.42, 0.62], [0.19, 0.32, 0.86]].map(([w, q, y], i) =>
      croix((j) => nuee(w, q, 7 - i, graine + i + j), [c[i]], 4, i * 0.4).map((g) => poser(g, [0, y * h - 0.05, 0]))));
function sapin(c) {
  const etages = [0, 1, 2, 3].map((k) => {
    const w = 0.36 - k * 0.075, s = new Shape();
    s.moveTo(-w, 0);
    for (let i = 0; i <= 6; i++) s.lineTo(-w + (i * w) / 3, i % 2 ? 0.07 : 0);
    s.lineTo(0, 0.46);
    return croix(() => s, [c[k]], 4, k * 0.3).map((g) => poser(g, [0, 0.2 + k * 0.24, 0]));
  });
  return coller(tronc(0.04, 0.04, 0.3), etages);
}

const VERT = ['#0c8f86', '#17a58d', '#6fce8e'];
export const VARIANTES = {
  mousse: [mousse(['#0b6e62', '#2fae74', '#d9ea5c']), mousse(['#0c8f86', '#45bb84', '#f7e76a'])],
  fleurs: [fleur('#ff5f8f', '#ffd0dd', 6), fleur('#ffffff', '#ffb14a', 7), fleur('#f0563f', '#ff9d8c', 6), fleur('#7a5cff', '#c9bcff', 5)],
  buissons: [buisson(['#ff8f5a', '#ffb14a', '#f0563f']), buisson(['#17a58d', '#45bb84', '#0c8f86'])],
  arbres: [arbre(['#ff5f8f', '#ff86ab', '#ffb7cb'], 1.1, 1), sapin(['#0b6e62', '#0c8f86', '#17a58d', '#45bb84']),
    arbre(['#ff8f3f', '#ffb14a', '#ffd66b'], 1.05, 5), arbre(VERT, 1.15, 9)],
};

export function oiseau(c) {
  const aile = () => decoupe(forme([[0, 0], [0.42, 0.2], [0.12, 0.34]]), c, 0.014);
  return { aile, corps: decoupe(forme([[-0.05, -0.12], [0.05, -0.12], [0, 0.5]]), c, 0.02) };
}

// Rameau : une tige et des paires de feuilles, pour border les cadres et pendre sous l'île.
export function rameau(paires, long, large, graine, c, c2 = c) {
  const g = alea(graine), l = [couper(forme([[-0.02, 0], [0.02, 0], [0.006, long], [-0.006, long]]), c, 0.012, 2, 0.2)];
  const feuille = (t) => {
    const s = new Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(large * 0.42 * t, large * 0.32 * t, 0, large * t);
    s.quadraticCurveTo(-large * 0.42 * t, large * 0.32 * t, 0, 0);
    return s;
  };
  for (let i = 0; i < paires; i++) {
    const u = (i + 0.8) / paires, t = 0.55 + 0.6 * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.85);
    for (const k of [-1, 1])
      l.push(poser(couper(feuille(t), k > 0 ? c : c2, 0.012, 3, 0.2), [0, u * long * 0.94, 0.01 * k], [0.12 * k, 0.35 * k, k * (0.75 + g() * 0.3)]));
  }
  l.push(poser(couper(feuille(0.7), c, 0.012, 3, 0.2), [0, long * 0.95, 0]));
  return coller(l);
}
