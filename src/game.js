// Règles du jeu, sans aucun affichage : testable avec `npm test`.

export const ELEMENTS = [
  { id: 'mousse', saison: 0 },
  { id: 'fleurs', saison: 0 },
  { id: 'buissons', saison: 1 },
  { id: 'arbres', saison: 1 },
  { id: 'ruisseau', saison: 2 },
  { id: 'oiseaux', saison: 2 },
  { id: 'lucioles', saison: 3 },
  { id: 'aurore', saison: 3 },
].map((e, i) => ({ ...e, cout: 10 * 9 ** i, prod: 0.12 * 6 ** i }));

export const SAISONS = [
  { id: 'printemps', offrande: 2250 },
  { id: 'ete', offrande: 182250 },
  { id: 'automne', offrande: 14762250 },
  { id: 'hiver', offrande: 1195742250 },
];

export const DERNIERE_SAISON = SAISONS.length - 1; // son offrande lève le rideau final

export const CROISSANCE = 1.15;
export const PALIERS = [10, 25, 50, 100];
export const ABSENCE_MAX = 2 * 3600; // secondes de production versées au retour

export const nouvellePartie = () => ({
  v: 1,
  lumiere: 0,
  saison: 0,
  possede: ELEMENTS.map(() => 0),
  touches: 0,
  temps: 0,
  fini: false,
});

export const multiplicateur = (s) => 2 ** s.saison;
export const prix = (s, i) => Math.ceil(ELEMENTS[i].cout * CROISSANCE ** s.possede[i]);
export const doublements = (n) => PALIERS.filter((p) => n >= p).length;
export const prochainPalier = (n) => PALIERS.find((p) => n < p) ?? null;
export const productionDe = (s, i) =>
  s.possede[i] * ELEMENTS[i].prod * 2 ** doublements(s.possede[i]) * multiplicateur(s);
export const production = (s) => ELEMENTS.reduce((t, _, i) => t + productionDe(s, i), 0);
export const valeurTouche = (s) => multiplicateur(s) + 0.03 * production(s);

export const estOuvert = (s, i) =>
  ELEMENTS[i].saison <= s.saison && (i === 0 || s.possede[i - 1] > 0);

export function avancer(s, dt) {
  const gain = production(s) * dt;
  s.lumiere += gain;
  if (!s.fini) s.temps += dt;
  return gain;
}

export function toucher(s) {
  const gain = valeurTouche(s);
  s.lumiere += gain;
  s.touches++;
  return gain;
}

export function acheter(s, i) {
  const p = prix(s, i);
  if (!estOuvert(s, i) || s.lumiere < p) return false;
  s.lumiere -= p;
  s.possede[i]++;
  return true;
}

// L'offrande demande d'avoir fait pousser tous les éléments de la saison en cours.
export const offrandeVisible = (s) =>
  ELEMENTS.every((e, i) => e.saison > s.saison || s.possede[i] > 0);
export const peutOffrir = (s) =>
  !s.fini && offrandeVisible(s) && s.lumiere >= SAISONS[s.saison].offrande;

export function offrir(s) {
  if (!peutOffrir(s)) return false;
  s.lumiere -= SAISONS[s.saison].offrande;
  if (s.saison < DERNIERE_SAISON) s.saison++;
  else s.fini = true;
  return true;
}

export function retour(s, secondes) {
  const t = Math.min(Math.max(0, secondes), ABSENCE_MAX);
  const gain = production(s) * t;
  s.lumiere += gain;
  if (!s.fini && gain > 0) s.temps += t; // l'île a travaillé pendant ce temps : il compte dans le bilan
  return gain;
}

// Ce que rapporte par seconde l'exemplaire suivant, doublement compris.
export function gainSuivant(s, i) {
  const apres = { ...s, possede: s.possede.map((n, k) => n + (k === i)) };
  return productionDe(apres, i) - productionDe(s, i);
}

// Objectifs, dans l'ordre. Ils se déduisent de la partie : rien de plus à sauvegarder.
// Les textes sont dans langues/, rangés par `id`.
const planter = (i, but) => ({ id: ELEMENTS[i].id + but, saison: ELEMENTS[i].saison, but, ou: i, fait: (s) => s.possede[i] });
const offrande = (saison) => ({ id: SAISONS[saison].id, saison, but: SAISONS[saison].offrande, ou: 'offre', fait: (s) => s.lumiere });
export const OBJECTIFS = [
  { id: 'toucher', saison: 0, but: 10, ou: 'ile', fait: (s) => (s.possede[0] ? 10 : s.lumiere) },
  planter(0, 1), planter(0, 5), planter(1, 1), planter(0, 10), planter(1, 10), offrande(0),
  planter(2, 1), planter(3, 1), planter(2, 10), planter(3, 10), offrande(1),
  planter(4, 1), planter(5, 1), planter(4, 10), planter(5, 10), offrande(2),
  planter(6, 1), planter(7, 1), planter(6, 10), planter(7, 10), offrande(3),
];
export function objectif(s) {
  if (s.fini) return null;
  // Changer de saison valide tout ce qui précède ; l'offrande reste l'objectif jusqu'au lever du rideau.
  const i = OBJECTIFS.findIndex((o) => o.saison >= s.saison && (o.ou === 'offre' || o.fait(s) < o.but));
  const o = OBJECTIFS[i], valeur = o.fait(s);
  return { ...o, i, valeur, pret: valeur >= o.but };
}

// Visiteur : 20 secondes de production, avec un minimum pour le début de partie.
export function cadeauVisiteur(s) {
  const gain = Math.max(15 * multiplicateur(s), production(s) * 20);
  s.lumiere += gain;
  return gain;
}

export function valider(brut) {
  const s = nouvellePartie();
  if (!brut || typeof brut !== 'object' || brut.v !== 1) return null;
  const nb = (x) => (Number.isFinite(x) && x >= 0 ? x : 0);
  s.lumiere = nb(brut.lumiere);
  s.saison = Math.min(DERNIERE_SAISON, Math.floor(nb(brut.saison)));
  s.possede = ELEMENTS.map((_, i) => Math.min(1000, Math.floor(nb(brut.possede?.[i]))));
  s.touches = Math.floor(nb(brut.touches));
  s.temps = nb(brut.temps);
  s.fini = brut.fini === true && s.saison === DERNIERE_SAISON;
  return s;
}
