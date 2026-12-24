export const minute = 60_000;
export const hour = 60 * minute;
export const presets = { '24h': 24, '72h': 72, '7d': 168 };
export type DatePreset = keyof typeof presets;
export const iso = (ms: number) => new Date(ms).toISOString();
export const parseISODate = (value: string) => {
  const date = new Date(value);
  if (!Number.isFinite(+date) || !/(Z|[+-]\d\d:\d\d)$/.test(value))
    throw new Error('Expected an ISO instant');
  return date;
};
export const resolvePresetRange = (preset: DatePreset, now: number, fixedEnd?: number) => {
  const end = fixedEnd ?? now;
  return { from: iso(end - presets[preset] * hour), to: iso(end) };
};
export function localTime(timeZone: string) {
  const time = { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
  const date = { timeZone, day: 'numeric', month: 'short' } as const;
  const format = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat('en-GB', options);
    return (instant: number | string) => formatter.format(new Date(instant));
  };
  return {
    time: format(time),
    date: format(date),
    stamp: format({ ...date, ...time }),
    detailed: format({
      ...date,
      ...time,
      year: 'numeric',
      second: '2-digit',
      timeZoneName: 'shortOffset'
    })
  };
}
export function freshness(timestamp: string, now: number, cadence?: number) {
  const elapsed = now - Date.parse(timestamp);
  const m = Math.floor(elapsed / minute);
  return {
    age:
      m < 1
        ? 'Just now'
        : m < 60
          ? m + ' min ago'
          : m < 1440
            ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min ago'
            : Math.floor(m / 1440) + ' d ago',
    stale: cadence ? elapsed > cadence * 2000 : undefined
  };
}
