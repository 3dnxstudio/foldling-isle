// La scène : caméra, lumière, qualité de rendu et gestes du joueur.
import * as T from 'three';
import { Ile } from './ile.js';
import { Theatre, Oiseau, PALETTES } from './theatre.js';
import { Particules } from './particules.js';
import { Rendu } from './rendu.js';
import { temps, vent, contreJour, climat, matiere } from './papier.js';
import { Nuee, Lucioles, Aurore, Chute } from './vivants.js';
import { ICONES } from './modeles.js';

export const QUALITES = [
  { nom: 'Haute', dpr: 2, ombre: 2048, chaque: 1, photo: true, ao: true },
  { nom: 'Moyenne', dpr: 1.5, ombre: 1024, chaque: 2, photo: true, ao: false },
  { nom: 'Légère', dpr: 1, ombre: 1024, chaque: 4, photo: false, ao: false },
];
const CONFETTIS = {
  mousse: ['#17a58d', '#d9ea5c', '#8fcf6c'], fleurs: ['#ff5f8f', '#ffd23f', '#fff'], buissons: ['#ffb14a', '#f0563f', '#ffd66b'], arbres: ['#ffb7cb', '#45bb84', '#ffd23f'],
  ruisseau: ['#2f7fe0', '#8fd0ff', '#fff'], oiseaux: ['#fff', '#ffd23f', '#ff86ab'], lucioles: ['#ffd23f', '#fff6cf', '#ffb14a'], aurore: ['#3dffa8', '#38c8f0', '#a04cff'],
};
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sature = (x) => Math.min(1, Math.max(0, x));

export class Scene {
  constructor(canvas, { surTouche, surVisiteur }) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.toneMapping = T.NoToneMapping;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = T.PCFShadowMap;
    this.canvas = canvas;
    this.rendu = new Rendu(this.r);
    this.surTouche = surTouche;
    this.surVisiteur = surVisiteur;
    this.s = new T.Scene();
    this.camera = new T.PerspectiveCamera(33, 1, 0.1, 80);
    this.ciel = new T.HemisphereLight('#fff', '#fff', 1.95);
    this.cle = new T.DirectionalLight('#fff', 2.3);
    this.cle.position.set(-6.5, 9.5, 8.5);
    this.cle.castShadow = true;
    Object.assign(this.cle.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 4, far: 26 });
    this.cle.shadow.radius = 3;
    this.cle.shadow.bias = -0.0006;
    this.cle.shadow.normalBias = 0.025;
    this.ile = new Ile();
    this.theatre = new Theatre();
    this.particules = new Particules();
    this.s.add(this.ciel, this.cle, this.ile, this.theatre, this.particules);
    this.nuee = new Nuee();
    this.lucioles = new Lucioles();
    this.aurore = new Aurore();
    this.chute = new Chute();
    this.ile.add(this.lucioles);
    this.s.add(this.nuee, this.aurore, this.chute);
    this.visiteur = new Oiseau('#ff5f8f');
    this.visiteur.scale.setScalar(1.35);
    this.visiteur.visible = false;
    this.s.add(this.visiteur);
    this.prochain = 55;
    this.vue = 0;
    this.rot = { v: 0.22, vit: 0, zoom: 1, cible: 1 };
    this.t = 0;
    this.images = 0;
    this.mesure = { n: 0, t: 0 };
    vent.value = calme ? 0.25 : 1;
    this.#gestes();
  }

  // Les icônes des cartes sont les vrais objets du jeu, photographiés au démarrage.
  icones(taille = 200) {
    const s = new T.Scene(), c = new T.PerspectiveCamera(25, 1, 0.01, 50), res = {};
    const l = new T.DirectionalLight('#fff0d6', 2.3);
    l.position.copy(this.cle.position);
    s.add(new T.HemisphereLight('#fff', '#d8a0c0', 2), l);
    this.r.setPixelRatio(1);
    this.r.setSize(taille, taille, false);
    this.r.setClearColor(0, 0);
    for (const id in ICONES) {
      const o = new T.Mesh(ICONES[id], matiere());
      const b = new T.Box3().setFromBufferAttribute(o.geometry.attributes.position);
      const m = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).length() / 2;
      c.position.copy(m).add(new T.Vector3(0.25, 0.42, 1).normalize().multiplyScalar((r / Math.sin((25 * Math.PI) / 360)) * 0.92));
      c.lookAt(m);
      s.add(o);
      this.r.render(s, c);
      res[id] = this.canvas.toDataURL();
      s.remove(o);
      o.material.dispose();
    }
    return res;
  }

  qualite(i) {
    this.q = i;
    const q = QUALITES[i];
    this.r.setPixelRatio(Math.min(devicePixelRatio, q.dpr));
    this.cle.shadow.mapSize.setScalar(q.ombre);
    this.cle.shadow.map?.dispose();
    this.cle.shadow.map = null;
    this.r.shadowMap.autoUpdate = false;
    this.r.shadowMap.needsUpdate = true;
    this.taille();
  }

  taille() {
    const W = innerWidth, H = innerHeight, portrait = H > W * 1.05;
    this.r.setSize(W, H, false);
    const q = QUALITES[this.q];
    if (q.photo) this.rendu.regler(W, H, this.r.getPixelRatio(), q.ao);
    else this.rendu.liberer();
    const c = this.camera;
    c.aspect = W / H;
    // Garde l'île entière à l'écran, du téléphone étroit à l'écran large.
    c.fov = portrait ? Math.min(66, 2 * Math.atan((0.25 / c.aspect) * 0.92) * (180 / Math.PI)) : 33;
    this.base = portrait ? new T.Vector3(0, 5.2, 13.2) : new T.Vector3(0, 4.3, 12.6);
    this.vise = new T.Vector3(0, portrait ? -0.2 : 0.15, 0);
    this.monte = portrait ? 0.35 : 0.1;
    c.position.copy(this.base);
    c.lookAt(this.vise);
    c.clearViewOffset();
    c.updateMatrixWorld();
    this.theatre.cadrer(portrait, c);
    c.setViewOffset(W, H, 0, H * (portrait ? 0.045 : 0.02), W, H);
    this.r.shadowMap.needsUpdate = true;
  }

  saison(i, net = true) {
    this.vue = i;
    this.theatre.habiller(i, net);
    if (net) this.#climat(1);
  }
  #climat(k) {
    const p = PALETTES[this.vue], c = new T.Color(), vers = (o, x) => { o.value += (x - o.value) * k; };
    this.ciel.color.lerp(c.set(p.ciel), k);
    this.ciel.groundColor.lerp(c.set(p.terre), k);
    this.cle.color.lerp(c.set(p.cle), k);
    this.ciel.intensity += (p.jour - this.ciel.intensity) * k;
    this.cle.intensity += (p.soleil - this.cle.intensity) * k;
    vers(climat.aut, p.aut);
    vers(climat.neige, p.neige);
  }

  // Rideau fermé, on change le décor, rideau ouvert sur la nouvelle saison.
  changerSaison(i, auMilieu, aLOuverture) {
    return new Promise((fin) => { this.scenette = { t: 0, i, auMilieu, aLOuverture, fin, fait: 0 }; });
  }

  #gestes() {
    const c = this.canvas, doigts = new Map();
    let ecart = 0, bouge = 0;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (doigts.size === 1) bouge = 0;
      else bouge = 99;
      ecart = 0;
    });
    c.addEventListener('pointermove', (e) => {
      const d = doigts.get(e.pointerId);
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (doigts.size === 1) {
        bouge += Math.hypot(dx, dy);
        if (bouge > 8) this.rot.vit = this.rot.vit * 0.5 + (dx * 0.5) / Math.max(320, innerWidth * 0.5) * 60 * 0.12;
        if (bouge > 8) this.rot.v += (dx / Math.max(320, innerWidth * 0.5)) * 3;
      }
      d.x = e.clientX;
      d.y = e.clientY;
      if (doigts.size === 2) {
        const [a, b] = [...doigts.values()], n = Math.hypot(a.x - b.x, a.y - b.y);
        if (ecart) this.#zoom(n / ecart);
        ecart = n;
      }
    });
    const leve = (e) => {
      const d = doigts.get(e.pointerId);
      doigts.delete(e.pointerId);
      ecart = 0;
      if (d && e.type === 'pointerup' && bouge <= 8) this.#toucher(e.clientX, e.clientY);
    };
    c.addEventListener('pointerup', leve);
    c.addEventListener('pointercancel', leve);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.#zoom(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
  }
  #zoom(k) { this.rot.cible = Math.min(1.75, Math.max(1, this.rot.cible * k)); }

  #toucher(x, y) {
    if (this.scenette || this.final || this.tourne) return;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera);
    if (this.visiteur.visible && ray.ray.distanceToPoint(this.visiteur.position) < 0.65) {
      this.particules.confettis(this.visiteur.position, ['#ff5f8f', '#ffd23f', '#fff'], 34);
      this.visiteur.visible = false;
      this.prochain = this.t + 70 + Math.random() * 40;
      this.surVisiteur(x, y);
      return;
    }
    const sphere = new T.Sphere(new T.Vector3(0, 0.3, 0), 3.7);
    if (!ray.ray.intersectsSphere(sphere)) return;
    const h = ray.intersectObject(this.ile.corps)[0];
    const p = h ? h.point.clone() : ray.ray.closestPointToPoint(sphere.center, new T.Vector3());
    p.y += 0.12;
    for (let i = 0; i < 3; i++) this.particules.eclat(p, this.compteur(), ['#ffd23f', '#fff6cf', '#ffb14a'][i]);
    this.secousse = 1;
    this.surTouche(x, y);
  }

  compteur() { // point 3D situé derrière l'étiquette du compteur
    const r = document.querySelector('.compteur')?.getBoundingClientRect();
    const v = r ? new T.Vector3(((r.x + r.width / 2) / innerWidth) * 2 - 1, 1 - ((r.y + r.height / 2) / innerHeight) * 2, 0.5) : new T.Vector3(-0.8, 0.8, 0.5);
    v.unproject(this.camera).sub(this.camera.position).normalize();
    return this.camera.position.clone().addScaledVector(v, 8);
  }

  pousser(id, n, anime) {
    let p = null;
    if (id === 'oiseaux') this.nuee.count = Math.min(n, this.nuee.vols.length);
    else if (id === 'lucioles') this.lucioles.regler(n);
    else if (id === 'aurore') this.aurore.regler(n);
    else {
      const c = this.ile.pousser(id, n, anime);
      if (c) p = this.ile.localToWorld(new T.Vector3(c.p.x, c.p.y + 0.2, c.p.z));
    }
    if (anime) this.particules.confettis(p ?? this.#source(id), CONFETTIS[id], id === 'arbres' || id === 'aurore' ? 30 : 13);
  }
  vider() {
    this.ile.vider();
    for (const id of ['oiseaux', 'lucioles', 'aurore']) this.pousser(id, 0, false);
    this.aurore.force = 0;
  }
  // Un point du monde d'où cet élément donne sa lumière.
  #source(id) {
    if (id === 'oiseaux') return this.nuee.place(Math.floor(Math.random() * Math.max(1, this.nuee.count)), this.t, this.camera.aspect < 1 ? 0.62 : 1).clone();
    if (id === 'aurore') return new T.Vector3((Math.random() - 0.5) * (this.camera.aspect < 1 ? 3 : 8), 2.4 + Math.random(), -5);
    if (id === 'lucioles') return this.ile.localToWorld(new T.Vector3((Math.random() - 0.5) * 4, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 4));
    const n = this.ile.nombre[id], { p } = this.ile.lots[id][(Math.random() * n) | 0];
    return this.ile.localToWorld(new T.Vector3(p.x, p.y + 0.25, p.z));
  }
  luire(id) { this.particules.eclat(this.#source(id), this.compteur(), '#fff1a8', 0.8); }

  // Final : les quatre saisons défilent sous l'aurore, puis l'hiver revient.
  defiler(aChaque) {
    this.aurore.regler(Math.max(10, this.aurore.n ?? 0));
    this.aurore.force = 0.7;
    return new Promise((fin) => { this.final = { t: 0, k: -1, fin, aChaque }; });
  }
  #defiler(d) {
    const f = this.final, k = Math.floor((f.t += d) / 4.5);
    if (k !== f.k) {
      f.k = k;
      if (k > 4) { this.final = null; f.fin(); return; }
      const i = Math.min(3, k);
      this.saison(i, false);
      if (k < 4) f.aChaque(i);
      for (let i = 0; i < 3; i++) this.particules.confettis(new T.Vector3((i - 1) * 1.6, 2.2, 0.8), ['#ff5f8f', '#ffd23f', '#45bb84', '#7a5cff', '#fff'], 34);
    }
  }
  // Carte postale : l'image du moment, dans une marge de papier blanc signée.
  photo() {
    this.rendu.dessiner(this.s, this.camera);
    const { width: L, height: H } = this.canvas, m = Math.round(Math.min(L, H) * 0.045), pied = m * 2.4;
    const c = document.createElement('canvas');
    c.width = L + m * 2;
    c.height = H + m + pied;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(this.canvas, m, m);
    x.fillStyle = '#3d1238';
    x.textBaseline = 'middle';
    x.font = `${m * 0.95}px Chango`;
    x.fillText("L'île qui renaît", m, H + m + pied / 2);
    x.font = `800 ${m * 0.7}px Grandstander`;
    x.textAlign = 'right';
    x.fillText('3DNX Studio', c.width - m, H + m + pied / 2);
    return new Promise((r) => c.toBlob(r, 'image/png'));
  }

  avancer(dt) {
    this.t += dt;
    const t = this.t, d = Math.min(dt, 0.05);
    temps.value = Math.floor(t * 12) / 12;
    const r = this.rot;
    if (this.tourne) r.v += d * 0.12;
    r.v += r.vit * d;
    r.vit *= Math.exp(-d * 3.2);
    r.zoom += (r.cible - r.zoom) * Math.min(1, d * 7);
    this.secousse = Math.max(0, (this.secousse ?? 0) - d * 5);
    this.ile.rotation.y = r.v + (calme ? 0 : Math.sin(t * 0.16) * 0.09);
    this.ile.position.y = this.monte + (calme ? 0 : Math.sin(t * 0.55) * 0.05) - Math.sin(this.secousse * Math.PI) * 0.05;
    this.camera.position.lerpVectors(this.vise, this.base, 1 / r.zoom);
    this.camera.position.x += calme ? 0 : Math.sin(t * 0.13) * 0.35;
    this.camera.lookAt(this.vise);
    this.ile.avancer(Math.min(dt, 0.1));
    this.particules.avancer(d);
    this.theatre.avancer(d);
    const etroit = this.camera.aspect < 1;
    this.#climat(1 - Math.exp(-d * 2.2));
    this.nuee.avancer(t, etroit ? 0.62 : 1);
    this.lucioles.avancer(t);
    this.aurore.avancer(d, etroit, this.vue);
    this.chute.avancer(t, d, this.vue, etroit);
    if (!this.scenette && !this.final && !this.tourne && t > this.prochain) {
      const v = this.visiteur, u = (t - this.prochain) / 13, l = this.camera.aspect < 1 ? 3.6 : 6.4;
      v.visible = u < 1;
      v.position.set(-l + 2 * l * u, 2.0 + Math.sin(u * 9) * 0.45, 2.1);
      v.rotation.set(0, -Math.PI / 2 + Math.cos(u * 9) * 0.3, 0);
      v.battre(temps.value * 0.8);
      if (u >= 1) this.prochain = t + 70 + Math.random() * 40;
    }
    if (this.scenette) this.#jouer(d);
    if (this.final) this.#defiler(d);
    if (this.images++ % QUALITES[this.q].chaque === 0) this.r.shadowMap.needsUpdate = true;
    // Pendant l'entracte, le rideau passe devant l'objectif : toute l'image reste nette.
    this.rendu.net += ((this.scenette ? 0 : 1) - this.rendu.net) * Math.min(1, d * 4);
    contreJour.value.copy(this.cle.position).normalize().transformDirection(this.camera.matrixWorldInverse);
    this.rendu.dessiner(this.s, this.camera);
  }

  #jouer(d) {
    const s = this.scenette, doux = (x) => x * x * (3 - 2 * x);
    s.t += d;
    this.theatre.fermer(s.t < 3 ? doux(sature(s.t / 1.3)) : 1 - doux(sature((s.t - 3) / 1.7)), this.camera);
    if (s.fait === 0 && s.t > 1.5) { s.fait = 1; this.saison(s.i); s.auMilieu(); }
    if (s.fait === 1 && s.t > 3) { s.fait = 2; s.aLOuverture(); }
    if (s.t > 4.8) { this.scenette = null; s.fin(); }
  }
  couler(d) { // l'eau descend de la colline, marche après marche
    this.ile.ruisseau.visible = true;
    this.ile.eau.value = Math.min(1, this.ile.eau.value + d / 4.5);
  }

  // Baisse la qualité si l'appareil peine ; ne la remonte pas, pour éviter les à-coups.
  surveiller(dt) {
    const m = this.mesure;
    if (dt > 0.25) return false;
    m.n++;
    m.t += dt;
    if (m.t < 3) return false;
    const moyenne = m.t / m.n;
    m.n = m.t = 0;
    if (moyenne > 1 / 40 && this.q < 2) { this.qualite(this.q + 1); return true; }
    return false;
  }
}
