// Dates as whole days in UTC, so nothing moves by a day because of a time zone.
const DAY = 86400000, MON = { jan: 1, ene: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dic: 12, dez: 12 };
const make = (y, m, d) => { const t = Date.UTC(y, m - 1, d), x = new Date(t); return x.getUTCFullYear() === +y && x.getUTCMonth() === m - 1 && x.getUTCDate() === +d ? x.toISOString().slice(0, 10) : null; };

// 03/04 can be 3 April or 4 March. The whole column decides; if nothing decides, day first, and "unsure" is true.
export function dateOrder(values) { let day = false, month = false; for (const v of values) { const m = String(v).trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}/); if (m) { if (+m[1] > 12) day = true; if (+m[2] > 12) month = true; } } return { order: month && !day ? "mdy" : "dmy", unsure: !day && !month && values.some((v) => /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}/.test(String(v).trim())) }; }
export function parseDate(v, order = "dmy") {
  const s = String(v ?? "").trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T ])/))) return make(m[1], +m[2], m[3]);
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return make(m[1], +m[2], m[3]);
  if ((m = s.match(/^(\d{4})-(\d{2})$/))) return make(m[1], +m[2], 1);
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/))) return order === "mdy" ? make(m[3], +m[1], m[2]) : make(m[3], +m[2], m[1]);
  if ((m = s.match(/^(\d{1,2})\.? (?:de )?([a-zñç]{3})[a-zñç]*\.?,? (?:de )?(\d{4})$/i)) && MON[m[2].toLowerCase()]) return make(m[3], MON[m[2].toLowerCase()], m[1]);
  if ((m = s.match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/i)) && MON[m[1].toLowerCase()]) return make(m[3], MON[m[1].toLowerCase()], m[2]);
  return null;
}
export const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const weekday = (iso) => new Date(iso).getUTCDay();
export const isWeekend = (iso) => [0, 6].includes(weekday(iso));
export const nice = (iso) => `${+iso.slice(8)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+iso.slice(5, 7) - 1]}`;
