// ADW/Route.js — the clock of the route, from the date primitives of the runtime (no
// calendar written here). Three pure functions of a moment given: nothing is read from
// the zone or the clock of the host. No decision lives in this file.
const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const shanghai = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Shanghai",
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Milliseconds since the epoch of a date and a time of day, UTC.
export const utcMs = (year) => (month) => (day) => (hour) => (minute) => Date.UTC(year, month - 1, day, hour, minute);

// `2026-12-12T09:40:05.000Z`
export const utcStamp = (ms) => new Date(ms).toISOString();
// The milliseconds of a stamp of the form above (NaN when the text is no stamp).
export const stampMs = (text) => Date.parse(text);

// The clock of Shanghai (UTC+8, no saving time) at a moment: the day of the week (0 Sunday),
// the minutes of the day, and a stamp.
export const shanghaiOf = (ms) => {
  const p = Object.fromEntries(shanghai.formatToParts(new Date(ms)).map((part) => [part.type, part.value]));
  return {
    weekday: NAMES.indexOf(p.weekday),
    minutes: Number(p.hour) * 60 + Number(p.minute),
    stamp: `${p.weekday} ${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`,
  };
};
