// The campaign file: one small JSON that all nine tools read and add to. It is what makes them one system.
// Files can come from anyone, so everything is checked and trimmed on the way in.
import { parseDate } from "./dates.js";
export const TOOLS = ["marea", "faro", "gancho", "compas", "salida", "caudal", "criba", "duelo", "embudo", "adsdetective", "plano", "rodaje", "signalpost", "recado", "barrio", "pulso", "minuta", "posta"];
export const STATUS = ["todo", "ready", "blocked", "done"], KINDS = ["trend", "page", "video", "launch", "budget", "ads", "test", "funnel", "post", "email", "task"];
const text = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, n);
const slug = (s) => text(s, 80).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";

export function cleanItem(i = {}) {
  const title = text(i.title, 140); if (!title) return null;
  const tool = TOOLS.includes(i.tool) ? i.tool : "compas", date = parseDate(i.date), end = parseDate(i.end);
  return { id: text(i.id, 120) || `${tool}:${slug(title)}`, tool, kind: KINDS.includes(i.kind) ? i.kind : "task", title, date, end: date && end && end > date ? end : null, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(i.time) ? i.time : null, channel: text(i.channel, 40) || null, status: STATUS.includes(i.status) ? i.status : "todo", note: text(i.note, 400) };
}
export function cleanCampaign(c = {}) {
  if (!c || typeof c !== "object" || Array.isArray(c)) throw new Error("This is not a campaign file.");
  const items = new Map(); for (const raw of (Array.isArray(c.items) ? c.items : []).slice(0, 500)) { const i = cleanItem(raw); if (i) items.set(i.id, i); }
  const budget = Number(c.budget);
  return { oficio: 1, name: text(c.name, 80) || "Untitled campaign", start: parseDate(c.start), end: parseDate(c.end), budget: Number.isFinite(budget) && budget > 0 ? budget : null, currency: /^[A-Z]{3}$/.test(c.currency) ? c.currency : "EUR", items: [...items.values()] };
}
// Adding the same result twice updates it. If a person already marked an item as done, it stays done.
export function addItems(campaign, items) {
  const c = cleanCampaign(campaign), map = new Map(c.items.map((i) => [i.id, i]));
  for (const raw of items) { const i = cleanItem(raw); if (!i) continue; const old = map.get(i.id); map.set(i.id, old?.status === "done" ? { ...i, status: "done" } : i); }
  return { ...c, items: [...map.values()] };
}
export const money = (n, cur = "EUR") => { const s = { EUR: "€", USD: "$", GBP: "£" }[cur], v = Math.abs(n) >= 100 || Number.isInteger(n) ? Math.round(Math.abs(n)).toLocaleString("en-US") : Math.abs(n).toFixed(2); return (n < 0 ? "-" : "") + (s ? s + v : v + " " + cur); };
