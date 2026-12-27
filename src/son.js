// Tout le son est fabriqué dans le navigateur : lames de bois, froissements et nappe.
const GAMMES = [[261.63, 293.66, 329.63, 392, 440], [293.66, 329.63, 369.99, 440, 493.88],
  [220, 261.63, 293.66, 329.63, 392], [246.94, 293.66, 329.63, 369.99, 440]]; // automne et hiver en mineur

export class Son {
  constructor() { this.actif = true; this.saison = 0; this.vie = Array(8).fill(0); this.pas = 0; }

  demarrer() { // les navigateurs exigent un geste du joueur
    if (this.c) { if (this.c.state === 'suspended' && this.actif) this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = (this.c = new A());
    this.sortie = c.createGain();
    this.sortie.gain.value = this.actif ? 0.8 : 0;
    const comp = c.createDynamicsCompressor();
    this.sortie.connect(comp).connect(c.destination);
    const n = c.sampleRate * 2.2, ir = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    this.salle = c.createConvolver();
    this.salle.buffer = ir;
    const g = c.createGain();
    g.gain.value = 0.22;
    this.salle.connect(g).connect(this.sortie);
    this.souffle = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const b = this.souffle.getChannelData(0);
    for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    this.suite = c.currentTime + 0.3;
    this.minuteur = setInterval(() => this.#musique(), 120);
  }
  regler(actif) {
    this.actif = actif;
    if (!this.c) return;
    this.c.resume();
    this.sortie.gain.setTargetAtTime(actif ? 0.8 : 0, this.c.currentTime, 0.05);
  }
  pause(oui) { if (this.c) oui ? this.c.suspend() : this.actif && this.c.resume(); }

  note(n, oct = 1, vol = 0.2, quand = 0, duree = 1.1) { // lame de kalimba
    if (!this.c) return;
    const g = GAMMES[this.saison], f = g[((n % 5) + 5) % 5] * oct * 2 ** Math.floor(n / 5), t = Math.max(quand, this.c.currentTime);
    const s = this.c.createGain();
    s.gain.setValueAtTime(0, t);
    s.gain.linearRampToValueAtTime(vol, t + 0.006);
    s.gain.exponentialRampToValueAtTime(0.0004, t + duree);
    s.connect(this.sortie);
    s.connect(this.salle);
    for (const [m, v] of [[1, 1], [2.76, 0.16], [5.4, 0.05]]) {
      const o = this.c.createOscillator(), a = this.c.createGain();
      o.frequency.value = f * m;
      a.gain.setValueAtTime(v, t);
      a.gain.exponentialRampToValueAtTime(0.001, t + duree / m);
      o.connect(a).connect(s);
      o.start(t);
      o.stop(t + duree);
    }
  }
  froisser(vol = 0.16, duree = 0.16, f = 2600) { // papier
    if (!this.c) return;
    const t = this.c.currentTime, s = this.c.createBufferSource(), q = this.c.createBiquadFilter(), g = this.c.createGain();
    s.buffer = this.souffle;
    q.type = 'bandpass';
    q.Q.value = 0.8;
    q.frequency.setValueAtTime(f, t);
    q.frequency.exponentialRampToValueAtTime(f * 0.45, t + duree);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + duree * 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    s.connect(q).connect(g).connect(this.sortie);
    s.start(t, Math.random() * 0.5, duree + 0.05);
  }
  touche() { this.serie = ((this.serie ?? -1) + 1) % 8; this.note([0, 2, 4, 5, 7, 5, 4, 2][this.serie], 1, 0.16); this.froisser(0.05, 0.07, 4200); }
  achat(i) { this.froisser(0.2, 0.2 + i * 0.05, 3000 * 0.8 ** i); const t = this.c?.currentTime ?? 0; [0, 2, 4].forEach((n, k) => this.note(n + i, 1, 0.13, t + k * 0.07)); }
  palier() { const t = this.c?.currentTime ?? 0; [0, 2, 4, 5, 7, 9].forEach((n, k) => this.note(n, 1, 0.14, t + k * 0.08, 1.6)); }
  refus() { this.froisser(0.07, 0.1, 700); }
  rideau() { this.froisser(0.32, 1.5, 1300); }

  // Une couche de musique par élément : plus l'île vit, plus la musique est riche.
  #musique() {
    if (!this.c || this.c.state !== 'running') return;
    const pas = 0.29;
    if (this.suite < this.c.currentTime) this.suite = this.c.currentTime + 0.05;
    while (this.suite < this.c.currentTime + 0.35) {
      const p = this.pas++, t = this.suite, [m, f, b, a, r, o, l, v] = this.vie, acc = [0, 3, 1, 4][Math.floor(p / 16) % 4];
      if (m && p % 16 === 0) [0, 2, 4].forEach((n) => this.note(acc + n, 0.5, 0.045, t, 4.2));
      if (f && Math.random() < Math.min(0.5, 0.14 + f * 0.01)) this.note(acc + [0, 2, 4, 5, 7][(Math.random() * 5) | 0], 1, 0.045, t, 1.3);
      if (b && [0, 6, 10].includes(p % 16)) this.note(acc, 0.25, 0.1, t, 1.2);
      if (a && p % 4 === 2) this.note(acc + [7, 5, 4, 2][Math.floor(p / 4) % 4], 1, 0.05, t, 0.7);
      if (r && p % 2 && Math.random() < 0.55) this.note([5, 7, 9, 6][p % 4] + (Math.random() * 3 | 0), 1, 0.018, t, 0.28); // gouttes
      if (o && p % 32 === 20) [0, 1, 0].forEach((n, k) => this.note(acc + n, 4, 0.016, t + k * 0.09, 0.16)); // deux notes d'oiseau
      if (l && Math.random() < 0.13) this.note(acc + [0, 2, 4][(Math.random() * 3) | 0], 4, 0.02, t, 1.8);
      if (v && p % 32 === 0) [0, 4, 7].forEach((n) => this.note(acc + n, 0.25, 0.06, t, 8));
      this.suite += pas;
    }
  }
}
