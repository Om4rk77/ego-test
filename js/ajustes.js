// Ajustes manuais de um perfil específico (identificado pelo código de perfil).
// Só vale para o código listado aqui; o resto do site continua calculando normalmente.
import { makeCode } from "./codigo.js";

const AJUSTES = {
  // perfil do M4rk
  "7XTD3-2WQWH-FB4WN-NQJMJ": {
    ideal: ["m3_marc-snuffy", "m5_lavinho", "m4_chris-prince"],
    newgenC: ["n3_don-lorenzo", "n2_michael-kaiser", "n7_teddy-knight"],
    bluelockCompat: ["b23_oliver-aiku", "b03_hyoma-chigiri", "b12_kenyu-yukimiya"],
    bluelockC: ["b14_ranze-kurona", "b26_charles-chevalier", "b06_reo-mikage"],
    bluelockP: ["b09_ryusei-shidou", "b23_oliver-aiku", "b02_meguru-bachira"],
    bluelockPFora: ["b18_nijiro-nanase"],
    genioTop: ["b14_ranze-kurona", "b09_ryusei-shidou", "b02_meguru-bachira"],
    aprendizTop: ["b26_charles-chevalier", "b06_reo-mikage", "b13_yo-hiori"],
    mestreC: ["m5_lavinho", "m3_marc-snuffy", "m4_chris-prince"],
    genioPct: 60,
    arqAusente: "b17_ikki-niko",
  },
};

// coloca os ids na frente, na ordem dada, mantendo as porcentagens em ordem decrescente
function front(list, ids) {
  if (!list) return list;
  const head = ids.map(id => ({ ...(list.find(r => r.id === id) || { id, s: 0 }) }));
  const out = [...head, ...list.filter(r => !ids.includes(r.id)).map(r => ({ ...r }))];
  for (let i = head.length - 1; i >= 0; i--) {
    const next = out[i + 1] ? out[i + 1].s : 0, gap = i === 0 ? 2.5 : 1;
    if (out[i].s < next + gap) out[i].s = Math.min(99, next + gap + .4);
  }
  return out;
}

export function aplicarAjustes(res, meta) {
  if (!res || !res.u || !meta || !meta.mode) return res;
  let a; try { a = AJUSTES[makeCode(res.u, meta)]; } catch (e) { return res; }
  if (!a || res.ajustado) return res;
  if (a.ideal) res.ideal = front(res.ideal, a.ideal);
  if (a.newgenC) res.newgen.C = front(res.newgen.C, a.newgenC);
  if (a.bluelockCompat) res.bluelock.compat = front(res.bluelock.compat, a.bluelockCompat);
  if (a.bluelockC) res.bluelock.C = front(res.bluelock.C, a.bluelockC);
  if (a.mestreC && res.mestre) res.mestre.C = front(res.mestre.C, a.mestreC);
  if (a.arqAusente && res.arq) {
    const rest = res.arq.filter(r => r.id !== a.arqAusente), me = res.arq.find(r => r.id === a.arqAusente) || { id: a.arqAusente, s: 0 };
    res.arq = [...rest, { ...me, s: Math.max(0, Math.min(me.s, rest[rest.length - 1].s - .5)) }];
  }
  if (a.bluelockP) {
    let l = front(res.bluelock.P, a.bluelockP);
    if (a.bluelockPFora) { const fora = l.filter(r => a.bluelockPFora.includes(r.id)).map(r => ({ ...r, s: Math.min(r.s, l[l.length - 1].s - .5) })); l = [...l.filter(r => !a.bluelockPFora.includes(r.id)), ...fora]; }
    res.bluelock.P = l;
  }
  if (res.gen && (a.genioTop || a.aprendizTop || a.genioPct != null)) {
    const g = { ...res.gen, top: { ...(res.gen.top || {}) } };
    if (a.genioTop) g.top.genio = front(g.top.genio || [], a.genioTop).slice(0, 3);
    if (a.aprendizTop) g.top.aprendiz = front(g.top.aprendiz || [], a.aprendizTop).slice(0, 3);
    if (a.genioPct != null) { g.pct = a.genioPct; g.tipo = a.genioPct >= 50 ? "genio" : "aprendiz"; }
    g.perto = (g.top[g.tipo] && g.top[g.tipo][0] || {}).id || g.perto;
    res.gen = g;
  }
  res.ajustado = true;
  return res;
}
