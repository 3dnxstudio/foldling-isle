// Le théâtre : cadres découpés en profondeur, soleil, nuages suspendus et rideau.
import * as T from 'three';
import { alea } from './terrain.js';
import { decoupe, forme, poser, coller, matiere, temps } from './papier.js';
import { petales, nuee, oiseau } from './modeles.js';

export const PALETTES = [
  { // printemps : petit matin d'eau et de feuilles
    cadres: ['#123a5e', '#155a78', '#17808c', '#35a698', '#7cc7a4', '#b9dfb0', '#e3f0c4'],
    fond: '#fdf3cf', soleil: '#ffffff', nuages: ['#cfe6ea', '#ffffff'],
    ciel: '#f2fbff', terre: '#8fb7c4', cle: '#fff2d2', ombre: '#06243f', rideau: '#ff5f8f', rideau2: '#ff86ab',
  },
  { // été : fournaise de fin d'après-midi
    cadres: ['#7c1f50', '#a82a55', '#cf3a52', '#f0563f', '#ff7d4d', '#ffa65c', '#ffcb73'],
    fond: '#fff0b0', soleil: '#ffffff', nuages: ['#ffd9cf', '#ffffff'],
    ciel: '#fff4e6', terre: '#d79ab8', cle: '#fff0d6', ombre: '#4a0f3a', rideau: '#cf3a52', rideau2: '#f0563f',
  },
];
const E = 17; // demi-étendue des cadres, au centre de chacun
const PX = 512;

export class Theatre extends T.Group {
  constructor() {
    super();
    this.cadres = [];
    this.nuages = [];
    this.saison = 0;
    this.fond = new T.Mesh(new T.PlaneGeometry(90, 70), matiere({ vertexColors: false }));
    this.fond.position.z = -12;
    this.soleil = new T.Mesh(decoupe(petales(24, 3.1, 0.35), '#ffffff', 0.08), matiere());
    this.add(this.fond, this.soleil);
    this.#rideau();
  }

  // Refait à chaque changement de format d'écran : le décor suit la fenêtre.
  cadrer(portrait, camera) {
    this.portrait = portrait;
    this.cadres.forEach((c) => { this.remove(c); c.geometry.dispose(); c.material.map?.dispose(); c.material.dispose(); });
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const dir = camera.getWorldDirection(new T.Vector3());
    let precedent = null;
    this.cadres = PALETTES[0].cadres.map((_, i) => {
      const z = 4.2 - i * 2.1, g = alea(50 + i), n = portrait ? 24 : 32, ph = g() * 6;
      const t = (z - camera.position.z) / dir.z, yc = camera.position.y + dir.y * t;
      const h = t * tan, l = h * camera.aspect;
      const f = 0.99 - i * 0.052;
      const pts = [...Array(n)].map((_, j) => {
        const a = (j / n) * Math.PI * 2, e = 3.4;
        const sq = (Math.abs(Math.cos(a)) ** e + Math.abs(Math.sin(a)) ** e) ** (-1 / e);
        const o = f * (1 + 0.035 * Math.sin(a * 4 + ph));
        return [Math.cos(a) * sq * l * o * (portrait ? 0.98 : 1), Math.sin(a) * sq * h * o * (portrait ? 0.86 : 0.98)];
      });
      const trou = (c, k = 1) => {
        c.moveTo(pts[0][0] * k, pts[0][1] * k);
        pts.forEach((a, j) => {
          const b = pts[(j + 1) % n], o = i % 2 ? 0.92 : 1.09;
          c.quadraticCurveTo(((a[0] + b[0]) / 2) * o * k, ((a[1] + b[1]) / 2) * o * k, b[0] * k, b[1] * k);
        });
      };
      const s = forme([[-60, -60], [60, -60], [60, 60], [-60, 60]]), p = new T.Path();
      trou(p);
      s.holes.push(p);
      const m = matiere({ map: precedent && this.#ombre(precedent), bumpMap: null });
      const o = new T.Mesh(decoupe(s, '#ffffff', 0.09, 7), m);
      o.position.set(0, yc, z);
      this.add(o);
      precedent = { trou, h, l, yc };
      if (i === 6) this.ombreFond = precedent;
      return o;
    });
    this.fond.material.map?.dispose();
    this.fond.material.map = this.#ombre(this.ombreFond);
    this.fond.geometry.dispose();
    this.fond.geometry = new T.PlaneGeometry(2 * E, 2 * E);
    this.fond.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = (v - 0.5) * 2 * E; });
    this.fond.position.y = this.ombreFond.yc - 0.4;
    const tz = (-11.4 - camera.position.z) / dir.z;
    this.soleil.position.set(portrait ? 0.3 : 1.1, camera.position.y + dir.y * tz + (portrait ? 1.1 : 1.5), -11.4);
    this.#suspendre(portrait);
    this.habiller(this.saison);
  }

  // Ombre portée du cadre de devant, floutée une seule fois puis gardée en texture.
  #ombre({ trou }) {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    const x = c.getContext('2d'), e = PX / (2 * E);
    x.fillStyle = '#fff';
    x.fillRect(0, 0, PX, PX);
    x.save();
    x.translate(PX / 2, PX / 2);
    x.scale(e, -e);
    const decale = { moveTo: (a, b) => x.moveTo(a - 200, b), quadraticCurveTo: (a, b, c, d) => x.quadraticCurveTo(a - 200, b, c - 200, d) };
    for (const [flou, dx, dy, op] of [[9, 3, 5, 0.5], [30, 6, 10, 0.6]]) {
      x.shadowColor = `rgba(0,0,0,${op})`;
      x.shadowBlur = flou;
      x.shadowOffsetX = 200 * e + dx;
      x.shadowOffsetY = dy;
      x.beginPath();
      x.rect(-260, -60, 120, 120);
      trou(decale, 0.965);
      x.fillStyle = '#000';
      x.fill('evenodd');
    }
    x.restore();
    const t = new T.CanvasTexture(c);
    t.repeat.set(1 / (2 * E), 1 / (2 * E));
    t.offset.set(0.5, 0.5);
    return t;
  }

  #suspendre(portrait) {
    this.nuages.forEach((n) => { this.remove(n); n.traverse((o) => o.geometry?.dispose()); });
    const fil = (x, s) => poser(new T.CylinderGeometry(0.006, 0.006, 9, 4).toNonIndexed(), [x, 4.5 + 0.5 * s, 0.02]);
    const blanchir = (g) => {
      const n = g.attributes.position.count;
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      g.setAttribute('pli', new T.BufferAttribute(new Float32Array(n), 1));
      return g;
    };
    const nuage = (x, y, z, s) => {
      const o = new T.Group();
      [0, 1, 2].forEach((i) => {
        const m = new T.Mesh(decoupe(nuee(1.05 - i * 0.24, 0.8 - i * 0.2, 7, i + Math.round(s * 9)), '#ffffff', 0.04), matiere());
        m.position.set(i * 0.12 - 0.1, -i * 0.04, i * 0.14);
        m.userData.nuage = Math.min(i, 1);
        m.castShadow = m.receiveShadow = true;
        o.add(m);
      });
      o.scale.setScalar(s);
      o.add(new T.Mesh(blanchir(coller(fil(-0.35, 1), fil(0.35, 1))), matiere({ bumpMap: null })));
      o.position.set(x, y, z);
      o.userData = { x, y, ph: x };
      this.add(o);
      return o;
    };
    this.nuages = portrait
      ? [nuage(-2.0, 3.35, -1.2, 0.8), nuage(2.0, 3.9, -1.6, 0.9), nuage(2.0, -0.9, 1.7, 0.45)]
      : [nuage(-3.9, 1.75, -1.2, 0.85), nuage(3.7, 2.35, -1.6, 1), nuage(3.35, 0.1, 1.7, 0.55)];
  }

  #rideau() {
    const pan = (sens) => {
      const l = [];
      for (let i = 0; i < 9; i++) {
        const s = new T.Shape(), w = 1.15;
        s.moveTo(0, -9); s.lineTo(w, -9);
        for (let k = 0; k < 14; k++) s.quadraticCurveTo(w + 0.18, -9 + (k + 0.5) * 1.3, w, -9 + (k + 1) * 1.3);
        s.lineTo(0, 9.2);
        const g = decoupe(s, '#ffffff', 0.05);
        if (sens < 0) g.rotateY(Math.PI);
        l.push(poser(g, [sens * i * 0.95, 0, 0.28 - i * 0.03 + (i % 2) * 0.12]));
      }
      const m = new T.Mesh(coller(l), matiere({ bumpScale: 1 }));
      m.visible = false;
      this.add(m);
      return m;
    };
    this.pans = [pan(1), pan(-1)];
    this.rideauFerme = 0;
  }
  fermer(k, camera) { // 0 ouvert, 1 fermé
    this.rideauFerme = k;
    const larg = 9.5, z = 4.9, dir = camera.getWorldDirection(new T.Vector3());
    const y = camera.position.y + (dir.y / dir.z) * (z - camera.position.z);
    this.pans.forEach((p, i) => {
      p.visible = k > 0.001;
      const s = i ? -1 : 1;
      p.position.set(s * (larg * (1 - k) - 0.06), y, z + i * 0.05);
      p.rotation.y = s * 0.1 * Math.sin(k * Math.PI);
    });
  }

  habiller(i) {
    this.saison = i;
    const p = PALETTES[i];
    this.cadres.forEach((c, k) => {
      c.material.color.set(p.cadres[k]);
    });
    this.fond.material.color.set(p.fond);
    this.soleil.material.color.set(p.soleil);
    this.nuages.forEach((n) => n.children.forEach((m) => { if (m.userData.nuage !== undefined) m.material.color.set(p.nuages[m.userData.nuage]); }));
    this.pans.forEach((r, k) => r.material.color.set(k ? p.rideau : p.rideau2));
  }

  avancer() {
    const t = temps.value;
    this.soleil.rotation.z = t * 0.05;
    this.nuages.forEach((n, i) => {
      n.position.x = n.userData.x + Math.sin(t * 0.23 + i * 2) * 0.16;
      n.rotation.z = Math.sin(t * 0.7 + i * 1.7) * 0.025;
    });
  }
}

export class Oiseau extends T.Group {
  constructor(c) {
    super();
    const { aile, corps } = oiseau(c), m = matiere();
    this.g = new T.Mesh(aile(), m);
    this.d = new T.Mesh(aile(), m);
    const b = new T.Mesh(corps, m);
    const o = new T.Group().add(this.g, this.d, b);
    o.rotation.x = -1.15;
    this.add(o);
    this.traverse((x) => { x.castShadow = true; });
  }
  battre(t) {
    const a = 0.35 + 0.65 * Math.sin(t * 9);
    this.g.rotation.y = -a;
    this.d.rotation.y = Math.PI + a;
  }
}
