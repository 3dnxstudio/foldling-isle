// Le théâtre : cadres découpés en profondeur, soleil, nuages suspendus et rideau.
import * as T from 'three';
import { alea } from './terrain.js';
import { decoupe, forme, poser, coller, matiere, temps } from './papier.js';
import { petales, nuee, oiseau, rameau } from './modeles.js';

export const PALETTES = [
  { // printemps : petit matin d'eau et de feuilles
    cadres: ['#123a5e', '#155a78', '#17808c', '#35a698', '#7cc7a4', '#b9dfb0', '#e3f0c4'],
    fond: '#fff6d6', nuages: ['#cfe6ea', '#ffffff'],
    ciel: '#fbfdf8', terre: '#bcd3cf', cle: '#fff2d2', ombre: '#8cc2c0', rideau: '#ff5f8f', monts: ['#d3ead9', '#a9d8c4', '#74bfae', '#459f98'], astre: ['#ffe9a3', '#fff6d2', '#ffffff'], rayon: '#fff3c4',
    jour: 1.95, soleil: 2.3, aut: 0, neige: 0,
  },
  { // été : bougainvilliers sur un ciel turquoise
    cadres: ['#7a1452', '#b01f63', '#e03a72', '#ff6a7c', '#ff9a78', '#ffc270', '#ffe08a'],
    fond: '#a9efe6', nuages: ['#ffe0e6', '#ffffff'],
    ciel: '#fff6ea', terre: '#e6a9bd', cle: '#fff0cf', ombre: '#d9728f', rideau: '#e03a72', monts: ['#8fe3de', '#5ccbd2', '#2fa9c4', '#1f86b0'], astre: ['#ffb52e', '#ffd84f', '#fff6c4'], rayon: '#fff0b0',
    jour: 2.05, soleil: 2.45, aut: 0, neige: 0,
  },
  { // automne : sous-bois de rouille et d'or
    cadres: ['#3a1a35', '#5f2333', '#8f3228', '#bf4c22', '#df7626', '#eda244', '#f6cb7c'],
    fond: '#ffe2a8', nuages: ['#e9c9b8', '#fff1e0'],
    ciel: '#fff0dc', terre: '#cf9a8c', cle: '#ffdfae', ombre: '#b8705a', rideau: '#bf4c22', monts: ['#f3bd7c', '#dd9159', '#b8674e', '#8a4650'], astre: ['#ff8f3f', '#ffb861', '#ffe7ae'], rayon: '#ffd08a',
    jour: 1.85, soleil: 2.2, aut: 0.85, neige: 0,
  },
  { // hiver : nuit claire, lune de papier
    cadres: ['#0b1036', '#151c56', '#223078', '#36509e', '#5b7cc2', '#8fb0e0', '#c4dbf5'],
    fond: '#1b2c74', nuages: ['#7f97cf', '#c9d8f4'],
    ciel: '#b9cdfb', terre: '#5a62a8', cle: '#d5e4ff', ombre: '#5f74b4', rideau: '#223078', monts: ['#4a66b4', '#6d8bcd', '#9ab6e6', '#cfe0f7'], astre: ['#6f8fdc', '#b9cdf6', '#f7f6e6'], rayon: '#7f9cf0',
    jour: 1.45, soleil: 1.5, aut: 0.1, neige: 0.92,
  },
];
const E = 17; // demi-étendue des cadres, au centre de chacun
const PX = 512;
const teinteOmbre = { value: new T.Color() };
// L'ombre d'un cadre sur le suivant est teintée, jamais noire.
const carton = (o) => {
  const m = matiere(o);
  m.onBeforeCompile = (s) => {
    s.uniforms.uOmbre = teinteOmbre;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uOmbre;')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\ndiffuseColor.rgb*=mix(uOmbre,vec3(1.),texture2D(map,vMapUv).r);\n#endif');
  };
  m.customProgramCacheKey = () => 'carton';
  return m;
};

export class Theatre extends T.Group {
  constructor() {
    super();
    this.cadres = [];
    this.nuages = [];
    this.saison = 0;
    this.fond = new T.Mesh(new T.PlaneGeometry(90, 70), carton({ vertexColors: false }));
    this.fond.position.z = -12.4;
    // Soleil en trois rosaces superposées, qui tournent en sens contraires.
    this.soleil = new T.Group();
    [[30, 2.9, 0.75], [24, 2.5, 0.32], [18, 1.95, 0.14]].forEach(([n, a, b], i) => {
      const m = new T.Mesh(decoupe(petales(n, a, b), '#ffffff', 0.07), matiere());
      m.position.z = i * 0.16;
      this.soleil.add(m);
    });
    this.monts = [];
    this.add(this.fond, this.soleil);
    this.#rayons();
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
      const m = carton({ map: precedent && this.#ombre(precedent) });
      const feuillage = [decoupe(s, '#ffffff', 0.09, 7)];
      if (i < 6) {
        pts.forEach(([x, y], j) => {
          const bas = y < 0 ? 1 : 0.62, nb = y < -h * 0.4 ? 2 : 1;
          for (let k = 0; k < nb; k++) {
            const t = h * (0.115 + g() * 0.1) * bas * (portrait ? (Math.abs(y) < h * 0.5 ? 0.45 : 0.72) : 1), a = Math.atan2(-y, -x) - Math.PI / 2 + (g() - 0.5) * 1.3 + (k ? 0.5 : 0);
            const c = new T.Color().setScalar(1.05 + g() * 0.28), c2 = c.clone().multiplyScalar(0.86);
            const f = rameau(5 + ((g() * 3) | 0), 1.5, 0.62, j + i * 40, c, c2);
            feuillage.push(poser(f, [x * 1.03, y * 1.03, 0.06 + k * 0.05], [0, 0, a], t));
          }
        });
      }
      const geo = coller(feuillage), P = geo.attributes.position, UV = geo.attributes.uv;
      for (let k = 0; k < P.count; k++) UV.setXY(k, P.getX(k), P.getY(k)); // même repère que l'ombre peinte
      const o = new T.Mesh(geo, m);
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
    this.soleil.position.set(portrait ? 0.3 : 1.1, camera.position.y + dir.y * tz + (portrait ? 2.6 : 2.3), -11.8);
    this.lumieres.position.set(portrait ? -1.6 : -3.4, this.soleil.position.y * 0.4 + (portrait ? 5.4 : 4.4), 0);
    this.#montagnes(this.ombreFond);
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
    for (const [flou, dx, dy, op] of [[7, 2, 4, 0.55], [24, 4, 7, 0.5]]) {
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

  // Quatre crêtes de papier, les plus lointaines plus pâles, avec de petits sapins.
  #montagnes({ h, l, yc }) {
    this.monts.forEach((m) => { this.remove(m); m.geometry.dispose(); m.material.dispose(); });
    this.monts = [0, 1, 2, 3].map((i) => {
      const g = alea(80 + i), L = l * 1.25, n = 26, s = new T.Shape(), ph = g() * 9, cr = [];
      const base = -h * (0.02 + i * 0.13);
      for (let k = 0; k <= n; k++) {
        const u = (k / n) * 2 - 1;
        const y = base + h * (0.17 - i * 0.02) * (Math.sin(u * (3.4 + i) + ph) * 0.6 + Math.sin(u * 8.3 + ph * 2) * 0.28 + Math.abs(u) * 0.9);
        cr.push([u * L, i < 2 ? y + (k % 2) * h * 0.075 * (0.4 + g()) : y]);
      }
      s.moveTo(-L, -h * 1.6);
      cr.forEach(([x, y], k) => {
        if (i < 2 || !k) s.lineTo(x, y);
        else s.quadraticCurveTo((x + cr[k - 1][0]) / 2, Math.max(y, cr[k - 1][1]) + h * 0.03, x, y);
      });
      s.lineTo(L, -h * 1.6);
      const p = [decoupe(s, '#ffffff', 0.06, 4)];
      if (i > 1) for (let k = 0; k < 34; k++) {
        const q = g() * n, a = Math.min(n - 1, q | 0), f = q - a, t = h * (0.035 + g() * 0.045);
        const x = cr[a][0] * (1 - f) + cr[a + 1][0] * f, y = cr[a][1] * (1 - f) + cr[a + 1][1] * f;
        const c = new T.Color().setScalar(0.86 + g() * 0.1);
        for (let e = 0; e < 3; e++) p.push(poser(decoupe(forme([[-0.5 + e * 0.12, 0], [0.5 - e * 0.12, 0], [0, 0.95]]), c, 0.03, 1), [x, y + e * 0.5 * t, 0.05 + e * 0.01], [0, 0, 0], t));
      }
      const m = new T.Mesh(coller(p), matiere());
      m.position.set(0, yc, -11.2 + i * 0.75);
      m.receiveShadow = true;
      this.add(m);
      return m;
    });
  }

  // Faisceaux de lumière et poussières de papier qui flottent dedans.
  #rayons() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'), im = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const v = j / 127, u = Math.abs(i / 127 - 0.5) * 2 / (0.35 + v * 0.65);
      im.data.set([255, 255, 255, 255 * Math.max(0, 1 - u * u) ** 1.5 * Math.min(1, v * 5) * (1 - v) ** 1.3], (j * 128 + i) * 4);
    }
    x.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(c);
    this.lumieres = new T.Group();
    this.faisceaux = [[-0.9, 1.5, 0.5], [0.5, 2.3, 0.62], [2.1, 1.2, 0.74], [3.2, 1.9, 0.86]].map(([px, l, a], i) => {
      const m = new T.Mesh(new T.PlaneGeometry(l, 12).translate(0, -6, 0), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.2 }));
      m.position.set(px, 0, -2.6 + i * 1.3);
      m.rotation.z = a * 0.75;
      this.lumieres.add(m);
      return m;
    });
    const r = document.createElement('canvas');
    r.width = r.height = 32;
    const y = r.getContext('2d'), d = y.createRadialGradient(16, 16, 2, 16, 16, 15);
    d.addColorStop(0, '#fff');
    d.addColorStop(1, '#fff0');
    y.fillStyle = d;
    y.fillRect(0, 0, 32, 32);
    const g = alea(4), n = 90, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([(g() - 0.5) * 11, (g() - 0.35) * 7, (g() - 0.5) * 8], i * 3);
    this.poussieres = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)),
      new T.PointsMaterial({ map: new T.CanvasTexture(r), size: 0.07, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.75 }));
    this.add(this.lumieres, this.poussieres);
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
      for (let i = 0; i < 11; i++) {
        const s = new T.Shape(), w = 0.72, n = 22, h = 0.85, y0 = -9.2 - (i % 2) * h * 0.5;
        s.moveTo(-0.1, y0);
        s.lineTo(w, y0);
        for (let k = 0; k < n; k++) s.quadraticCurveTo(w + 0.26, y0 + (k + 0.5) * h, w, y0 + (k + 1) * h);
        s.lineTo(-0.1, y0 + n * h);
        const g = decoupe(s, i % 2 ? '#d2cdd6' : '#ffffff', 0.05);
        // Chaque pli s'assombrit vers le bord du pli de devant.
        const p = g.attributes.position, c = g.attributes.color;
        for (let k = 0; i && k < p.count; k++) if (p.getX(k) < 0.1) c.setXYZ(k, c.getX(k) * 0.5, c.getY(k) * 0.42, c.getZ(k) * 0.55);
        if (sens < 0) g.rotateY(Math.PI);
        l.push(poser(g, [sens * i * 0.58, 0, 0.3 - i * 0.06]));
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

  // Donne ses couleurs à une saison. Sans `net`, elles glissent de l'une à l'autre.
  habiller(i, net = true) {
    this.saison = i;
    const p = PALETTES[i], v = [];
    v.push([teinteOmbre.value, p.ombre], [this.fond.material.color, p.fond]);
    this.cadres.forEach((c, k) => v.push([c.material.color, p.cadres[k]]));
    this.soleil.children.forEach((m, k) => v.push([m.material.color, p.astre[k]]));
    this.monts.forEach((m, k) => v.push([m.material.color, p.monts[k]]));
    this.faisceaux.forEach((m) => v.push([m.material.color, p.rayon]));
    v.push([this.poussieres.material.color, p.rayon]);
    this.nuages.forEach((n) => n.children.forEach((m) => { if (m.userData.nuage !== undefined) v.push([m.material.color, p.nuages[m.userData.nuage]]); }));
    this.pans.forEach((r) => v.push([r.material.color, p.rideau]));
    this.teintes = v.map(([c, h]) => [c, new T.Color(h)]);
    if (net) this.teintes.forEach(([c, h]) => c.copy(h));
  }

  avancer(dt) {
    const k = 1 - Math.exp(-dt * 2.2);
    this.teintes?.forEach(([c, h]) => c.lerp(h, k));
    const t = temps.value;
    this.soleil.children.forEach((m, i) => { m.rotation.z = t * [0.05, -0.035, 0.02][i]; });
    this.faisceaux.forEach((m, i) => { m.material.opacity = 0.17 + 0.07 * Math.sin(t * 0.5 + i * 2.1); });
    this.poussieres.position.set(Math.sin(t * 0.11) * 0.6, Math.sin(t * 0.17) * 0.4, 0);
    this.poussieres.rotation.y = t * 0.02;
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
