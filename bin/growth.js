#!/usr/bin/env node
// growth <tool> <file> [options]. Reads a file, prints the answer, and with --campaign adds the result to the shared campaign file.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadDotEnv, getConfig } from "../src/config.js";
import { cleanCampaign, addItems, money } from "../src/campaign.js";
import { readTide, mareaItems, STAGES } from "../src/marea.js";
import { findPages, briefMarkdown, faroItems } from "../src/faro.js";
import { hold, checkOpening, openings, ganchoItems } from "../src/gancho.js";
import { calendar, calendarCsv, importPlan } from "../src/compas.js";
import { checkLaunch, safeFixes, salidaItems } from "../src/salida.js";
import { pace, caudalItems } from "../src/caudal.js";
import { sift, negativesText, cribaItems } from "../src/criba.js";
import { duel, dueloItems } from "../src/duelo.js";
import { follow, embudoItems } from "../src/embudo.js";
import { toIcs } from "../src/ics.js";
import { draft } from "../src/ai.js";

export const HELP = `growth <tool> <file.csv> [options]

  marea   trends.csv                         is it still growing?
  faro    keywords.csv --brand "Name" --min 400 [--ai]
  gancho  retention.csv --line "First words" --product matcha --problem ".." --result ".." [--ai]
  compas  campaign.json --ics out.ics [--plan posts.csv]
  salida  plan.csv --budget 900 [--feed feed.csv] [--fix fixed.csv]
  caudal  spend.csv --budget 900 --start 2027-04-01 --end 2027-04-30
  criba   search-terms.csv --brand "Name" [--negatives out.txt]
  duelo   test.json                          {"a":{"shown":762,"wins":16},"b":{...},"days":14}
  embudo  funnel.csv --value 32

  --campaign campaign.json   add the result to the shared campaign file
  --today 2027-04-12         use another date as today
  --currency EUR             EUR, USD, GBP...`;
export function parseArgs(argv) { const o = { _: [] }; for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith("--")) { const k = argv[i].slice(2); o[k] = argv[i + 1] === undefined || argv[i + 1].startsWith("--") ? true : argv[++i]; } else o._.push(argv[i]); } return o; }
const num = (v) => (v === undefined || v === true ? undefined : Number(v)), bullets = (a) => a.map((x) => `  - ${x}`).join("\n");

export async function run(tool, text, o = {}, { read = (f) => readFileSync(f, "utf8"), write = (f, t) => writeFileSync(f, t), env = process.env, fetchImpl } = {}) {
  const today = typeof o.today === "string" ? o.today : new Date().toISOString().slice(0, 10), currency = typeof o.currency === "string" ? o.currency : "EUR", L = []; let items = [];
  if (tool === "marea") { const r = readTide(text); r.terms.forEach((t) => L.push(`${STAGES[t.stage].padEnd(18)} ${t.term}${t.seasonal ? " (seasonal)" : ""}\n  ${t.why}\n  ${t.act}`)); L.push(bullets(r.notes)); items = mareaItems(r, today); }
  else if (tool === "faro") { const r = findPages(text, { brand: o.brand || "", min: num(o.min) ?? 100, pages: o.pages ? read(o.pages) : "" }); L.push(`${r.write.length} pages worth writing, ${r.improve.length} to improve.\n`); r.write.forEach((g, i) => L.push(`${i + 1}. ${g.main} (${g.demand.toLocaleString("en-US")})`)); if (r.write[0]) L.push("\n--- Brief for the first one ---\n" + briefMarkdown(r.write[0])); if (o.ai && r.write[0]) { const c = getConfig(env), d = await draft("outline", { searches: r.write[0].queries }, { apiKey: c.anthropicKey, model: c.model, fetchImpl }); L.push(`--- Draft by Claude, check before using ---\n${d.title}\n${d.answer}\n${bullets(d.sections)}${d.unknown.length ? `\n  ! Numbers nobody gave it: ${d.unknown.join(", ")}` : ""}`); } items = faroItems(r, today); }
  else if (tool === "gancho") { const r = hold(text, { views: num(o.views) }); r.versions.forEach((v) => L.push(`${v.name}: ${Math.round(v.keep3)}% still watching at second 3. Biggest loss between ${v.drop.from} and ${v.drop.to} s (${Math.round(v.drop.lost)} points).`)); if (r.gain > 0) L.push(`"${r.best.name}" keeps ${Math.round(r.gain)} points more.`); if (typeof o.line === "string") { const c = checkOpening(o.line, { product: o.product || "" }); L.push(`\nHeard in 3 seconds: "${c.heard}"`, c.problems.length ? bullets(c.problems.map((p) => `${p.what} ${p.fix}`)) : "  No problems found in the words."); } const facts = { product: o.product, problem: o.problem, result: o.result, audience: o.audience }; const op = openings(facts); if (op.length) L.push("\nOpenings from your own words:\n" + bullets(op.map((x) => `${x.kind}: "${x.line}" ${x.frame}`))); if (o.ai) { const c = getConfig(env); L.push("\nDrafts by Claude, check before using:\n" + bullets((await draft("openings", facts, { apiKey: c.anthropicKey, model: c.model, fetchImpl })).map((x) => `"${x.line}" ${x.frame}${x.unknown.length ? ` ! Numbers nobody gave it: ${x.unknown.join(", ")}` : ""}`))); } L.push(bullets(r.notes)); items = ganchoItems(r, today); }
  else if (tool === "compas") { let c = cleanCampaign(JSON.parse(text)); if (o.plan) { const p = importPlan(c, read(o.plan)); c = p.campaign; L.push(`${p.added} added from the plan.`); } const r = calendar(c); r.items.forEach((i) => L.push(`${i.date || "no date   "}  ${i.status.padEnd(7)} ${i.tool.padEnd(12)} ${i.title}`)); L.push(r.clash.length ? "\nTo look at:\n" + bullets(r.clash.map((x) => `${x.what} ${x.fix}`)) : "\nNothing clashes."); if (typeof o.ics === "string") { write(o.ics, toIcs(c)); L.push(`Calendar written to ${o.ics}`); } if (typeof o.csv === "string") write(o.csv, calendarCsv(r)); }
  else if (tool === "salida") { if (typeof o.fix === "string") { const f = safeFixes(text); write(o.fix, f.text); L.push(`${f.changed} links fixed in ${o.fix}. Read it before uploading.`); text = f.text; } const r = checkLaunch(text, { budget: num(o.budget), start: o.start || null, end: o.end || null, currency, feed: o.feed ? read(o.feed) : "" }); L.push(r.ready ? "Ready to launch." : `Not yet: ${r.stops.length} mistake${r.stops.length === 1 ? "" : "s"} to fix.`); r.found.forEach((x) => L.push(`  ${x.level === "stop" ? "STOP " : "check"} ${x.area}${x.row ? ` (${x.row})` : ""}: ${x.message} ${x.fix}`)); L.push(bullets(r.notes)); items = salidaItems(r); }
  else if (tool === "caudal") { const r = pace(text, { budget: num(o.budget), start: o.start, end: o.end, currency }); L.push(r.say, r.act, bullets(r.notes)); items = caudalItems(r); }
  else if (tool === "criba") { const r = sift(text, { currency, brand: o.brand || "" }); L.push(`${money(r.wasted, currency)} of ${money(r.cost, currency)} went to ${r.waste.length} searches that do not sell.`); r.waste.forEach((t) => L.push(`  ${money(t.cost, currency).padEnd(8)} ${t.term}: ${t.why}`)); if (r.negatives.length) L.push("\nNegative keywords:\n" + negativesText(r)); if (typeof o.negatives === "string") write(o.negatives, negativesText(r)); L.push(bullets(r.notes)); items = cribaItems(r, today); }
  else if (tool === "duelo") { const d = JSON.parse(text), r = duel(d.a, d.b, { bar: d.bar, days: d.days ?? null }); L.push(`A ${(r.rateA * 100).toFixed(1)}%   B ${(r.rateB * 100).toFixed(1)}%`, r.say, r.act, bullets([...r.warn, ...r.notes])); items = dueloItems(r, today); }
  else if (tool === "embudo") { const r = follow(text, { value: num(o.value) ?? null, currency }); L.push(r.order.map((s, i) => `${s} ${r.users[i].toLocaleString("en-US")}`).join("  >  "), r.say, r.act, bullets(r.notes)); items = embudoItems(r, today); }
  else throw new Error(`Unknown tool "${tool}".\n\n${HELP}`);
  return { text: L.join("\n"), items };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === (await import("node:fs")).realpathSync(process.argv[1])) {
  loadDotEnv(); const o = parseArgs(process.argv.slice(2)), [tool, file] = o._;
  if (!tool || !file || o.help) { console.log(HELP); process.exit(tool || o.help ? 0 : 1); }
  try { const r = await run(tool, readFileSync(file, "utf8"), o); console.log(r.text);
    if (typeof o.campaign === "string" && r.items.length) { const c = existsSync(o.campaign) ? JSON.parse(readFileSync(o.campaign, "utf8")) : { name: "My campaign" }; writeFileSync(o.campaign, JSON.stringify(addItems(c, r.items), null, 2) + "\n"); console.log(`\nAdded ${r.items.length} to ${o.campaign}. See it with: growth compas ${o.campaign}`); }
  } catch (e) { console.error(e.message); process.exit(1); }
}
