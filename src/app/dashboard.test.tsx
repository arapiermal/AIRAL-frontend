import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';
import { env } from '@/shared/config/env';
import { hour, iso } from '@/shared/utils/date';
import { citiesSeed, metricsSeed, getMockMeta, getMockStations } from '@/shared/api/mockData';

// Exercise the real router, query cache, client, schemas and visible controls.
// ECharts geometry is exercised separately, without a jsdom canvas.
vi.mock('@/shared/chart/EChartsAdapter', () => ({
  EChartsAdapter: ({ history }: { history: { value: number }[] }) => (
    <output>{history.map((p) => p.value).join(',')}</output>
  )
}));
let root: Root;
const start = Date.parse('2025-01-01T23:59:45Z');
let host: HTMLDivElement;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(start);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  env.mock = false;
  env.realtime = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  env.mock = true;
  env.realtime = false;
});
const flush = async (ms = 20) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
async function settle() {
  for (let i = 0; i < 6; i++) await flush();
}
async function render() {
  act(() => root.render(<App />));
  await settle();
}
const select = async (label: string, id: string) => {
  const input = host.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')!;
  act(() => {
    input.value = id;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle();
};
async function click(selector: string) {
  const button = host.querySelector<HTMLButtonElement>(selector);
  expect(button).toBeTruthy();
  act(() => button!.click());
  await settle();
}
type Loader = (url: URL, signal: AbortSignal) => Promise<Response> | Response;
function fixture(
  data: Loader,
  options: { absent?: boolean; noStations?: boolean; noMetrics?: boolean } = {}
) {
  const urls: URL[] = [];
  vi.stubGlobal('fetch', (path: string, { signal }: { signal: AbortSignal }) => {
    const url = new URL(path, 'https://fixture.test');
    urls.push(url);
    const city = url.searchParams.get('cityId') ?? '';
    switch (url.pathname) {
      case '/api/cities':
        return Response.json(options.absent ? citiesSeed.slice(1) : citiesSeed);
      case '/api/stations':
        return Response.json(
          options.noStations
            ? []
            : getMockStations(city).map((s) => ({ ...s, name: s.name + ' <svg onload="alert(1)">' }))
        );
      case '/api/metrics':
        return Response.json(options.noMetrics ? [] : metricsSeed);
      case '/api/meta':
        return Response.json({ ...getMockMeta(), environment: 'test', modelVersion: 'server' });
      default:
        return data(url, signal);
    }
  });
  return urls;
}
const sample = (value: number) => ({
  metric: 'pm25',
  value,
  timestamp: iso(start - hour),
  quality: 'good'
});
const history = () =>
  Response.json([
    { ...sample(77), modelVersion: 'server', horizonMinutes: 60, generatedAt: iso(start - 2 * hour) }
  ]);
it('advances once per tick, freezes, resumes, and refreshes on tab return', async () => {
  env.mock = true;
  env.realtime = false;
  await render();
  const stamp = () => host.querySelector('.timestamp')?.textContent;
  const initial = stamp();
  expect(initial).toContain('00:45');
  await flush(30_000);
  await settle();
  expect(stamp()).toContain('01:00');
  await click('[aria-label="Freeze window"]');
  await flush(60 * 60 * 1000);
  expect(stamp()).toContain('01:00');
  expect(host.textContent).not.toContain('Next 6 hours');
  await click('[aria-label="Resume rolling window"]');
  expect(stamp()).toContain('02:00');
  vi.setSystemTime(start + 2 * hour + 30000);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await settle();
  expect(stamp()).toContain('03:00');
});
it('cancels slow Tirana and keeps late data out of Elbasan even if the server ignores abort', async () => {
  let finish: (r: Response) => void = () => {};
  let slow: AbortSignal | undefined;
  fixture((url, signal) => {
    if (url.pathname === '/api/predictions') return history();
    if (url.searchParams.get('cityId') === 'tirana') {
      slow = signal;
      return new Promise((resolve) => {
        finish = resolve;
      });
    }
    return Response.json([sample(46)]);
  });
  await render();
  await select('City', 'elbasan');
  expect(slow?.aborted).toBe(true);
  finish(Response.json([sample(999)]));
  await settle();
  expect(host.querySelector('.number')?.textContent).toContain('46.0');
  expect(host.querySelector('.timestamp')?.textContent).toContain('Elbasan');
  expect(host.textContent).not.toContain('999.0');
  expect(host.querySelector('#map svg[onload]')).toBeNull();
  expect(host.querySelector('#map')?.textContent).toContain('<svg');
});
it('keeps history after observation failure, retries independently and keeps polling HTTP without fake events', async () => {
  let count = 0;
  const urls = fixture(
    (url) => {
      if (url.pathname === '/api/predictions') return history();
      count++;
      return count === 1 ? new Response(null, { status: 500 }) : Response.json([sample(33)]);
    },
    { absent: true }
  );
  await render();
  expect(host.textContent).toContain('Realtime unavailable');
  expect(host.textContent).toContain('Unable to load usable observations');
  expect(host.querySelector('output')?.textContent).toBe('77');
  expect(host.textContent).toContain('forward run is unavailable');
  expect(host.querySelector('.number')).toBeNull();
  await click('.latest .notice button');
  expect(host.querySelector('.number')?.textContent).toContain('33.0');
  expect(host.textContent).toContain('Stale');
  await flush(30000);
  await settle();
  expect(count).toBe(3);
  const polls = urls.filter((u) => u.pathname === '/api/observations');
  expect(polls.every((u) => u.searchParams.get('stationId') === 'elbasan-central')).toBe(true);
  expect(polls[2].searchParams.get('to')! > polls[1].searchParams.get('to')!).toBe(true);
  expect(host.querySelector('.age')?.textContent).toContain('Stale');
  expect(host.textContent).not.toContain('Demo data');
});
it.each([{ noStations: true }, { noMetrics: true }])(
  'gates dependent HTTP requests on resolved metadata %j',
  async (options) => {
    const load = vi.fn(() => Response.json([]));
    fixture(load, options);
    await render();
    expect(load).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Retry');
  }
);
