// Testes salvos: o teste fixo do M4rk (aparece pra todo mundo) e os testes que cada pessoa salva no próprio aparelho.
import { buildResult } from "./score.js";

const KEY = "egotest.salvos.v1";

// Teste do M4rk, montado na ordem que ele escolheu
export const VITRINE = {
  id: "m4rk", nome: "M4rk",
  meta: { mode: 250, prec: 84 },
  u: { P1: 6.3, P2: 5.8, P3: 5.2, P4: 4.9, P5: 5.7, P6: 6.3, C1: 1.7, C2: 6.1, C3: 5, C4: 5.7, C5: 4.5, C6: 5.5 },
  ordem: {
    pos: ["lateral", "ponta"], lado: { lateral: "direito" },
    gen: { tipo: "genio", pct: 60, perto: "b09_ryusei-shidou" },
    arq: ["m5_lavinho"],
    mestreP: ["m5_lavinho"],
    ideal: ["m4_chris-prince", "m3_marc-snuffy"],
    ngP: ["n3_don-lorenzo", "n2_michael-kaiser", "n5_bunny-iglesias"],
    ngCompat: ["n5_bunny-iglesias", "n4_julian-loki", "n3_don-lorenzo"],
    blP: ["b09_ryusei-shidou", "b02_meguru-bachira", "b06_reo-mikage"],
    blC: ["b14_ranze-kurona", "n2_michael-kaiser", "b26_charles-chevalier"],
    blCompat: ["b03_hyoma-chigiri", "b01_yoichi-isagi", "b14_ranze-kurona"],
  },
};

// coloca os ids pedidos na frente, na ordem dada, e acerta as porcentagens pra continuarem em ordem decrescente
function front(list, ids, gapTop = 2.5) {
  const head = ids.map(id => ({ ...(list.find(r => r.id === id) || { id, s: 0 }) }));
  const rest = list.filter(r => !ids.includes(r.id)).map(r => ({ ...r }));
  const out = [...head, ...rest];
  for (let i = head.length - 1; i >= 0; i--) {
    const next = out[i + 1] ? out[i + 1].s : 0, gap = i === 0 ? gapTop : 1;
    if (out[i].s < next + gap) out[i].s = Math.min(99, next + gap + .4);
  }
  return out;
}

export function vitrineResult() {
  const V = VITRINE, o = V.ordem, r = buildResult(V.u, {}, V.meta);
  r.pos = front(r.pos, o.pos, 1.5).map(p => o.lado[p.id] ? { ...p, lado: o.lado[p.id] } : p);
  r.gen = { ...o.gen };
  r.arq = front(r.arq, o.arq);
  r.mestre.P = front(r.mestre.P, o.mestreP);
  r.ideal = front(r.ideal, o.ideal);
  r.newgen.P = front(r.newgen.P, o.ngP);
  r.newgen.compat = front(r.newgen.compat, o.ngCompat);
  r.bluelock.P = front(r.bluelock.P, o.blP);
  r.bluelock.C = front(r.bluelock.C, o.blC);
  r.bluelock.compat = front(r.bluelock.compat, o.blCompat);
  r.vitrine = V.id;
  return r;
}

export function listSaved() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
export function saveTest(nome, res, meta) {
  const l = listSaved(); const item = { id: "s" + Date.now().toString(36), nome, t: Date.now(), res, meta };
  l.unshift(item); try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 30))); return item; } catch (e) { return null; }
}
export function removeSaved(id) { try { localStorage.setItem(KEY, JSON.stringify(listSaved().filter(x => x.id !== id))); } catch (e) { } }
