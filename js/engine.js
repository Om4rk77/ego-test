// Sessão do teste: seleção adaptativa, restrições de ordem, validade, consistência, desfazer, salvar
import { DIMS, PDIMS, CDIMS, BY_ID } from "./data.js";
import { contributions, computeScores, dimsOf, TYPE_W, rankPool } from "./score.js";

const SAVE_KEY = "egotest.sessao.v1";

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32; }

export class Session {
  constructor(bank, mode, seed = (Math.random() * 2 ** 31) | 0) {
    this.bank = bank; this.byId = Object.fromEntries(bank.perguntas.map(q => [q.id, q]));
    this.pairOf = {};
    for (const [a, b] of bank.paresConsistencia) { this.pairOf[a] = b; this.pairOf[b] = a; }
    this.mode = mode; this.seed = seed; this.rand = rng(seed);
    this.history = [];        // {id, tipo, raw, contrib, ms, pts}
    this.pending = [];        // pontos "depois" {due, pts}
    this.toastShown = false;
    this.validTarget = mode === 25 ? 1 : Math.min(8, Math.max(1, Math.round(mode / 30)));
    this.nextValidAt = 25 + 3 + Math.floor(this.rand() * 8);
    this.coreOrder = this.orderCore();
    this.current = null;
  }

  // ---------- restrições ----------
  okAfter(q, seq) {
    const n = seq.length, prev = seq.slice(-2).map(id => this.byId[id]);
    if (prev.length === 2 && prev.every(p => p.tipo === q.tipo)) return false;
    const last = prev[prev.length - 1];
    if (last) {
      const dq = dimsOf(q), dl = dimsOf(last);
      if (dq.length === 1 && dl.length === 1 && dq[0] === dl[0]) return false;
    }
    if (q.tipo === "jogo") { const lastGame = seq.map(id => this.byId[id].tipo).lastIndexOf("jogo"); if (lastGame >= 0 && n - lastGame < 6) return false; }
    const par = this.pairOf[q.id];
    if (par) { const ip = seq.lastIndexOf(par); if (ip >= 0 && n - ip < 15) return false; }
    return true;
  }
  orderCore() {
    const core = this.bank.perguntas.filter(q => q.nucleo);
    for (let i = core.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [core[i], core[j]] = [core[j], core[i]]; }
    // começa por uma situação (entrada mais fácil e envolvente)
    core.sort((a, b) => (b.tipo === "situacao") - (a.tipo === "situacao"));
    const first = core.shift(), seq = [first.id];
    while (core.length) {
      let k = core.findIndex(q => this.okAfter(q, seq));
      if (k < 0) k = 0;
      seq.push(core.splice(k, 1)[0].id);
    }
    return seq;
  }

  get asked() { return this.history.map(h => h.id); }
  get done() { return this.history.length >= this.mode; }
  get points() {
    const n = this.history.length;
    return this.history.reduce((s, h) => s + (h.pts || 0), 0) + this.pending.filter(p => p.due <= n).reduce((s, p) => s + p.pts, 0);
  }
  flags() {
    const val = this.history.filter(h => h.tipo === "validade").map(h => h.raw.r);
    // com só 1 item de validade, só conta se for resposta máxima (evita falso alarme no modo 25)
    const validade = val.length >= 2 ? val.reduce((a, b) => a + b, 0) / val.length : val.length === 1 && val[0] === 5 ? 4.5 : null;
    const quick = this.history.filter(h => h.tipo === "escala" || h.tipo === "swipe").map(h => h.ms).sort((a, b) => a - b);
    const med = quick.length >= 6 ? quick[quick.length >> 1] : 9999;
    const esc = this.history.filter(h => h.tipo === "escala" || h.tipo === "validade").map(h => h.raw.r);
    let run = 1, longest = 1, alt = 0, altMax = 0;
    for (let i = 1; i < esc.length; i++) {
      run = esc[i] === esc[i - 1] ? run + 1 : 1; longest = Math.max(longest, run);
      alt = (i >= 2 && esc[i] === esc[i - 2] && esc[i] !== esc[i - 1]) ? alt + 1 : 0; altMax = Math.max(altMax, alt);
    }
    const pressa = med < 1200 || longest >= 8 || altMax >= 8;
    return { validade, bonito: validade != null && validade >= 4, pressa };
  }
  consistency() {
    const raw = {};
    for (const h of this.history) if (this.pairOf[h.id]) raw[h.id] = h.contrib[0]?.v;
    const diffs = this.bank.paresConsistencia.filter(([a, b]) => raw[a] != null && raw[b] != null).map(([a, b]) => Math.abs(raw[a] - raw[b]));
    return diffs.length ? 1 - diffs.reduce((s, x) => s + x, 0) / diffs.length / 10 : null;
  }
  scores() { return computeScores(this.history, this.flags()); }

  // ---------- próxima pergunta ----------
  next() {
    if (this.done) return null;
    const n = this.history.length, seq = this.asked;
    if (n < this.coreOrder.length) return (this.current = this.byId[this.coreOrder[n]]);
    const usedSet = new Set(seq);
    const validLeft = this.bank.perguntas.filter(q => q.tipo === "validade" && !usedSet.has(q.id));
    const validUsed = this.history.filter(h => h.tipo === "validade").length;
    const needValid = Math.max(0, this.validTarget - validUsed);
    const slotsLeft = this.mode - n;
    const wantValid = needValid > 0 && validLeft.length && (n >= this.nextValidAt || slotsLeft <= needValid);
    if (wantValid) {
      const q = validLeft.find(v => this.okAfter(v, seq)) || validLeft[0];
      this.nextValidAt = n + 25 + Math.floor(this.rand() * 11);
      return (this.current = q);
    }
    // adaptativa
    const { u, peso } = computeScores(this.history, {});
    const disc = Object.fromEntries(DIMS.map(d => [d, 0]));
    for (const [f, dims] of [["P", PDIMS], ["C", CDIMS]]) {
      const top = rankPool(u, "bluelock", f).slice(0, 3).map(r => BY_ID[r.id].v);
      for (const d of dims) { const m = (top[0][d] + top[1][d] + top[2][d]) / 3; disc[d] = top.reduce((s, v) => s + (v[d] - m) ** 2, 0) / 3; }
    }
    let best = null, bestV = -1, bestFree = null, bestFreeV = -1;
    for (const q of this.bank.perguntas) {
      if (usedSet.has(q.id) || q.tipo === "validade") continue;
      const val = dimsOf(q).reduce((s, d) => s + (1 / (peso[d] + 1)) * (1 + disc[d] / 4), 0) * TYPE_W[q.tipo]
        + (6 - q.prioridade) * .02 + this.rand() * .01;
      if (val > bestFreeV) { bestFreeV = val; bestFree = q; }
      if (val > bestV && this.okAfter(q, seq)) { bestV = val; best = q; }
    }
    return (this.current = best || bestFree);
  }

  answer(q, raw, ms, pts = 10) {
    const contrib = contributions(q, raw);
    this.history.push({ id: q.id, tipo: q.tipo, raw, contrib, ms, pts });
    if (raw && raw.pendentes) for (const p of raw.pendentes) this.pending.push({ due: this.history.length + p.em, pts: p.pts, from: q.id });
    this.save();
  }
  undo() {
    const h = this.history.pop();
    if (!h) return null;
    this.pending = this.pending.filter(p => p.from !== h.id);
    this.save();
    return { q: this.byId[h.id], raw: h.raw };
  }

  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ mode: this.mode, seed: this.seed, coreOrder: this.coreOrder, history: this.history, pending: this.pending, nextValidAt: this.nextValidAt, iv: this.iv || [], t: Date.now() })); } catch (e) { } }
  static clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
  static loadSaved() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.history && s.history.length ? s : null; } catch (e) { return null; } }
  static restore(bank, s) {
    const ses = new Session(bank, s.mode, s.seed);
    ses.coreOrder = s.coreOrder; ses.history = s.history; ses.pending = s.pending || []; ses.nextValidAt = s.nextValidAt; ses.iv = s.iv || [];
    for (let i = 0; i < ses.history.length; i++) ses.rand(); // avança o gerador
    return ses;
  }
}
