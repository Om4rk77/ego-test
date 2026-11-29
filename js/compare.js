// Comparação entre duas pessoas (perfis no mesmo espaço do teste)
import { DIMS, DUOS, BY_ID, HIDDEN } from "./data.js";
import { USER } from "./calib.js";
import { similarity } from "./score.js";

const z = (u, k) => (u[k] - USER.m[k]) / USER.s[k];
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

// pares únicos de duplas famosas do Blue Lock
const PARES = (() => {
  const seen = new Set(), out = [];
  for (const [a, list] of Object.entries(DUOS)) for (const b of list) {
    const k = [a, b].sort().join("|"); if (seen.has(k) || !BY_ID[a] || !BY_ID[b] || HIDDEN.includes(a) || HIDDEN.includes(b)) continue; seen.add(k); out.push([a, b]);
  }
  return out;
})();

export function comparePeople(a, b) {
  const d = Object.fromEntries(DIMS.map(k => [k, z(a, k) - z(b, k)]));
  // valores parecidos: conexão, calor humano, vontade de evoluir, motivação
  const valores = Math.max(0, 1 - mean(["P4", "P6", "C5", "C4"].map(k => Math.abs(d[k]))) / 2.5);
  // papéis que se completam: um protagoniza e o outro arma; um impõe e o outro se adapta
  const comp = mean(["C1", "C3"].map(k => Math.min(1, Math.abs(d[k]) / 1.8)));
  // ritmo parecido: intensidade, energia social, ousadia
  const ritmo = Math.max(0, 1 - mean(["P5", "P1", "C6"].map(k => Math.abs(d[k]))) / 2.5);
  const za = DIMS.map(k => z(a, k)), zb = DIMS.map(k => z(b, k));
  const cos = za.reduce((s, x, i) => s + x * zb[i], 0) / (Math.hypot(...za) * Math.hypot(...zb) || 1);
  const raw = .35 * valores + .25 * comp + .2 * ritmo + .2 * (cos + 1) / 2;
  const pct = Math.round(Math.max(35, Math.min(98, 18 + raw * 92)));

  const ord = DIMS.slice().sort((x, y) => Math.abs(d[x]) - Math.abs(d[y]));
  const parecidos = ord.filter(k => Math.sign(a[k] - 5) === Math.sign(b[k] - 5) || Math.abs(a[k] - b[k]) < .8).slice(0, 3);
  const diferentes = ord.slice().reverse().filter(k => Math.abs(a[k] - b[k]) >= 1).slice(0, 3);

  // dupla do Blue Lock que mais lembra vocês dois
  const sim = (u, id) => similarity(u, BY_ID[id].v, DIMS, id[0] === "n" ? "newgen" : "bluelock");
  let dupla = null;
  for (const [x, y] of PARES) {
    const sx = sim(a, x) + sim(b, y), sy = sim(a, y) + sim(b, x);
    const s = Math.max(sx, sy);
    if (!dupla || s > dupla.s) dupla = sx >= sy ? { a: x, b: y, s } : { a: y, b: x, s };
  }

  const quem = (k, hi = true) => (a[k] >= b[k]) === hi ? "a" : "b";
  const papeis = [
    { k: "C1", titulo: "Quem quer a bola na hora do gol", q: quem("C1") },
    { k: "C2", titulo: "Quem decide no instinto", q: quem("C2") },
    { k: "C3", titulo: "Quem puxa o time", q: quem("C3") },
    { k: "C5", titulo: "Quem mais corre atrás de evoluir", q: quem("C5") },
  ].map(p => ({ ...p, gap: Math.abs(a[p.k] - b[p.k]) }));

  return { pct, valores, comp, ritmo, parecidos, diferentes, dupla, papeis };
}

export function nivel(p) {
  if (p >= 85) return { t: "Dupla perfeita", s: "Vocês se completam em campo e pensam parecido fora dele." };
  if (p >= 72) return { t: "Boa química", s: "Tem bastante coisa em comum e diferença suficiente pra um cobrir o outro." };
  if (p >= 58) return { t: "Dá jogo", s: "Funciona, mas vocês vão precisar combinar quem faz o quê." };
  return { t: "Rivais de treino", s: "Jeitos bem diferentes. Juntos no mesmo time ia ter discussão, mas um ia puxar o outro pra cima." };
}
