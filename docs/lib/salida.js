// Salida: reads the campaign plan before it goes live and stops what would waste money: a missing conversion, a broken link,
// tags that will not group in Google Analytics, wrong dates, a budget that does not add up. Also checks a product feed.
import { readTable, need, plain, toCsv } from "./table.js";
import { parseDate, dateOrder, daysBetween, nice } from "./dates.js";
import { money } from "./campaign.js";
const C = (label, names, o = {}) => ({ label, names, ...o });
export const COLS = {
  campaign: C("Campaign", ["campaign", "campaign name", "campana", "nombre de la campana", "campanha"], { required: true }), adset: C("Ad set", ["ad set", "ad set name", "ad group", "conjunto de anuncios", "grupo de anuncios"]), channel: C("Channel", ["channel", "platform", "canal", "plataforma"], { required: true }), country: C("Country", ["country", "market", "pais", "location"]),
  url: C("URL", ["url", "link", "landing page", "final url", "website url", "enlace"], { required: true }), event: C("Conversion event", ["conversion event", "conversion", "optimization event", "goal", "evento", "conversion goal"]), audience: C("Audience", ["audience", "audiencia", "publico"]), exclude: C("Exclude", ["exclude", "exclusions", "excluded audience", "excluir"]),
  daily: C("Daily budget", ["daily budget", "presupuesto diario", "orcamento diario", "budget per day"], { type: "number" }), start: C("Start", ["start", "start date", "inicio", "fecha de inicio"]), end: C("End", ["end", "end date", "fin", "fecha de fin", "fim"]),
};
const SOCIAL = ["meta", "facebook", "instagram", "tiktok", "linkedin", "pinterest", "x", "twitter", "youtube"], SEARCH = ["google", "google search", "search", "bing", "microsoft"];
const SRC = { meta: "facebook", facebook: "facebook", instagram: "instagram", tiktok: "tiktok", linkedin: "linkedin", pinterest: "pinterest", x: "x", twitter: "x", google: "google", "google search": "google", search: "google", bing: "bing", microsoft: "bing", youtube: "youtube" };
const slug = (s) => plain(s).replace(/%/g, "").trim().replace(/ +/g, "-");
export const buildName = ({ country, channel, goal, name, date }) => [country, channel, goal, name, String(date || "").slice(0, 7).replace("-", "")].map(slug).filter(Boolean).join("_");
export function buildLink(url, { channel, campaign, content }) {
  const u = new URL(url), p = u.searchParams, set = (k, v) => { if (v) p.set(k, slug(v).replace(/ /g, "-")); }, ch = plain(channel);
  set("utm_source", SRC[ch] || ch); p.set("utm_medium", SEARCH.includes(ch) ? "cpc" : "paid_social"); p.set("utm_campaign", plain(campaign).replace(/ +/g, "_")); set("utm_content", content); return u.toString();
}
const link = (s) => { try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };

export function checkLaunch(text, { budget = null, start = null, end = null, currency = "EUR", feed = "" } = {}) {
  const t = readTable(text, COLS), rows = need(t, COLS), { order, unsure } = dateOrder(rows.flatMap((r) => [r.start, r.end].filter(Boolean))), found = [];
  const say = (level, area, row, message, fix, auto) => found.push({ level, area, row: row ? row.adset || row.campaign : null, line: row?.line ?? null, message, fix, ...(auto ? { auto } : {}) });
  rows.forEach((r, i) => { r.line = i + 1; r.s = r.start ? parseDate(r.start, order) : null; r.e = r.end ? parseDate(r.end, order) : null; });
  for (const r of rows) {
    const u = link(r.url), ch = plain(r.channel);
    if (!r.campaign) say("stop", "name", r, "No campaign name.", "Give it a name you will recognise in the report.");
    if (!r.country && t.has("country")) say("stop", "country", r, "No country chosen.", "Without one, many platforms use a default you did not pick.");
    if (!u) say("stop", "link", r, r.url ? `"${r.url.slice(0, 60)}" is not a complete link.` : "There is no link.", "Use the full address, starting with https://.");
    else {
      const p = u.searchParams, src = p.get("utm_source"), med = p.get("utm_medium"), camp = p.get("utm_campaign"), miss = ["utm_source", "utm_medium", "utm_campaign"].filter((k) => !p.get(k));
      if (u.protocol === "http:") say("stop", "link", r, "The link is not secure (http).", "Use https.", "https");
      if (/\b(localhost|staging|test|dev|preview)\b/.test(u.hostname)) say("stop", "link", r, `The link goes to a test site (${u.hostname}).`, "Use the public address.");
      if (miss.length) say("stop", "tracking", r, `Missing ${miss.join(", ")}. The visits will not be linked to this campaign.`, "Add the tags.", "tags");
      else {
        if ([src, med, camp].some((v) => /[A-Z]/.test(v))) say("check", "tracking", r, "Capital letters in the tags. Google Analytics counts Facebook and facebook as two sources.", "Use lower case.", "lower");
        if ([src, med, camp].some((v) => /\s/.test(v))) say("check", "tracking", r, "Spaces in the tags.", "Use _ or - instead.", "lower");
        if (SOCIAL.includes(ch) && ch !== "youtube" && !/^(.*cp.*|ppc|retargeting|paid.*)$/i.test(med)) say("check", "tracking", r, `utm_medium "${med}" will not land in Paid Social in Google Analytics.`, 'Use "paid_social" or "cpc".', "medium");
      }
    }
    if (t.has("event") && !r.event) say("stop", "tracking", r, "No conversion event. The platform would spend without knowing what a sale is.", "Choose the event (usually Purchase) and send one test order.");
    if (r.daily !== null && r.daily <= 0) say("stop", "budget", r, "The daily budget is zero.", "Set one.");
    if (t.has("daily") && r.daily === null) say("stop", "budget", r, "No daily budget.", "Set one.");
    if (r.start && !r.s || r.end && !r.e) say("stop", "dates", r, "A date cannot be read.", "Write dates as 2027-04-01.");
    if (r.s && r.e && r.e < r.s) say("stop", "dates", r, "It ends before it starts.", "Swap the dates.");
    if (r.s && !r.e) say("check", "dates", r, "No end date. It will keep spending until somebody stops it.", "Add an end date.");
    if (start && r.s && r.s < start || end && r.e && r.e > end) say("check", "dates", r, `It runs outside the campaign (${start ? nice(start) : "…"} to ${end ? nice(end) : "…"}).`, "Check that this is on purpose.");
    if (t.has("exclude") && /\b(new|cold|prospecting|broad|interest|interests|lookalike|nuevos|novos)\b/.test(plain(r.audience)) && !r.exclude) say("check", "audience", r, "It looks for new people but does not exclude recent buyers.", "Exclude people who already bought, or you pay to show them an ad.");
  }
  const key = new Map(); for (const r of rows) if (r.audience && r.country) { const k = [plain(r.channel), plain(r.country), plain(r.audience)].join("|"); key.set(k, [...(key.get(k) || []), r]); }
  for (const g of key.values()) if (g.length > 1) say("check", "audience", g[0], `${g.length} ad sets go after the same people ("${g[0].audience}").`, "Join them, or they compete with each other.");
  const names = new Map(); for (const r of rows) { const k = plain(r.campaign), v = names.get(k) || new Set(); v.add(r.campaign); names.set(k, v); } for (const v of names.values()) if (v.size > 1) say("check", "name", null, `The same campaign is written in ${v.size} ways: ${[...v].join(" / ")}.`, "Use one spelling, or the report splits it.");
  if (unsure) say("check", "dates", null, "Dates like 03/04 were read as day/month.", "Write them as 2027-04-03 to be sure.");
  const total = rows.reduce((s, r) => s + (r.daily > 0 && r.s && r.e && r.e >= r.s ? r.daily * (daysBetween(r.s, r.e) + 1) : 0), 0);
  if (budget && total && Math.abs(total - budget) / budget > 0.02) say(total > budget ? "stop" : "check", "budget", null, `The daily budgets add up to ${money(total, currency)}, but the plan says ${money(budget, currency)}.`, total > budget ? "Lower the daily budgets or raise the plan." : `${money(budget - total, currency)} would be left unspent.`);
  const f = feed.trim() ? checkFeed(feed) : null; if (f) found.push(...f.found);
  const stops = found.filter((x) => x.level === "stop"), checks = found.filter((x) => x.level === "check"), bad = new Set(stops.map((x) => x.area));
  const areas = ["country", "link", "tracking", "budget", "dates"].map((a) => ({ area: a, ok: !bad.has(a), warn: checks.some((x) => x.area === a) }));
  return { rows, total, stops, checks, found: [...stops, ...checks], areas, ready: !stops.length, feed: f, notes: ["Salida reads the plan, not the ad platform. After launch, open one ad and click it yourself.", "It cannot tell if the tag on your site fires. Send one test order and look for it in the platform."] };
}
// Only fixes that cannot change the meaning are automatic. A missing conversion event is a person's decision.
export function safeFixes(text) {
  const t = readTable(text, COLS), rows = need(t, COLS), keys = Object.keys(COLS).filter((k) => t.has(k)); let n = 0;
  const out = rows.map((r) => { const u = link(r.url); if (!u) return r; const before = r.url, p = u.searchParams, auto = buildLink(r.url, { channel: r.channel, campaign: r.campaign, content: r.adset }), a = new URL(auto).searchParams; if (u.protocol === "http:") u.protocol = "https:"; for (const k of ["utm_source", "utm_medium", "utm_campaign"]) { const v = p.get(k); p.set(k, v ? v.trim().toLowerCase().replace(/\s+/g, "_") : a.get(k)); } const ch = plain(r.channel); if (SOCIAL.includes(ch) && ch !== "youtube" && !/^(.*cp.*|ppc|retargeting|paid.*)$/i.test(p.get("utm_medium"))) p.set("utm_medium", "paid_social"); const now = u.toString(); if (now !== before && now !== new URL(before).toString()) n++; else return r; return { ...r, url: now }; });
  return { text: toCsv([keys.map((k) => COLS[k].label), ...out.map((r) => keys.map((k) => r[k] ?? ""))]), changed: n };
}
const FEED = { id: C("id", ["id"], { required: true }), title: C("title", ["title"], { required: true }), description: C("description", ["description"]), link: C("link", ["link"], { required: true }), image: C("image_link", ["image link"]), price: C("price", ["price"], { required: true }), availability: C("availability", ["availability"]), gtin: C("gtin", ["gtin"]) };
export function checkFeed(text) {
  const t = readTable(text, FEED), rows = need(t, FEED), found = [], ids = new Map(), say = (level, r, message, fix) => found.push({ level, area: "feed", row: r?.id || null, line: null, message, fix });
  for (const r of rows) {
    ids.set(r.id, (ids.get(r.id) || 0) + 1);
    if (!r.title) say("stop", r, "Product without a title.", "Add one: brand, what it is, size."); else if (r.title.length > 150) say("check", r, "The title is over 150 characters.", "Google cuts it. Put the important words first."); else if (r.title.length > 8 && r.title === r.title.toUpperCase()) say("check", r, "The title is all in capitals.", "Google can reject it.");
    if (!/^\d+([.,]\d{1,2})? ?[A-Z]{3}$/.test(r.price)) say("stop", r, `The price "${r.price}" has no currency code.`, 'Write it as "24.00 EUR".');
    if (!link(r.link)) say("stop", r, "The product link is not complete.", "Use the full https address.");
    if (t.has("image") && !link(r.image)) say("stop", r, "No product image.", "Google Shopping needs one.");
    if (t.has("availability") && !/^(in[_ ]stock|out[_ ]of[_ ]stock|preorder|backorder)$/i.test(r.availability)) say("stop", r, `Availability "${r.availability}" is not a valid value.`, "Use in_stock, out_of_stock, preorder or backorder.");
  }
  for (const [id, n] of ids) if (n > 1) say("stop", { id }, `The id ${id} is used ${n} times.`, "Each product needs its own.");
  return { products: rows.length, found };
}
export const salidaItems = (r) => [...new Map(r.rows.filter((x) => x.s).map((x) => [x.campaign, x])).values()].map((x) => { const mine = r.stops.filter((s) => s.line === null || r.rows[s.line - 1].campaign === x.campaign); return { id: `salida:${x.campaign}`, tool: "salida", kind: "launch", title: `Launch ${x.campaign}`, date: x.s, channel: x.channel, status: mine.length ? "blocked" : "ready", note: mine.length ? mine.map((s) => s.message).join(" ") : "Checked: country, link, tracking, budget and dates." }; });
