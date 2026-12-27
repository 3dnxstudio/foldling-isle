// Forme de l'île : tout est calculé, donc identique à chaque partie.
import { CatmullRomCurve3, Vector3 } from 'three';

export const alea = (s = 7) => () =>
  ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0), (s ^ (s >>> 13)) >>> 0) / 4294967296;

const RAYON = 3.1;
export const COLLINE = [-0.75, -0.8];
export const MARCHE = 0.17; // hauteur d'une feuille de papier de l'île
const PAS = MARCHE * 1.13;

export const rayon = (a) =>
  RAYON * (1 + 0.09 * Math.sin(3 * a + 0.6) + 0.06 * Math.sin(5 * a + 2) + 0.03 * Math.sin(9 * a));

export function relief(x, z) {
  const d = Math.hypot(x, z) / rayon(Math.atan2(z, x));
  const h =
    1.75 * Math.exp(-((x - COLLINE[0]) ** 2 + (z - COLLINE[1]) ** 2) / 1.7) +
    0.5 * Math.exp(-((x - 1.5) ** 2 + (z + 0.9) ** 2) / 0.9) + 0.22;
  return h * Math.min(1, Math.max(0, 1 - d ** 6) * 1.6);
}

function contour(h) {
  const pts = [];
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * Math.PI * 2;
    let r = 0;
    for (let q = 0.02; q < 4.6; q += 0.03) {
      const x = COLLINE[0] + Math.cos(a) * q, z = COLLINE[1] + Math.sin(a) * q;
      if (Math.hypot(x, z) < rayon(Math.atan2(z, x)) && relief(x, z) >= h) r = q;
      else if (r && h > 0.25) break;
    }
    if (r) pts.push([COLLINE[0] + Math.cos(a) * r, COLLINE[1] + Math.sin(a) * r]);
  }
  return pts;
}

export const NIVEAUX = [];
for (let k = 0; k < 10; k++) {
  const pts = contour(k * PAS + 0.02);
  if (pts.length > 40) NIVEAUX.push({ y: k * MARCHE, pts });
}

export const sol = (x, z) =>
  Math.max(0, Math.min(NIVEAUX.length - 1, Math.floor((relief(x, z) - 0.02) / PAS))) * MARCHE;

export const RUISSEAU = new CatmullRomCurve3(
  [[-0.55, -0.45], [-0.15, 0.05], [-0.45, 0.7], [0.15, 1.25], [0.35, 2.0], [0.55, 3.05]].map(
    ([x, z]) => new Vector3(x, 0, z)));
const lit = RUISSEAU.getPoints(60);
const auRuisseau = (x, z) => Math.min(...lit.map((p) => Math.hypot(p.x - x, p.z - z)));

function semer(n, ecart, graine, ok = () => true) {
  const g = alea(graine), pris = [];
  for (let k = 0; pris.length < n && k < 9000; k++) {
    const a = g() * Math.PI * 2, d = Math.sqrt(g()) * 0.9;
    const x = Math.cos(a) * rayon(a) * d, z = Math.sin(a) * rayon(a) * d;
    if (auRuisseau(x, z) < 0.28 || !ok(x, z) || pris.some((p) => Math.hypot(p.x - x, p.z - z) < ecart)) continue;
    pris.push({ x, z, y: sol(x, z), taille: 0.8 + g() * 0.45, angle: g() * Math.PI * 2, k: g() });
  }
  return pris;
}
const loin = (liste, d) => (x, z) => liste.every((p) => Math.hypot(p.x - x, p.z - z) > d);
// Les premiers achats poussent là où le regard se pose, puis la vie gagne tout le tour.
const devantDabord = (l) => {
  const g = alea(3);
  return l.map((p) => [Math.hypot(p.x - 0.1, p.z - 1.3) + g() * 0.7, p]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
};

const arbres = semer(18, 0.62, 5, (x, z) => z < 1.3 && relief(x, z) > 0.15);
const buissons = semer(18, 0.46, 21, loin(arbres, 0.42));
const fleurs = semer(60, 0.23, 33, (x, z) => loin(arbres, 0.28)(x, z) && loin(buissons, 0.3)(x, z));
const mousse = semer(90, 0.19, 44, (x, z) => loin(arbres, 0.18)(x, z) && loin(fleurs, 0.1)(x, z));
export const PLACES = { mousse, fleurs, buissons, arbres };
for (const k in PLACES) PLACES[k] = devantDabord(PLACES[k]);
// Berges : roseaux et galets de part et d'autre, nénuphars sur l'eau (un sur trois).
{
  const g = alea(77);
  PLACES.ruisseau = [...Array(27)].map((_, i) => {
    const u = 0.1 + 0.84 * ((i * 0.618) % 1), p = RUISSEAU.getPoint(u), t = RUISSEAU.getTangent(u);
    const d = i % 3 === 2 ? (g() - 0.5) * 0.12 : (0.21 + 0.05 * u + g() * 0.05) * (i % 2 ? 1 : -1);
    const x = p.x - t.z * d, z = p.z + t.x * d;
    return { x, z, y: sol(x, z), taille: 0.8 + g() * 0.4, angle: g() * Math.PI * 2, k: g() };
  });
}
