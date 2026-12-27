// Rendu « photo de maquette » : flou de profondeur, ombres de contact, halo et vignettage.
import * as T from 'three';

const plein = `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const profondeur = `uniform sampler2D tProf; uniform float uPres,uLoin,uNet,uFlou;
float dist(vec2 u){float d=texture2D(tProf,u).r;return uPres*uLoin/(uLoin-d*(uLoin-uPres));}
float flou(float d){float e=d-uNet;return uFlou*max(.72*smoothstep(3.9,14.,e),.85*smoothstep(3.3,7.5,-e));}`;

export class Rendu {
  constructor(r) {
    this.r = r;
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.carre = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.carre.frustumCulled = false;
    this.scene = new T.Scene().add(this.carre);
    this.net = 1;
    const u = (this.u = {
      tProf: { value: null }, tNet: { value: null }, tMoitie: { value: null }, tFlou: { value: null }, tAO: { value: null }, tHalo: { value: null },
      uPres: { value: 0.1 }, uLoin: { value: 80 }, uNet: { value: 13 }, uFlou: { value: 1 }, uPas: { value: new T.Vector2() },
      uTan: { value: new T.Vector2() }, uRayon: { value: 10 }, uDir: { value: new T.Vector2() }, uSource: { value: null }, uAO: { value: 1 },
    });
    const passe = (f, d = {}) => new T.ShaderMaterial({ uniforms: u, vertexShader: plein, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, defines: d });
    this.m = {
      moitie: passe(`varying vec2 vUv; uniform sampler2D tNet; ${profondeur}
        void main(){gl_FragColor=vec4(min(texture2D(tNet,vUv).rgb,vec3(4.)),flou(dist(vUv)));}`),
      // Disque de 28 points ; une feuille nette ne bave pas sur un fond flou.
      flou: passe(`varying vec2 vUv; uniform sampler2D tMoitie; uniform vec2 uPas; uniform float uRayon;
        void main(){vec4 c=texture2D(tMoitie,vUv); vec3 s=c.rgb*.05; float p=.05;
          for(int i=0;i<28;i++){float f=float(i),r=sqrt((f+.5)/28.),a=f*2.39996;
            vec4 t=texture2D(tMoitie,vUv+vec2(cos(a),sin(a))*r*uRayon*max(c.a,.25)*uPas);
            float w=smoothstep(.02,.3,t.a)+.0005; s+=t.rgb*w; p+=w;}
          gl_FragColor=vec4(s/p,c.a);}`),
      ao: passe(`varying vec2 vUv; uniform vec2 uTan,uPas; ${profondeur}
        vec3 pos(vec2 u){float d=dist(u);return vec3((u*2.-1.)*uTan*d,-d);}
        void main(){vec3 p=pos(vUv); if(-p.z>uNet+5.){gl_FragColor=vec4(1.);return;}
          vec3 dx1=pos(vUv+vec2(uPas.x,0.))-p,dx2=p-pos(vUv-vec2(uPas.x,0.)),dy1=pos(vUv+vec2(0.,uPas.y))-p,dy2=p-pos(vUv-vec2(0.,uPas.y));
          vec3 n=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2));
          float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;
          for(int i=0;i<12;i++){float f=float(i),r=(f+.6)/12.,a=f*2.39996+g;
            vec3 q=pos(vUv+vec2(cos(a),sin(a))*r*.36/(uTan*2.*-p.z))-p; float l=length(q);
            o+=max(0.,dot(n,q/(l+.0001))-.12)*smoothstep(.75,.1,l);}
          gl_FragColor=vec4(vec3(clamp(1.-o*.21,0.,1.)),1.);}`),
      seuil: passe(`varying vec2 vUv; uniform sampler2D tMoitie; void main(){vec3 c=texture2D(tMoitie,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.72,1.25,l),1.);}`),
      halo: passe(`varying vec2 vUv; uniform sampler2D uSource; uniform vec2 uDir;
        void main(){vec3 s=vec3(0.);float p=0.;for(int i=-6;i<=6;i++){float f=float(i),w=exp(-f*f/14.);s+=texture2D(uSource,vUv+uDir*f).rgb*w;p+=w;}gl_FragColor=vec4(s/p,1.);}`),
      fin: passe(`varying vec2 vUv; uniform sampler2D tNet,tFlou,tAO,tHalo; uniform vec2 uPas; uniform float uAO; ${profondeur}
        void main(){vec3 c=texture2D(tNet,vUv).rgb;
          if(uAO>0.){float a=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)a+=texture2D(tAO,vUv+(vec2(float(i),float(j))-1.5)*uPas).r;
            a/=16.; c*=mix(vec3(.34,.20,.44),vec3(1.),mix(1.,a,uAO));}
          float k=flou(dist(vUv)); vec4 f=texture2D(tFlou,vUv);
          c=mix(c,f.rgb,smoothstep(.02,.3,max(k,f.a*.0)));
          c+=texture2D(tHalo,vUv).rgb*.30;
          float l=dot(c,vec3(.25,.6,.15)); c=max(vec3(0.),mix(vec3(l),c,1.10));
          c=mix(c,c*c*(3.-2.*min(c,1.)),.22);
          vec2 q=vUv-.5; c*=mix(vec3(1.),vec3(.62,.55,.72),smoothstep(.22,.62,dot(q,q)*1.35));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`),
    };
  }

  regler(l, h, dpr, ao) {
    this.liberer();
    const L = Math.round(l * dpr), H = Math.round(h * dpr), o = { type: T.HalfFloatType, depthBuffer: false };
    this.t = {
      net: new T.WebGLRenderTarget(L, H, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(L, H) }),
      moitie: new T.WebGLRenderTarget(L >> 1, H >> 1, o), flou: new T.WebGLRenderTarget(L >> 1, H >> 1, o),
      a: new T.WebGLRenderTarget(L >> 2, H >> 2, o), b: new T.WebGLRenderTarget(L >> 2, H >> 2, o),
    };
    if (ao) this.t.ao = new T.WebGLRenderTarget(L >> 1, H >> 1, { depthBuffer: false });
    const u = this.u;
    u.tNet.value = this.t.net.texture;
    u.tProf.value = this.t.net.depthTexture;
    u.tMoitie.value = this.t.moitie.texture;
    u.tFlou.value = this.t.flou.texture;
    u.tAO.value = this.t.ao?.texture ?? null;
    u.tHalo.value = this.t.a.texture;
    u.uAO.value = ao ? 1 : 0;
    u.uPas.value.set(2 / L, 2 / H);
    u.uRayon.value = Math.min(L, H) * 0.0115;
  }
  liberer() { for (const k in this.t) { this.t[k].depthTexture?.dispose(); this.t[k].dispose(); } this.t = null; }

  #passe(m, cible) { this.carre.material = m; this.r.setRenderTarget(cible); this.r.render(this.scene, this.cam); }

  dessiner(scene, camera) {
    if (!this.t) { this.r.setRenderTarget(null); this.r.render(scene, camera); return; }
    const { t, u, m } = this;
    u.uPres.value = camera.near;
    u.uLoin.value = camera.far;
    u.uNet.value = camera.position.length();
    u.uFlou.value = this.net;
    const h = Math.tan((camera.fov * Math.PI) / 360);
    u.uTan.value.set(h * camera.aspect, h);
    this.r.setRenderTarget(t.net);
    this.r.render(scene, camera);
    this.#passe(m.moitie, t.moitie);
    this.#passe(m.flou, t.flou);
    if (t.ao) this.#passe(m.ao, t.ao);
    this.#passe(m.seuil, t.a);
    for (const k of [1.2, 2.6]) {
      u.uSource.value = t.a.texture;
      u.uDir.value.set(k / t.a.width, 0);
      this.#passe(m.halo, t.b);
      u.uSource.value = t.b.texture;
      u.uDir.value.set(0, k / t.a.height);
      this.#passe(m.halo, t.a);
    }
    this.#passe(m.fin, null);
  }
}
