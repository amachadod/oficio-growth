// Faro: groups what people search for into pages, and says which pages are worth writing. Reads Google Search Console (queries) or Keyword Planner exports.
import { readTable, need, plain } from "./table.js";
import { addDays, isWeekend } from "./dates.js";
const COLS = {
  query: { names: ["query", "top queries", "keyword", "search term", "consulta", "consultas principales", "palabra clave", "palavra chave", "consultas"], required: true, label: "Query or Keyword" },
  volume: { names: ["avg monthly searches", "average monthly searches", "promedio de busquedas mensuales", "media de pesquisas mensais", "searches", "volume"], type: "number" },
  impressions: { names: ["impressions", "impresiones", "impressoes"], type: "number" }, clicks: { names: ["clicks", "clics", "cliques"], type: "number" }, position: { names: ["position", "posicion", "posicao", "average position"], type: "number" },
};
const STOP = new Set("a an the of to for in on at and or is are do does did can i my you your it with without from by be how what why when where which who best top buy cheap near me vs versus or than better el la los las un una de del para por con sin en y o que como cual es son mejor mejores comprar barato cerca o os as um uma do da em e com sem qual melhor".split(" "));
const INTENT = [["buy", /\b(buy|price|cheap|shop|order|deal|discount|near me|for sale|comprar|precio|barato|tienda|oferta|preco|loja)\b/], ["compare", /\b(best|vs|versus|better|review|reviews|top|alternative|alternatives|compare|mejor|mejores|opiniones|comparativa|melhor|melhores)\b/], ["learn", /\b(how|what|why|when|can|does|is|recipe|recipes|ideas|guide|tips|without|como|que|por que|cuando|receta|recetas|guia|receita|receitas)\b/]];
export const intentOf = (q) => { const p = plain(q); for (const [k, re] of INTENT) if (re.test(p)) return k; return "learn"; };
const stem = (w) => w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(es|s)$/, "") : w;
export const tokens = (q) => [...new Set(plain(q).split(" ").filter((w) => w && !STOP.has(w)).map(stem))];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function findPages(text, { brand = "", pages = "", min = 100 } = {}) {
  const table = readTable(text, COLS), rows = need(table, COLS), source = table.has("volume") ? "planner" : table.has("impressions") ? "console" : null;
  if (!source) throw new Error("Faro needs a column with demand: Avg. monthly searches (Keyword Planner) or Impressions (Search Console).");
  const own = tokens(brand), have = String(pages).split(/\n/).map((s) => s.trim()).filter(Boolean).map((p) => ({ p, t: tokens(p.replace(/^https?:\/\/[^/]+/, "").replace(/[-_/]+/g, " ")) }));
  const qs = rows.filter((r) => r.query).map((r) => ({ q: r.query.slice(0, 120), n: (source === "planner" ? r.volume : r.impressions) || 0, pos: r.position, t: tokens(r.query), i: intentOf(r.query) })).filter((x) => x.t.length).sort((a, b) => b.n - a.n);
  // Words that are in more than 60% of the queries (the subject itself, like "matcha") do not help to tell pages apart.
  const seen = {}; qs.forEach((x) => x.t.forEach((w) => (seen[w] = (seen[w] || 0) + 1))); const common = new Set(Object.keys(seen).filter((w) => qs.length > 4 && seen[w] / qs.length > 0.6));
  const groups = [];
  for (const x of qs) {
    const branded = own.length && own.every((w) => x.t.includes(w)), core = x.t.filter((w) => !common.has(w));
    const fits = groups.filter((g) => g.branded === !!branded && (branded || (core.length ? core.some((w) => g.lead.includes(w)) && core.filter((w) => g.lead.includes(w)).length / Math.min(core.length, g.lead.length) >= 0.5 : !g.lead.length) && (g.intent === x.i || !core.length === !g.lead.length && core.join() === g.lead.join())));
    // If it fits in two groups, the rarer shared word decides ("whisk" says more than "make").
    const rare = (g) => Math.min(...core.filter((w) => g.lead.includes(w)).map((w) => seen[w]), 1e9); let g = fits.sort((a, b) => rare(a) - rare(b))[0];
    if (!g) groups.push((g = { lead: core, intent: x.i, branded: !!branded, queries: [] })); g.queries.push(x);
  }
  const out = groups.map((g) => {
    const demand = g.queries.reduce((s, x) => s + x.n, 0), main = g.queries[0], ps = g.queries.filter((x) => x.pos && x.n), pos = ps.length ? ps.reduce((s, x) => s + x.pos * x.n, 0) / ps.reduce((s, x) => s + x.n, 0) : null, need_ = main.t.filter((w) => !common.has(w)), cover = have.find((h) => need_.length && need_.every((w) => h.t.includes(w)));
    let action = "write", why = `${demand.toLocaleString("en-US")} ${source === "planner" ? "searches a month" : "times shown"} and no page of yours answers it.`;
    if (g.branded) [action, why] = ["skip", "People already looking for you by name. No new page needed."];
    else if (demand < min) [action, why] = ["skip", `Only ${demand} ${source === "planner" ? "searches a month" : "times shown"}, under your minimum of ${min}.`];
    else if (pos && pos <= 3) [action, why] = ["keep", `You are already in position ${pos.toFixed(1)}.`];
    else if (cover) [action, why] = ["improve", `You already have ${cover.p}. Make that page answer this better.`];
    else if (pos && pos <= 20) [action, why] = ["improve", `Google already shows you in position ${pos.toFixed(1)}. Improving that page is faster than writing a new one.`];
    return { main: main.q, intent: g.intent, demand, position: pos, queries: g.queries.map((x) => x.q), action, why };
  }).sort((a, b) => b.demand - a.demand);
  return { source, min, groups: out, write: out.filter((g) => g.action === "write"), improve: out.filter((g) => g.action === "improve"), notes: ["Keyword Planner volumes are rounded and grouped by Google. Use them to compare, not to forecast visits.", "Before writing, search the main query yourself: if the first page is all shops or all videos, a written guide will struggle."] };
}

// A brief built only from the searches themselves. It has no facts in it: the writer brings those.
export function brief(g) {
  const kind = { learn: "A guide that answers the question in the first two lines", compare: "An honest comparison with a clear pick for each kind of person", buy: "A product or category page with price, delivery and one clear button" }[g.intent];
  const asQ = (q) => /^(how|what|why|when|can|does|is|which|como|que|cual|cuando|por que)\b/i.test(plain(q)) ? cap(q) + "?" : cap(q);
  return { title: cap(g.main), format: kind, answerFirst: asQ(g.main), sections: g.queries.slice(1, 7).map(asQ), person: ["Add something only you know: a photo, a test, a number from your own shop.", "Link to one product and one related page.", "Check every claim before publishing."] };
}
export const briefMarkdown = (g) => { const b = brief(g); return `# ${b.title}\n\n**Demand:** ${g.demand.toLocaleString("en-US")} · **Why:** ${g.why}\n\n**Format:** ${b.format}\n\n**Answer first:** ${b.answerFirst}\n${b.sections.length ? "\n**Also cover**\n" + b.sections.map((s) => `- ${s}`).join("\n") + "\n" : ""}\n**You bring**\n${b.person.map((s) => `- ${s}`).join("\n")}\n`; };
export const faroItems = (r, today, count = 4) => { let d = today; return r.write.slice(0, count).map((g) => { d = addDays(d, 3); while (isWeekend(d)) d = addDays(d, 1); return { id: `faro:${g.main}`, tool: "faro", kind: "page", title: `Write: ${g.main}`, date: d, note: g.why }; }); };
