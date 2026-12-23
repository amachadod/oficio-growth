// Writes a calendar file that Google Calendar, Outlook and Apple Calendar can import. Importing it again updates events instead of doubling them, because every event keeps the same UID.
import { addDays } from "./dates.js";
const esc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
const fold = (line) => { const e = new TextEncoder(); let out = "", n = 0; for (const ch of line) { const b = e.encode(ch).length; if (n + b > 74) { out += "\r\n "; n = 1; } out += ch; n += b; } return out; };
const d8 = (iso) => iso.replace(/-/g, "");
export function toIcs(campaign, { stamp = new Date().toISOString() } = {}) {
  const st = stamp.replace(/[-:]/g, "").slice(0, 15) + "Z", L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Oficio Growth//Compas//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(campaign.name)}`];
  for (const i of campaign.items) {
    if (!i.date) continue;
    L.push("BEGIN:VEVENT", `UID:${i.id.replace(/[^\w:.-]/g, "-")}@oficio-growth`, `DTSTAMP:${st}`);
    if (i.time && !i.end) { const [h, m] = i.time.split(":").map(Number), t = h * 60 + m + 30, over = t >= 1440; L.push(`DTSTART:${d8(i.date)}T${i.time.replace(":", "")}00`, `DTEND:${d8(over ? addDays(i.date, 1) : i.date)}T${String(Math.floor((t % 1440) / 60)).padStart(2, "0")}${String(t % 60).padStart(2, "0")}00`); }
    else L.push(`DTSTART;VALUE=DATE:${d8(i.date)}`, `DTEND;VALUE=DATE:${d8(addDays(i.end || i.date, 1))}`);
    L.push(`SUMMARY:${esc((i.status === "blocked" ? "BLOCKED: " : "") + i.title)}`, `DESCRIPTION:${esc([i.note, `From ${i.tool}`, i.channel && `Channel: ${i.channel}`].filter(Boolean).join("\n"))}`, `CATEGORIES:${esc(i.kind)}`, "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  return [...L, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
