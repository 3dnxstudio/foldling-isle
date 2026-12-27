// L'interface : étiquettes, languettes et fanions du même papier que le décor.
import * as G from './game.js';
import { T, langue, LANGUES, nombre, enPrix, entier } from './langues.js';

const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const TEINTES = ['#8fcf6c', '#ffb7cb', '#ffb14a', '#45bb84', '#8fd0ff', '#ffd66b', '#c9b4ff', '#7de8c3'];
// Éclat de lumière : la même fleur de papier jaune que celle qui jaillit de l'île.
const LUEUR = `<svg class="lueur" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-11C5-9 5-5 3.5-3.5 5-5 9-5 11 0 9 5 5 5 3.5 3.5 5 5 5 9 0 11-5 9-5 5-3.5 3.5-5 5-9 5-11 0-9-5-5-5-3.5-3.5-5-5-5-9 0-11Z" fill="#ffc21a"/><circle r="3.6" fill="#fff6cf"/></svg>`;
const FANIONS = ['#17a58d', '#ff8f3f', '#a82a55', '#1c4f9c'];

export class Interface {
  constructor(racine, icones, actions, reglages) {
    this.r = racine;
    this.a = actions;
    this.reglages = reglages;
    racine.append(
      (this.compteur = el(`<div class="compteur"><div><b>0</b>${LUEUR}<span></span></div></div>`)),
      (this.fanions = el(`<div class="haut"><ol class="fanions" aria-label="${T.listeSaisons}">${G.SAISONS.map((s, i) => `<li style="--c:${FANIONS[i]}"><span>${T.saisons[s.id]}</span></li>`).join('')}</ol><button class="menu-b" type="button">${T.menu}</button></div>`)),
      (this.but = el(`<div class="but" hidden><div><p></p><i></i></div></div>`)),
      (this.conseil = el(`<p class="conseil">${T.conseil}</p>`)),
      (this.bas = el(`<div class="bas"></div>`)),
      (this.annonces = el(`<div class="annonces" role="status"></div>`)));
    this.cartes = G.ELEMENTS.map((e, i) => {
      const c = el(`<button type="button" class="carte" hidden style="--c:${TEINTES[i]}"><span class="feuille"><img alt="" src="${icones[e.id]}"><b>${T.elements[e.id]}</b><span class="gain"></span><span class="prix">${LUEUR}<em></em></span></span><span class="n"><i></i></span></button>`);
      this.#maintenir(c, () => {
        const ok = this.a.acheter(i);
        c.classList.remove('tire', 'refus');
        c.getBoundingClientRect(); // relance l'animation
        c.classList.add(ok ? 'tire' : 'refus');
        return ok;
      });
      this.bas.append(c);
      return { c, prix: c.querySelector('.prix em'), gain: c.querySelector('.gain'), n: c.querySelector('.n'), t: c.querySelector('.n i') };
    });
    this.offre = el(`<button type="button" class="offre" hidden><span><b></b><i></i></span></button>`);
    this.offre.onclick = () => this.a.offrir();
    this.repos = el(`<button type="button" class="offre repos" hidden><span><b>${T.contempler}</b><i>${T.contemplerAide}</i></span></button>`);
    this.repos.onclick = () => this.contempler(true);
    this.bas.append(this.offre, this.repos);
    this.fanions.querySelector('button').onclick = () => this.menu();
    this.#menu();
    this.#histoire(icones);
    this.#fin();
  }

  // Un appui achète, un appui prolongé achète en série.
  #maintenir(b, f) {
    let m = 0;
    const stop = () => { clearTimeout(m); m = 0; };
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      f();
      const suite = (d) => { m = setTimeout(() => { if (f()) suite(Math.max(70, d * 0.85)); }, d); };
      stop();
      suite(420);
    });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, stop);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } });
  }

  montrer(s) {
    this.compteur.querySelector('b').textContent = nombre(s.lumiere);
    const p = G.production(s);
    this.compteur.querySelector('span').innerHTML = p ? `<em>${T.lumieres}, </em>+${nombre(p)}${T.parSeconde}` : T.lumieres;
    this.conseil.classList.toggle('parti', s.touches > 4 || s.possede[0] > 0);
    this.cartes.forEach(({ c, prix, gain, n, t }, i) => {
      const ouvert = G.estOuvert(s, i) && (s.possede[i] > 0 || i > 0 || s.lumiere >= 4);
      if (c.hidden && ouvert) { c.hidden = false; c.classList.add('arrive'); }
      if (!ouvert) c.hidden = true;
      const cout = G.prix(s, i), nb = s.possede[i], pal = G.prochainPalier(nb);
      const avant = [0, ...G.PALIERS].filter((x) => x <= nb).at(-1);
      const plus = nombre(G.gainSuivant(s, i));
      prix.textContent = enPrix(cout);
      gain.textContent = `+${plus}${T.parSeconde}`;
      t.textContent = nb;
      n.style.setProperty('--p', pal ? (nb - avant) / (pal - avant) : 1);
      n.hidden = !nb;
      c.classList.toggle('pret', s.lumiere >= cout);
      c.setAttribute('aria-label', T.carte(T.elements[G.ELEMENTS[i].id], nb, enPrix(cout), plus, pal));
    });
    const visibles = this.cartes.filter(({ c }) => !c.hidden).length;
    this.bas.classList.toggle('deux-rangs', visibles > 4);
    this.bas.classList.toggle('par-trois', visibles === 5 || visibles === 6);
    this.#objectif(s);
    const vu = !s.fini && G.offrandeVisible(s), cout = G.SAISONS[s.saison].offrande;
    this.offre.hidden = !vu;
    this.repos.hidden = !s.fini;
    if (vu) {
      this.offre.querySelector('b').textContent = T.offre[G.SAISONS[s.saison].id];
      this.offre.querySelector('i').textContent = T.surLumieres(s.lumiere >= cout ? enPrix(cout) : nombre(s.lumiere), enPrix(cout));
      this.offre.style.setProperty('--p', Math.min(1, s.lumiere / cout));
      this.offre.classList.toggle('pret', G.peutOffrir(s));
    }
  }

  #objectif(s) {
    const o = G.objectif(s), b = this.but, cle = o ? o.i : -1;
    this.bas.querySelectorAll('.vise').forEach((x) => x.classList.remove('vise'));
    b.hidden = !o;
    if (!o) return;
    const change = () => {
      b.querySelector('p').textContent = [T.objectifs[o.id]].flat().at(o.pret ? -1 : 0);
      this.cle = cle;
    };
    if (this.cle === undefined || cle <= this.cle) change();
    else if (!this.bascule) { // la languette se coche, puis montre la suite
      this.a.objectifAtteint();
      b.classList.add('fait');
      b.querySelector('i').textContent = T.reussi;
      b.style.setProperty('--p', 1);
      this.bascule = setTimeout(() => { this.bascule = 0; this.cle = undefined; b.classList.remove('fait'); }, 1100);
    }
    if (this.bascule) return;
    const v = Math.min(o.valeur, o.but);
    b.style.setProperty('--p', v / o.but);
    b.querySelector('i').textContent = T.sur(v >= o.but ? enPrix(o.but) : nombre(Math.floor(v)), enPrix(o.but));
    // Une flèche montre la bonne carte dès qu'elle est à portée, le temps d'apprendre.
    const cible = typeof o.ou === 'number' ? this.cartes[o.ou].c : o.ou === 'offre' ? this.offre : null;
    if (cible?.classList.contains('pret') && (o.but === 1 || o.ou === 'offre')) cible.classList.add('vise');
  }

  saison(i) {
    this.cle = undefined;
    document.documentElement.dataset.saison = G.SAISONS[i].id;
    [...this.contemplation.querySelectorAll('button')].forEach((b, k) => b.classList.toggle('ici', k === i));
    [...this.fanions.querySelectorAll('li')].forEach((l, k) => { l.classList.toggle('ici', k === i); l.classList.toggle('plus-tard', k > i); });
  }
  envol(x, y, texte, gros) {
    const e = el(`<span class="envol${gros ? ' gros' : ''}"></span>`);
    e.textContent = texte;
    e.style.left = x + 'px';
    e.style.top = y + 'px';
    e.style.setProperty('--dx', (Math.random() - 0.5) * 50 + 'px');
    this.r.append(e);
    setTimeout(() => e.remove(), 1000);
  }
  annonce(texte, duree = 3200) {
    const e = el('<p></p>');
    e.textContent = texte;
    this.annonces.replaceChildren(e);
    setTimeout(() => e.remove(), duree);
  }
  cacher(oui) { this.r.classList.toggle('cache', oui); }
  entracte(nom) {
    this.titre = el('<div class="entracte" role="status"><p></p></div>');
    this.titre.firstChild.textContent = nom;
    document.body.append(this.titre);
  }
  finEntracte() {
    const t = this.titre;
    t.classList.add('sort');
    setTimeout(() => t.remove(), 600);
  }

  // Fin de partie : le mot de la fin, puis l'île seule, saison au choix, prête à photographier.
  #fin() {
    const f = (this.generique = el(`<dialog class="menu fin" aria-labelledby="titre-f"><h2 id="titre-f">${T.fin.titre}</h2>
      <p>${T.fin.texte}</p>
      <p class="bilan"></p>
      <button type="button" class="fort">${T.contempler}</button>
      <button type="button">${T.fin.continuer}</button>
      <p class="studio">${T.fin.studio}</p></dialog>`));
    document.body.append(f);
    const [voir, rester] = f.querySelectorAll('button');
    voir.onclick = () => { f.close(); this.contempler(true); };
    rester.onclick = () => f.close();
    const c = (this.contemplation = el(`<div class="contemplation" hidden role="toolbar" aria-label="${T.contempler}">
      ${G.SAISONS.map((s, i) => `<button type="button" style="--c:${FANIONS[i]}">${T.saisons[s.id]}</button>`).join('')}
      <button type="button" class="photo">${T.photo}</button><button type="button" class="sortir">${T.retour}</button></div>`));
    document.body.append(c);
    [...c.querySelectorAll('button')].forEach((b, i) => {
      b.onclick = () => { if (i < 4) this.a.habiller(i); else if (i === 4) this.a.photo(); else this.contempler(false); };
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !c.hidden) this.contempler(false); });
  }
  finir(s) {
    this.generique.querySelector('.bilan').textContent =
      T.fin.bilan(Math.max(1, Math.round(s.temps / 60)), s.touches, s.possede.reduce((a, b) => a + b), entier);
    this.generique.showModal();
  }
  contempler(oui) {
    this.cacher(oui);
    this.contemplation.hidden = !oui;
    this.a.contempler(oui);
    (oui ? this.contemplation : this.repos).querySelector('button')?.focus();
  }

  raconter() {
    this.d.close();
    const h = this.histoire;
    if (!h.open) h.showModal();
    h.scrollTop = 0;
  }
  #histoire(icones) {
    const h = (this.histoire = el(`<dialog class="menu histoire" aria-labelledby="titre-h"><h2 id="titre-h">${T.histoire.titre}</h2>
      <p>${T.histoire.intro}</p>
      <ol>
        <li><span>${LUEUR}</span><p>${T.histoire.regles[0]}</p></li>
        <li><span><img alt="" src="${icones.fleurs}"></span><p>${T.histoire.regles[1]}</p></li>
        <li><span class="saisons">${FANIONS.map((c) => `<i style="background:${c}"></i>`).join('')}</span><p>${T.histoire.regles[2]}</p></li>
      </ol>
      <button type="button" class="fort">${T.histoire.bouton}</button></dialog>`));
    document.body.append(h);
    h.querySelector('button').onclick = () => h.close();
    h.addEventListener('close', () => this.a.histoireLue());
  }

  #menu() {
    let invite = null;
    const R = T.reglages, codes = Object.keys(LANGUES);
    const d = (this.d = el(`<dialog class="menu"><h2>${T.menu}</h2>
      <button type="button" data-a="aide">${R.aide}</button>
      <button type="button" data-a="son"></button>
      <button type="button" data-a="qualite"></button>
      <button type="button" data-a="langue">${R.langue(T.langue)}</button>
      <button type="button" data-a="installer">${R.installer}</button>
      <p class="aide" hidden></p>
      <label for="code">${R.code}</label>
      <textarea id="code" rows="3" spellcheck="false" autocomplete="off"></textarea>
      <div class="deux"><button type="button" data-a="copier">${R.copier}</button><button type="button" data-a="charger">${R.charger}</button></div>
      <button type="button" data-a="zero">${R.zero}</button>
      <button type="button" data-a="fermer" class="fort">${R.fermer}</button></dialog>`));
    document.body.append(d);
    const b = (n) => d.querySelector(`[data-a=${n}]`), aide = d.querySelector('.aide'), code = d.querySelector('textarea');
    const dire = (t) => { aide.textContent = t; aide.hidden = !t; };
    const relire = () => {
      b('son').textContent = R.son[+this.reglages.son];
      b('qualite').textContent = this.reglages.qualite === null ? R.image.auto : R.image.niveaux[this.reglages.qualite];
      b('zero').textContent = R.zero;
      delete b('zero').dataset.sur;
      b('installer').hidden = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
    };
    this.menu = () => { code.value = this.a.code(); dire(''); relire(); d.showModal(); b('fermer').focus(); };
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; });
    b('aide').onclick = () => this.raconter();
    b('son').onclick = () => { this.a.son(!this.reglages.son); relire(); };
    b('qualite').onclick = () => { const q = this.reglages.qualite; this.a.qualite(q === null ? 0 : q === 2 ? null : q + 1); relire(); };
    b('langue').onclick = () => this.a.langue(codes[(codes.indexOf(langue) + 1) % codes.length]);
    b('installer').onclick = async () => {
      if (invite) { invite.prompt(); invite = null; return; }
      const pomme = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      dire(pomme ? R.installerApple : R.installerAutre);
    };
    b('copier').onclick = async () => {
      try { await navigator.clipboard.writeText(this.a.code()); dire(R.copie); }
      catch { code.select(); dire(R.copieBloquee); }
    };
    b('charger').onclick = () => { if (this.a.charger(code.value)) d.close(); else dire(R.codeFaux); };
    b('zero').onclick = (e) => {
      if (e.target.dataset.sur) { d.close(); this.a.recommencer(); return; }
      e.target.dataset.sur = 1;
      e.target.textContent = R.zeroSur;
    };
    b('fermer').onclick = () => d.close();
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  }
}
