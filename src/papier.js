// Le papier : une seule matière pour tout le jeu, colorée par sommet.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { alea } from './terrain.js';

export const temps = { value: 0 };   // temps saccadé, comme une animation image par image
export const vent = { value: 1 };
export const contreJour = { value: new T.Vector3(0, 0, 1) }; // vers la lampe, dans le repère de la caméra

// Climat : l'automne roussit tout ce qui est vert, l'hiver pose de la neige.
export const climat = { aut: { value: 0 }, neige: { value: 0 } };
export const SAISONNER = `uniform float uAut,uNeige;
vec3 saisonner(vec3 c,float n,float dessus){
  float v=clamp((c.g-max(c.r,c.b*.6))*6.,0.,1.),l=dot(c,vec3(.35,.5,.15));
  c=mix(c,mix(vec3(.62,.10,.05),vec3(1.,.50,.07),clamp(l*2.4+n,0.,1.)),v*uAut);
  return mix(c,vec3(.80,.89,1.),uNeige*clamp(dessus+n,0.,1.));}
`;

function grain() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d'), g = alea(3);
  x.fillStyle = '#808080';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 22000; i++) {
    x.fillStyle = `rgba(${g() > 0.5 ? '255,255,255' : '0,0,0'},${g() * 0.16})`;
    x.fillRect(g() * 512, g() * 512, 1 + g() * 2, 1 + g() * 2);
  }
  for (let i = 0; i < 700; i++) {
    x.strokeStyle = `rgba(${g() > 0.5 ? '255,255,255' : '0,0,0'},.16)`;
    x.beginPath();
    const a = g() * 512, b = g() * 512;
    x.moveTo(a, b);
    x.quadraticCurveTo(a + g() * 20 - 10, b + g() * 20 - 10, a + g() * 36 - 18, b + g() * 36 - 18);
    x.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(0.5, 0.5);
  t.anisotropy = 4;
  return t;
}
export const GRAIN = grain();

export const matiere = (o = {}) =>
  new T.MeshStandardMaterial({ roughness: 0.95, bumpMap: GRAIN, bumpScale: 1.6, vertexColors: true, ...o });

/* ---------- découpe ---------- */

const blanc = new T.Color('#ffffff');
export const forme = (pts) => new T.Shape(pts.map((p) => new T.Vector2(...p)));

// Feuille découpée : face colorée, tranche plus claire comme un carton teinté.
export function decoupe(shape, couleur, epaisseur = 0.05, courbes = 5, clair = 0.45) {
  const g = new T.ExtrudeGeometry(shape, { depth: epaisseur, bevelEnabled: false, curveSegments: courbes });
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  const face = new T.Color(couleur), tranche = face.clone().lerp(blanc, clair);
  for (const { start, count, materialIndex } of g.groups) {
    const c = materialIndex ? tranche : face;
    for (let i = start; i < start + count; i++) c.toArray(col, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.setAttribute('pli', new T.BufferAttribute(new Float32Array(n), 1));
  g.clearGroups();
  return g;
}

const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
export function poser(g, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  M.compose(new T.Vector3(...p), Q.setFromEuler(E.set(...r)), new T.Vector3(s, s, s));
  return g.applyMatrix4(M);
}
// Tourne une feuille autour de sa tige et retient l'angle : le shader sait ainsi la replier.
export function plier(g, angle) {
  g.rotateY(angle);
  const a = g.attributes.pli.array;
  for (let i = 0; i < a.length; i++) a[i] += angle;
  return g;
}
export const coller = (...l) => mergeGeometries(l.flat(9), false);

/* ---------- feuilles qui se déplient (instances) ---------- */

const tete = `varying vec3 vPli; attribute float pli; attribute vec2 vie; uniform float uTemps, uVent;
vec3 tourne(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}`;
// vie.x : 0 replié à plat, 1 ouvert (peut dépasser 1 pour le rebond) ; vie.y : graine
const corps = `
vPli=vec3(transformed.xy*1.6,transformed.y);
float ouv=clamp(vie.x,0.,1.), lev=clamp(vie.x*2.2,0.,1.);
transformed=tourne(transformed,-pli*(1.-ouv*ouv));
transformed*=vec3(mix(.55,1.,ouv),max(vie.x,.001),mix(.55,1.,ouv))*step(.001,vie.x);
float inc=(1.-lev)*1.45; transformed.yz=vec2(transformed.y*cos(inc)-transformed.z*sin(inc),transformed.y*sin(inc)+transformed.z*cos(inc));
float haut=transformed.y;
transformed.x+=sin(uTemps*1.7+vie.y*6.283)*.045*haut*haut*uVent;
transformed.z+=cos(uTemps*1.3+vie.y*9.1)*.03*haut*haut*uVent;`;
const deplie = (m, ombre) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTemps = temps;
    s.uniforms.uVent = vent;
    s.uniforms.uJour = contreJour;
    s.uniforms.uAut = climat.aut;
    s.uniforms.uNeige = climat.neige;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + tete)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + corps);
    // Le papier mince laisse passer la lumière : les faces à contre-jour s'allument.
    if (!ombre)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPli; uniform vec3 uJour;\n' + SAISONNER)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=saisonner(diffuseColor.rgb,(texture2D(bumpMap,vPli.xy*.6).r-.5)*1.6,.2+vPli.z*.8);')
        .replace('#include <opaque_fragment>', `float passe=pow(max(0.,dot(-normal,uJour)),1.4);
          outgoingLight+=diffuseColor.rgb*(diffuseColor.rgb*.75+.1)*passe*.62;\n#include <opaque_fragment>`);
    if (!ombre)
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nobjectNormal=tourne(objectNormal,-pli*(1.-clamp(vie.x,0.,1.)));');
  };
  m.customProgramCacheKey = () => 'deplie' + !!ombre;
  return m;
};
const MAT = deplie(matiere());
const OMBRE = deplie(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), true);

export class Feuillage extends T.InstancedMesh {
  constructor(geo, max) {
    super(geo, MAT, max);
    this.vie = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.vie.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('vie', this.vie);
    this.customDepthMaterial = OMBRE;
    this.castShadow = this.receiveShadow = true;
    this.frustumCulled = false;
    this.count = 0;
  }
  ouvrir(i, v) { this.vie.array[i * 2] = v; this.vie.needsUpdate = true; }
}
