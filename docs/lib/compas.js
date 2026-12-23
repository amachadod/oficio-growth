// Compás: puts what every tool produced on one calendar, and says what clashes before it happens.
import { readTable, need, plain, toCsv } from "./table.js";
import { cleanCampaign, addItems, KINDS } from "./campaign.js";
import { addDays, daysBetween, isWeekend, nice, parseDate, dateOrder } from "./dates.js";
const COLS = { date: { names: ["date", "fecha", "data", "publish date", "day"], required: true, label: "Date" }, title: { names: ["title", "post", "what", "titulo", "que", "content", "name"], required: true, label: "Title" }, time: { names: ["time", "hour", "hora"] }, channel: { names: ["channel", "network", "platform", "canal", "red"] }, kind: { names: ["type", "kind", "tipo"] }, note: { names: ["note", "notes", "notas"] } };
export function importPlan(campaign, text) {
  const t = readTable(text, COLS), rows = need(t, COLS), { order, unsure } = dateOrder(rows.map((r) => r.date)); let bad = 0;
  const items = rows.map((r) => { const date = parseDate(r.date, order); if (!date) bad++; const k = plain(r.kind); return { id: `compas:${date || "nodate"}:${plain(r.channel).replace(/ /g, "-")}:${plain(r.title).replace(/ /g, "-").slice(0, 60)}`, tool: "compas", kind: KINDS.includes(k) ? k : "post", title: r.title, date, time: r.time, channel: r.channel, note: r.note, status: "todo" }; });
  return { campaign: addItems(campaign, items), added: items.length, undated: bad, warning: unsure ? "Dates like 03/04 were read as day/month." : null };
}
export function calendar(raw) {
  const c = cleanCampaign(raw), items = [...c.items].sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || (a.time || "").localeCompare(b.time || "")), dated = items.filter((i) => i.date), clash = [];
  const add = (level, what, fix, ids) => clash.push({ level, what, fix, ids });
  const launch = dated.find((i) => i.kind === "launch"), start = launch?.date || c.start;
  for (const i of dated) {
    if (i.status === "blocked") add("stop", `"${i.title}" is blocked${i.kind === "launch" ? `, and it goes live on ${nice(i.date)}` : ""}.`, "Fix what Salida found, then mark it ready.", [i.id]);
    if (["page", "task", "launch"].includes(i.kind) && i.status !== "done" && isWeekend(i.date)) add("check", `"${i.title}" falls on a weekend.`, `Move it to ${nice(addDays(i.date, new Date(i.date).getUTCDay() === 6 ? 2 : 1))}, or make sure someone is working.`, [i.id]);
    if (c.end && i.date > c.end && ["post", "ads", "launch", "video"].includes(i.kind)) add("check", `"${i.title}" is after the campaign ends.`, `The campaign ends on ${nice(c.end)}.`, [i.id]);
  }
  if (start) for (const i of dated) if (i.kind === "video" && i.status !== "done" && i.date > start) add("check", `"${i.title}" is planned after the launch.`, `The ads start on ${nice(start)}. The video should be ready before.`, [i.id]);
  const slot = new Map(); for (const i of dated) if (i.channel && ["post", "email", "video"].includes(i.kind)) { const k = `${i.date}|${plain(i.channel)}`; slot.set(k, [...(slot.get(k) || []), i]); }
  for (const g of slot.values()) if (g.length > 1) add("check", `${g.length} things on ${g[0].channel} on ${nice(g[0].date)}.`, "Spread them, or they compete with each other.", g.map((i) => i.id));
  const posts = dated.filter((i) => ["post", "video", "email"].includes(i.kind) && (!c.start || i.date >= c.start) && (!c.end || i.date <= c.end)); for (let k = 1; k < posts.length; k++) { const gap = daysBetween(posts[k - 1].date, posts[k].date); if (gap > 7) add("info", `Nothing is published between ${nice(posts[k - 1].date)} and ${nice(posts[k].date)}.`, "Fine if it is on purpose.", [posts[k - 1].id, posts[k].id]); }
  const undated = items.filter((i) => !i.date); if (undated.length) add("info", `${undated.length} without a date.`, "Give them a date or they will not reach your calendar.", undated.map((i) => i.id));
  const order = ["stop", "check", "info"]; clash.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
  return { campaign: c, items, dated, clash, tools: [...new Set(items.map((i) => i.tool))], from: dated[0]?.date || null, to: dated.reduce((m, i) => ((i.end || i.date) > m ? i.end || i.date : m), "") || null };
}
export const calendarCsv = (r) => toCsv([["Date", "Time", "Title", "Type", "Channel", "Status", "From", "Note"], ...r.items.map((i) => [i.date || "", i.time || "", i.title, i.kind, i.channel || "", i.status, i.tool, i.note])]);
