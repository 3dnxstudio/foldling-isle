// Ce qui bouge autour de l'île : oiseaux, lucioles, aurore, et ce que le ciel fait tomber.
import * as T from 'three';
import { alea } from './terrain.js';
import { decoupe, forme, coller, matiere, temps } from './papier.js';
import { oiseauPlat, petales } from './modeles.js';

const O = new T.Object3D(), C = new T.Color();

export class Nuee extends T.InstancedMesh { // vol d'oiseaux
  constructor(max = 26) {
    const m = matiere(), g = oiseauPlat(), a = alea(12);
    m.onBeforeCompile = (s) => {
      s.uniforms.uTemps = temps;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float phase; uniform float uTemps;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float bat=.2+.8*sin(uTemps*10.+phase*6.283); transformed.y+=abs(transformed.x)*bat*.9; transformed.x*=1.-abs(bat)*.3;`);
    };
    super(g, m, max);
    this.vols = [...Array(max)].map((_, i) => ({ r: 3 + a() * 1.6, y: 2.5 + a() * 1.5, v: (0.26 + a() * 0.2) * (i % 4 === 3 ? -1 : 1), p: a() * 6.28, s: 0.3 + a() * 0.2 }));
    g.setAttribute('phase', new T.InstancedBufferAttribute(new Float32Array(max).map(() => a()), 1));
    const teintes = ['#ffffff', '#ffd23f', '#ff86ab', '#7fdcd0'];
    for (let i = 0; i < max; i++) this.setColorAt(i, C.set(teintes[i % 4]));
    this.count = 0;
    this.castShadow = true;
    this.frustumCulled = false;
  }
  place(i, t, serre) {
    const o = this.vols[i], a = o.p + t * o.v, r = o.r * serre;
    return O.position.set(Math.cos(a) * r, o.y + Math.sin(a * 2 + o.p) * 0.3, Math.sin(a) * r * 0.75);
  }
  avancer(t, serre) {
    for (let i = 0; i < this.count; i++) {
      const but = this.place(i, t + 0.12, serre).clone();
      this.place(i, t, serre);
      O.lookAt(but);
      O.rotateZ(-0.35 * Math.sign(this.vols[i].v));
      O.scale.setScalar(this.vols[i].s);
      O.updateMatrix();
      this.setMatrixAt(i, O.matrix);
    }
    this.instanceMatrix.needsUpdate = true;
  }
}

const halo = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.13, '#fff');
  g.addColorStop(0.2, '#ffffff66');
  g.addColorStop(1, '#ffffff00');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
};

export class Lucioles extends T.Points {
  constructor(max = 66) {
    const a = alea(31), g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(max * 3), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(max * 3), 3));
    super(g, new T.PointsMaterial({ map: halo(), size: 0.42, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    this.l = [...Array(max)].map(() => ({ a: a() * 6.28, r: 0.5 + a() * 2.7, y: 0.45 + a() * 1.9, v: 0.1 + a() * 0.25, p: a() * 6.28 }));
    this.frustumCulled = false;
    this.lampe = new T.PointLight('#ffc766', 0, 7, 1.6);
    this.lampe.position.set(0.3, 2.1, 0.9);
    this.add(this.lampe);
    this.regler(0);
  }
  regler(n) {
    this.n = Math.min(this.l.length, n * 3);
    this.geometry.setDrawRange(0, this.n);
    this.lampe.intensity = 9 * Math.min(1, this.n / 45);
  }
  avancer(t) {
    const p = this.geometry.attributes.position, c = this.geometry.attributes.color;
    for (let i = 0; i < this.n; i++) {
      const o = this.l[i], a = o.a + t * o.v, k = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.6 + o.p)) ** 0.7;
      p.setXYZ(i, Math.cos(a) * o.r + Math.sin(t * 0.9 + o.p) * 0.25, o.y + Math.sin(t * 0.7 + o.p * 2) * 0.28, Math.sin(a) * o.r);
      c.setXYZ(i, 2.4 * k, 1.55 * k, 0.45 * k);
    }
    p.needsUpdate = c.needsUpdate = true;
  }
}

export class Aurore extends T.Group { // voiles de papier de soie, tendus derrière l'île
  constructor() {
    super();
    this.force = 0;
    this.voiles = [0, 1, 2, 3, 4].map((i) => {
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
        uniforms: { uTemps: temps, uI: { value: 0 }, uG: { value: i * 1.7 }, uBas: { value: new T.Color(['#3dffa8', '#38f0d0', '#7dff8a', '#4fd0ff', '#48ffb8'][i]) }, uHaut: { value: new T.Color(['#5a5cff', '#a04cff', '#3d8bff', '#ff5fc8', '#8a4cff'][i]) } },
        vertexShader: `varying vec2 vUv; uniform float uTemps,uG,uI;
          void main(){vUv=uv;vec3 p=position;float x=p.x;
            p.y=p.y*(.75+.3*sin(x*.9+uG+uTemps*.22))*(.5+.5*min(uI,1.))+.55*sin(x*.55+uG*2.+uTemps*.16);
            p.z+=.7*sin(x*.8+uG+uTemps*.3)+.25*sin(x*2.3+uTemps*.45);
            p.x+=uv.y*.7*sin(uG+uTemps*.1);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec2 vUv; uniform float uTemps,uG,uI; uniform vec3 uBas,uHaut;
          float h(float n){return fract(sin(n*127.1+uG)*43758.5);}
          void main(){float u=vUv.x*70.,k=floor(u); // lanières découpées, plus ou moins hautes
            float l=.45+.55*h(k)*(.7+.3*sin(uTemps*.8+k*.7)), y=vUv.y;
            float a=smoothstep(0.,.07,y)*pow(max(0.,1.-y/l),1.25)*(.72+.28*h(k+9.));
            a*=.8+.2*step(.12,fract(u)); a*=smoothstep(0.,.14,vUv.x)*smoothstep(1.,.86,vUv.x);
            gl_FragColor=vec4(mix(uBas,uHaut,smoothstep(.05,.75,y))*a*uI*.85,1.);
            #include <colorspace_fragment>
          }`,
      });
      const o = new T.Mesh(new T.PlaneGeometry(1, 3.3, 90, 6).translate(0, 1.65, 0), m);
      o.geometry.attributes.position.array.forEach((v, k, a) => { if (k % 3 === 0) a[k] = v * 15; });
      o.position.set((i % 2 ? 0.8 : -0.8), 0.35 + (i % 3) * 0.42, -7.6 + i * 0.5);
      o.frustumCulled = false;
      this.add(o);
      return o;
    });
  }
  regler(n) { this.n = n; }
  avancer(dt, etroit, saison) {
    const jour = [0.13, 0.12, 0.2, 1][saison]; // de jour, un simple reflet : sinon le ciel clair brûle
    this.scale.x = etroit ? 0.55 : 1;
    this.voiles.forEach((v, i) => {
      const u = v.material.uniforms.uI, but = Math.min(1, Math.max(0, (this.n ?? 0) / 2 - i)) * (1 + this.force) * jour;
      u.value += (but - u.value) * Math.min(1, dt * 1.4);
      v.visible = u.value > 0.004;
    });
  }
}

// Pétales au printemps, feuilles en automne, flocons en hiver.
export class Chute extends T.Group {
  constructor() {
    super();
    const feuille = coller(decoupe(forme([[0, -0.5], [0.24, -0.12], [0.2, 0.22], [0, 0.55], [-0.2, 0.22], [-0.24, -0.12]]), '#ffffff', 0.04, 2));
    const flocon = coller(decoupe(petales(6, 0.12, 0.38, 5), '#ffffff', 0.05));
    this.g = [
      { geo: feuille, n: 14, s: 0.11, v: 0.35, c: ['#ffb7cb', '#ffffff'] }, null,
      { geo: feuille, n: 58, s: 0.2, v: 0.62, c: ['#f0563f', '#ffb14a', '#c8452e', '#ffd66b'] },
      { geo: flocon, n: 120, s: 0.13, v: 0.5, c: ['#ffffff', '#dcecff'] },
    ].map((d) => {
      if (!d) return null;
      const a = alea(d.n), m = new T.InstancedMesh(d.geo, matiere({ bumpMap: null }), d.n);
      m.userData = { ...d, l: [...Array(d.n)].map(() => [(a() - 0.5) * 12, a() * 10, -3 + a() * 6.6, a() * 6.28, 0.7 + a() * 0.6]) };
      for (let i = 0; i < d.n; i++) m.setColorAt(i, C.set(d.c[i % d.c.length]));
      m.frustumCulled = false;
      m.visible = false;
      this.add(m);
      return m;
    });
    this.dose = [0, 0, 0, 0];
  }
  avancer(t, dt, saison, etroit) {
    this.g.forEach((m, k) => {
      if (!m) return;
      this.dose[k] += ((k === saison ? 1 : 0) - this.dose[k]) * Math.min(1, dt * 1.5);
      m.visible = this.dose[k] > 0.02;
      if (!m.visible) return;
      const { l, s, v } = m.userData;
      l.forEach(([x, y, z, p, e], i) => {
        const h = 5 - ((y + t * v * e) % 10);
        O.position.set((x + Math.sin(t * 0.8 * e + p) * 0.5) * (etroit ? 0.5 : 1), h, z);
        O.rotation.set(p + t * 1.1 * e, p * 2 + t * 0.8, Math.sin(t + p));
        O.scale.setScalar(s * e * this.dose[k]);
        O.updateMatrix();
        m.setMatrixAt(i, O.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    });
  }
}
