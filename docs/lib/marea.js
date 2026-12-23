// Marea: is this search trend still growing, near the top, or already over? Reads the "Interest over time" CSV from Google Trends.
import { parseCsv, toNumber } from "./csv.js";
import { plain } from "./table.js";
import { parseDate, dateOrder, daysBetween, addDays } from "./dates.js";
const mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1), HEAD = /^(week|day|month|date|time|semana|dia|mes|fecha|data)$/;
export const STAGES = { early: "Rising", top: "Near the top", over: "Past its peak", flat: "Flat", small: "Too small to read" };

export function readTrends(text) {
  const { rows } = parseCsv(text), at = rows.findIndex((r) => HEAD.test(plain(r[0])) && r.length > 1);
  if (at < 0) throw new Error('This does not look like a Google Trends export. Open a comparison in Google Trends and download "Interest over time".');
  const body = rows.slice(at + 1).filter((r) => /\d{4}/.test(r[0])), { order } = dateOrder(body.map((r) => r[0])), dates = body.map((r) => parseDate(r[0], order));
  if (body.length < 3 || dates.some((d) => !d)) throw new Error("Marea could not read the dates in this file.");
  const place = (rows[at][1].match(/\(([^)]+)\)\s*$/) || [])[1] || null;
  return { dates, place, terms: rows[at].slice(1).map((h, j) => ({ term: h.replace(/:\s*\([^)]*\)\s*$/, "").trim(), values: body.map((r) => /^<\s*1$/.test((r[j + 1] || "").trim()) ? 0.5 : toNumber(r[j + 1]) ?? 0) })).filter((t) => t.term) };
}

export function readTide(text) {
  const { dates, terms, place } = readTrends(text), step = daysBetween(dates.at(-2), dates.at(-1)), n = step <= 1 ? 28 : step <= 8 ? 4 : 1, unit = step <= 1 ? "day" : step <= 8 ? "week" : "month", year = step <= 1 ? 364 : step <= 8 ? 52 : 12;
  const out = terms.map(({ term, values: v }) => {
    const L = v.length, now = mean(v.slice(-n)), before = mean(v.slice(-2 * n, -n)), change = before > 0 ? now / before - 1 : null, peakAt = v.lastIndexOf(Math.max(...v)), peak = v[peakAt], since = L - 1 - peakAt;
    const h = Math.max(1, Math.floor(n / 2)), a = mean(v.slice(-h)), b = mean(v.slice(-2 * h, -h)), c = mean(v.slice(-3 * h, -2 * h)), slowing = n > 1 && b > 0 && c > 0 && a / b < b / c * 0.8;
    const lastYear = L >= year + 2 * n ? (() => { const x = mean(v.slice(L - year - n, L - year)), y = mean(v.slice(L - year - 2 * n, L - year - n)); return y > 0 ? x / y - 1 : null; })() : undefined;
    let stage = "flat";
    if (L < 3 * n || peak < 8 || before < 2) stage = "small"; else if (since >= n && now < peak * 0.8) stage = "over"; else if (change >= 0.25) stage = slowing || a < b ? "top" : "early"; else if (change <= -0.2) stage = "over";
    const seasonal = (stage === "early" || stage === "top") && lastYear !== undefined && lastYear >= 0.25;
    const why = { early: `Interest went up ${pc(change).replace("+", "")} against the ${label(n, unit)} before, and the latest ${h > 1 ? h + " " + unit + "s are" : unit + " is"} the strongest.`, top: `Up ${pc(change).replace("+", "")}, but the climb is slowing down.`, over: `It peaked ${since} ${unit}${since === 1 ? "" : "s"} ago and is now at ${Math.round(now / peak * 100)}% of that.`, flat: `It moved ${pc(change ?? 0)} against the ${label(n, unit)} before. That is normal noise.`, small: "There is too little search volume, or too little history, to say anything." }[stage];
    const act = { early: seasonal ? "Publish now, and expect it to fall again: it did the same last year." : "Publish this week, while it is still growing.", top: "Only if the piece is ready. A slow production will arrive late.", over: "Skip it, or keep it for next year if it is seasonal.", flat: "Good for a steady page, not for a quick post.", small: "Try a broader term or a bigger place." }[stage];
    return { term, values: v, stage, change, seasonal, lastYear, peakAt, why, act };
  });
  const rank = ["early", "top", "flat", "over", "small"]; out.sort((x, y) => rank.indexOf(x.stage) - rank.indexOf(y.stage) || (y.change ?? 0) - (x.change ?? 0));
  return { dates, place, unit, window: n, terms: out, best: out[0].stage === "early" || out[0].stage === "top" ? out[0] : null, notes: ["Google Trends shows interest from 0 to 100, not the number of searches. +180% means interest nearly tripled, not that many people search for it.", "The last point can be a half-finished " + unit + ". Leave it out if it looks odd."] };
}
const pc = (x) => (x >= 0 ? "+" : "") + Math.round(x * 100) + "%", label = (n, u) => n > 1 ? `${n} ${u}s` : u;
export const mareaItems = (r, today) => r.terms.filter((t) => t.stage === "early").map((t) => ({ id: `marea:${t.term}`, tool: "marea", kind: "trend", title: `Publish on "${t.term}"`, date: addDays(today, 3), end: addDays(today, 7), note: `${t.why} ${t.act}` }));
