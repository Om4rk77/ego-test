import { aplicarAjustes } from "./ajustes.js";
// Motor de pontuação: funções puras (seção 5 do prompt)
import { DIMS, PDIMS, CDIMS, CHARACTERS, BY_ID, POOLS, DUOS, TEACH, POSICOES, GENIO, ARQ_IDS } from "./data.js";

export const TYPE_W = { escala: .8, swipe: .6, slider: 1, escolha: 1.2, situacao: 1, lance: 1.1, ranking: 1, fichas: 1, jogo: 1, validade: 0 };
const cl = (x, a = 0, b = 10) => Math.max(a, Math.min(b, x));
const lerp = (x, x0, x1, y0, y1) => y0 + (cl(x, Math.min(x0, x1), Math.max(x0, x1)) - x0) / (x1 - x0) * (y1 - y0);
const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);

export function dimsOf(it) {
  switch (it.tipo) {
    case "escala": case "swipe": case "slider": return [it.dim];
    case "escolha": return [...new Set([it.a.dim, it.b.dim])];
    case "situacao": case "fichas": case "lance": return [...new Set(it.opcoes.flatMap(o => Object.keys(o.efeitos)))];
    case "ranking": return [...new Set(it.itens.flatMap(o => Object.keys(o.efeitos)))];
    case "jogo": {
      const c = it.config;
      if (it.subtipo === "campo") return [...new Set([...Object.values(c.alvos).flatMap(Object.keys), "C2"])];
      if (it.subtipo === "penalti") return [...new Set(Object.values(c.zonas).flatMap(Object.keys))];
      if (it.subtipo === "relampago") return [...new Set([...Object.values(c.efeitosItens).flatMap(Object.keys), "C2"])];
      return [];
    }
  }
  return [];
}

const fx = (efeitos, w) => Object.entries(efeitos).map(([d, v]) => ({ d, v, w }));

/** Converte a resposta crua de um item em contribuições {d, v, w}. */
export function contributions(it, a) {
  const W = TYPE_W[it.tipo];
  switch (it.tipo) {
    case "validade": return [];
    case "escala": { const v = (a.r - 1) * 2.5; return [{ d: it.dim, v: it.sinal > 0 ? v : 10 - v, w: W }]; }
    case "swipe": { const v = { sim: 9, as_vezes: 5, nao: 1 }[a.v]; return [{ d: it.dim, v: it.sinal > 0 ? v : 10 - v, w: W }]; }
    case "slider": return [{ d: it.dim, v: cl(a.p / 10), w: W }];
    case "escolha": {
      const X = it[a.lado], O = it[a.lado === "a" ? "b" : "a"];
      if (a.forte) return [{ d: X.dim, v: X.alvo, w: 1.2 }, { d: O.dim, v: 10 - O.alvo, w: .3 }];
      return [{ d: X.dim, v: X.alvo, w: .7 }];
    }
    case "situacao": return fx(it.opcoes[a.i].efeitos, 1);
    case "lance": {
      if (a.i == null) return [{ d: "C2", v: 2, w: .6 }, { d: "C6", v: 3, w: .6 }];
      const out = fx(it.opcoes[a.i].efeitos, 1);
      if (a.t < 2.5) out.push({ d: "C2", v: 8, w: .4 }); else if (a.t > 6) out.push({ d: "C2", v: 3, w: .4 });
      return out;
    }
    case "ranking": {
      const out = [];
      a.ordem.forEach((idx, pos) => {
        for (const [d, v] of Object.entries(it.itens[idx].efeitos)) {
          if (pos === 0) out.push({ d, v, w: 1 });
          else if (pos === 1) out.push({ d, v, w: .5 });
          else if (pos === 2) out.push({ d, v: 10 - v, w: .25 });
          else out.push({ d, v: 10 - v, w: .5 });
        }
      });
      return out;
    }
    case "fichas": return it.opcoes.flatMap((o, i) => a.f[i] ? fx(o.efeitos, 1.5 * a.f[i] / 10) : []);
    case "jogo": return gameContrib(it, a);
  }
  return [];
}

function gameContrib(it, a) {
  const out = [];
  switch (it.subtipo) {
    case "balao": {
      const kept = a.pumps.filter((_, i) => !a.popped[i]);
      const base = kept.length ? avg(kept) : avg(a.pumps);
      out.push({ d: "C6", v: lerp(base, 3, 20, 1, 10), w: 1.5 });
      for (let i = 0; i < a.pumps.length - 1; i++) {
        if (a.popped[i] && a.pumps[i + 1] > a.pumps[i]) { out.push({ d: "C6", v: 10, w: .25 }, { d: "C5", v: 7, w: .4 }); break; }
      }
      break;
    }
    case "agora_ou_depois": out.push({ d: "P3", v: lerp(a.depois, 0, 3, 9, 1), w: 1 }, { d: "P5", v: lerp(a.depois, 0, 3, 7, 2), w: 1 }); break;
    case "desafio": {
      out.push({ d: "C6", v: [1, 4, 7, 10][a.nivel], w: 1.2 });
      if (!a.ok) {
        if (a.segunda === 0 || a.segunda === 1) out.push({ d: "C5", v: 9, w: .8 });
        else if (a.segunda === 2) out.push({ d: "C5", v: 4, w: .8 });
        else out.push({ d: "C5", v: 2, w: .8 });
      } else if (a.segunda === 1) out.push({ d: "C6", v: 9, w: .5 });
      break;
    }
    case "campo": {
      if (!a.alvo) { out.push({ d: "C2", v: 1, w: .8 }, { d: "C6", v: 2, w: .8 }); break; }
      out.push(...fx(it.config.alvos[a.alvo], 1.2));
      if (a.t < 1.5) out.push({ d: "C2", v: 9, w: .4 }); else if (a.t > 4) out.push({ d: "C2", v: 2, w: .4 });
      break;
    }
    case "penalti": out.push(...fx(it.config.zonas[a.zona], 1)); break;
    case "relampago": {
      const ef = it.config.efeitosItens;
      a.esc.forEach(l => { if (l && ef[l]) out.push(...fx(ef[l], .5)); });
      const ts = a.tempos.filter(t => t != null);
      if (ts.length) out.push({ d: "C2", v: lerp(avg(ts), 1, 2, 9, 3), w: .6 });
      break;
    }
    case "meu_dia": {
      const s = a.slots, vaz = s.filter(x => !x).length;
      out.push({ d: "P3", v: lerp(vaz, 0, 3, 1, 9), w: .8 });
      if (s.filter(x => x === "Amigos" || x === "Rolê novo").length >= 2) out.push({ d: "P1", v: 8, w: .6 });
      if (s.filter(x => x === "Projeto meu").length >= 2) out.push({ d: "P4", v: 2, w: .5 });
      if (s.includes("Rolê novo")) out.push({ d: "C6", v: 7, w: .4 });
      break;
    }
  }
  return out;
}

/** Pontuação final: média ponderada com redutores (5.1). */
export function computeScores(history, flags = {}) {
  const acc = Object.fromEntries(DIMS.map(d => [d, [0, 0]]));
  for (const h of history) {
    let m = 1;
    if (flags.bonito) { if (["escala", "swipe", "slider"].includes(h.tipo)) m *= .6; if (["escolha", "jogo"].includes(h.tipo)) m *= 1.3; }
    if (flags.pressa && ["escala", "swipe"].includes(h.tipo)) m *= .7;
    for (const c of h.contrib) { acc[c.d][0] += c.w * m; acc[c.d][1] += c.w * m * c.v; }
  }
  const K = 1, u = {}, conf = {}, peso = {};
  for (const d of DIMS) {
    const [sw, s] = acc[d];
    u[d] = (s + K * 5) / (sw + K);
    conf[d] = sw / (sw + 4);
    peso[d] = sw;
  }
  return { u, conf, peso };
}

// ---------- similaridade (padronizada) ----------
// As respostas de uma pessoa nunca ficam tão extremas quanto os perfis dos personagens (médias puxam pro meio).
// Por isso comparamos em escala padronizada: a pessoa contra a população de quem faz o teste (USER),
// o personagem contra o próprio grupo. Assim personagens extremos (Bachira, Shidou, Hugo…) também são alcançáveis.
import { USER, OFFSET } from "./calib.js";
const statCache = {};
export function poolStats(poolKey) {
  if (!statCache[poolKey]) {
    const ids = POOLS[poolKey], m = {}, s = {};
    for (const d of DIMS) { const xs = ids.map(id => BY_ID[id].v[d]); m[d] = avg(xs); s[d] = Math.max(1, Math.sqrt(avg(xs.map(x => (x - m[d]) ** 2)))); }
    statCache[poolKey] = { m, s };
  }
  return statCache[poolKey];
}
export function mu(poolKey, dims) { const { m } = poolStats(poolKey); return Object.fromEntries(dims.map(d => [d, m[d]])); }
export function similarity(u, v, dims, poolKey = "bluelock") {
  const st = poolStats(poolKey);
  const a = dims.map(k => (u[k] - USER.m[k]) / USER.s[k]), b = dims.map(k => (v[k] - st.m[k]) / st.s[k]);
  const dot = a.reduce((s, x, i) => s + x * b[i], 0), na = Math.hypot(...a), nb = Math.hypot(...b);
  const pattern = (na && nb) ? (dot / (na * nb) + 1) / 2 : .5;
  const d = Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / dims.length);
  return 100 * (.65 * pattern + .35 * Math.max(0, 1 - d / 3));
}
export function rankPool(u, poolKey, filtro) {
  const dims = filtro === "P" ? PDIMS : filtro === "C" ? CDIMS : DIMS, off = (OFFSET[poolKey + filtro] || {});
  return POOLS[poolKey].map(id => ({ id, s: Math.max(0, Math.min(99, similarity(u, BY_ID[id].v, dims, poolKey) + (off[id] || 0))) })).sort((x, y) => y.s - x.s);
}

export function compat(u, c, topSimilarId) {
  const sim = k => 1 - Math.abs(u[k] - c.v[k]) / 10;
  const comp = k => 1 - Math.abs((u[k] + c.v[k]) - 10) / 10;
  const energy = 1 - Math.abs(u.P5 - c.v.P5) / 10;
  let s = .45 * avg(["P2", "P6", "C4", "C5"].map(sim)) + .35 * avg(["C1", "C3", "P1"].map(comp)) + .2 * energy;
  if ((DUOS[topSimilarId] || []).includes(c.id)) s += .06;
  return Math.min(1, s) * 100;
}
export function rankCompat(u, poolKey, excludeId, topSimilarId) {
  return POOLS[poolKey].filter(id => id !== excludeId).map(id => ({ id, s: compat(u, BY_ID[id], topSimilarId) })).sort((a, b) => b.s - a.s);
}

export function idealMaster(u) {
  const g = d => Math.max(0, 1 - Math.abs(d - 4) / 6);
  return POOLS.mestre.map(id => {
    const t = TEACH[id];
    const growth = avg(Object.entries(t).map(([k, v]) => g(Math.abs(u[k] - v))));
    const alvo = Object.entries(t).sort((a, b) => Math.abs(u[b[0]] - b[1]) - Math.abs(u[a[0]] - a[1]))[0];
    const off = (OFFSET.ideal || {})[id] || 0;
    return { id, s: Math.max(0, Math.min(99, 100 * (.6 * growth + .4 * similarity(u, BY_ID[id].v, DIMS, "mestre") / 100) + off)), alvo: alvo[0], alvoV: alvo[1] };
  }).sort((a, b) => b.s - a.s);
}

/** Selo de precisão (5.1). */
export function precision(conf, consistencia, validade) {
  const fv = validade == null || validade < 3.5 ? 1 : validade <= 4 ? .8 : .6;
  const c = consistencia == null ? .85 : consistencia;
  return Math.min(97, Math.round(100 * (.55 * avg(DIMS.map(d => conf[d])) + .25 * c + .2 * fv)));
}

/** Tudo o que a tela de resultado precisa. */
// posição em campo: distância entre o perfil (padronizado) e o alvo de cada posição
export function positions(u) {
  const off = OFFSET.pos || {};
  return POSICOES.map(p => {
    const ks = Object.keys(p.alvo);
    const d = Math.sqrt(ks.reduce((s, k) => s + (((u[k] - USER.m[k]) / USER.s[k]) - (p.alvo[k] - 5) / 2.2) ** 2, 0) / ks.length);
    return { id: p.id, s: Math.max(5, Math.min(98, 100 - 22 * d + (off[p.id] || 0))) };
  }).sort((a, b) => b.s - a.s);
}
// arquétipo: qualquer personagem pode ser o dominante ou o ausente
const catOf = id => BY_ID[id].cat;
export function rankArq(u) {
  const off = OFFSET.arq || {};
  return ARQ_IDS.map(id => ({ id, s: Math.max(0, Math.min(99, similarity(u, BY_ID[id].v, DIMS, catOf(id)) + (off[id] || 0))) })).sort((a, b) => b.s - a.s);
}
// Gênio x Aprendiz talentoso: compara com todos os jogadores classificados nos dois grupos
export function genio(u) {
  const off = OFFSET.genIds || {};
  const lista = t => GENIO[t].ids.map(id => ({ id, s: Math.max(0, Math.min(99, similarity(u, BY_ID[id].v, DIMS, catOf(id)) + (off[id] || 0))) })).sort((a, b) => b.s - a.s);
  const G = lista("genio"), Ap = lista("aprendiz");
  const w = l => l.slice(0, 5).reduce((t, r) => t + Math.exp(r.s / 7), 0) / 5;
  const logit = Math.log(w(G) / w(Ap)) + (OFFSET.gen || 0);
  const pct = Math.round(100 / (1 + Math.exp(-logit * 1.3)));
  const tipo = pct >= 50 ? "genio" : "aprendiz";
  return { tipo, pct, perto: (tipo === "genio" ? G : Ap)[0].id, top: { genio: G.slice(0, 3), aprendiz: Ap.slice(0, 3) } };
}
export function buildResult(u, conf, meta = {}) {
  const out = { u, conf, meta };
  out.pos = positions(u);
  out.gen = genio(u);
  out.arq = rankArq(u);
  out.ideal = idealMaster(u);
  for (const pool of ["mestre", "newgen", "bluelock"]) {
    out[pool] = { P: rankPool(u, pool, "P"), C: rankPool(u, pool, "C") };
    if (pool !== "mestre") out[pool].compat = rankCompat(u, pool, out[pool].P[0].id, out[pool].P[0].id);
  }
  aplicarAjustes(out, meta);
  return out;
}

export { CHARACTERS };
