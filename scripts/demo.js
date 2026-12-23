// Runs the nine tools on the fictional campaign, one after another, and ends with the calendar they fill together.
import { readFileSync } from "node:fs";
import { run } from "../bin/growth.js";
import { addItems, cleanCampaign } from "../src/campaign.js";
const ex = (f) => readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8"), read = (f) => ex(f);
let c = cleanCampaign({ name: "Matcha at home", start: "2027-04-01", end: "2027-04-30", budget: 900 });
const steps = [["marea", "marea-google-trends.csv", { today: "2027-03-21" }], ["faro", "faro-keyword-planner.csv", { brand: "Kettle and Co", min: "400", today: "2027-03-21" }], ["gancho", "gancho-retention.csv", { today: "2027-03-24", line: "Hi everyone, welcome back", product: "matcha", problem: "bitter matcha", result: "a smooth matcha in two minutes" }], ["salida", "salida-plan.csv", { budget: "900", feed: "salida-feed.csv" }], ["caudal", "caudal-spend.csv", { budget: "900", start: "2027-04-01", end: "2027-04-30" }], ["criba", "criba-search-terms.csv", { brand: "Kettle and Co", today: "2027-04-12" }], ["duelo", "duelo-test.json", { today: "2027-04-14" }], ["embudo", "embudo-funnel.csv", { value: "32", today: "2027-04-14" }]];
for (const [tool, file, o] of steps) { const r = await run(tool, ex(file), o, { read }); console.log(`\n===== ${tool.toUpperCase()} =====\n${r.text}`); c = addItems(c, r.items); }
console.log(`\n===== COMPAS: one calendar =====\n${(await run("compas", JSON.stringify(c))).text}\n\nEverything above is a fictional campaign.`);
