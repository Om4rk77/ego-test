// Mini-jogos comportamentais
import { esc, buzz } from "./ui-q.js";

const wait = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export function renderGame(q, el, fin, ctx) {
  const G = { balao, agora_ou_depois: agora, desafio, campo, penalti, relampago, meu_dia: meuDia }[q.subtipo];
  return G(q, el, fin, ctx) || {};
}

function startGate(el, label, go) {
  el.innerHTML = `<div class="game"><p class="muted" style="margin:0">Quando estiver pronto(a), comece. O tempo só corre depois do toque.</p><button class="btn pri wide" id="go">${label}</button></div>`;
  el.querySelector("#go").onclick = go;
}

// ---------- Balão do risco ----------
function balao(q, el, fin, ctx) {
  const c = q.config, pumps = [], popped = []; let b = 0, n = 0, kept = 0, limit = rnd(c.estouroMin, c.estouroMax), busy = false;
  el.innerHTML = `<div class="game"><div class="gbar"><span id="gi"></span><span>Guardado: <b id="gk">0</b></span></div>
   <div class="gstage"><svg viewBox="0 0 400 300" aria-hidden="true"><defs><radialGradient id="bg1" cx=".35" cy=".3"><stop offset="0" stop-color="#9FE6FF"/><stop offset=".55" stop-color="#2F6BFF"/><stop offset="1" stop-color="#1F2E8F"/></radialGradient></defs>
    <path d="M200 250 C192 270 210 280 200 300" stroke="#9aa6c8" stroke-width="2" fill="none"/>
    <g id="bl" class="balloon"><ellipse cx="200" cy="200" rx="34" ry="42" fill="url(#bg1)"/><path d="M194 240 L206 240 L200 250Z" fill="#1F2E8F"/><ellipse cx="188" cy="184" rx="8" ry="12" fill="#fff" opacity=".35"/></g>
    <text id="bt" x="200" y="40" text-anchor="middle" fill="#fff" font-size="30" font-weight="800" font-family="Big Shoulders Display, sans-serif"></text></svg></div>
   <div class="gbtns"><button class="btn sec" id="keep">Guardar pontos</button><button class="btn pri" id="pump">Encher +1</button></div></div>`;
  const bl = el.querySelector("#bl"), gi = el.querySelector("#gi"), gk = el.querySelector("#gk"), bt = el.querySelector("#bt");
  const info = () => { gi.innerHTML = `Balão <b>${b + 1}</b> de ${c.baloes} · neste balão: <b>${n}</b>`; gk.textContent = kept; };
  const scale = () => { bl.style.transform = `scale(${1 + n * .065})`; bl.classList.toggle("shake", n > 8); setTimeout(() => bl.classList.remove("shake"), 260); };
  const nextBalloon = async (didPop) => {
    busy = true; pumps.push(n); popped.push(didPop);
    if (didPop) { bl.classList.add("boom"); bt.textContent = "ESTOUROU!"; buzz(40); ctx.sound("pop"); }
    else { kept += n; bt.textContent = `+${n} GUARDADOS`; ctx.sound("coin"); }
    info(); await wait(900);
    b++;
    if (b >= c.baloes) return fin({ pumps, popped }, kept);
    n = 0; limit = rnd(c.estouroMin, c.estouroMax); bl.classList.remove("boom"); bt.textContent = ""; scale(); info(); busy = false;
  };
  el.querySelector("#pump").onclick = () => { if (busy) return; n++; buzz(5); scale(); info(); if (n >= limit) nextBalloon(true); };
  el.querySelector("#keep").onclick = () => { if (busy) return; nextBalloon(false); };
  info();
  return { key: k => { if (k === " " || k === "Enter") { el.querySelector("#pump").click(); return true; } if (k.toLowerCase() === "g") el.querySelector("#keep").click(); } };
}

// ---------- Agora ou depois ----------
function agora(q, el, fin, ctx) {
  const rounds = q.config.rodadas; let r = 0, depois = 0, now = 0; const pend = [];
  const draw = () => {
    const [a, d] = rounds[r];
    el.innerHTML = `<div class="game"><div class="gbar"><span>Rodada <b>${r + 1}</b> de ${rounds.length}</span><span>Pontos já: <b>${now}</b></span></div>
     <div class="flash"><button data-c="a"><span>${esc(a)}</span></button><button data-c="d" style="font-size:22px">${esc(d)}</button></div>
     <p class="hint">Os pontos de "depois" caem de verdade no seu placar quando chegar a hora.</p></div>`;
    el.querySelectorAll("[data-c]").forEach(bn => bn.onclick = () => {
      if (bn.dataset.c === "a") { now += parseInt(a, 10) || 50; ctx.sound("coin"); }
      else { depois++; const m = d.match(/(\d+)\D+(\d+)/); if (m) pend.push({ pts: +m[1], em: +m[2] }); }
      buzz(6); r++;
      if (r >= rounds.length) fin({ depois, pendentes: pend }, now); else draw();
    });
  };
  draw();
}

// ---------- Desafio ----------
function desafio(q, el, fin, ctx) {
  const L = q.config.niveis; let first = null, pts = 0;
  const roll = async (i) => {
    const [nome, p, v] = L[i];
    el.innerHTML = `<div class="game"><div class="gstage"><div class="roll" id="ro">…</div></div></div>`;
    const ro = el.querySelector("#ro");
    for (let k = 0; k < 10; k++) { ro.textContent = k % 2 ? "✓" : "✗"; await wait(70 + k * 12); }
    const ok = Math.random() < p;
    ro.className = "roll " + (ok ? "ok" : "no"); ro.textContent = ok ? `Conseguiu! +${v}` : "Não deu";
    if (ok) { pts += v; ctx.sound("coin"); } else buzz(30);
    await wait(900);
    return ok;
  };
  const pickLevel = (title, cb) => {
    el.innerHTML = `<div class="game"><p class="muted" style="margin:0">${title}</p><div class="lvl">${L.map(([n, p, v], i) => `<button data-i="${i}"><b>${n}</b><small>${Math.round(p * 100)}% de chance · ${v} ponto${v > 1 ? "s" : ""}</small></button>`).join("")}</div></div>`;
    el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => cb(+b.dataset.i));
  };
  pickLevel("Escolha um nível. Quanto mais difícil, mais pontos e menos chance.", async i => {
    const ok = await roll(i); first = { nivel: i, ok };
    const S = q.config.segundaRodada;
    el.innerHTML = `<div class="game"><div class="roll ${ok ? "ok" : "no"}" style="height:70px">${ok ? "Você conseguiu." : "Não foi dessa vez."}</div><p class="muted" style="margin:0">E agora?</p>
     <div class="opts">${S.map((s, k) => `<button class="opt" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(s)}</span></button>`).join("")}</div></div>`;
    el.querySelectorAll("[data-k]").forEach(b => b.onclick = async () => {
      const k = +b.dataset.k;
      if (k < 3) { const lvl = k === 0 ? i : k === 1 ? Math.min(3, i + 1) : Math.max(0, i - 1); await roll(lvl); }
      fin({ nivel: first.nivel, ok: first.ok, segunda: k }, pts);
    });
  });
}

// ---------- Campo (jogada) ----------
const POS = {
  gol: [180, 36, "Chutar"], companheiro: [298, 196, "Passar"], driblar: [86, 178, "Driblar"], recuar: [180, 360, "Recuar"],
  lancamento_longo: [300, 86, "Lançar longe"], toque_curto: [84, 268, "Tocar curto"], conduzir: [180, 206, "Conduzir"], segurar: [286, 352, "Segurar"],
};
function pitch(scene) {
  const p = [];
  p.push(`<rect width="360" height="420" fill="#1d7a3e"/>`);
  for (let i = 0; i < 7; i++) p.push(`<rect y="${i * 60}" width="360" height="30" fill="#1a7139"/>`);
  p.push(`<g stroke="rgba(255,255,255,.75)" stroke-width="2" fill="none"><rect x="10" y="10" width="340" height="400"/><rect x="90" y="10" width="180" height="78"/><rect x="140" y="10" width="80" height="28"/><path d="M140 88 A40 40 0 0 0 220 88"/><line x1="10" y1="410" x2="350" y2="410"/></g>`);
  p.push(`<rect x="146" y="2" width="68" height="10" fill="#fff" opacity=".9"/>`);
  const pl = (x, y, c) => `<circle cx="${x}" cy="${y}" r="11" fill="${c}" stroke="#fff" stroke-width="2.5"/>`;
  if (scene === 1) {
    p.push(pl(150, 70, "#FFC83D"), pl(180, 218, "#FF3B5C"), pl(120, 150, "#FF3B5C"), pl(298, 196, "#2F6BFF"), pl(180, 280, "#2F6BFF"));
  } else {
    p.push(pl(180, 30, "#FFC83D"), pl(110, 200, "#FF3B5C"), pl(250, 240, "#FF3B5C"), pl(200, 130, "#FF3B5C"), pl(300, 86, "#2F6BFF"), pl(84, 268, "#2F6BFF"), pl(180, 320, "#2F6BFF"));
  }
  return p.join("");
}
function campo(q, el, fin, ctx) {
  const scene = q.config.alvos.gol ? 1 : 2, me = scene === 1 ? [180, 280] : [180, 320], T = q.config.tempo || 6;
  startGate(el, "Começar jogada", () => {
    el.innerHTML = `<div class="game"><div class="gbar"><span>Toque onde a bola vai</span><svg width="34" height="34" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" stroke="rgba(255,255,255,.15)" stroke-width="4" fill="none"/><circle id="tr" class="tring" cx="18" cy="18" r="15" stroke="#FFC83D" stroke-width="4" fill="none" stroke-dasharray="94.25" stroke-dashoffset="0" transform="rotate(-90 18 18)"/></svg></div>
     <div class="gstage"><svg viewBox="0 0 360 420" role="group" aria-label="Mini campo">${pitch(scene)}
      ${scene === 1 ? `<path d="M170 270 Q120 240 92 190" stroke="#fff" stroke-width="3" stroke-dasharray="6 6" fill="none" opacity=".6"/>` : `<path d="M180 310 L180 220" stroke="#fff" stroke-width="3" stroke-dasharray="6 6" fill="none" opacity=".6"/>`}
      <circle id="ball" cx="${me[0]}" cy="${me[1] - 16}" r="6" fill="#fff" stroke="#111" style="transition:transform .5s cubic-bezier(.22,1,.36,1)"/>
      ${Object.keys(q.config.alvos).map(k => { const [x, y, l] = POS[k]; return `<g class="target" data-k="${k}" tabindex="0" role="button" aria-label="${l}"><circle class="ring" cx="${x}" cy="${y}" r="24"/><rect x="${x - 44}" y="${y + 24}" width="88" height="22" rx="11" fill="rgba(5,8,22,.75)"/><text x="${x}" y="${y + 39}">${l}</text></g>`; }).join("")}
     </svg></div></div>`;
    const t0 = performance.now(), tr = el.querySelector("#tr"), ball = el.querySelector("#ball");
    requestAnimationFrame(() => { tr.style.transition = `stroke-dashoffset ${T}s linear`; tr.style.strokeDashoffset = "94.25"; });
    let over = false;
    const to = setTimeout(() => { if (over) return; over = true; fin({ alvo: null, t: T }, 0); }, T * 1000);
    el.querySelectorAll(".target").forEach(g => {
      const go = () => {
        if (over) return; over = true; clearTimeout(to);
        const k = g.dataset.k, [x, y] = POS[k];
        ball.style.transform = `translate(${x - me[0]}px,${y - (me[1] - 16)}px)`; ctx.sound("kick");
        setTimeout(() => fin({ alvo: k, t: (performance.now() - t0) / 1000 }, 15), 550);
      };
      g.onclick = go; g.onkeydown = e => { if (e.key === "Enter" || e.key === " ") go(); };
    });
  });
}

// ---------- Pênalti ----------
function penalti(q, el, fin, ctx) {
  const Z = [["angulo_superior", 70, 52, "Ângulo"], ["angulo_superior", 290, 52, "Ângulo"], ["canto_baixo", 70, 150, "Canto"], ["canto_baixo", 290, 150, "Canto"], ["meio_cavadinha", 180, 62, "Cavadinha"]];
  const P = { angulo_superior: .7, canto_baixo: .75, meio_cavadinha: .6 };
  el.innerHTML = `<div class="game"><div class="gstage"><svg viewBox="0 0 360 250" aria-label="Gol">
    <rect width="360" height="250" fill="#0d1636"/><rect y="200" width="360" height="50" fill="#1d7a3e"/>
    <g stroke="rgba(255,255,255,.12)">${Array.from({ length: 15 }, (_, i) => `<line x1="${30 + i * 20}" y1="22" x2="${30 + i * 20}" y2="200"/>`).join("")}${Array.from({ length: 9 }, (_, i) => `<line x1="30" y1="${22 + i * 20}" x2="330" y2="${22 + i * 20}"/>`).join("")}</g>
    <path d="M30 200 V22 H330 V200" stroke="#fff" stroke-width="7" fill="none"/>
    <g id="gk" style="transition:transform .45s cubic-bezier(.22,1,.36,1);transform-origin:180px 170px"><circle cx="180" cy="134" r="13" fill="#FFC83D"/><rect x="163" y="148" width="34" height="46" rx="10" fill="#FFC83D"/><rect x="134" y="152" width="92" height="10" rx="5" fill="#FFC83D"/></g>
    <circle id="pb" cx="180" cy="236" r="9" fill="#fff" style="transition:transform .45s cubic-bezier(.22,1,.36,1)"/>
    ${Z.map(([k, x, y, l], i) => `<g class="target" data-i="${i}" tabindex="0" role="button" aria-label="${l}"><circle class="ring" cx="${x}" cy="${y}" r="22"/><text x="${x}" y="${y + 40}">${l}</text></g>`).join("")}
    <text id="msg" x="180" y="112" text-anchor="middle" font-size="44" font-weight="900" fill="#fff" font-family="Big Shoulders Display, sans-serif"></text></svg></div>
    <button class="btn sec wide" id="other">Pedir pra outra pessoa bater</button></div>`;
  let done = false;
  const shoot = async (i) => {
    if (done) return; done = true;
    const [k, x, y] = Z[i], pb = el.querySelector("#pb"), gk = el.querySelector("#gk"), msg = el.querySelector("#msg");
    el.querySelectorAll(".target").forEach(t => t.style.opacity = .15);
    pb.style.transform = `translate(${x - 180}px,${y - 236}px) scale(.7)`; ctx.sound("kick");
    const dir = [-1, 0, 1][rnd(0, 2)]; gk.style.transform = `translateX(${dir * 90}px) rotate(${dir * 35}deg)`;
    await wait(500);
    const goal = Math.random() < P[k];
    msg.textContent = goal ? "GOOOL!" : "DEFENDEU!"; msg.setAttribute("fill", goal ? "#7CFF4F" : "#FF7A96");
    if (goal) ctx.sound("coin"); else buzz(30);
    await wait(900);
    fin({ zona: k }, goal ? 20 : 5);
  };
  el.querySelectorAll(".target").forEach(t => { t.onclick = () => shoot(+t.dataset.i); t.onkeydown = e => { if (e.key === "Enter" || e.key === " ") shoot(+t.dataset.i); }; });
  el.querySelector("#other").onclick = () => { if (done) return; done = true; fin({ zona: "pedir_outro" }, 5); };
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

// ---------- Meu dia ----------
function meuDia(q, el, fin) {
  const B = q.config.blocos, H = q.config.horarios, slots = H.map(() => null); let sel = null;
  const draw = () => {
    el.innerHTML = `<div class="game"><p class="muted" style="margin:0">1) Toque numa atividade. 2) Toque no horário. Toque de novo no horário para esvaziar. Vazio = improviso.</p>
     <div class="blocks">${B.map(b => `<button data-b="${esc(b)}" class="${sel === b ? "on" : ""}">${esc(b)}</button>`).join("")}</div>
     <div class="day">${H.map((h, i) => `<button class="slot ${slots[i] ? "f" : ""}" data-s="${i}"><b>${h}</b><span>${slots[i] ? esc(slots[i]) : '<span class="muted">improviso</span>'}</span></button>`).join("")}</div>
     <button class="btn pri wide" id="ok">Esse é meu sábado</button></div>`;
    el.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { sel = sel === b.dataset.b ? null : b.dataset.b; draw(); });
    el.querySelectorAll("[data-s]").forEach(s => s.onclick = () => { const i = +s.dataset.s; slots[i] = slots[i] && !sel ? null : (sel || null); buzz(4); draw(); });
    el.querySelector("#ok").onclick = () => fin({ slots: slots.slice() }, 10);
  };
  draw();
}
