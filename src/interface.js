// L'interface : étiquettes, languettes et fanions du même papier que le décor.
import * as G from './game.js';

const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const TEINTES = ['#8fcf6c', '#ffb7cb', '#ffb14a', '#45bb84'];
const FANIONS = ['#17a58d', '#ff8f3f', '#a82a55', '#1c4f9c'];

export class Interface {
  constructor(racine, icones, actions, reglages) {
    this.r = racine;
    this.a = actions;
    this.reglages = reglages;
    racine.append(
      (this.compteur = el(`<div class="compteur"><div><b>0</b><span></span></div></div>`)),
      (this.fanions = el(`<div class="haut"><ol class="fanions" aria-label="Saisons">${G.SAISONS.map((s, i) => `<li style="--c:${FANIONS[i]}"><span>${s.nom}</span></li>`).join('')}</ol><button class="menu-b" type="button">Menu</button></div>`)),
      (this.conseil = el(`<p class="conseil">Touche l'île</p>`)),
      (this.bas = el(`<div class="bas"></div>`)),
      (this.annonces = el(`<div class="annonces" role="status"></div>`)));
    this.cartes = G.ELEMENTS.map((e, i) => {
      const c = el(`<button type="button" class="carte" hidden style="--c:${TEINTES[i]}"><span class="feuille"><img alt="" src="${icones[e.id]}"><b>${e.nom}</b><span class="prix"></span></span><span class="n"><i></i></span></button>`);
      this.#maintenir(c, () => {
        const ok = this.a.acheter(i);
        c.classList.remove('tire', 'refus');
        c.getBoundingClientRect(); // relance l'animation
        c.classList.add(ok ? 'tire' : 'refus');
        return ok;
      });
      this.bas.append(c);
      return { c, prix: c.querySelector('.prix'), n: c.querySelector('.n'), t: c.querySelector('.n i') };
    });
    this.offre = el(`<button type="button" class="offre" hidden><span><b></b><i></i></span></button>`);
    this.offre.onclick = () => this.a.offrir();
    this.bas.append(this.offre);
    this.fanions.querySelector('button').onclick = () => this.menu();
    this.#menu();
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
    this.compteur.querySelector('b').textContent = G.nombre(s.lumiere);
    const p = G.production(s);
    this.compteur.querySelector('span').textContent = p ? `lumières, +${G.nombre(p)}/s` : 'lumières';
    this.conseil.classList.toggle('parti', s.touches > 4 || s.possede[0] > 0);
    this.cartes.forEach(({ c, prix, n, t }, i) => {
      const ouvert = G.estOuvert(s, i) && (s.possede[i] > 0 || i > 0 || s.lumiere >= 4);
      if (c.hidden && ouvert) { c.hidden = false; c.classList.add('arrive'); }
      if (!ouvert) c.hidden = true;
      const cout = G.prix(s, i), nb = s.possede[i], pal = G.prochainPalier(nb);
      const avant = [0, ...G.PALIERS].filter((x) => x <= nb).at(-1);
      prix.textContent = G.nombre(cout);
      t.textContent = nb;
      n.style.setProperty('--p', pal ? (nb - avant) / (pal - avant) : 1);
      n.hidden = !nb;
      c.classList.toggle('pret', s.lumiere >= cout);
      c.setAttribute('aria-label', `${G.ELEMENTS[i].nom}, ${nb} sur l'île, prix ${G.nombre(cout)} lumières${pal ? `, production doublée à ${pal}` : ''}`);
    });
    const fin = s.saison >= G.DERNIERE_SAISON, vu = G.offrandeVisible(s), cout = G.SAISONS[s.saison].offrande;
    this.offre.hidden = !vu;
    if (vu) {
      const suivante = G.SAISONS[s.saison + 1].nom.toLowerCase(), art = /^[aéh]/.test(suivante) ? "l'" : 'le ';
      this.offre.querySelector('b').textContent = fin ? "L'automne arrive bientôt" : `Lever le rideau sur ${art}${suivante}`;
      this.offre.querySelector('i').textContent = fin ? 'Le prototype s\'arrête ici' : `${G.nombre(Math.min(s.lumiere, cout))} sur ${G.nombre(cout)} lumières`;
      this.offre.style.setProperty('--p', fin ? 0 : Math.min(1, s.lumiere / cout));
      this.offre.classList.toggle('pret', G.peutOffrir(s));
      this.offre.disabled = fin;
    }
  }

  saison(i) {
    document.documentElement.dataset.saison = G.SAISONS[i].id;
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

  #menu() {
    let invite = null;
    const d = (this.d = el(`<dialog class="menu"><h2>Menu</h2>
      <button type="button" data-a="son"></button>
      <button type="button" data-a="qualite"></button>
      <button type="button" data-a="installer">Installer le jeu</button>
      <p class="aide" hidden></p>
      <label for="code">Code de sauvegarde</label>
      <textarea id="code" rows="3" spellcheck="false" autocomplete="off"></textarea>
      <div class="deux"><button type="button" data-a="copier">Copier</button><button type="button" data-a="charger">Charger ce code</button></div>
      <button type="button" data-a="zero">Recommencer l'île</button>
      <button type="button" data-a="fermer" class="fort">Retour à l'île</button></dialog>`));
    document.body.append(d);
    const b = (n) => d.querySelector(`[data-a=${n}]`), aide = d.querySelector('.aide'), code = d.querySelector('textarea');
    const dire = (t) => { aide.textContent = t; aide.hidden = !t; };
    const NOMS = ['haute', 'moyenne', 'légère'];
    const relire = () => {
      b('son').textContent = this.reglages.son ? 'Son : activé' : 'Son : coupé';
      b('qualite').textContent = `Image : ${this.reglages.qualite === null ? 'automatique' : NOMS[this.reglages.qualite]}`;
      b('zero').textContent = "Recommencer l'île";
      delete b('zero').dataset.sur;
      b('installer').hidden = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
    };
    this.menu = () => { code.value = this.a.code(); dire(''); relire(); d.showModal(); b('fermer').focus(); };
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; });
    b('son').onclick = () => { this.a.son(!this.reglages.son); relire(); };
    b('qualite').onclick = () => { const q = this.reglages.qualite; this.a.qualite(q === null ? 0 : q === 2 ? null : q + 1); relire(); };
    b('installer').onclick = async () => {
      if (invite) { invite.prompt(); invite = null; return; }
      const pomme = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      dire(pomme ? "Ouvre le menu Partager du navigateur, puis choisis « Sur l'écran d'accueil »."
        : "Ouvre le menu du navigateur et choisis l'installation. Si elle n'y figure pas, ce navigateur ne la propose pas ici.");
    };
    b('copier').onclick = async () => {
      try { await navigator.clipboard.writeText(this.a.code()); dire('Code copié.'); }
      catch { code.select(); dire('Copie bloquée : le code est sélectionné, copie-le à la main.'); }
    };
    b('charger').onclick = () => { if (this.a.charger(code.value)) d.close(); else dire("Ce code n'est pas valide. Vérifie qu'il est complet."); };
    b('zero').onclick = (e) => {
      if (e.target.dataset.sur) { this.a.recommencer(); d.close(); return; }
      e.target.dataset.sur = 1;
      e.target.textContent = 'Toucher encore pour tout effacer';
    };
    b('fermer').onclick = () => d.close();
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  }
}
