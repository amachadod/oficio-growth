// Embudo: follows people from the first visit to the sale, shows where they leave, and says what fixing it would be worth.
import { readTable, need } from "./table.js";
import { addDays } from "./dates.js";
import { money } from "./campaign.js";
const COLS = { step: { names: ["step", "step name", "stage", "paso", "etapa", "event", "event name"], required: true, label: "Step" }, users: { names: ["users", "active users", "total users", "people", "visitors", "sessions", "usuarios", "usuarios activos", "utilizadores", "event count"], type: "number", required: true, label: "Users" }, segment: { names: ["device category", "device", "segment", "country", "channel", "dispositivo", "segmento"] } };
export function follow(text, { value = null, currency = "EUR" } = {}) {
  const t = readTable(text, COLS), rows = need(t, COLS).filter((r) => r.step && r.users !== null), order = [...new Set(rows.map((r) => r.step))], segs = t.has("segment") ? [...new Set(rows.map((r) => r.segment).filter(Boolean))] : [];
  if (order.length < 2) throw new Error("A funnel needs at least two steps.");
  const count = (step, seg) => rows.filter((r) => r.step === step && (!seg || r.segment === seg)).reduce((s, r) => s + r.users, 0), users = order.map((s) => count(s)), notes = [];
  if (!(users[0] > 0)) throw new Error("The first step has nobody in it.");
  order.forEach((s, i) => { if (i && users[i] > users[i - 1]) notes.push(`More people in "${s}" than in the step before. The steps may be in the wrong order, or one is counted twice.`); });
  const final = users.at(-1), rate = (a, b) => (b > 0 ? a / b : 0);
  const steps = order.slice(1).map((s, i) => {
    const from = users[i], to = users[i + 1], r = rate(to, from), per = segs.map((g) => ({ name: g, from: count(order[i], g), rate: rate(count(s, g), count(order[i], g)) })).filter((x) => x.from >= 30), top = per.length > 1 ? per.reduce((a, b) => (b.rate > a.rate ? b : a)) : null, low = top ? per.reduce((a, b) => (b.rate < a.rate ? b : a)) : null;
    // If the weak group did as well as your own best group at this step, how many more would reach the end?
    let extra = 0; if (top && low && top.rate > 0 && low.name !== top.name) { const more = low.from * (top.rate - low.rate); extra = more * rate(final, to); }
    return { from: order[i], to: s, people: from, stay: to, left: Math.max(0, from - to), rate: r, segments: per, best: top, worst: low, extra };
  });
  const biggest = steps.reduce((a, b) => (b.left > a.left ? b : a)), gap = steps.reduce((a, b) => (b.extra > a.extra ? b : a)), focus = gap.extra >= 0.5 ? gap : steps.reduce((a, b) => (b.rate < a.rate ? b : a)), ten = final * 0.1, m = (n) => (value ? ` (${money(n * value, currency)})` : "");
  const pc = (x) => (x * 100).toFixed(x < 0.1 ? 1 : 0) + "%", say = gap.extra >= 0.5 ? `Look at "${gap.from}" to "${gap.to}". On ${gap.worst.name} only ${pc(gap.worst.rate)} continue, against ${pc(gap.best.rate)} on ${gap.best.name}.` : `The weakest step is "${focus.from}" to "${focus.to}": ${pc(focus.rate)} continue.`;
  const act = gap.extra >= 0.5 ? `If ${gap.worst.name} worked as well as ${gap.best.name} there, you would get about ${Math.round(gap.extra)} more${m(Math.round(gap.extra))}. Open that step on ${gap.worst.name} and do it yourself.` : "Do that step yourself, on a phone, and write down every moment you hesitate.";
  notes.push(`Making any one step 10% better gives the same: about ${Math.max(1, Math.round(ten))} more at the end${m(Math.max(1, Math.round(ten)))}. So pick the step that is easiest to fix, not only the one that looks worst.`, "The biggest drop is almost always the first one. That is normal: most visitors are only looking.");
  if (final < 30) notes.push(`Only ${final} reached the end. Small numbers move a lot from week to week.`);
  return { order, users, steps, total: users[0], final, overall: rate(final, users[0]), biggest, focus, say, act, segments: segs, value, currency, notes };
}
export const embudoItems = (r, today) => [{ id: "embudo:fix", tool: "embudo", kind: "funnel", title: `Fix the step "${r.focus.from}" to "${r.focus.to}"`, date: addDays(today, 2), note: `${r.say} ${r.act}` }];
