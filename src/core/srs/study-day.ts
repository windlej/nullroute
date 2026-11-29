const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Minutes east of UTC for the machine's local zone at `ts`. */
export function localOffsetMinutes(ts: number): number {
  return -new Date(ts).getTimezoneOffset();
}

/** The study-day date (YYYY-MM-DD) a timestamp belongs to. A study day runs from the rollover hour to the next one, in local time. */
export function studyDay(ts: number, rolloverHour = 4, utcOffsetMinutes = localOffsetMinutes(ts)): string {
  const shifted = ts + utcOffsetMinutes * 60_000 - rolloverHour * HOUR;
  return new Date(shifted).toISOString().slice(0, 10);
}

/** The instant the current study day ends (the next rollover), in epoch milliseconds. */
export function studyDayEnd(ts: number, rolloverHour = 4, utcOffsetMinutes = localOffsetMinutes(ts)): number {
  const shifted = ts + utcOffsetMinutes * 60_000 - rolloverHour * HOUR;
  const nextStartShifted = (Math.floor(shifted / DAY) + 1) * DAY;
  return nextStartShifted - utcOffsetMinutes * 60_000 + rolloverHour * HOUR;
}
