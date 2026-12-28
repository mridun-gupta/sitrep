/** Latest of the given upstream dates, never in the future; now if none parse. */
export function latestTime(dates: (string | number | undefined)[], now = Date.now()): string {
  const times = dates
    .map((d) => (d === undefined ? NaN : new Date(d).getTime()))
    .filter((t) => Number.isFinite(t))
    .map((t) => Math.min(t, now));
  return new Date(times.length ? Math.max(...times) : now).toISOString();
}
