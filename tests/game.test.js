import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';
import { LANGUES, choisirLangue, nombre, enPrix } from '../src/langues.js';

// Joueur qui achète l'élément le plus vite remboursé, puis épargne pour l'offrande.
function partie(touchesParSeconde) {
  const s = G.nouvellePartie(), passages = [];
  let t = 0, dernier = 0, attente = 0;
  while (!s.fini && t < 3 * 3600) {
    t += 0.25;
    G.avancer(s, 0.25);
    s.lumiere += touchesParSeconde(t) * 0.25 * G.valeurTouche(s);
    const revenu = G.production(s) + touchesParSeconde(t) * G.valeurTouche(s);
    if (G.offrir(s)) { passages.push(t / 60); attente = Math.max(attente, t - dernier); dernier = t; continue; }
    if (G.offrandeVisible(s) && G.SAISONS[s.saison].offrande - s.lumiere < 45 * revenu) continue;
    let choix = null;
    G.ELEMENTS.forEach((e, i) => {
      if (!G.estOuvert(s, i)) return;
      const p = G.prix(s, i);
      const g = e.prod * 2 ** G.doublements(s.possede[i]) * G.multiplicateur(s);
      let r = p / g + Math.max(0, p - s.lumiere) / revenu;
      if (!s.possede[i]) r *= 0.3;
      if (!choix || r < choix.r) choix = { r, i };
    });
    if (G.acheter(s, choix.i)) { attente = Math.max(attente, t - dernier); dernier = t; }
  }
  return { passages, attente };
}

test("l'été arrive entre 9 et 13 minutes et la partie dure environ une heure", () => {
  for (const [nom, rythme] of [['actif', (t) => (t < 120 ? 3 : 1)], ['calme', (t) => (t < 120 ? 3 : 0.2)]]) {
    const { passages, attente } = partie(rythme);
    console.log(`${nom} : saisons à ${passages.map((m) => m.toFixed(1)).join(', ')} min, attente max ${Math.round(attente)} s`);
    assert.equal(passages.length, 4);
    assert.ok(passages[0] >= 9 && passages[0] <= 13);
    assert.ok(passages[3] >= 52 && passages[3] <= 70);
    assert.ok(attente < 150);
  }
});

test('un achat retire son prix et refuse un solde insuffisant', () => {
  const s = G.nouvellePartie();
  assert.equal(G.acheter(s, 0), false);
  s.lumiere = 10;
  assert.equal(G.acheter(s, 0), true);
  assert.equal(s.lumiere, 0);
  assert.equal(G.prix(s, 0), 12);
});

test("les éléments d'été restent fermés au printemps", () => {
  const s = { ...G.nouvellePartie(), lumiere: 1e9, possede: [5, 5, 0, 0, 0, 0, 0, 0] };
  assert.equal(G.acheter(s, 2), false);
  assert.equal(G.offrir(s), true);
  assert.equal(G.acheter(s, 2), true);
  assert.equal(s.possede[2], 1);
});

test("l'absence est plafonnée et une horloge reculée ne coûte rien", () => {
  const s = { ...G.nouvellePartie(), possede: [10, 0, 0, 0, 0, 0, 0, 0] };
  assert.equal(G.retour(s, -500), 0);
  assert.equal(G.retour(s, 1e9), G.production(s) * G.ABSENCE_MAX);
});

test("l'absence compte dans le temps de partie, plafonnée, jusqu'au final", () => {
  const s = { ...G.nouvellePartie(), possede: [10, 0, 0, 0, 0, 0, 0, 0], temps: 60 };
  G.retour(s, -500);
  assert.equal(s.temps, 60);
  G.retour(s, 600);
  assert.equal(s.temps, 660);
  G.retour(s, 1e9);
  assert.equal(s.temps, 660 + G.ABSENCE_MAX);
  s.fini = true;
  G.retour(s, 600);
  assert.equal(s.temps, 660 + G.ABSENCE_MAX);
  const vide = G.nouvellePartie(); // rien de planté : la partie n'a pas vraiment commencé
  G.retour(vide, 600);
  assert.equal(vide.temps, 0);
});

test('une sauvegarde abîmée est refusée ou nettoyée', () => {
  assert.equal(G.valider(null), null);
  assert.equal(G.valider({ v: 9 }), null);
  const s = G.valider({ v: 1, lumiere: NaN, saison: 77, possede: [3, -2, 'x'] });
  assert.deepEqual([s.lumiere, s.saison, s.possede], [0, 3, [3, 0, 0, 0, 0, 0, 0, 0]]);
});

test('les nombres suivent la langue', () => {
  assert.equal(nombre(1.5), '1,5');
  assert.equal(nombre(128400), '128 k');
  assert.equal(nombre(18240), '18,2 k');
  assert.equal(nombre(2.5e6), '2,50 M');
  choisirLangue('en');
  assert.equal(nombre(18240), '18.2K');
  assert.equal(nombre(1234), '1,234');
  choisirLangue('fr');
});

test("un prix affiché comme atteint l'est vraiment", () => {
  const s = { ...G.nouvellePartie(), saison: 3, possede: [25, 25, 25, 25, 25, 25, 25, 24] };
  const aurore = G.prix(s, 7); // 1 369 133 304 : le cas remonté par un joueur, 1,3 Md en poche
  assert.equal(nombre(1.31e9), '1,31 Md');
  assert.equal(enPrix(aurore), '1,37 Md');
  assert.equal(enPrix(999950), '1,00 M');
  assert.equal(enPrix(2.3e6), '2,30 M');
  const unites = { k: 1e3, M: 1e6, Md: 1e9, T: 1e12 };
  const lire = (t) => { const [, x, u] = t.match(/^([\d\s,]+?)\s*(k|Md|M|T)?$/); return Number(x.replace(/\s/g, '').replace(',', '.')) * (unites[u] ?? 1); };
  for (let i = 0; i < 8; i++) for (let n = 0; n < 60; n++) {
    s.possede[i] = n;
    const prix = G.prix(s, i);
    assert.ok(lire(enPrix(prix)) >= prix * (1 - 1e-12), enPrix(prix));
    assert.ok(lire(nombre(prix - 1)) < lire(enPrix(prix)), `${prix} : une lumière manquante doit se voir`);
  }
});

test('les objectifs se suivent et passent à la saison suivante', () => {
  const s = G.nouvellePartie();
  assert.equal(G.objectif(s).ou, 'ile');
  s.lumiere = 12;
  assert.equal(G.objectif(s).i, 1);
  G.acheter(s, 0);
  assert.equal(G.objectif(s).i, 2, "dépenser sa lumière ne ramène pas au premier objectif");
  s.possede = [10, 10, 0, 0, 0, 0, 0, 0];
  assert.equal(G.objectif(s).ou, 'offre');
  s.lumiere = 5000;
  assert.equal(G.objectif(s).ou, 'offre', "l'été n'est annoncé qu'une fois le rideau levé");
  assert.equal(G.objectif(s).pret, true);
  s.possede = [3, 1, 0, 0, 0, 0, 0, 0];
  s.saison = 1;
  assert.equal(G.objectif(s).ou, 2);
  s.possede = [3, 1, 10, 10, 0, 0, 0, 0];
  assert.equal(G.objectif(s).ou, 'offre');
  s.saison = 3;
  s.possede = Array(8).fill(10);
  s.lumiere = 2e9;
  assert.deepEqual([G.objectif(s).id, G.objectif(s).pret], ['hiver', true]);
  assert.equal(G.offrir(s), true);
  assert.equal(s.fini, true);
  assert.equal(G.offrir(s), false, 'une seule fin');
  assert.equal(G.objectif(s), null);
});

test("le gain affiché est celui que l'achat apporte, doublement compris", () => {
  for (const n of [0, 4, 9]) {
    const s = { ...G.nouvellePartie(), possede: [n, 0, 0, 0, 0, 0, 0, 0], lumiere: 1e6 };
    const gain = G.gainSuivant(s, 0), avant = G.production(s);
    G.acheter(s, 0);
    assert.ok(Math.abs(G.production(s) - avant - gain) < 1e-9);
  }
});

test('une sauvegarde du prototype à quatre éléments se recharge', () => {
  const s = G.valider({ v: 1, lumiere: 500, saison: 1, possede: [12, 10, 3, 1], touches: 40, temps: 900 });
  assert.deepEqual(s.possede, [12, 10, 3, 1, 0, 0, 0, 0]);
  assert.equal(s.saison, 1);
  assert.equal(s.fini, false);
});

test('chaque langue a tous les textes', () => {
  const forme = (x) => (Array.isArray(x) ? x.map(forme) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, forme(x[k])])) : typeof x);
  for (const [code, textes] of Object.entries(LANGUES)) {
    assert.deepEqual(forme(textes), forme(LANGUES.fr), code);
    for (const o of G.OBJECTIFS) assert.ok(textes.objectifs[o.id], `${code} : ${o.id}`);
  }
});
