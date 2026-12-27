// Confettis et éclats de lumière : de petits bouts de papier, tous dessinés en un seul appel.
import * as T from 'three';
import { petales } from './modeles.js';
import { decoupe, matiere } from './papier.js';

const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S = new T.Vector3(), C = new T.Color();

export class Particules extends T.InstancedMesh {
  constructor(max = 260) {
    super(decoupe(petales(4, 0.03, 0.05, 4), '#ffffff', 0.012), matiere({ bumpMap: null, emissive: '#ffffff', emissiveIntensity: 0.12 }), max);
    this.max = max;
    this.p = [];
    this.frustumCulled = false;
    this.count = 0;
    this.setColorAt(0, C.set('#fff'));
  }
  #ajoute(o) { if (this.p.length >= this.max) this.p.shift(); this.p.push(o); }
  confettis(pos, couleurs, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, f = 0.6 + Math.random() * 1.3;
      this.#ajoute({ x: pos.clone(), v: new T.Vector3(Math.cos(a) * f, 1.8 + Math.random() * 1.8, Math.sin(a) * f), t: 0, d: 1.3 + Math.random() * 0.7, c: couleurs[i % couleurs.length], s: 0.5 + Math.random() * 0.6, r: Math.random() * 6 });
    }
  }
  eclat(de, vers, c = '#ffd23f', s = 1.1) {
    const m = de.clone().lerp(vers, 0.4).add(new T.Vector3((Math.random() - 0.5) * 1.2, 0.9, 0.4));
    this.#ajoute({ x: de.clone(), courbe: new T.QuadraticBezierCurve3(de.clone(), m, vers), t: 0, d: 0.9 + Math.random() * 0.35, c, s, r: Math.random() * 6 });
  }
  avancer(dt) {
    this.p = this.p.filter((p) => (p.t += dt) < p.d);
    this.p.forEach((p, i) => {
      const u = p.t / p.d;
      if (p.courbe) p.courbe.getPoint(u * u * (3 - 2 * u), p.x);
      else {
        p.v.y -= 4.2 * dt;
        p.v.multiplyScalar(1 - 1.6 * dt);
        p.x.addScaledVector(p.v, dt);
      }
      const k = p.s * Math.min(1, (1 - u) * 4, u * 12);
      M.compose(p.x, Q.setFromEuler(E.set(p.r + p.t * 5, p.r + p.t * 3, p.t * 4)), S.setScalar(k));
      this.setMatrixAt(i, M);
      this.setColorAt(i, C.set(p.c));
    });
    this.count = this.p.length;
    this.instanceMatrix.needsUpdate = this.instanceColor.needsUpdate = true;
  }
}
