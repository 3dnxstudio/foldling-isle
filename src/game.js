// Règles du jeu, sans aucun affichage : testable avec `npm test`.

export const ELEMENTS = [
  { id: 'mousse', nom: 'Mousse', saison: 0 },
  { id: 'fleurs', nom: 'Fleurs', saison: 0 },
  { id: 'buissons', nom: 'Buissons', saison: 1 },
  { id: 'arbres', nom: 'Arbres', saison: 1 },
].map((e, i) => ({ ...e, cout: 10 * 9 ** i, prod: 0.12 * 6 ** i }));

export const SAISONS = [
  { id: 'printemps', nom: 'Printemps', offrande: 2250 },
  { id: 'ete', nom: 'Été', offrande: 182250 },
  { id: 'automne', nom: 'Automne', offrande: 14762250 },
  { id: 'hiver', nom: 'Hiver', offrande: 1195742250 },
];

// Le prototype s'arrête à l'été : les saisons suivantes sont affichées mais fermées.
export const DERNIERE_SAISON = 1;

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
  s.temps += dt;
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
  s.saison < DERNIERE_SAISON && offrandeVisible(s) && s.lumiere >= SAISONS[s.saison].offrande;

export function offrir(s) {
  if (!peutOffrir(s)) return false;
  s.lumiere -= SAISONS[s.saison].offrande;
  s.saison++;
  return true;
}

export function retour(s, secondes) {
  const t = Math.min(Math.max(0, secondes), ABSENCE_MAX);
  const gain = production(s) * t;
  s.lumiere += gain;
  return gain;
}

// Ce que rapporte par seconde l'exemplaire suivant, doublement compris.
export function gainSuivant(s, i) {
  const apres = { ...s, possede: s.possede.map((n, k) => n + (k === i)) };
  return productionDe(apres, i) - productionDe(s, i);
}

// Objectifs, dans l'ordre. Ils se déduisent de la partie : rien de plus à sauvegarder.
const planter = (i, but, texte) => ({ texte, but, ou: i, fait: (s) => s.possede[i] });
export const OBJECTIFS = [
  { texte: "Touche l'île pour récolter 10 lumières", but: 10, ou: 'ile', fait: (s) => (s.possede[0] ? 10 : s.lumiere) },
  planter(0, 1, 'Dépense ta lumière : plante de la mousse'),
  planter(0, 5, 'Plante 5 mousses : elles récoltent toutes seules'),
  planter(1, 1, 'Fais pousser ta première fleur'),
  planter(0, 10, '10 mousses, et leur récolte double'),
  planter(1, 10, '10 fleurs, et leur récolte double'),
  { texte: "Réunis assez de lumière pour faire venir l'été", but: SAISONS[0].offrande, pret: "Tout est prêt : lève le rideau sur l'été", ou: 'offre', fait: (s) => s.lumiere },
  planter(2, 1, "L'été est là ! Plante un premier buisson"),
  planter(3, 1, 'Fais pousser ton premier arbre'),
  planter(2, 10, '10 buissons, et leur récolte double'),
  planter(3, 10, '10 arbres, et leur récolte double'),
];
const OBJECTIFS_ETE = 7; // les objectifs du printemps sont acquis une fois l'été venu
export function objectif(s) {
  const i = OBJECTIFS.findIndex((o, k) => (k >= OBJECTIFS_ETE || !s.saison) && (o.ou === 'offre' || o.fait(s) < o.but));
  if (i < 0) return null;
  const o = OBJECTIFS[i], valeur = o.fait(s);
  // L'offrande reste l'objectif tant que le rideau n'est pas levé, même avec assez de lumière.
  return { ...o, i, valeur, texte: o.pret && valeur >= o.but ? o.pret : o.texte };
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
  return s;
}

const UNITES = [[1e12, ' T'], [1e9, ' Md'], [1e6, ' M'], [1e3, ' k']];
export function nombre(n) {
  if (n < 10 && n % 1 > 0.05) return n.toFixed(1).replace('.', ',');
  if (n < 10000) return Math.floor(n).toLocaleString('fr-FR');
  const [d, u] = UNITES.find(([d]) => n >= d);
  const x = Math.floor((n / d) * 10) / 10;
  return (x >= 100 ? Math.floor(x).toString() : x.toFixed(1).replace('.', ',')) + u;
}
