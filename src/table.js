// Turns an export (CSV) into tidy rows. Finds the header even when the file has title lines above it, and matches columns by name
// in English, Spanish and Portuguese. If a column is missing it says which one and shows what it saw.
import { parseCsv, detectDecimal, toNumber } from "./csv.js";

export const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9%]+/g, " ").trim();
const TOTAL = /^(grand )?total(es|s)?\b/;

export function readTable(text, columns) {
  const { rows } = parseCsv(text), keys = Object.keys(columns);
  const find = (cells, key) => { const names = columns[key].names.map(plain); let i = -1; for (const n of names) { i = cells.indexOf(n); if (i >= 0) return i; } return cells.findIndex((c) => names.some((n) => n.length > 3 && c.startsWith(n + " "))); };
  let best = null;
  rows.slice(0, 15).forEach((r, at) => { const cells = r.map(plain), map = {}; let hits = 0; for (const k of keys) { const i = find(cells, k); if (i >= 0 && !Object.values(map).includes(i)) { map[k] = i; hits++; } } if (hits && (!best || hits > best.hits)) best = { at, map, hits, header: r }; });
  if (!best) return { rows: [], missing: keys.filter((k) => columns[k].required), seen: rows[0] || [] };
  const body = rows.slice(best.at + 1).filter((r) => !TOTAL.test(plain(r.find((c) => c.trim()) || "")));
  const numeric = keys.filter((k) => columns[k].type === "number" && best.map[k] !== undefined), decimal = detectDecimal(body.flatMap((r) => numeric.map((k) => r[best.map[k]] ?? "")));
  const out = body.map((r) => { const o = {}; for (const k of keys) { const i = best.map[k]; if (i === undefined) { o[k] = null; continue; } o[k] = columns[k].type === "number" ? toNumber(r[i], decimal) : String(r[i] ?? "").trim(); } return o; });
  return { rows: out, missing: keys.filter((k) => columns[k].required && best.map[k] === undefined), seen: best.header, has: (k) => best.map[k] !== undefined, decimal };
}

export function need(table, columns) {
  if (table.missing.length) throw new Error(`This file is missing: ${table.missing.map((k) => columns[k].label || k).join(", ")}. Columns found: ${table.seen.map((c) => c.trim()).filter(Boolean).slice(0, 12).join(", ") || "none"}.`);
  if (!table.rows.length) throw new Error("The file has a header but no rows.");
  return table.rows;
}

// Cells that start with = + - or @ can run as formulas in a spreadsheet, so they get a leading apostrophe.
export const toCsv = (rows) => rows.map((r) => r.map((c) => { let s = String(c ?? ""); if (typeof c !== "number" && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\r\n") + "\r\n";
