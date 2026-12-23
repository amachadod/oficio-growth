// Criba: reads the search terms report and separates searches that sell from searches that only cost money.
import { readTable, need, plain, toCsv } from "./table.js";
import { addDays } from "./dates.js";
import { money } from "./campaign.js";
const COLS = { term: { names: ["search term", "search terms", "termino de busqueda", "terminos de busqueda", "termo de pesquisa"], required: true, label: "Search term" }, campaign: { names: ["campaign", "campana", "campanha"] }, clicks: { names: ["clicks", "clics", "cliques"], type: "number", required: true, label: "Clicks" }, cost: { names: ["cost", "coste", "costo", "custo"], type: "number", required: true, label: "Cost" }, conv: { names: ["conversions", "conversiones", "conversoes"], type: "number", required: true, label: "Conversions" } };
export const NEVER = ["free", "gratis", "job", "jobs", "salary", "meme", "memes", "colour", "color", "wallpaper", "png", "pdf", "diy", "homemade", "definition", "meaning", "wiki", "wikipedia", "reddit", "empleo", "trabajo", "sueldo", "significado", "casero", "emprego", "significado", "caseiro"];
const words = (s) => plain(s).split(" ").filter(Boolean);
// What a negative keyword would really block. Phrase: these words in this order. Exact: only this search.
export const blocks = (neg, term) => { const n = words(neg.text), t = words(term); return neg.match === "exact" ? n.join(" ") === t.join(" ") : t.some((_, i) => n.every((w, j) => t[i + j] === w)); };
export function sift(text, { currency = "EUR", chance = 0.2, never = NEVER, brand = "" } = {}) {
  const rows = need(readTable(text, COLS), COLS), map = new Map();
  for (const r of rows) { if (!r.term) continue; const k = plain(r.term) || r.term, o = map.get(k) || { term: r.term, clicks: 0, cost: 0, conv: 0, campaigns: new Set() }; o.clicks += r.clicks || 0; o.cost += r.cost || 0; o.conv += r.conv || 0; if (r.campaign) o.campaigns.add(r.campaign); map.set(k, o); }
  const terms = [...map.values()], clicks = terms.reduce((s, t) => s + t.clicks, 0), conv = terms.reduce((s, t) => s + t.conv, 0), cost = terms.reduce((s, t) => s + t.cost, 0), rate = clicks ? conv / clicks : 0, bad = new Set(never.map(plain)), own = words(brand);
  for (const t of terms) {
    const w = words(t.term), odd = w.find((x) => bad.has(x)), luck = rate > 0 ? Math.pow(1 - Math.min(rate, 0.99), t.clicks) : 1, mine = own.length && own.every((x) => w.includes(x));
    if (t.conv > 0) [t.verdict, t.why] = ["keep", `${+t.conv.toFixed(1)} sale${t.conv === 1 ? "" : "s"}, ${money(t.cost / t.conv, currency)} each.`];
    else if (mine) [t.verdict, t.why] = ["keep", "It has your brand name. Never block it without looking."];
    else if (odd && t.cost > 0) [t.verdict, t.why, t.word] = ["waste", `"${odd}" means they are not looking to buy.`, odd];
    else if (conv >= 5 && luck <= chance) [t.verdict, t.why] = ["waste", `${t.clicks} clicks and no sales. With your average, that happens by bad luck only ${Math.max(1, Math.round(luck * 100))}% of the time.`];
    else [t.verdict, t.why] = ["wait", t.clicks ? `${t.clicks} click${t.clicks === 1 ? "" : "s"} is too few to judge.` : "Nobody clicked."];
  }
  terms.sort((a, b) => b.cost - a.cost); const waste = terms.filter((t) => t.verdict === "waste"), good = terms.filter((t) => t.conv > 0), negatives = [];
  for (const t of waste) { let n = t.word ? { text: t.word, match: "phrase" } : { text: plain(t.term), match: "exact" }; const hurt = good.find((g) => blocks(n, g.term)); if (hurt) n = { text: plain(t.term), match: "exact", note: `"${t.word}" alone would also block "${hurt.term}", which sells.` }; if (!negatives.some((x) => x.text === n.text && x.match === n.match)) negatives.push({ ...n, saves: 0 }); }
  for (const n of negatives) n.saves = terms.filter((t) => t.verdict === "waste" && blocks(n, t.term)).reduce((s, t) => s + t.cost, 0);
  const notes = ["Read the list before you use it. A search that does not sell today can still bring people who buy later.", "Google hides searches that very few people made, so the report does not add up to your full cost."]; if (conv < 5) notes.unshift("There are fewer than 5 sales in this file, so Criba only flags searches by their words, not by their numbers.");
  return { terms, waste, wait: terms.filter((t) => t.verdict === "wait"), keep: terms.filter((t) => t.verdict === "keep"), wasted: waste.reduce((s, t) => s + t.cost, 0), cost, conv, rate, negatives, currency, notes };
}
export const negativesText = (r) => r.negatives.map((n) => (n.match === "exact" ? `[${n.text}]` : `"${n.text}"`)).join("\n") + "\n";
export const termsCsv = (r) => toCsv([["Search term", "Clicks", "Cost", "Conversions", "Verdict", "Why"], ...r.terms.map((t) => [t.term, t.clicks, t.cost, t.conv, t.verdict, t.why])]);
export const cribaItems = (r, today) => r.negatives.length ? [{ id: "criba:negatives", tool: "criba", kind: "ads", title: `Block ${r.negatives.length} searches (${money(r.wasted, r.currency)} wasted)`, date: addDays(today, 1), channel: "Google Search", note: `Paste as negative keywords: ${negativesText(r).trim().replace(/\n/g, ", ")}` }] : [];
