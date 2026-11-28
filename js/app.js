// EGO TEST — telas, resultado, galeria e compartilhamento
import { VITRINE, vitrineResult, listSaved, saveTest, removeSaved } from "./salvos.js";
import { CHARACTERS, BY_ID, DIM, DIMS, PDIMS, CDIMS, MESTRE, MODES, FRASES_INTERVALO, TEACH, POOLS, POSICOES, GENIO } from "./data.js";
import { buildResult, precision, similarity, mu } from "./score.js";
import { Session } from "./engine.js";
import { renderQuestion, LABEL, esc, buzz } from "./ui-q.js";

const app = document.getElementById("app"), layer = document.getElementById("layer"), wall = document.getElementById("wall");
const A = id => `assets/avatars/${id}.webp`, C = id => `assets/cards/${id}.webp`;
const LAST_KEY = "egotest.ultimo.v1";
let BANK = null;
const bankP = fetch("perguntas.json").then(r => r.json()).then(b => (BANK = b));
const S = { sound: false, ses: null, res: null, shared: false };
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const fmt = x => Math.round(x);
const ICON = {
  back: `<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pause: `<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>`,
  share: `<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  grid: `<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></g></svg>`,
};

// ---------- som (Web Audio, opcional) ----------
let AC = null;
function sound(kind) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    const P = { tap: [660, .04, "sine"], coin: [988, .12, "triangle"], pop: [120, .18, "sawtooth"], kick: [90, .12, "sine"], whoosh: [300, .1, "sine"], end: [880, .3, "square"] }[kind] || [600, .05, "sine"];
    o.type = P[2]; o.frequency.setValueAtTime(P[0], t);
    if (kind === "coin") o.frequency.setValueAtTime(1318, t + .06);
    if (kind === "whoosh") o.frequency.exponentialRampToValueAtTime(900, t + .1);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(kind === "end" ? .05 : .12, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + P[1]);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + P[1] + .02);
  } catch (e) { }
}
const ctx = { sound };

function setHash(h) { try { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); } catch (e) { try { if (h) location.hash = h; } catch (e2) { } } }

// ---------- camadas: sheet e toast ----------
function sheet(html, { wide = false, onClose } = {}) {
  const scrim = document.createElement("div"), sh = document.createElement("div");
  scrim.className = "scrim"; sh.className = "sheet glass" + (wide ? " wide" : "");
  sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
  sh.innerHTML = `<div class="grab" aria-hidden="true"></div>${html}`;
  layer.append(scrim, sh);
  requestAnimationFrame(() => { scrim.classList.add("on"); sh.classList.add("on"); });
  const close = () => {
    scrim.classList.remove("on"); sh.classList.remove("on");
    setTimeout(() => { scrim.remove(); sh.remove(); }, 450);
    document.removeEventListener("keydown", onKey, true); onClose && onClose();
  };
  const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", onKey, true);
  scrim.onclick = close;
  // arrastar para fechar
  const grab = sh.querySelector(".grab"); let y0 = null;
  grab.addEventListener("pointerdown", e => { y0 = e.clientY; grab.setPointerCapture(e.pointerId); sh.style.transition = "none"; });
  grab.addEventListener("pointermove", e => { if (y0 != null) sh.style.transform = `translate(-50%,${Math.max(0, e.clientY - y0)}px)`; });
  grab.addEventListener("pointerup", e => { sh.style.transition = ""; sh.style.transform = ""; if (y0 != null && e.clientY - y0 > 90) close(); y0 = null; });
  setTimeout(() => (sh.querySelector("button:not(.grab), [href]") || sh).focus({ preventScroll: true }), 60);
  return { el: sh, close };
}
let toastT;
function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast glass"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg; requestAnimationFrame(() => t.classList.add("on"));
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200);
}

// ---------- parede (parallax) ----------
let wallY = 0;
const nudgeWall = (dy) => { wallY = dy; wall.style.transform = `translateY(${wallY}px)`; };
addEventListener("scroll", () => { if (!S.inTest) nudgeWall(-Math.min(30, scrollY * .05)); }, { passive: true });

// ---------- INÍCIO ----------
function home() {
  S.inTest = false; setHash("");
  const saved = Session.loadSaved();
  const last = (() => { try { return JSON.parse(localStorage.getItem(LAST_KEY)); } catch (e) { return null; } })();
  const M = ["b01_yoichi-isagi", "b05_seishiro-nagi", "b02_meguru-bachira", "b08_rin-itoshi", "b09_ryusei-shidou"];
  const pos = [[2, 6, -6], [52, 0, 5], [30, 34, -3], [0, 60, 4], [58, 50, -5]];
  app.innerHTML = `<div class="view">
  <div class="wrap"><section class="hero">
   <div>
    <span class="chip">Teste de personalidade · tema Blue Lock</span>
    <h1 class="brand" style="margin-top:18px">EGO<span>TEST</span></h1>
    <p class="tagline">300 atacantes entraram no Blue Lock. Qual deles tem o seu ego?</p>
    <p class="lead">Você responde situações do dia a dia, algumas decisões rápidas de jogo e umas frases sobre você. No fim aparecem o Mestre que mais combina pra te treinar, seu New Gen, seu personagem do Blue Lock, sua posição em campo e se você é mais gênio ou aprendiz.</p>
    <div class="cta-row"><button class="btn pri" id="start">Começar o teste</button>${last ? `<button class="btn sec" id="last">Ver meu último resultado</button>` : ""}</div>
    ${saved ? `<button class="resume glass" id="resume"><span class="dot">▶</span><span><b>Continuar de onde parou</b><span class="muted">${MODES.find(m => m.n === saved.mode)?.nome || saved.mode} · ${saved.history.length} de ${saved.mode} respondidas</span></span></button>` : ""}
   </div>
   <div class="stage" aria-hidden="true">
    ${M.slice(0, 5).map((id, i) => `<div class="piece" style="left:${pos[i][0]}%;top:${pos[i][1]}%;--r:${pos[i][2]}deg;transform:rotate(${pos[i][2]}deg)"><div class="pz"><img src="${A(id)}" alt="" width="256" height="256"></div></div>`).join("")}
   </div>
  </section>
  ${savedBlock()}
  <section class="how">
   <div class="glass"><b>Mestres</b><span class="muted">O Mestre que mais te faria evoluir e o Mestre que pensa mais parecido com você.</span></div>
   <div class="glass"><b>New Gen</b><span class="muted">O jogador do New Gen World XI com o seu jeito e o que jogaria melhor do seu lado.</span></div>
   <div class="glass"><b>Blue Lock</b><span class="muted">Seu parecido no elenco do Blue Lock, separado por personalidade e por jeito de competir.</span></div>
  </section>
  <section class="rows">
   ${[["Mestres", "mestre"], ["New Gen World XI", "newgen"], ["Blue Lock", "bl"]].map(([t, k]) => {
    const ids = k === "bl" ? POOLS.bluelock : POOLS[k];
    return `<div class="rowh"><h2>${t}</h2><span class="muted">${ids.length} perfis</span></div><div class="strip">${ids.map(id => `<button data-id="${id}"><img src="${A(id)}" alt="" loading="lazy" decoding="async" width="96" height="96">${esc(BY_ID[id].nome)}</button>`).join("")}</div>`;
  }).join("")}
  </section></div>
  <footer class="foot">Projeto de fã, sem fins lucrativos. Blue Lock © Muneyuki Kaneshiro, Yusuke Nomura / Kodansha.</footer></div>`;
  app.querySelector("#start").onclick = modeSheet;
  app.querySelector("#last") && (app.querySelector("#last").onclick = () => showResult(last.res, last.meta));
  app.querySelector("#resume") && (app.querySelector("#resume").onclick = async () => { await bankP; S.ses = Session.restore(BANK, saved); startTest(); });
  app.querySelectorAll(".strip [data-id]").forEach(b => b.onclick = () => detail(b.dataset.id));
  bindSaved();
  scrollTo(0, 0);
}

function modeSheet() {
  let sel = 100;
  const { el, close } = sheet(`<h3>Escolha seu modo</h3><p class="muted" style="margin:0 0 6px">Quanto mais situações, mais fiel o resultado. Dá pra pausar e continuar depois.</p>
   <div class="modes" id="modes">${MODES.map(m => `<button class="mode ${m.n === sel ? "sel" : ""}" data-n="${m.n}" aria-pressed="${m.n === sel}">
     ${m.rec ? `<span class="chip gold" style="align-self:flex-start">Recomendado</span>` : `<span class="chip" style="align-self:flex-start">${m.tempo}</span>`}
     <span class="n">${m.n}</span><span class="nm">${m.nome}</span><small>${m.desc}</small>
     <span class="muted" style="font-size:12px">Precisão</span><span class="precbar"><i style="width:${m.prec * 100}%"></i></span>${m.rec ? `<small>${m.tempo}</small>` : ""}</button>`).join("")}</div>
   <div class="sheet-nav"><button class="btn sec" id="cx">Cancelar</button><button class="btn pri" id="go">Continuar</button></div>`);
  const ms = [...el.querySelectorAll(".mode")];
  ms.forEach(b => b.onclick = () => { sel = +b.dataset.n; ms.forEach(x => { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", x === b); }); buzz(4); });
  el.querySelector(".mode.sel").scrollIntoView({ inline: "center", block: "nearest" });
  el.querySelector("#cx").onclick = close;
  el.querySelector("#go").onclick = () => { close(); setTimeout(() => beforeSheet(sel), 300); };
}

function beforeSheet(n) {
  const m = MODES.find(x => x.n === n);
  const { el, close } = sheet(`<h3>Antes de começar</h3>
   <ul class="list3"><li><span class="dot">1</span><span>Você recebe <b>dois tipos de resultado</b>: Personalidade (quem você é) e Pensamento competitivo (como você joga para vencer).</span></li>
   <li><span class="dot">2</span><span><b>Não existe resposta certa</b> nem personagem "melhor".</span></li>
   <li><span class="dot">3</span><span>Responda como você <b>é</b>, não como gostaria de ser. Em dúvida, toque no <b>?</b> de cada pergunta.</span></li></ul>
   <div class="toggle"><span><b>Sons</b><br><span class="muted" style="font-size:14px">Cliques e efeitos curtinhos</span></span><button class="sw" role="switch" aria-checked="${S.sound}" id="snd" aria-label="Sons"></button></div>
   <button class="btn pri wide" id="go" style="margin-top:8px">Começar ${esc(m.nome)} · ${n} situações</button>`);
  const snd = el.querySelector("#snd");
  snd.onclick = () => { S.sound = !S.sound; snd.setAttribute("aria-checked", S.sound); sound("tap"); };
  el.querySelector("#go").onclick = async () => { close(); await bankP; Session.clearSave(); S.ses = new Session(BANK, n); startTest(); };
}

// ---------- TESTE ----------
let T = {}, TOK = 0;
function odoHTML(n) { const lead = 3 - String(n).length; return String(n).padStart(3, "0").split("").map((d, i) => `<span class="${i < lead ? "z" : ""}" style="transform:translateY(-${d}em)">${"0123456789".split("").map(x => `<i>${x}</i>`).join("")}</span>`).join(""); }
function rankNum() { const s = S.ses; return Math.max(1, 300 - Math.round(s.history.length / s.mode * 299)); }

function startTest() {
  S.inTest = true; S.streak = 0;
  app.innerHTML = `<div class="test view">
   <header class="tbar glass"><button class="ib" id="back" aria-label="Voltar uma pergunta">${ICON.back}</button>
    <div class="rank" aria-live="polite" aria-label="Ranking"><span class="l">Nº</span><span class="odo" id="odo">${odoHTML(rankNum())}</span></div>
    <div class="prog" aria-hidden="true"><i id="pg"></i></div>
    <div class="pts" id="pts" aria-label="Pontos">${ICON.bolt}<b>${S.ses.points}</b></div>
    <button class="ib" id="pause" aria-label="Pausar">${ICON.pause}</button></header>
   <div class="stagep"><section class="qcard glass" id="qc"></section></div></div>`;
  app.querySelector("#back").onclick = back;
  app.querySelector("#pause").onclick = pauseSheet;
  updateBar();
  showQ();
}
function updateBar() {
  const s = S.ses, odo = app.querySelector("#odo"), pg = app.querySelector("#pg"), pts = app.querySelector("#pts b");
  if (!odo) return;
  const n = String(rankNum()).padStart(3, "0");
  const lead = n.length - String(+n).length;
  [...odo.children].forEach((sp, i) => { sp.style.transform = `translateY(-${n[i]}em)`; sp.classList.toggle("z", i < lead); });
  pg.style.width = (s.history.length / s.mode * 100) + "%";
  const p = s.points;
  if (pts && +pts.textContent !== p) { pts.textContent = p; const box = app.querySelector("#pts"); box.classList.remove("pop"); void box.offsetWidth; box.classList.add("pop"); }
}
function showQ(forced, prev) {
  const s = S.ses, q = forced || s.next();
  if (!q) return finish();
  const qc = app.querySelector("#qc");
  const first = s.history.length === 0;
  const title = q.tipo === "escolha" ? "Qual frase é mais você?" : q.texto;
  qc.className = "qcard glass " + (prev !== undefined ? "qslide-back" : "in") + (S.glow ? " streak" : ""); S.glow = false;
  qc.innerHTML = `<div class="qhead"><span class="chip">${LABEL[q.tipo]}</span><button class="help ${first ? "pulse" : ""}" id="help" aria-label="Explicação desta pergunta">?</button></div>
   ${q.tipo === "swipe" ? `<h2 class="qtext sr">${esc(q.texto)}</h2>` : `<h2 class="qtext">${esc(title)}</h2>`}${prev ? `<p class="prevnote">Sua resposta anterior está marcada. Pode manter ou trocar.</p>` : ""}<div id="qb"></div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => qc.classList.remove("in")));
  T = { q, t0: performance.now(), paused: 0, tok: ++TOK };
  T.h = renderQuestion(q, qc.querySelector("#qb"), (raw, pts) => onAnswer(q, raw, pts), { ...ctx, prev: prev || null }) || {};
  qc.querySelector("#help").onclick = () => helpSheet(q);
}
function freezeLance() {
  if (!T.q || T.q.tipo !== "lance" || !T.h || !T.h.stop) return null;
  T.h.stop(); const q = T.q; return () => { if (S.inTest && app.querySelector("#qc") && T.q === q) showQ(q); };
}
function helpSheet(q) {
  const t = performance.now(), replay = freezeLance();
  const sh = sheet(`<h3>Explicando</h3><p style="font-size:18px;line-height:1.5;margin:6px 0 14px">${esc(q.explica)}</p>
   ${q.tipo === "jogo" || q.tipo === "lance" ? `<p class="chip gold" style="margin:0 0 14px">Aqui o tempo conta. Quando você fechar esta explicação, o lance recomeça do zero.</p>` : ""}
   <p class="muted" style="margin:0 0 18px">Não existe resposta certa. Responda como você age de verdade, não como gostaria de agir.</p>
   <button class="btn pri wide" data-x>Entendi</button>`, { onClose: () => { T.paused += performance.now() - t; replay && replay(); } });
  sh.el.querySelector("[data-x]").onclick = sh.close;
}
function onAnswer(q, raw, pts = 10) {
  const s = S.ses, ms = performance.now() - T.t0 - T.paused;
  const before = s.points;
  s.answer(q, raw, ms, pts);
  S.streak++; if (S.streak % 10 === 0) S.glow = true;
  const gained = s.points - before - pts;
  if (gained > 0) setTimeout(() => toast(`+${gained} pontos prometidos chegaram!`), 400);
  if (!s.toastShown && s.history.length >= 8 && s.flags().pressa) { s.toastShown = true; toast("Vai com calma: responda como você é de verdade 🙂"); }
  nudgeWall(-((s.history.length % 12) * 2.5));
  updateBar();
  const delay = q.tipo === "jogo" ? 150 : 320, tok = T.tok;
  setTimeout(() => {
    const qc = app.querySelector("#qc"); if (!qc || T.tok !== tok) return;
    qc.classList.add("out"); sound("whoosh");
    setTimeout(() => {
      if (T.tok !== tok) return;
      const n = s.history.length;
      if (s.done) return finish();
      s.iv = s.iv || [];
      if (n % 25 === 0 && !s.iv.includes(n)) { s.iv.push(n); s.save(); return interval(n / 25); }
      showQ();
    }, 260);
  }, delay);
}
function back() {
  const s = S.ses;
  if (!s.history.length) return confirmExit();
  if (T.h && T.h.stop) T.h.stop();
  T.tok = ++TOK; // cancela qualquer transição pendente
  const { q, raw } = s.undo(); S.streak = 0; updateBar(); sound("tap");
  const qc = app.querySelector("#qc"); qc.classList.add("out");
  const tok = T.tok;
  setTimeout(() => { if (T.tok === tok) showQ(q, q.tipo === "jogo" ? null : raw); }, 220);
}
function confirmExit() {
  const { el, close } = sheet(`<h3>Voltar ao início?</h3><p class="muted">Você ainda não respondeu nada.</p><div class="sheet-nav"><button class="btn sec" id="n">Ficar</button><button class="btn pri" id="y">Ir pro início</button></div>`);
  el.querySelector("#n").onclick = close; el.querySelector("#y").onclick = () => { close(); Session.clearSave(); home(); };
}
function pauseSheet() {
  const s = S.ses, t = performance.now(), replay = freezeLance();
  const { el, close } = sheet(`<h3>Pausado</h3><p class="muted">Você respondeu ${s.history.length} de ${s.mode}. Seu progresso fica salvo neste aparelho e navegador.</p>
   <div style="display:grid;gap:10px;margin-top:14px"><button class="btn pri" id="c">Continuar agora</button><button class="btn sec" id="h">Sair e continuar depois</button>
   <div class="toggle"><span><b>Sons</b></span><button class="sw" role="switch" aria-checked="${S.sound}" id="snd" aria-label="Sons"></button></div></div>`, { onClose: () => { T.paused += performance.now() - t; replay && replay(); } });
  el.querySelector("#c").onclick = close;
  el.querySelector("#h").onclick = () => { close(); home(); };
  const snd = el.querySelector("#snd"); snd.onclick = () => { S.sound = !S.sound; snd.setAttribute("aria-checked", S.sound); };
}
document.addEventListener("keydown", e => {
  if (!S.inTest || document.querySelector(".sheet.on") || !T.h) return;
  if (e.target.closest && e.target.closest("input")) { if (e.key === "Enter" && T.h.key) T.h.key("Enter"); return; }
  if (T.h.key && T.h.key(e.key) === true) { e.preventDefault(); return; }
  if (e.key === "ArrowLeft" || e.key === "Backspace") { e.preventDefault(); back(); }
});

// ---------- INTERVALO ----------
function profileColor(u, i) {
  const d1 = PDIMS[i % 6], d2 = CDIMS[(i * 5) % 6];
  return `hsl(${200 + (u[d1] - 5) * 9 + (u[d2] - 5) * 5} ${70 + u[d2] * 2}% ${48 + (u[d1] - 5) * 3}%)`;
}
function interval(k) {
  const s = S.ses, total = Math.ceil(s.mode / 25), { u } = s.scores();
  sound("end");
  app.innerHTML = `<div class="center view inter"><div>
   <div style="display:grid;grid-template-columns:repeat(${Math.min(5, total)},60px);gap:2px;justify-content:center" aria-hidden="true">
    ${Array.from({ length: total }, (_, i) => `<div style="width:60px;height:60px;clip-path:url(#pz);background:${i < k ? profileColor(u, i) : "rgba(255,255,255,.08)"};transition:background .8s ${i * .08}s"></div>`).join("")}</div>
   <h2>${k}ª Seleção concluída</h2>
   <p class="muted" style="font-size:18px;max-width:34ch;margin:0 auto 22px">${esc(FRASES_INTERVALO[(k - 1) % FRASES_INTERVALO.length])}</p>
   <p class="muted" style="margin:0 0 18px">${s.history.length} de ${s.mode} · seu quebra-cabeça está ganhando forma</p>
   <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn sec" id="p">Pausar e continuar depois</button><button class="btn pri" id="c">Continuar</button></div></div></div>`;
  let gone = false;
  const go = () => { if (gone) return; gone = true; clearTimeout(tm); startTest(); };
  const tm = setTimeout(go, 4500);
  app.querySelector("#c").onclick = go;
  app.querySelector("#p").onclick = () => { gone = true; clearTimeout(tm); home(); };
}

// ---------- CALCULANDO ----------
function finish() {
  const s = S.ses; S.inTest = false;
  const sc = s.scores(), f = s.flags();
  const prec = precision(sc.conf, s.consistency(), f.validade);
  const meta = { mode: s.mode, prec, bonito: f.bonito, pressa: f.pressa };
  const res = buildResult(sc.u, sc.conf, meta);
  Session.clearSave();
  try { localStorage.setItem(LAST_KEY, JSON.stringify({ res, meta, t: Date.now() })); } catch (e) { }
  [res.arq[0].id, res.ideal[0].id, res.mestre.P[0].id, res.newgen.P[0].id, res.bluelock.P[0].id].forEach(id => { new Image().src = C(id); new Image().src = A(id); });
  app.innerHTML = `<div class="center view"><div>
   <svg class="eye" viewBox="0 0 400 260" aria-hidden="true">
    <g stroke="rgba(63,208,255,.35)" stroke-width="1.5" id="net"></g>
    <path class="flame" d="M200 40 C240 80 262 110 250 150 C240 120 225 112 214 118 C226 92 214 70 200 40Z" fill="#3FD0FF" opacity=".9"/>
    <path d="M60 150 Q200 40 340 150 Q200 250 60 150Z" fill="#0A0F2C" stroke="#3FD0FF" stroke-width="4"/>
    <circle cx="200" cy="150" r="46" fill="#1F4FFF"/><circle cx="200" cy="150" r="46" fill="none" stroke="#7CFF4F" stroke-width="3" id="aura" opacity="0"/>
    <circle cx="200" cy="150" r="20" fill="#050816"/><circle cx="186" cy="136" r="8" fill="#fff" opacity=".8"/></svg>
   <div class="calc-t" id="ct">Lendo o campo…</div></div></div>`;
  const net = app.querySelector("#net"), pts = Array.from({ length: 16 }, () => [20 + Math.random() * 360, 20 + Math.random() * 220]);
  let i = 0;
  const iv = setInterval(() => { const a = pts[i % 16], b = pts[(i * 7 + 3) % 16]; net.insertAdjacentHTML("beforeend", `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><circle cx="${a[0]}" cy="${a[1]}" r="2.5" fill="#3FD0FF"/>`); i++; }, 70);
  const ct = app.querySelector("#ct");
  setTimeout(() => ct.textContent = "Encaixando as peças…", 700);
  setTimeout(() => { ct.textContent = "Despertando o ego…"; app.querySelector("#aura").setAttribute("opacity", "1"); }, 1400);
  setTimeout(() => { clearInterval(iv); showResult(res, meta); }, 2100);
}

// ---------- RESULTADO ----------
const pole = (v, d, who) => { const D = DIM[d]; return who === "u" ? (v >= 5 ? D.uHi : D.uLo) : (v >= 5 ? D.aHi : D.aLo); };
const short = (v, d) => v >= 5 ? DIM[d].hi : DIM[d].lo;
function ring(p, color = "#3FD0FF") {
  const r = 24, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 56 56"><circle cx="28" cy="28" r="${r}" fill="rgba(5,8,22,.7)" stroke="rgba(255,255,255,.15)" stroke-width="5"/><circle cx="28" cy="28" r="${r}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 28 28)"/><text x="28" y="29">${fmt(p)}</text></svg>`;
}
function traits(c, u, dims) {
  if (c.cat === "mestre") { const M = MESTRE[c.id]; return { b: M.brilho, x: M.arm }; }
  const ex = DIMS.slice().sort((a, b) => Math.abs(c.v[b] - 5) - Math.abs(c.v[a] - 5));
  const d0 = ex[0], d1 = ex[1];
  return { b: c.v[d0] >= 5 ? DIM[d0].bHi : DIM[d0].bLo, x: c.v[d1] >= 5 ? DIM[d1].xHi : DIM[d1].xLo, d0 };
}
function challenge(c, u, dims) {
  const ex = dims.slice().sort((a, b) => Math.abs(c.v[b] - 5) - Math.abs(c.v[a] - 5))[0];
  const same = Math.abs(c.v[ex] - 5) >= 2 && Math.sign(c.v[ex] - 5) === Math.sign(u[ex] - 5) && Math.abs(u[ex] - 5) >= 1.5;
  if (same) return `Cuidado com a mesma armadilha: ${c.v[ex] >= 5 ? DIM[ex].xHi : DIM[ex].xLo}`;
  const far = dims.slice().sort((a, b) => Math.abs(c.v[b] - u[b]) - Math.abs(c.v[a] - u[a]))[0];
  return `Aprenda com ele: ${c.v[far] >= 5 ? DIM[far].bHi : DIM[far].bLo}`;
}
function charCard(id, pct, u, dims, extra = "") {
  const c = BY_ID[id], t = traits(c, u, dims);
  const byDiff = dims.slice().sort((a, b) => Math.abs(c.v[a] - u[a]) - Math.abs(c.v[b] - u[b]));
  const near = byDiff.slice(0, 2), far = byDiff[byDiff.length - 1];
  return `<div class="cc"><div class="art ${c.cat === "mestre" ? "paper" : ""}"><img src="${C(id)}" alt="${esc(c.nome)}" width="320" height="400" decoding="async"><div class="pct">${ring(pct)}</div></div>
   <div><h4 class="cname">${esc(c.nome)}</h4><p class="ctag">${esc(c.tag)}</p>
   <dl class="facts"><div><dt>Personalidade</dt><dd>${esc(c.pers)}</dd></div><div><dt>No jogo</dt><dd>${esc(c.comp)}</dd></div>
    <div><dt>Lado brilhante</dt><dd>${esc(t.b)}</dd></div><div><dt>Armadilha</dt><dd>${esc(t.x)}</dd></div><div><dt>Seu desafio</dt><dd>${esc(challenge(c, u, dims))}</dd></div></dl>
   <div class="why" style="margin-top:12px">${near.map(d => `<span class="chip">${DIM[d].nome}: ${short((c.v[d] + u[d]) / 2, d)}</span>`).join("")}</div>
   <p class="muted" style="font-size:14px;margin:10px 0 0">Maior diferença em <b>${DIM[far].nome.toLowerCase()}</b>: ${diffText(c.v[far], u[far], far)}.</p>${extra}</div></div>`;
}
function diffText(cv, uv, d) {
  if ((cv >= 5) !== (uv >= 5)) return `ele é mais ${pole(cv, d, "c")} e você é mais ${pole(uv, d, "u")}`;
  return Math.abs(cv - 5) > Math.abs(uv - 5) ? `ele é ainda mais ${pole(cv, d, "c")} que você` : `você é ainda mais ${pole(uv, d, "u")} que ele`;
}
function runners(list, from = 1, n = 2) {
  return `<div class="runners">${list.slice(from, from + n).map((r, i) => `<button class="runner" data-id="${r.id}"><span class="pos">${from + i + 1}</span><img src="${A(r.id)}" alt="" width="48" height="48" loading="lazy"><span class="rn">${esc(BY_ID[r.id].nome)}</span><span class="rp">${fmt(r.s)}%</span></button>`).join("")}</div>`;
}
function tieBlock(list) {
  if (list[0].s - list[1].s >= 2) return "";
  return `<div><h4 class="disp" style="font-size:20px;margin:0 0 8px">Empate técnico</h4><div class="tie">${list.slice(0, 2).map(r => `<div><img src="${A(r.id)}" alt="" width="200" height="200"><b>${esc(BY_ID[r.id].nome)}</b><div class="muted">${fmt(r.s)}%</div></div>`).join("")}</div>
   <p class="muted" style="font-size:14px;margin:8px 0 0">Seu perfil está entre os dois. Jogue um modo maior para desempatar.</p></div>`;
}
function compatReason(u, c) {
  const vals = ["P2", "P6", "C4", "C5"].map(d => ({ d, s: 1 - Math.abs(u[d] - c.v[d]) / 10 })).sort((a, b) => b.s - a.s)[0];
  const roles = ["C1", "C3", "P1"].map(d => ({ d, s: 1 - Math.abs(u[d] + c.v[d] - 10) / 10 })).sort((a, b) => b.s - a.s)[0];
  const v = vals.d, r = roles.d;
  const a = `Vocês dois são ${pole((u[v] + c.v[v]) / 2, v, "c")} no que importa`;
  const b = Math.abs(u[r] - c.v[r]) >= 2 ? `, e ele é ${pole(c.v[r], r, "c")} enquanto você é ${pole(u[r], r, "u")}, e isso faz um cobrir o outro.` : `, e os dois jogam de um jeito ${pole(c.v[r], r, "c")}.`;
  return a + b;
}
function compatCard(list, u, title) {
  const top = list[0], c = BY_ID[top.id];
  return `<section class="card glass goldc"><h3>${title}<span class="chip gold">${fmt(top.s)}% de química</span></h3>
   <div class="detail"><img src="${C(top.id)}" alt="${esc(c.nome)}" width="320" height="400" loading="lazy" style="${c.cat === "mestre" ? "background:#f3f1ea;padding:6px" : ""}">
   <div><h4 class="cname">${esc(c.nome)}</h4><p class="ctag">${esc(c.tag)}</p><p style="margin:0">${esc(compatReason(u, c))}</p></div></div>${runners(list, 1, 2)}</section>`;
}
function idealCard(res) {
  const u = res.u, top = res.ideal[0], m = BY_ID[top.id], M = MESTRE[top.id];
  const strong = DIMS.slice().sort((a, b) => Math.abs(u[b] - 5) - Math.abs(u[a] - 5))[0];
  return `<section class="card glass goldc"><h3>Seu Mestre ideal<span class="chip gold">${fmt(top.s)}% de encaixe</span></h3>
   <div class="detail"><img src="${C(top.id)}" alt="${esc(m.nome)}" width="320" height="400" style="background:#f3f1ea;padding:6px">
   <div><h4 class="cname">${esc(m.nome)}</h4><p class="ctag">${esc(m.tag)}</p>
   <p style="margin:0 0 10px"><b>Seu Mestre ideal é ${esc(m.nome)}.</b> Ele treina justamente o que você tem menos: ${esc(M.ensina.charAt(0).toLowerCase() + M.ensina.slice(1))}</p>
   <p class="muted" style="margin:0 0 12px">Você já é ${pole(u[strong], strong, "u")}. Com ele, você ficaria mais ${pole(top.alvoV, top.alvo, "u")}.</p>
   </div></div>${runners(res.ideal, 1, 2)}</section>`;
}
function similarCard(res, pool, title) {
  const f = S.filt[pool], list = res[pool][f], dims = f === "P" ? PDIMS : CDIMS;
  return `<section class="card glass" id="sc-${pool}"><h3>${title}</h3>
   <div class="seg" role="tablist"><button role="tab" data-f="P" class="${f === "P" ? "on" : ""}" aria-selected="${f === "P"}">Personalidade</button><button role="tab" data-f="C" class="${f === "C" ? "on" : ""}" aria-selected="${f === "C"}">Pensamento competitivo</button></div>
   ${tieBlock(list)}<div class="flipbox">${charCard(list[0].id, list[0].s, res.u, dims)}</div>${runners(list, 1, 2)}</section>`;
}
function pane(res, tab) {
  S.curTab = tab;
  if (tab === "mestre") return `<div class="grid2 pane">${similarCard(res, "mestre", "Mestre mais parecido")}${idealCard(res)}</div>`;
  if (tab === "newgen") return `<div class="grid2 pane">${similarCard(res, "newgen", "New Gen mais parecido")}${compatCard(res.newgen.compat, res.u, "Com quem você se daria melhor")}</div>`;
  return `<div class="grid2 pane">${similarCard(res, "bluelock", "Mais parecido no elenco")}${compatCard(res.bluelock.compat, res.u, "Com quem você se daria melhor")}</div>`;
}
function radar(u) {
  const W = 520, R = 135, cx = W / 2, cy = 205, n = 12, ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
  const pt = (i, v) => [cx + Math.cos(ang(i)) * R * v / 10, cy + Math.sin(ang(i)) * R * v / 10];
  let s = `<svg class="radar" viewBox="0 0 ${W} 410" role="img" aria-label="Radar do seu perfil">`;
  for (const k of [2.5, 5, 7.5, 10]) s += `<polygon points="${DIMS.map((_, i) => pt(i, k).join(",")).join(" ")}" fill="none" stroke="rgba(255,255,255,${k === 5 ? .2 : .08})"/>`;
  DIMS.forEach((d, i) => { const [x, y] = pt(i, 10); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,.08)"/>`; });
  s += `<polygon points="${DIMS.map((d, i) => pt(i, u[d]).join(",")).join(" ")}" fill="rgba(47,107,255,.28)" stroke="#5B8CFF" stroke-width="2.5" stroke-linejoin="round"/>`;
  DIMS.forEach((d, i) => {
    const [x, y] = pt(i, u[d]), [lx, ly] = pt(i, 11.7), anchor = Math.abs(lx - cx) < 10 ? "middle" : lx > cx ? "start" : "end";
    s += `<g class="rp" data-d="${d}" tabindex="0" role="button" aria-label="${DIM[d].nome}"><circle cx="${x}" cy="${y}" r="7" fill="${d[0] === "P" ? "#2F6BFF" : "#3FD0FF"}" stroke="#fff" stroke-width="2"/><circle cx="${x}" cy="${y}" r="18" fill="transparent"/>
     <text x="${lx}" y="${ly + 4}" text-anchor="${anchor}">${DIM[d].nome}</text></g>`;
  });
  return s + `</svg><p class="muted" id="rcap" style="text-align:center;font-size:14px;min-height:2.8em;margin:4px 0 0">Toque num ponto para ver os dois lados. Azul = personalidade, ciano = competitivo.</p>`;
}
function bars(u) {
  return DIMS.map(d => `<div class="bar ${d[0] === "P" ? "p" : "c"}"><div class="bl"><span>${DIM[d].lo}</span><b>${DIM[d].nome}</b><span>${DIM[d].hi}</span></div><div class="tr"><i style="left:${u[d] * 10}%"></i></div></div>`).join("");
}
function encode(res, meta) {
  const d = DIMS.map(k => cl(Math.round(res.u[k] * 10), 0, 100).toString(36).padStart(2, "0")).join("");
  return "r-" + d + MODES.findIndex(m => m.n === meta.mode) + cl(meta.prec, 0, 99).toString(36).padStart(2, "0");
}
function decode(h) {
  const m = /^r-([0-9a-z]{24})([0-4])([0-9a-z]{2})$/.exec(h); if (!m) return null;
  const u = {}; DIMS.forEach((k, i) => u[k] = cl(parseInt(m[1].substr(i * 2, 2), 36) / 10, 0, 10));
  if (DIMS.some(k => isNaN(u[k]))) return null;
  const meta = { mode: MODES[+m[2]].n, prec: parseInt(m[3], 36) };
  return { u, meta };
}

function showResult(res, meta, shared = false, opts = {}) {
  S.inTest = false; S.res = res; S.meta = meta; S.shared = shared; S.filt = { mestre: "P", newgen: "P", bluelock: "P" };
  setHash(res.vitrine || encode(res, meta));
  const dono = opts.nome || (res.vitrine ? VITRINE.nome : "");
  const u = res.u, dom = BY_ID[res.arq[0].id], abs = BY_ID[res.arq[res.arq.length - 1].id], mode = MODES.find(m => m.n === meta.mode);
  app.innerHTML = `<div class="res view">
   <div class="lt" id="lt"><div class="wrap"><h1>${dono ? "Ego de " + esc(dono) : "Seu Ego"}</h1><div style="display:flex;gap:8px"><button class="ib" id="gal" aria-label="Ver todos os personagens">${ICON.grid}</button><button class="ib" id="shr" aria-label="Compartilhar">${ICON.share}</button></div></div></div>
   <div class="wrap">
    ${shared || dono ? `<div class="shared glass"><span>${dono ? `Este é o teste de <b>${esc(dono)}</b>.` : "Você está vendo o resultado de outra pessoa."}</span><button class="btn pri" id="mine">Fazer o meu teste</button></div>` : ""}
    <section class="rhero glass"><div class="bigpz" id="bp"><div class="pz"><img src="${A(dom.id)}" alt="${esc(dom.nome)}" width="256" height="256"></div></div>
     <div><span class="chip">Seu arquétipo dominante</span><h2 class="arq">${esc(MESTRE[dom.id].arq)}</h2><p>${esc(MESTRE[dom.id].frase)} Você é mais parecido(a) com o jeito de ${esc(dom.nome)}.</p>
      <div class="badges"><span class="chip gold">Precisão do resultado: ${meta.prec}%</span><span class="chip">${esc(mode ? mode.nome : "")} · ${meta.mode} situações</span></div>
      ${meta.bonito ? `<p class="muted" style="font-size:13px;margin:10px 0 0">Algumas respostas pareceram "bonitas demais"; por isso as decisões rápidas e as escolhas difíceis pesaram mais.</p>` : ""}
      <div class="absent"><img src="${A(abs.id)}" alt="" width="52" height="52"><div><b>Arquétipo ausente: ${esc(MESTRE[abs.id].arq)}</b><br>É o jeito de jogar mais distante do seu. Pegar um pouco dele pode te ajudar a evoluir.</div></div></div></section>
    ${fieldBlock(res)}
    <nav class="tabs glass" role="tablist"><button role="tab" data-t="mestre">Mestres</button><button role="tab" data-t="newgen">New Gen</button><button role="tab" data-t="bluelock">Blue Lock</button></nav>
    <div class="panes" id="panes"></div>
    <h2 class="sec-t">Seu perfil</h2>
    <section class="profile glass"><div>${radar(u)}</div><div class="bars">${bars(u)}</div></section>
    <div class="actions"><button class="btn pri" id="shr2">${ICON.share.replace("<svg", '<svg width="20" height="20"')} Compartilhar</button>${res.vitrine || opts.saved ? "" : `<button class="btn sec" id="save">Salvar teste</button>`}<button class="btn sec" id="again">Refazer teste</button><button class="btn sec" id="gal2">Ver todos os personagens</button></div>
   </div><footer class="foot">Projeto de fã, sem fins lucrativos. Blue Lock © Muneyuki Kaneshiro, Yusuke Nomura / Kodansha.</footer></div>`;
  scrollTo(0, 0);
  // correntes quebrando
  const bp = app.querySelector("#bp");
  for (let i = 0; i < 9; i++) { const l = document.createElement("i"); l.className = "link-fly"; const a = i / 9 * Math.PI * 2; l.style.cssText = `left:${45 + Math.cos(a) * 30}%;top:${45 + Math.sin(a) * 30}%;--x:${Math.cos(a) * 160}px;--y:${Math.sin(a) * 160}px;--rot:${(Math.random() - .5) * 400}deg`; bp.append(l); }
  sound("end");
  const tabs = [...app.querySelectorAll(".tabs button")], panes = app.querySelector("#panes");
  const setTab = t => {
    tabs.forEach(b => { b.classList.toggle("on", b.dataset.t === t); b.setAttribute("aria-selected", b.dataset.t === t); });
    panes.innerHTML = pane(res, t); bindPane(); buzz(4);
  };
  const bindPane = () => {
    panes.querySelectorAll(".seg [data-f]").forEach(b => b.onclick = () => {
      const sec = b.closest("section"), pool = sec.id.replace("sc-", "");
      S.filt[pool] = b.dataset.f; const tmp = document.createElement("div"); tmp.innerHTML = similarCard(res, pool, sec.querySelector("h3").textContent);
      sec.replaceWith(tmp.firstElementChild); const n = panes.querySelector("#sc-" + pool); n.querySelector(".cc").classList.add("flip"); bindPane(); buzz(4);
    });
    panes.querySelectorAll(".runner").forEach(b => b.onclick = () => detail(b.dataset.id));
  };
  app.querySelectorAll(".fieldx [data-id]").forEach(b => b.onclick = () => detail(b.dataset.id));
  tabs.forEach(b => b.onclick = () => setTab(b.dataset.t));
  setTab("mestre");
  app.querySelectorAll(".rp").forEach(g => {
    const show = () => { const d = g.dataset.d; app.querySelector("#rcap").innerHTML = `<b>${DIM[d].nome}</b>: ${DIM[d].lo} ↔ ${DIM[d].hi} · você: ${u[d].toFixed(1).replace(".", ",")} de 10 (${pole(u[d], d, "u")})`; };
    g.onclick = show; g.onkeydown = e => { if (e.key === "Enter" || e.key === " ") show(); };
  });
  const lt = app.querySelector("#lt");
  const onS = () => lt.classList.toggle("stuck", scrollY > 30); addEventListener("scroll", onS, { passive: true });
  app.querySelector("#shr").onclick = app.querySelector("#shr2").onclick = shareSheet;
  app.querySelector("#gal").onclick = app.querySelector("#gal2").onclick = gallery;
  app.querySelector("#again").onclick = () => { setHash(""); modeSheet(); };
  app.querySelector("#save") && (app.querySelector("#save").onclick = () => saveSheet(res, meta));
  app.querySelector("#mine") && (app.querySelector("#mine").onclick = () => { home(); modeSheet(); });
}

// ---------- POSIÇÃO E GÊNIO ----------
function pitchSVG(p1, p2) {
  const dot = (p, cls) => `<g class="${cls}"><circle cx="${p.x}" cy="${p.y * 1.4}" r="${cls === "d1" ? 7 : 5}"/>${cls === "d1" ? `<circle class="pulse" cx="${p.x}" cy="${p.y * 1.4}" r="7"/>` : ""}</g>`;
  return `<svg class="pitch" viewBox="0 0 100 140" aria-hidden="true"><rect x="2" y="2" width="96" height="136" rx="4"/>
   <line x1="2" y1="70" x2="98" y2="70"/><circle cx="50" cy="70" r="12"/><rect x="24" y="2" width="52" height="20"/><rect x="38" y="2" width="24" height="8"/>
   <rect x="24" y="118" width="52" height="20"/><rect x="38" y="130" width="24" height="8"/>${POSICOES.map(p => `<circle class="dz" cx="${p.x}" cy="${p.y * 1.4}" r="2"/>`).join("")}${dot(p2, "d2")}${dot(p1, "d1")}</svg>`;
}
function fieldBlock(res) {
  if (!res.pos || !res.gen) return "";
  const [a, b] = res.pos, G = GENIO[res.gen.tipo];
  const withSide = (r) => { const p = POSICOES.find(x => x.id === r.id); return r.lado ? { ...p, nome: p.nome + " " + r.lado, num: p.id === "lateral" ? (r.lado === "direito" ? 2 : 6) : p.num, x: r.lado === "direito" ? 100 - Math.min(p.x, 100 - p.x) : Math.min(p.x, 100 - p.x) } : p; };
  const P1 = withSide(a), P2 = withSide(b);
  const av = (ids, hl) => `<div class="exs">${ids.map(id => `<button class="${id === hl ? "hl" : ""}" data-id="${id}" aria-label="${esc(BY_ID[id].nome)}"><img src="${A(id)}" alt="" width="44" height="44" loading="lazy"></button>`).join("")}</div>`;
  const gp = res.gen.pct;
  return `<section class="fieldx">
   <div class="card glass fpos"><div>${pitchSVG(P1, P2)}</div><div>
    <span class="chip">Sua posição em campo</span><h3 class="disp pnm">${P1.nome}<span class="pnum">${P1.num}</span></h3>
    <p style="margin:0 0 10px">${esc(P1.txt)}</p>
    <p class="muted" style="margin:0 0 10px;font-size:14px">Segunda opção: <b>${P2.nome}</b>. Encaixe de ${fmt(a.s)}% na primeira e ${fmt(b.s)}% na segunda.</p>
    <span class="muted" style="font-size:13px">Quem joga assim no Blue Lock</span>${av(P1.ex)}</div></div>
   <div class="card glass fgen"><span class="chip gold">Gênio ou aprendiz?</span><h3 class="disp pnm">${G.nome}</h3>
    <div class="gmeter" role="img" aria-label="${gp}% gênio, ${100 - gp}% aprendiz talentoso"><span>Aprendiz talentoso</span><div class="gtr"><i style="left:${gp}%"></i></div><span>Gênio</span></div>
    <p style="margin:12px 0 10px">${esc(G.txt)}</p>
    <p class="muted" style="margin:0 0 4px;font-size:14px">${gp >= 50 ? `${gp}% gênio, ${100 - gp}% aprendiz` : `${100 - gp}% aprendiz, ${gp}% gênio`}. A conta compara seu perfil com os quatro gênios e os quatro aprendizes abaixo.</p>
    ${res.gen.perto ? `<p style="margin:0 0 8px;font-size:15px">Entre os ${res.gen.tipo === "genio" ? "gênios" : "aprendizes"}, quem mais parece com você é <b>${esc(BY_ID[res.gen.perto].nome)}</b>.</p>` : ""}
    <span class="muted" style="font-size:13px">Gênios</span>${av(GENIO.genio.ex, res.gen.perto)}
    <span class="muted" style="font-size:13px;margin-top:8px">Aprendizes talentosos</span>${av(GENIO.aprendiz.ex, res.gen.perto)}</div>
  </section>`;
}

// ---------- GALERIA ----------
function gallery() {
  const secs = [["Mestres", POOLS.mestre], ["New Gen World XI", POOLS.newgen], ["Blue Lock", POOLS.bluelock]].map(([t, ids]) => [t, ids.map(id => BY_ID[id])]);
  const { el, close } = sheet(`<h3>Todos os personagens</h3>${secs.map(([t, l]) => `<h4 class="disp" style="font-size:20px;margin:16px 0 10px">${t}</h4><div class="gal">${l.map(c => `<button data-id="${c.id}"><img src="${A(c.id)}" alt="" loading="lazy" width="96" height="96">${esc(c.nome)}</button>`).join("")}</div>`).join("")}`, { wide: true });
  el.querySelectorAll("[data-id]").forEach(b => b.onclick = () => { close(); setTimeout(() => detail(b.dataset.id), 300); });
}
function detail(id) {
  const c = BY_ID[id], u = S.res && S.res.u;
  const pool = c.cat === "mestre" ? "mestre" : c.cat === "newgen" ? "newgen" : "bluelock";
  let combo = "";
  if (u) {
    const p = similarity(u, c.v, PDIMS, pool), k = similarity(u, c.v, CDIMS, pool);
    combo = `<div class="badges" style="margin:10px 0"><span class="chip">Personalidade: ${fmt(p)}%</span><span class="chip">Competitivo: ${fmt(k)}%</span></div>`;
  }
  const t = traits(c, u || c.v, DIMS);
  sheet(`<div class="detail"><img src="${C(id)}" alt="${esc(c.nome)}" width="320" height="400" style="${c.cat === "mestre" ? "background:#f3f1ea;padding:6px" : ""}">
   <div><span class="chip ${c.cat === "mestre" ? "gold" : ""}">${c.cat === "mestre" ? "Mestre · " + esc(MESTRE[id].arq) : c.cat === "newgen" ? "New Gen World XI" : "Blue Lock"}</span>
   <h3 style="margin-top:10px">${esc(c.nome)}</h3><p class="ctag">${esc(c.tag)}</p>${u ? `<p class="muted" style="margin:0">Quanto ele combina com você:</p>${combo}` : ""}
   <dl class="facts"><div><dt>Personalidade</dt><dd>${esc(c.pers)}</dd></div><div><dt>No jogo</dt><dd>${esc(c.comp)}</dd></div><div><dt>Lado brilhante</dt><dd>${esc(t.b)}</dd></div><div><dt>Armadilha</dt><dd>${esc(t.x)}</dd></div>${c.cat === "mestre" ? `<div><dt>Ensina</dt><dd>${esc(MESTRE[id].ensina)}</dd></div>` : ""}</dl></div></div>
   <div class="bars" style="margin-top:18px">${bars(c.v)}</div>`, { wide: true });
}

// ---------- COMPARTILHAR ----------
async function shareSheet() {
  const res = S.res, meta = S.meta;
  const { el } = sheet(`<h3>Compartilhar</h3><p class="muted" style="margin:0">Gerando seu card…</p>`);
  try { await document.fonts.ready; } catch (e) { }
  const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920; const g = cv.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 1920); grd.addColorStop(0, "#0A0F2C"); grd.addColorStop(1, "#050816"); g.fillStyle = grd; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = "#121A33"; for (let y = 0; y < 1920; y += 232) for (let x = 0; x < 1080; x += 168) { g.beginPath(); g.roundRect ? g.roundRect(x + 4, y + 4, 160, 224, 14) : g.rect(x + 4, y + 4, 160, 224); g.fill(); }
  const glow = g.createRadialGradient(540, 760, 50, 540, 760, 700); glow.addColorStop(0, "rgba(47,107,255,.45)"); glow.addColorStop(1, "rgba(5,8,22,0)"); g.fillStyle = glow; g.fillRect(0, 0, 1080, 1920);
  const F = (w, s) => `${w} ${s}px "Big Shoulders Display", Impact, sans-serif`;
  g.textAlign = "center"; g.fillStyle = "#F2F5FF"; g.font = F(900, 120); g.fillText("EGO TEST", 540, 200);
  g.font = "600 36px -apple-system, Segoe UI, Roboto, sans-serif"; g.fillStyle = "rgba(235,240,255,.7)"; g.fillText("Meu arquétipo dominante", 540, 290);
  g.fillStyle = "#3FD0FF"; g.font = F(900, 150); g.fillText(MESTRE[res.arq[0].id].arq.toUpperCase(), 540, 430);
  const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const big = await load(A(res.arq[0].id));
  if (big) { g.save(); g.fillStyle = "#f3f1ea"; g.beginPath(); g.roundRect ? g.roundRect(340, 490, 400, 400, 60) : g.rect(340, 490, 400, 400); g.fill(); g.clip(); g.drawImage(big, 340, 490, 400, 400); g.restore(); }
  const rows = [["Mestre ideal", res.ideal[0]], ["New Gen", res.newgen.P[0]], ["Blue Lock", res.bluelock.P[0]]];
  let y = 990;
  for (const [lab, r] of rows) {
    const im = await load(A(r.id));
    g.fillStyle = "rgba(17,26,63,.85)"; g.beginPath(); g.roundRect ? g.roundRect(90, y, 900, 200, 40) : g.rect(90, y, 900, 200); g.fill();
    if (im) { g.save(); g.beginPath(); g.roundRect ? g.roundRect(120, y + 25, 150, 150, 32) : g.rect(120, y + 25, 150, 150); g.clip(); g.drawImage(im, 120, y + 25, 150, 150); g.restore(); }
    g.textAlign = "left"; g.fillStyle = "rgba(235,240,255,.65)"; g.font = "600 34px -apple-system, Segoe UI, Roboto, sans-serif"; g.fillText(lab, 310, y + 80);
    g.fillStyle = "#F2F5FF"; let fs = 72; const nm = BY_ID[r.id].nome.toUpperCase(); do { g.font = F(800, fs); fs -= 4; } while (g.measureText(nm).width > 470 && fs > 36); g.fillText(nm, 310, y + 155);
    g.textAlign = "right"; g.fillStyle = "#FFC83D"; g.font = F(900, 64); g.fillText(fmt(r.s) + "%", 960, y + 120);
    y += 230;
  }
  const P0 = posName(res.pos[0]), G0 = GENIO[res.gen.tipo];
  g.textAlign = "center"; g.fillStyle = "#3FD0FF"; g.font = F(800, 56); g.fillText(`${P0.toUpperCase()} · ${G0.nome.toUpperCase()}`, 540, 1720);
  g.fillStyle = "rgba(235,240,255,.6)"; g.font = "600 32px -apple-system, Segoe UI, Roboto, sans-serif";
  g.fillText(`${meta.mode} perguntas · precisão ${meta.prec}%`, 540, 1800); g.fillText("Faça o seu: EGO TEST", 540, 1856);
  const url = cv.toDataURL("image/png");
  const txt = `${res.vitrine ? "EGO TEST do " + VITRINE.nome : "Meu EGO TEST"}: ${MESTRE[res.arq[0].id].arq}. Mestre ideal: ${BY_ID[res.ideal[0].id].nome}. New Gen: ${BY_ID[res.newgen.P[0].id].nome}. Blue Lock: ${BY_ID[res.bluelock.P[0].id].nome}. Posição: ${posName(res.pos[0])}. Tipo: ${GENIO[res.gen.tipo].nome}.`;
  el.innerHTML = `<div class="grab"></div><h3>Compartilhar</h3><img class="share-img" src="${url}" alt="Card do seu resultado">
   <p class="muted" style="text-align:center;margin:0 0 14px">No celular, toque e segure a imagem para salvar. No computador, clique com o botão direito.</p>
   <button class="btn pri wide" id="cp">Copiar resultado em texto</button>`;
  el.querySelector("#cp").onclick = async () => { try { await navigator.clipboard.writeText(txt); toast("Copiado!"); } catch (e) { toast("Não deu para copiar aqui."); } };
}

// ---------- salvar ----------
const posName = r => POSICOES.find(p => p.id === r.id).nome + (r.lado ? " " + r.lado : "");
function saveSheet(res, meta) {
  const { el, close } = sheet(`<h3>Salvar teste</h3><p class="muted" style="margin:0 0 12px">O teste fica guardado neste aparelho e aparece na tela inicial, em "Testes salvos".</p>
   <input id="nm" class="field" maxlength="24" placeholder="Nome (ex.: meu teste, Pedro)" aria-label="Nome do teste">
   <div class="sheet-nav"><button class="btn sec" id="cx">Cancelar</button><button class="btn pri" id="ok">Salvar</button></div>`);
  const nm = el.querySelector("#nm"); setTimeout(() => nm.focus(), 300);
  const go = () => { const n = nm.value.trim() || "Meu teste"; const ok = saveTest(n, res, meta); close(); toast(ok ? "Teste salvo. Ele aparece na tela inicial." : "Não deu pra salvar neste navegador."); };
  el.querySelector("#ok").onclick = go; nm.onkeydown = e => { if (e.key === "Enter") go(); };
  el.querySelector("#cx").onclick = close;
}
function openVitrine() { showResult(vitrineResult(), VITRINE.meta, true); }
function savedBlock() {
  const l = listSaved(), v = vitrineResult();
  const card = (id, nome, res, extra, pin) => `<div class="svd glass"><button class="svo" data-open="${id}"><img src="${A(res.arq[0].id)}" alt="" width="56" height="56">
    <span><b>${esc(nome)}</b>${pin ? ` <span class="chip gold">Fixado</span>` : ""}<span class="muted">${esc(MESTRE[res.arq[0].id].arq)} · ${esc(posName(res.pos[0]))} · ${esc(GENIO[res.gen.tipo].nome)}</span>${extra}</span></button>
    ${pin ? "" : `<button class="ib svx" data-del="${id}" aria-label="Apagar ${esc(nome)}">×</button>`}</div>`;
  return `<section class="saved"><div class="rowh"><h2>Testes salvos</h2><span class="muted">${l.length + 1}</span></div><div class="svl">
   ${card("m4rk", "Teste do " + VITRINE.nome, v, `<span class="muted" style="font-size:12px">Blue Lock completo · 250 perguntas</span>`, true)}
   ${l.map(s => card(s.id, s.nome, s.res, `<span class="muted" style="font-size:12px">${new Date(s.t).toLocaleDateString("pt-BR")} · ${s.meta.mode} perguntas</span>`, false)).join("")}</div></section>`;
}
function bindSaved() {
  app.querySelectorAll("[data-open]").forEach(b => b.onclick = () => {
    const id = b.dataset.open; if (id === "m4rk") return openVitrine();
    const s = listSaved().find(x => x.id === id); s && showResult(s.res, s.meta, false, { nome: s.nome, saved: true });
  });
  app.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    const s = listSaved().find(x => x.id === b.dataset.del); if (!s) return;
    const { el, close } = sheet(`<h3>Apagar "${esc(s.nome)}"?</h3><p class="muted">Esse teste salvo some deste aparelho e não dá pra recuperar.</p><div class="sheet-nav"><button class="btn sec" id="n">Cancelar</button><button class="btn pri" id="y">Apagar</button></div>`);
    el.querySelector("#n").onclick = close; el.querySelector("#y").onclick = () => { removeSaved(s.id); close(); home(); };
  });
}

// ---------- início ----------
(function boot() {
  const h = location.hash.slice(1);
  if (h === VITRINE.id) return openVitrine();
  const d = h ? decode(h) : null;
  if (d) {
    const res = buildResult(d.u, Object.fromEntries(DIMS.map(k => [k, .8])), d.meta);
    let mine = false; try { const l = JSON.parse(localStorage.getItem(LAST_KEY)); mine = l && encode(l.res, l.meta) === h; } catch (e) { }
    showResult(res, d.meta, !mine);
  } else home();
})();
addEventListener("hashchange", () => { if (location.hash.slice(1) === VITRINE.id) { if (!S.res || S.res.vitrine !== VITRINE.id) openVitrine(); return; } const d = decode(location.hash.slice(1)); if (d && (!S.res || encode(S.res, S.meta) !== location.hash.slice(1))) showResult(buildResult(d.u, {}, d.meta), d.meta, true); });
