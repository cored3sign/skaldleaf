// Local calendar dates as YYYY-MM-DD.

export const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const dayNumber = (iso: string) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso.trim());
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 : null;
};

/** Days from `now` to a YYYY-MM-DD date; null when either isn't a readable date. */
export function daysLeft(deadline: string, now: string = today()): number | null {
  const d = dayNumber(deadline);
  const t = dayNumber(now);
  return d === null || t === null ? null : d - t;
}
