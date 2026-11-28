// Mini-jogos: só a rodada relâmpago e o lance rápido
import { esc, buzz, shuffle } from "./ui-q.js";

export function renderGame(q, el, fin, ctx) {
  if (q.subtipo === "relampago") return relampago(q, el, fin, ctx) || {};
  return {};
}

function startGate(el, label, go) {
  el.innerHTML = `<div class="game"><p class="muted" style="margin:0">O tempo só começa a contar depois que você tocar no botão.</p><button class="btn pri wide" id="go">${label}</button></div>`;
  el.querySelector("#go").onclick = go;
}

// ---------- Relâmpago ----------
function relampago(q, el, fin, ctx) {
  const it = q.config.itens, esc_ = [], tempos = [];
  startGate(el, "Começar rodada relâmpago", () => {
    let i = 0;
    const round = () => {
      const [a, b] = it[i];
      el.innerHTML = `<div class="game"><div class="gbar"><span><b>${i + 1}</b> de ${it.length}</span><span>Primeiro impulso!</span></div><div class="tbarline"><i id="tb"></i></div>
       <div class="flash"><button data-v="${esc(a)}">${esc(a)}</button><button data-v="${esc(b)}">${esc(b)}</button></div></div>`;
      const tb = el.querySelector("#tb"), t0 = performance.now(); let over = false;
      tb.style.transition = "transform 3s linear"; requestAnimationFrame(() => requestAnimationFrame(() => tb.style.transform = "scaleX(0)"));
      const next = (v, t) => { if (over) return; over = true; clearTimeout(to); esc_.push(v); tempos.push(t); buzz(5); i++; if (i >= it.length) fin({ esc: esc_, tempos }, 10); else setTimeout(round, 220); };
      const to = setTimeout(() => next(null, null), 3000);
      el.querySelectorAll("[data-v]").forEach(bn => bn.onclick = () => next(bn.dataset.v, (performance.now() - t0) / 1000));
    };
    round();
  });
}


// ---------- Lance rápido (situação de jogo com tempo) ----------
export function lance(q, el, fin, prev) {
  const T = q.tempo || 8, order = shuffle(q.opcoes.map((o, i) => i));
  el.innerHTML = `<div class="gbar lbar"><span>Você tem <b>${T} s</b></span><span id="lt" class="muted"></span></div><div class="tbarline"><i id="tb"></i></div>
   <div class="opts">${order.map((i, k) => `<button class="opt${prev && prev.i === i ? " was" : ""}" data-i="${i}"><span class="k">${"ABCD"[k]}</span><span>${esc(q.opcoes[i].texto)}</span></button>`).join("")}</div>`;
  const bs = [...el.querySelectorAll(".opt")], tb = el.querySelector("#tb"), lt = el.querySelector("#lt");
  let over = false; const t0 = performance.now();
  tb.style.transition = `transform ${T}s linear`;
  requestAnimationFrame(() => requestAnimationFrame(() => tb.style.transform = "scaleX(0)"));
  const tick = setInterval(() => { const s = Math.max(0, T - (performance.now() - t0) / 1000); lt.textContent = s < 3.05 ? `${Math.ceil(s)}…` : ""; }, 200);
  const end = raw => { if (over) return; over = true; clearTimeout(to); clearInterval(tick); fin(raw); };
  const to = setTimeout(() => { bs.forEach(o => o.classList.add("fall")); lt.textContent = "O tempo acabou"; buzz(20); setTimeout(() => end({ i: null, t: T }), 600); }, T * 1000);
  bs.forEach(b => b.onclick = () => { bs.forEach(o => o.classList.add(o === b ? "pick" : "fall")); end({ i: +b.dataset.i, t: Math.round((performance.now() - t0) / 100) / 10 }); });
  return { key: k => { const n = "ABCD".indexOf(k.toUpperCase()); if (n >= 0 && bs[n]) bs[n].click(); }, stop: () => { over = true; clearTimeout(to); clearInterval(tick); } };
}
