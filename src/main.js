import '@fontsource/chango/latin-400.css';
import '@fontsource/grandstander/latin-600.css';
import '@fontsource/grandstander/latin-800.css';
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import * as G from './game.js';
import { Scene } from './scene.js';
import { Son } from './son.js';
import { Interface } from './interface.js';
import { T, langue, choisirLangue, nombre } from './langues.js';
import { NOM, FICHIER } from './nom.js';
import { lire, ecrire, enCode, depuisCode } from './sauvegarde.js';

registerSW({ immediate: true });

const garde = lire();
choisirLangue(garde?.langue, ...navigator.languages);
document.documentElement.lang = langue;
document.querySelector('meta[name=description]').content = T.description;
document.getElementById('scene').setAttribute('aria-label', T.scene);

let partie = garde?.partie ?? G.nouvellePartie();
const reglages = { son: garde?.son ?? true, qualite: garde?.qualite ?? null, vu: garde?.vu ?? false, langue: garde?.langue ?? null };
const son = new Son();
son.actif = reglages.son;
const sauver = () => ecrire(partie, reglages);

let scene;
try {
  scene = new Scene(document.getElementById('scene'), {
    surTouche(x, y) {
      son.demarrer();
      son.touche();
      ui.envol(x, y, '+' + nombre(G.toucher(partie)));
    },
    surVisiteur(x, y) {
      son.demarrer();
      son.palier();
      ui.envol(x, y, '+' + nombre(G.cadeauVisiteur(partie)), true);
    },
  });
} catch (e) {
  document.querySelector('#accueil').innerHTML = `<p>${T.sans3D}</p>`;
  throw e;
}

let enTransition = false;
const actions = {
  acheter(i) {
    if (enTransition) return false;
    son.demarrer();
    const avant = G.doublements(partie.possede[i]);
    if (!G.acheter(partie, i)) { son.refus(); return false; }
    const n = partie.possede[i];
    scene.pousser(G.ELEMENTS[i].id, n, true);
    navigator.vibrate?.(12);
    if (G.doublements(n) > avant) { son.palier(); ui.annonce(T.double(T.elements[G.ELEMENTS[i].id])); }
    else son.achat(i);
    son.vie = [...partie.possede];
    return true;
  },
  async offrir() {
    if (enTransition || !G.offrir(partie)) { son.refus(); return; }
    enTransition = true;
    sauver();
    son.demarrer();
    son.rideau();
    const i = partie.saison;
    ui.cacher(true);
    if (partie.fini) {
      await scene.defiler((k) => { son.saison = k; ui.saison(k); son.palier(); });
      ui.montrer(partie);
      ui.cacher(false);
      enTransition = false;
      ui.finir(partie);
      return;
    }
    await scene.changerSaison(i,
      () => { son.saison = i; ui.saison(i); ui.entracte(T.saisons[G.SAISONS[i].id]); son.palier(); },
      () => { ui.finEntracte(); son.rideau(); });
    ui.cacher(false);
    enTransition = false;
  },
  son(v) { reglages.son = v; son.demarrer(); son.regler(v); sauver(); },
  langue(l) { reglages.langue = l; sauver(); location.reload(); },
  qualite(v) { reglages.qualite = v; scene.qualite(v ?? parDefaut); sauver(); },
  code: () => enCode(partie),
  charger(code) {
    const p = depuisCode(code);
    if (!p) return false;
    installer(p);
    return true;
  },
  recommencer() { installer(G.nouvellePartie()); ui.raconter(); },
  histoireLue() { reglages.vu = true; son.demarrer(); son.palier(); sauver(); },
  habiller(i) { son.saison = i; son.froisser(); ui.saison(i); scene.saison(i, false); },
  contempler(oui) { scene.tourne = oui; },
  async photo() {
    son.palier();
    const image = await scene.photo(NOM);
    const fichier = new File([image], `${FICHIER}.png`, { type: 'image/png' });
    // Au téléphone, la feuille de partage permet d'enregistrer dans les photos.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier] }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(image);
    a.download = fichier.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  objectifAtteint() { son.palier(); },
};

const icones = scene.icones();
const ui = new Interface(document.getElementById('ui'), icones, actions, reglages);

function installer(p) {
  partie = p;
  scene.vider();
  G.ELEMENTS.forEach((e, i) => scene.pousser(e.id, p.possede[i], false));
  scene.saison(p.saison);
  if (p.saison > 0) scene.ile.eau.value = 1;
  son.saison = p.saison;
  son.vie = [...p.possede];
  ui.saison(p.saison);
  sauver();
}

// Un écran tactile commence en qualité moyenne ; le mode automatique baisse encore au besoin.
const parDefaut = matchMedia('(pointer: coarse)').matches ? 1 : 0;
scene.qualite(reglages.qualite ?? parDefaut);
if (garde) {
  const absence = (Date.now() - garde.le) / 1000;
  const gain = G.retour(partie, absence);
  if (absence > 60 && gain >= 1) ui.annonce(T.absence(nombre(gain)), 6000);
}
installer(partie);

let prevu = 0;
addEventListener('resize', () => { cancelAnimationFrame(prevu); prevu = requestAnimationFrame(() => scene.taille()); });
document.addEventListener('visibilitychange', () => { son.pause(document.hidden); if (document.hidden) sauver(); });
addEventListener('pagehide', sauver);
setInterval(sauver, 10000);

let avant = performance.now(), lueur = 0, affiche = 0;
function image(t) {
  requestAnimationFrame(image);
  const dt = Math.max(0, (t - avant) / 1000);
  avant = t;
  if (dt > 5) G.retour(partie, dt); // onglet resté en arrière-plan
  else G.avancer(partie, dt);
  if (partie.saison > 0 && !scene.scenette) scene.couler(dt);
  if ((lueur += dt) > 0.55 && !enTransition) {
    lueur = 0;
    const l = G.ELEMENTS.filter((_, i) => partie.possede[i]);
    if (l.length) scene.luire(l[(Math.random() * l.length) | 0].id);
  }
  scene.avancer(Math.min(dt, 0.1));
  if (reglages.qualite === null) scene.surveiller(dt);
  if ((affiche += dt) > 0.08) { affiche = 0; ui.montrer(partie); }
}
await document.fonts.ready;
ui.montrer(partie);
document.getElementById('ui').hidden = false;
if (!reglages.vu) ui.raconter();
requestAnimationFrame((t) => { avant = t; image(t); document.getElementById('accueil').classList.add('parti'); });
