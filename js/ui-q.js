// Componentes de pergunta (um por tipo)
import { renderGame, lance } from "./ui-games.js";

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const buzz = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export const LABEL = { escala: "Concorda?", validade: "Concorda?", swipe: "Rapidinha", slider: "Onde você fica?", escolha: "Qual é mais você?", situacao: "Situação", ranking: "Ordene", fichas: "Distribua", jogo: "Relâmpago", lance: "Lance rápido" };

/** Desenha a pergunta em `el`. done(raw, pts) quando a pessoa responde. Retorna {key(k)} para atalhos. */
export function renderQuestion(q, el, done, ctx) {
  let locked = false;
  const fin = (raw, pts) => { if (locked) return; locked = true; buzz(); ctx.sound("tap"); done(raw, pts); };
  const p = ctx.prev || null; // resposta anterior, quando a pessoa voltou
  switch (q.tipo) {
    case "escala": case "validade": return likert(el, fin, p);
    case "swipe": return swipe(q, el, fin, p);
    case "slider": return slider(q, el, fin, p);
    case "escolha": return escolha(q, el, fin, p);
    case "situacao": return situacao(q, el, fin, p);
    case "lance": return lance(q, el, fin, p);
    case "ranking": return ranking(q, el, fin, p);
    case "fichas": return fichas(q, el, fin, p);
    case "jogo": return renderGame(q, el, fin, ctx);
  }
}

function likert(el, fin, p) {
  const L = ["Nada a ver comigo", "Pouco a ver", "Mais ou menos", "Tem a ver", "Sou eu total"];
  el.innerHTML = `<div class="likert" role="radiogroup" aria-label="Quanto essa frase é você">${L.map((l, i) => `<button role="radio" aria-checked="false" aria-label="${l}" data-r="${i + 1}"${p && p.r === i + 1 ? ' class="was"' : ""}></button>`).join("")}</div>
   <div class="lk-l"><span>Nada a ver comigo</span><span>Sou eu total</span></div>`;
  el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { b.classList.add("on"); b.setAttribute("aria-checked", "true"); fin({ r: +b.dataset.r }); });
  return { key: k => { const b = el.querySelector(`[data-r="${k}"]`); b && b.click(); } };
}

function swipe(q, el, fin, p) {
  el.innerHTML = `<div class="swipe"><div class="scard back2"></div><div class="scard back1"></div>
   <div class="scard" id="sc" tabindex="0" aria-label="${esc(q.texto)}"><span class="tag n">NÃO</span><span class="tag y">SOU EU</span><span class="tag m">ÀS VEZES</span><span>${esc(q.texto)}</span></div></div>
   <div class="swbtns">${[["n", "nao", "← Não sou eu"], ["m", "as_vezes", "Às vezes"], ["y", "sim", "Sou eu →"]].map(([c, v, l]) => `<button class="${c}${p && p.v === v ? " was" : ""}" data-v="${v}">${l}</button>`).join("")}</div>
   <p class="hint">Arraste a carta: → sou eu · ← não sou eu · ↑ às vezes</p>`;
  const c = el.querySelector("#sc"), tn = c.querySelector(".n"), ty = c.querySelector(".y"), tm = c.querySelector(".m");
  const fly = (v) => {
    const x = v === "sim" ? 600 : v === "nao" ? -600 : 0, y = v === "as_vezes" ? -500 : 40;
    c.style.transition = "transform .45s cubic-bezier(.22,1,.36,1),opacity .45s";
    c.style.transform = `translate(${x}px,${y}px) rotate(${x / 20}deg)`; c.style.opacity = 0;
    fin({ v });
  };
  let sx = 0, sy = 0, dx = 0, dy = 0, drag = false;
  c.addEventListener("pointerdown", e => { drag = true; sx = e.clientX; sy = e.clientY; c.setPointerCapture(e.pointerId); c.style.transition = "none"; });
  c.addEventListener("pointermove", e => {
    if (!drag) return; dx = e.clientX - sx; dy = e.clientY - sy;
    c.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 18}deg)`;
    ty.style.opacity = Math.max(0, dx / 90); tn.style.opacity = Math.max(0, -dx / 90); tm.style.opacity = Math.max(0, -dy / 90 - Math.abs(dx) / 120);
  });
  const up = () => {
    if (!drag) return; drag = false;
    if (dx > 90) fly("sim"); else if (dx < -90) fly("nao"); else if (dy < -80) fly("as_vezes");
    else { c.style.transition = "transform .4s cubic-bezier(.34,1.56,.64,1)"; c.style.transform = ""; ty.style.opacity = tn.style.opacity = tm.style.opacity = 0; }
    dx = dy = 0;
  };
  c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
  el.querySelectorAll("[data-v]").forEach(b => b.onclick = () => fly(b.dataset.v));
  return { key: k => { if (k === "ArrowRight") fly("sim"); else if (k === "ArrowUp") fly("as_vezes"); else if (k === "ArrowLeft" || k === "ArrowDown") fly("nao"); else return false; return true; } };
}

function faceSVG(p) {
  const t = p / 100, mouth = 6 + t * 22, open = t > .6 ? (t - .6) * 30 : 0, eyeY = 46 - t * 2, lean = (t - .5) * 10;
  const hue = 220 - t * 30;
  return `<svg class="face" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="fg" cx=".35" cy=".3"><stop offset="0" stop-color="hsl(${hue} 100% 75%)"/><stop offset="1" stop-color="hsl(${hue} 90% 50%)"/></radialGradient></defs>
   <g transform="rotate(${lean} 60 60)"><circle cx="60" cy="60" r="50" fill="url(#fg)"/>
   <ellipse cx="${44 + lean / 2}" cy="${eyeY}" rx="6" ry="${4 + t * 4}" fill="#0A0F2C"/><ellipse cx="${76 + lean / 2}" cy="${eyeY}" rx="6" ry="${4 + t * 4}" fill="#0A0F2C"/>
   <path d="M${60 - mouth / 2 - 8} 74 Q60 ${74 + 6 + t * 10 + open} ${60 + mouth / 2 + 8} 74" stroke="#0A0F2C" stroke-width="5" fill="${open ? "#0A0F2C" : "none"}" stroke-linecap="round"/></g></svg>`;
}
function slider(q, el, fin, p) {
  const v0 = p && p.p != null ? p.p : 50;
  el.innerHTML = `<div id="fw">${faceSVG(v0)}</div><div class="range"><input type="range" min="0" max="100" value="${v0}" aria-label="${esc(q.esquerda)} até ${esc(q.direita)}"></div>
   <div class="rl"><span>${esc(q.esquerda)}</span><span>${esc(q.direita)}</span></div>
   <div style="margin-top:18px"><button class="btn pri wide" id="ok"${p ? "" : " disabled"}>Confirmar</button></div>`;
  const r = el.querySelector("input"), ok = el.querySelector("#ok"), fw = el.querySelector("#fw");
  let last = 5;
  r.oninput = () => { ok.disabled = false; fw.innerHTML = faceSVG(+r.value); const s = Math.round(r.value / 10); if (s !== last) { last = s; buzz(4); } };
  ok.onclick = () => fin({ p: +r.value });
  return { key: k => { if (k === "Enter" && !ok.disabled) ok.click(); } };
}

function escolha(q, el, fin, p) {
  const swap = Math.random() < .5, L = swap ? "b" : "a", R = swap ? "a" : "b";
  el.innerHTML = `<div class="pair"><div id="pl"><b>A</b>${esc(q[L].texto)}</div><div id="pr"><b>B</b>${esc(q[R].texto)}</div></div>
   <div class="seg4" role="radiogroup">${[["L1", "Muito A"], ["L0", "Um pouco A"], ["R0", "Um pouco B"], ["R1", "Muito B"]].map(([x, l]) => `<button data-x="${x}"${p && p.lado === (x[0] === "L" ? L : R) && !!p.forte === (x[1] === "1") ? ' class="was"' : ""}>${l}</button>`).join("")}</div>`;
  const pl = el.querySelector("#pl"), pr = el.querySelector("#pr");
  el.querySelectorAll("[data-x]").forEach(b => {
    const side = b.dataset.x[0];
    b.onmouseenter = () => (side === "L" ? pl : pr).classList.add("hl");
    b.onmouseleave = () => { pl.classList.remove("hl"); pr.classList.remove("hl"); };
    b.onclick = () => { b.classList.add("on"); (side === "L" ? pl : pr).classList.add("hl"); fin({ lado: side === "L" ? L : R, forte: b.dataset.x[1] === "1" }); };
  });
  return { key: k => { const m = { "1": "L1", "2": "L0", "3": "R0", "4": "R1" }[k]; m && el.querySelector(`[data-x="${m}"]`).click(); } };
}

function situacao(q, el, fin, p) {
  const order = shuffle(q.opcoes.map((o, i) => i));
  el.innerHTML = `<div class="opts">${order.map((i, k) => `<button class="opt${p && p.i === i ? " was" : ""}" data-i="${i}"><span class="k">${"ABCD"[k]}</span><span>${esc(q.opcoes[i].texto)}</span></button>`).join("")}</div>`;
  const bs = [...el.querySelectorAll(".opt")];
  bs.forEach(b => b.onclick = () => { bs.forEach(o => o.classList.add(o === b ? "pick" : "fall")); fin({ i: +b.dataset.i }); });
  return { key: k => { const n = "ABCD".indexOf(k.toUpperCase()); if (n >= 0 && bs[n]) bs[n].click(); } };
}

function ranking(q, el, fin, p) {
  let order = p && p.ordem ? p.ordem.slice() : shuffle(q.itens.map((o, i) => i));
  el.innerHTML = `<div class="rank-list" id="rl"></div><p class="hint" style="margin-top:-4px">Arraste ou use as setas. O de cima é o mais importante.</p><button class="btn pri wide" id="ok">Confirmar ordem</button>`;
  const rl = el.querySelector("#rl");
  const up = `<svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 12l5-5 5 5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
  const dn = `<svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 8l5 5 5-5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
  const draw = () => {
    rl.innerHTML = order.map((i, p) => `<div class="rrow" data-p="${p}"><span class="pos">${p + 1}</span><span class="hd" aria-hidden="true">⋮⋮</span><span class="t">${esc(q.itens[i].texto)}</span>
     <button class="mv" data-u="${p}" aria-label="Subir">${up}</button><button class="mv" data-d="${p}" aria-label="Descer">${dn}</button></div>`).join("");
    rl.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { const p = +b.dataset.u; if (p > 0) { [order[p - 1], order[p]] = [order[p], order[p - 1]]; buzz(4); draw(); } });
    rl.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { const p = +b.dataset.d; if (p < order.length - 1) { [order[p + 1], order[p]] = [order[p], order[p + 1]]; buzz(4); draw(); } });
    rl.querySelectorAll(".rrow").forEach(row => {
      row.addEventListener("pointerdown", e => {
        if (e.target.closest(".mv")) return;
        const p0 = +row.dataset.p, h = row.offsetHeight + 8, y0 = e.clientY; let cur = p0;
        row.setPointerCapture(e.pointerId); row.classList.add("drag");
        const mv = ev => {
          const dy = ev.clientY - y0; row.style.transform = `translateY(${dy}px) scale(1.02)`;
          cur = Math.max(0, Math.min(order.length - 1, p0 + Math.round(dy / h)));
          rl.querySelectorAll(".rrow").forEach(o => { if (o === row) return; const op = +o.dataset.p; let sh = 0; if (p0 < cur && op > p0 && op <= cur) sh = -h; if (p0 > cur && op < p0 && op >= cur) sh = h; o.style.transform = sh ? `translateY(${sh}px)` : ""; });
        };
        const end = () => { row.removeEventListener("pointermove", mv); row.removeEventListener("pointerup", end); row.removeEventListener("pointercancel", end); const it = order.splice(p0, 1)[0]; order.splice(cur, 0, it); if (cur !== p0) buzz(4); draw(); };
        row.addEventListener("pointermove", mv); row.addEventListener("pointerup", end); row.addEventListener("pointercancel", end);
      });
    });
  };
  draw();
  el.querySelector("#ok").onclick = () => fin({ ordem: order.slice() });
  return { key: k => { if (k === "Enter") el.querySelector("#ok").click(); } };
}

function fichas(q, el, fin, p) {
  const order = shuffle(q.opcoes.map((o, i) => i)), f = p && p.f ? p.f.slice() : [0, 0, 0, 0], T = q.total || 10;
  el.innerHTML = `<div class="chips-bank" id="bank" aria-live="polite"></div><div id="rows"></div><button class="btn pri wide" id="ok" disabled>Confirmar</button>`;
  const bank = el.querySelector("#bank"), rows = el.querySelector("#rows"), ok = el.querySelector("#ok");
  const draw = () => {
    const left = T - f.reduce((a, b) => a + b, 0);
    bank.innerHTML = left ? Array.from({ length: left }, () => `<i class="coin"></i>`).join("") + `<span class="muted" style="font-size:13px;margin-left:6px">${left} ficha${left > 1 ? "s" : ""} pra distribuir</span>` : `<span class="chip gold">Tudo distribuído</span>`;
    rows.innerHTML = order.map(i => `<div class="frow"><div><b>${esc(q.opcoes[i].texto)}</b><div class="coins">${Array.from({ length: f[i] }, () => `<i class="coin"></i>`).join("")}</div></div>
      <div class="stepper"><button data-m="${i}" aria-label="Tirar ficha de ${esc(q.opcoes[i].texto)}">−</button><b>${f[i]}</b><button data-p="${i}" aria-label="Pôr ficha em ${esc(q.opcoes[i].texto)}">+</button></div></div>`).join("");
    rows.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { if (f.reduce((a, c) => a + c, 0) < T) { f[+b.dataset.p]++; buzz(4); draw(); } });
    rows.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { if (f[+b.dataset.m] > 0) { f[+b.dataset.m]--; draw(); } });
    ok.disabled = left !== 0;
  };
  draw();
  ok.onclick = () => fin({ f: f.slice() });
  return { key: k => { if (k === "Enter" && !ok.disabled) ok.click(); } };
}
