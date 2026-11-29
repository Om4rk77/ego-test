// Código de perfil: 20 caracteres (4 grupos de 5) com o perfil inteiro + modo + precisão + verificação contra erro de digitação
import { DIMS, MODES } from "./data.js";

const AL = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // sem I, L, O, U pra não confundir

function check(n) { // 5 bits a partir dos grupos de 5 bits do número
  let s = 7n, x = n;
  for (let i = 1n; x > 0n; i++) { s = (s + (x & 31n) * (i * 2n + 1n)) % 32n; x >>= 5n; }
  return s;
}

export function makeCode(u, meta) {
  let n = 0n;
  for (const k of DIMS) n = (n << 7n) | BigInt(Math.max(0, Math.min(100, Math.round(u[k] * 10))));
  n = (n << 3n) | BigInt(Math.max(0, MODES.findIndex(m => m.n === meta.mode)));
  n = (n << 7n) | BigInt(Math.max(0, Math.min(99, Math.round(meta.prec))));
  n = (n << 5n) | check(n); // 99 bits
  let s = "";
  for (let i = 0; i < 20; i++) { s = AL[Number(n & 31n)] + s; n >>= 5n; }
  return s.match(/.{5}/g).join("-");
}

export function readCode(txt) {
  if (!txt) return null;
  let s = String(txt).toUpperCase().replace(/^\s*EGO[\s-]*/, "").replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (s.length !== 20) return null;
  let n = 0n;
  for (const ch of s) { const v = AL.indexOf(ch); if (v < 0) return null; n = (n << 5n) | BigInt(v); }
  const ck = n & 31n; n >>= 5n;
  if (check(n) !== ck) return null;
  const prec = Number(n & 127n); n >>= 7n;
  const mi = Number(n & 7n); n >>= 3n;
  const u = {};
  for (let i = DIMS.length - 1; i >= 0; i--) { const v = Number(n & 127n); n >>= 7n; if (v > 100) return null; u[DIMS[i]] = v / 10; }
  if (n !== 0n || !MODES[mi]) return null;
  return { u, meta: { mode: MODES[mi].n, prec } };
}
