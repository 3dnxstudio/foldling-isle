// L'île : feuilles empilées, d'abord en carton gris, puis colorées là où la vie pousse.
import * as T from 'three';
import { NIVEAUX, PLACES, MARCHE, RUISSEAU, rayon, sol, alea } from './terrain.js';
import { decoupe, coller, poser, matiere, temps, climat, SAISONNER, Feuillage } from './papier.js';
import { VARIANTES, rameau } from './modeles.js';

const TEINTES = ['#0c8f86', '#17a58d', '#45bb84', '#8fcf6c', '#cfe05a', '#f7e76a', '#fff3a0', '#fff9cf', '#ffffff', '#ffffff'];
const ROCHE = ['#1c4f9c', '#20418a', '#2b3479', '#3a2a6b', '#4c2360', '#631f58', '#7c1f50', '#96244a'];
const TOUR = 3.8, PX = 512;
const pix = (v) => ((v + TOUR) / (2 * TOUR)) * PX;
const RAYON_VIE = { mousse: 0.62, fleurs: 0.55, buissons: 0.8, arbres: 1.05, ruisseau: 0.5 };
const OMBRE_PIED = { mousse: 0.17, fleurs: 0.13, buissons: 0.36, arbres: 0.42, ruisseau: 0.14 };

const toile = () => {
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, PX, PX);
  return x;
};

export class Ile extends T.Group {
  constructor() {
    super();
    this.masque = toile(); // rouge : couleur révélée, vert : ombre au pied des plantes
    this.masque.globalCompositeOperation = 'lighten';
    this.tMasque = new T.CanvasTexture(this.masque.canvas);
    this.tMasque.flipY = false;
    this.pousses = [];
    this.taches = [];
    this.eau = { value: 0 };
    this.largeur = { value: 0.24 };
    this.plein = { value: 0 };
    this.add(this.#papiers());
    this.add((this.ruisseau = this.#ruisseau()));
    this.#planter();
  }

  // Ombre douce au pied de chaque marche, peinte une fois pour toutes.
  #ombresFixes() {
    const x = toile();
    x.fillStyle = '#fff';
    x.fillRect(0, 0, PX, PX);
    for (const { pts } of NIVEAUX.slice(1)) {
      x.beginPath();
      pts.forEach(([a, b]) => x.lineTo(pix(a), pix(b)));
      x.closePath();
      x.shadowColor = 'rgba(20,0,50,.75)';
      x.shadowBlur = 15;
      x.shadowOffsetX = 3;
      x.shadowOffsetY = -1;
      x.fill();
      x.shadowColor = 'transparent';
      x.fill();
    }
    const t = new T.CanvasTexture(x.canvas);
    t.flipY = false;
    return t;
  }

  #papiers() {
    const plat = (pts, c, y, d) =>
      decoupe(new T.Shape(pts.map(([a, b]) => new T.Vector2(a, -b))), c, d, 5, 0.26).rotateX(-Math.PI / 2).translate(0, y - d, 0);
    const feuilles = NIVEAUX.map(({ pts, y }, k) => plat(pts, TEINTES[k], y, MARCHE * 0.55));
    const g = alea(11);
    ROCHE.forEach((c, k) => {
      const f = (1 - k / 8.6) ** 0.8 * 0.97, p = [];
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2, q = rayon(a) * f * (0.9 + g() * 0.16);
        p.push([Math.cos(a) * q + k * 0.05, Math.sin(a) * q - k * 0.03]);
      }
      feuilles.push(plat(p, c, -0.13 - k * 0.27, 0.1));
    });
    // Lianes accrochées sous le bord : grises comme le carton, puis vertes avec la vie.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + g() * 0.15, r = rayon(a) * (0.86 + g() * 0.1), l = 0.45 + g() * 0.95;
      feuilles.push(poser(rameau(4 + Math.round(l * 4), l, 0.17, i, i % 3 ? '#1f9d86' : '#7cc95f', i % 3 ? '#0c7f78' : '#3fae78'),
        [Math.cos(a) * r, -0.05, Math.sin(a) * r], [Math.PI, Math.PI / 2 - a + (g() - 0.5), 0]));
    }
    const m = matiere();
    const u = { uMasque: { value: this.tMasque }, uFixe: { value: this.#ombresFixes() }, uPlein: this.plein, uAut: climat.aut, uNeige: climat.neige };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vIle; varying float vHaut;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIle=position; vHaut=step(.5,normal.y);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vIle; varying float vHaut; uniform sampler2D uMasque,uFixe; uniform float uPlein;\n' + SAISONNER)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 im=(vIle.xz+${TOUR.toFixed(1)})/${(TOUR * 2).toFixed(1)};
          vec4 mq=texture2D(uMasque,im); float ax=texture2D(uFixe,im).r;
          float fibre=texture2D(bumpMap,vIle.xz*.9).r-.5;
          float r=mq.r+uPlein+fibre*.16;
          float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2));
          vec3 carton=mix(vec3(.30,.28,.37),vec3(.72,.69,.76),clamp(lum*1.3,0.,1.));
          // Papier imprimé : pois, croisillons ou rayures selon l'étage.
          float et=floor((vIle.y+.01)/.17), sorte=mod(et,3.);
          vec2 pg=vIle.xz*mat2(.8,.6,-.6,.8)/.2; pg.x+=.5*mod(floor(pg.y),2.); vec2 pc=fract(pg)-.5;
          float motif=sorte<.5?1.-smoothstep(.11,.15,length(pc)):sorte<1.5?1.-smoothstep(.035,.065,min(abs(pc.x),abs(pc.y))+step(.2,max(abs(pc.x),abs(pc.y)))):1.-smoothstep(.07,.11,abs(fract(pg.y*.9)-.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.12+.055,motif*vHaut*step(-.12,vIle.y)*.85);
          // Carton ondulé visible sur la tranche tant que l'île dort.
          float cote=(1.-vHaut)*step(-.12,vIle.y), hh=fract((vIle.y+.0935)/.17)/.55;
          float onde=abs(hh-.5-.3*sin(atan(vIle.z,vIle.x)*150.*length(vIle.xz)/3.));
          carton=mix(carton,carton*vec3(.52,.47,.55),cote*smoothstep(.10,.2,onde)*step(.12,hh)*step(hh,.88));
          float vivant=smoothstep(.30,.33,r), lisere=smoothstep(.22,.24,r)-vivant;
          diffuseColor.rgb=saisonner(diffuseColor.rgb,fibre*1.4+(motif-.5)*.12,mix(.12,.82,vHaut)*step(-.12,vIle.y));
          diffuseColor.rgb=mix(carton,diffuseColor.rgb,vivant);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.97,.88),max(lisere,0.)*vHaut);
          float terre=step(-.12,vIle.y)*vHaut;
          diffuseColor.rgb*=mix(1.,mix(vec3(.40,.34,.62),vec3(1.),ax).g,terre)*(1.-mq.g*.5*terre);`);
    };
    const o = new T.Mesh(coller(feuilles), m);
    o.castShadow = o.receiveShadow = true;
    return (this.corps = o);
  }

  #ruisseau() {
    const n = 110, v = [], uv = [], ix = [], bord = [];
    for (let i = 0; i <= n; i++) {
      const p = RUISSEAU.getPoint(i / n), t = RUISSEAU.getTangent(i / n), l = 0.12 + 0.06 * (i / n);
      bord.push([p.x - t.z * l, p.z + t.x * l, p.x + t.z * l, p.z - t.x * l, sol(p.x, p.z)]);
    }
    let long = 0, prec = null;
    const ajoute = (q, y) => {
      const c = [(q[0] + q[2]) / 2, y, (q[1] + q[3]) / 2];
      if (prec) long += Math.hypot(c[0] - prec[0], c[1] - prec[1], c[2] - prec[2]);
      prec = c;
      v.push(q[0], y, q[1], q[2], y, q[3]);
      uv.push(0, long, 1, long);
    };
    let yp = null;
    for (const q of bord) {
      const y = q[4] + 0.03;
      if (yp !== null && y < yp) ajoute(q, yp);
      ajoute(q, y);
      yp = y;
    }
    const e = bord.at(-1);
    for (let i = 1; i <= 24; i++) {
      const w = i / 24, d = 0.12 + 0.1 * Math.sin(w * 2);
      ajoute([e[0], e[1] + d, e[2], e[3] + d], 0.03 - w * 2.5);
    }
    for (let i = 0; i < v.length / 6 - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const m = matiere({ vertexColors: false, side: T.DoubleSide, color: '#2f7fe0' });
    m.defines = { ...m.defines, USE_UV: '' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uEau: this.eau, uLarg: this.largeur, uTemps: temps, uLong: { value: long } });
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uEau,uTemps,uLong,uLarg;')
        // Bandelettes de papier qui glissent dans le lit : le bout de l'eau est coupé net.
        .replace('#include <color_fragment>', `#include <color_fragment>
          float l=vUv.y, bout=uEau*(uLong+.3)+abs(fract(vUv.x*3.)-.5)*.16; if(l>bout||abs(vUv.x-.5)>uLarg+.02*sin(l*9.))discard;
          float fin=smoothstep(uLong-.7,uLong,l); if(fin>0.&&abs(vUv.x-.5)>.5-fin*.32)discard;
          float a=step(abs(vUv.x-.70-.05*sin(l*3.)),.11)*step(fract(l*.55-uTemps*.45),.72);
          float b=step(abs(vUv.x-.30-.05*sin(l*4.+1.)),.055)*step(fract(l*.8-uTemps*.62),.6);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.63,1.),a);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),b);
          float ecl=step(.93,fract(sin(dot(floor(vec2(vUv.x*7.,l*16.)),vec2(12.99,78.2))+floor(uTemps*3.))*43758.5));
          diffuseColor.rgb+=ecl*.6*step(length(vec2(fract(vUv.x*7.)-.5,(fract(l*16.)-.5)*1.4)),.3);`);
    };
    const o = new T.Mesh(g, m);
    o.receiveShadow = true;
    o.visible = false;
    return o;
  }

  #planter() {
    this.lots = {};
    const M = new T.Matrix4(), Q = new T.Quaternion(), H = new T.Vector3(0, 1, 0);
    for (const id in VARIANTES) {
      const places = PLACES[id], v = VARIANTES[id];
      const lots = v.map((g) => new Feuillage(g, Math.ceil(places.length / v.length)));
      const g = alea(9);
      // Fleurs et mousses regardent à peu près la salle ; les volumes ont l'angle qu'ils veulent.
      const face = id === 'fleurs' || id === 'mousse' ? 0.28 : 1;
      this.lots[id] = places.map((p, i) => {
        const lot = lots[i % v.length], n = (i / v.length) | 0;
        const s = p.taille * (id === 'mousse' ? 0.85 : 1);
        lot.setMatrixAt(n, M.compose(new T.Vector3(p.x, p.y, p.z), Q.setFromAxisAngle(H, (p.angle - Math.PI) * face), new T.Vector3(s, s, s)));
        lot.vie.array[n * 2 + 1] = g();
        lot.count = Math.max(lot.count, n + 1);
        return { lot, n, p, id };
      });
      this.add(...lots);
    }
    this.nombre = Object.fromEntries(Object.keys(VARIANTES).map((k) => [k, 0]));
  }

  // Fait pousser jusqu'à `n` exemplaires. Au-delà des places, un ancien rebondit.
  pousser(id, n, anime = true) {
    const l = this.lots[id], avant = this.nombre[id];
    let cible = null;
    for (let i = avant; i < Math.min(n, l.length); i++) {
      cible = l[i];
      if (anime) this.pousses.push({ ...cible, t: 0, duree: id === 'arbres' ? 1.25 : 0.85 });
      else { cible.lot.ouvrir(cible.n, 1); this.#tache(cible, 1); }
    }
    this.nombre[id] = Math.min(n, l.length);
    // Une fois la mousse bien installée, elle gagne d'elle-même les derniers recoins.
    if (id === 'mousse') this.plein.value = Math.min(1, Math.max(0, n - 22) / 40) * 0.5;
    if (id === 'ruisseau') this.largeur.value = 0.24 + 0.28 * Math.min(1, n / 10);
    if (!cible && anime) {
      cible = l[(Math.random() * l.length) | 0];
      this.pousses.push({ ...cible, t: 0.45, duree: 0.85 });
    }
    if (!anime) this.tMasque.needsUpdate = true;
    return cible;
  }

  #tache({ p, id }, k) {
    const x = this.masque, X = pix(p.x), Y = pix(p.z);
    const rond = (r, c) => {
      if (r < 0.5) return;
      const g = x.createRadialGradient(X, Y, 0, X, Y, r);
      g.addColorStop(0, c);
      g.addColorStop(1, '#000');
      x.fillStyle = g;
      x.fillRect(X - r, Y - r, r * 2, r * 2);
    };
    const e = PX / (2 * TOUR);
    rond(RAYON_VIE[id] * 1.5 * e * k * (0.85 + p.k * 0.3), '#f00');
    rond(OMBRE_PIED[id] * e * Math.min(1, k) * p.taille, '#0f0');
  }

  vider() {
    for (const id in this.lots) { this.lots[id].forEach((e) => e.lot.ouvrir(e.n, 0)); this.nombre[id] = 0; }
    this.pousses.length = this.taches.length = 0;
    this.masque.globalCompositeOperation = 'source-over';
    this.masque.fillStyle = '#000';
    this.masque.fillRect(0, 0, PX, PX);
    this.masque.globalCompositeOperation = 'lighten';
    this.tMasque.needsUpdate = true;
    this.eau.value = this.plein.value = 0;
    this.ruisseau.visible = false;
    this.largeur.value = 0.24;
  }

  avancer(dt) {
    for (const o of this.pousses) {
      o.t = Math.min(1, o.t + dt / o.duree);
      const t = o.t, s = 1.7; // sortie avec dépassement : le papier claque puis se pose
      o.lot.ouvrir(o.n, t === 1 ? 1 : Math.max(0.02, 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2));
      this.#tache(o, 1 - (1 - t) ** 3);
      this.tMasque.needsUpdate = true;
    }
    this.pousses = this.pousses.filter((o) => o.t < 1);
  }
}
