// Gancho: finds where a short video loses people in the first seconds, checks the opening line, and compares two versions.
import { plain } from "./table.js";
import { parseCsv, toNumber, detectDecimal } from "./csv.js";
import { addDays } from "./dates.js";
const WPS = 2.6; // a normal speaking pace: about 2.6 words a second
export function readRetention(text) {
  const { rows } = parseCsv(text), at = rows.findIndex((r) => /^(second|seconds|sec|time|segundo|segundos|tiempo|tempo|elapsed)/.test(plain(r[0])) && r.length > 1);
  if (at < 0) throw new Error("Gancho needs a first column with the second (0, 1, 2…) and one column per version with the % still watching.");
  const body = rows.slice(at + 1), dec = detectDecimal(body.flatMap((r) => r.slice(1))), sec = (v) => { const m = String(v).trim().match(/^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/); return m ? +(m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : toNumber(v, dec); };
  const versions = rows[at].slice(1).map((name, j) => { let p = body.map((r) => [sec(r[0]), toNumber(r[j + 1], dec)]).filter(([s, v]) => s !== null && v !== null).sort((a, b) => a[0] - b[0]); if (p.length && Math.max(...p.map((x) => x[1])) <= 2) p = p.map(([s, v]) => [s, v * 100]); return { name: name.trim() || `Version ${j + 1}`, points: p }; }).filter((v) => v.points.length > 2);
  if (!versions.length) throw new Error("Gancho found the seconds but no numbers next to them.");
  return versions;
}
const at = (p, s) => { if (s <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (p[i][0] >= s) { const [a, x] = p[i - 1], [b, y] = p[i]; return x + (y - x) * (s - a) / (b - a || 1); } return null; };
export function hold(text, { views } = {}) {
  const v = readRetention(text).map(({ name, points }) => { const end = points.at(-1)[0], keep3 = at(points, 3); let drop = { from: 0, to: 1, lost: 0 }; for (let s = 0; s + 1 <= Math.min(10, end); s++) { const lost = at(points, s) - at(points, s + 1); if (lost > drop.lost) drop = { from: s, to: s + 1, lost }; } let area = 0; for (let i = 1; i < points.length; i++) area += (points[i][0] - points[i - 1][0]) * (points[i][1] + points[i - 1][1]) / 200; return { name, points, keep3, drop, seconds: area, end }; });
  if (v.some((x) => x.keep3 === null)) throw new Error("The video data stops before second 3.");
  const first = v[0], best = v.reduce((a, b) => (b.keep3 > a.keep3 ? b : a)), gain = best.keep3 - first.keep3, notes = [];
  if (views && views < 1000) notes.push(`With ${views} views the curve can still move a lot. Wait for about 1,000 before deciding.`); else if (!views) notes.push("Check that both versions have at least 1,000 views before you trust the difference.");
  notes.push("Compare versions only if they ran on the same platform, to a similar audience, in the same weeks.");
  return { versions: v, best, gain, notes };
}
const RULES = [
  ["greeting", /^(hi|hey|hello|welcome|good morning|hola|buenas|bienvenid|ola|oi|bem vind)/, "It starts with a greeting.", "Cut it. Start with the thing people came for."],
  ["intro", /\b(my name is|i m [a-z]+ (and|from)|we are|i am [a-z]+ (and|from)|me llamo|mi nombre es|soy [a-z]+ (y|de)|somos|chamo me|meu nome)\b/, "It introduces who is talking.", "Say who you are later, when people care."],
  ["preview", /\b(in this video|today i|today we|en este video|hoy (te|os|vamos|quiero)|neste video|hoje vou)\b/, "It announces the video instead of starting it.", "Show the result first, then explain."],
  ["filler", /^(so|ok|okay|well|um|bueno|pues|vale|entao|bom)\b/, "It starts with a filler word.", "Delete the first word."],
];
export function checkOpening(line, { product = "" } = {}) {
  const p = plain(line), words = p.split(" ").filter(Boolean), heard = words.slice(0, Math.round(3 * WPS)), found = [];
  if (!words.length) return { heard: "", problems: [], seconds: 0 };
  for (const [id, re, what, fix] of RULES) if (re.test(p.slice(0, 160))) found.push({ id, what, fix });
  const key = plain(product).split(" ").filter((w) => w.length > 3); if (key.length && !key.some((w) => heard.join(" ").includes(w))) found.push({ id: "late", what: `In the first 3 seconds nobody hears "${String(product).trim()}".`, fix: "Say it, or show it in the first frame." });
  const first = String(line).split(/[.!?¿¡\n]/).map((s) => s.trim()).filter(Boolean)[0] || "", n = plain(first).split(" ").length; if (n > 14) found.push({ id: "long", what: `The first sentence takes about ${(n / WPS).toFixed(0)} seconds to say.`, fix: "Keep it under 10 words." });
  return { heard: String(line).trim().split(/\s+/).slice(0, heard.length).join(" "), problems: found, seconds: words.length / WPS };
}
// Four openings made only from what you typed. Nothing is added, so nothing has to be fact-checked except your own words.
export function openings({ product = "", problem = "", result = "", audience = "" } = {}) {
  const t = (s) => String(s).trim().replace(/[.!?]+$/, "").slice(0, 90), up = (s) => s.charAt(0).toUpperCase() + s.slice(1), P = t(product), X = t(problem), R = t(result), A = t(audience), o = [];
  if (R) o.push({ kind: "Result first", line: `${up(R)}. Here is how.`, frame: `The finished ${P || "result"}, close up, already moving.` });
  if (X) o.push({ kind: "The problem", line: `${up(X)}? Watch this.`, frame: `The problem happening, no intro.` });
  if (X && P) o.push({ kind: "Before and after", line: `Before: ${X}. After: ${P}.`, frame: "Split the first second in two shots." });
  if (A && P) o.push({ kind: "Call them by name", line: `${up(A)}, this ${P} is for you.`, frame: `Someone who looks like your ${A}, holding it.` });
  return o;
}
export const ganchoItems = (r, today) => [{ id: "gancho:opening", tool: "gancho", kind: "video", title: `Use the opening "${r.best.name}"`, date: addDays(today, 1), channel: "Short video", note: `${Math.round(r.best.keep3)}% still watching at second 3${r.gain > 0 ? `, ${Math.round(r.gain)} points more than "${r.versions[0].name}"` : ""}.` }];
