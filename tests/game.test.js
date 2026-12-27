import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';

// Joueur qui achète l'élément le plus vite remboursé, puis épargne pour l'offrande.
function partie(touchesParSeconde) {
  const s = G.nouvellePartie();
  let t = 0, dernier = 0, attente = 0, passage = null;
  while (passage === null && t < 3600) {
    t += 0.25;
    G.avancer(s, 0.25);
    s.lumiere += touchesParSeconde(t) * 0.25 * G.valeurTouche(s);
    const revenu = G.production(s) + touchesParSeconde(t) * G.valeurTouche(s);
    if (G.offrir(s)) { passage = t; break; }
    if (G.offrandeVisible(s) && G.SAISONS[0].offrande - s.lumiere < 45 * revenu) continue;
    let choix = null;
    for (let i = 0; i < 2; i++) {
      if (!G.estOuvert(s, i)) continue;
      const p = G.prix(s, i);
      const g = G.ELEMENTS[i].prod * 2 ** G.doublements(s.possede[i]) * G.multiplicateur(s);
      let r = p / g + Math.max(0, p - s.lumiere) / revenu;
      if (!s.possede[i]) r *= 0.3;
      if (!choix || r < choix.r) choix = { r, i };
    }
    if (G.acheter(s, choix.i)) { attente = Math.max(attente, t - dernier); dernier = t; }
  }
  return { minutes: passage / 60, attente };
}

test("l'été arrive entre 9 et 13 minutes, sans longue attente", () => {
  for (const [nom, rythme] of [['actif', (t) => (t < 120 ? 3 : 1)], ['calme', (t) => (t < 120 ? 3 : 0.2)]]) {
    const { minutes, attente } = partie(rythme);
    console.log(`${nom} : été à ${minutes.toFixed(1)} min, attente max ${Math.round(attente)} s`);
    assert.ok(minutes >= 9 && minutes <= 13, `${nom} : ${minutes}`);
    assert.ok(attente < 60);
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
  const s = { ...G.nouvellePartie(), lumiere: 1e9, possede: [5, 5, 0, 0] };
  assert.equal(G.acheter(s, 2), false);
  assert.equal(G.offrir(s), true);
  assert.equal(G.acheter(s, 2), true);
  assert.deepEqual(s.possede, [5, 5, 1, 0]);
  s.possede[3] = 1;
  assert.equal(G.offrir(s), false, "l'automne n'existe pas encore");
});

test("l'absence est plafonnée et une horloge reculée ne coûte rien", () => {
  const s = { ...G.nouvellePartie(), possede: [10, 0, 0, 0] };
  assert.equal(G.retour(s, -500), 0);
  assert.equal(G.retour(s, 1e9), G.production(s) * G.ABSENCE_MAX);
});

test('une sauvegarde abîmée est refusée ou nettoyée', () => {
  assert.equal(G.valider(null), null);
  assert.equal(G.valider({ v: 9 }), null);
  const s = G.valider({ v: 1, lumiere: NaN, saison: 77, possede: [3, -2, 'x'] });
  assert.deepEqual([s.lumiere, s.saison, s.possede], [0, 1, [3, 0, 0, 0]]);
});

test('les nombres se lisent en français', () => {
  assert.equal(G.nombre(1.5), '1,5');
  assert.equal(G.nombre(128400), '128 k');
  assert.equal(G.nombre(18240), '18,2 k');
  assert.equal(G.nombre(2.5e6), '2,5 M');
});

test('les objectifs se suivent et passent à la saison suivante', () => {
  const s = G.nouvellePartie();
  assert.equal(G.objectif(s).ou, 'ile');
  s.lumiere = 12;
  assert.equal(G.objectif(s).i, 1);
  G.acheter(s, 0);
  assert.equal(G.objectif(s).i, 2, "dépenser sa lumière ne ramène pas au premier objectif");
  s.possede = [10, 10, 0, 0];
  assert.equal(G.objectif(s).ou, 'offre');
  s.lumiere = 5000;
  assert.equal(G.objectif(s).ou, 'offre', "l'été n'est annoncé qu'une fois le rideau levé");
  assert.match(G.objectif(s).texte, /rideau/);
  s.possede = [3, 1, 0, 0];
  s.saison = 1;
  assert.equal(G.objectif(s).ou, 2);
  s.possede = [3, 1, 10, 10];
  assert.equal(G.objectif(s), null);
});

test("le gain affiché est celui que l'achat apporte, doublement compris", () => {
  for (const n of [0, 4, 9]) {
    const s = { ...G.nouvellePartie(), possede: [n, 0, 0, 0], lumiere: 1e6 };
    const gain = G.gainSuivant(s, 0), avant = G.production(s);
    G.acheter(s, 0);
    assert.ok(Math.abs(G.production(s) - avant - gain) < 1e-9);
  }
});
