# AIRAL Frontend

AIRAL displays air-quality observations and forecasts for a selected station. The default demo simulates Tirana Central, Lake Park (fictional) and Elbasan Central. All demo readings, bounds and scores are synthetic. They provide no evidence of actual air quality or model performance.

## Run locally

Use Node 24 and npm 11. Install from the lockfile with `npm ci`, then run `npm run dev`. Check changes with `npm run lint`, `npm test` and `npm run build`. Run `npm run preview` after a successful build.

| Mode | History | Forward |
| --- | --- | --- |
| Default or `VITE_MOCK=true` | Simulated observations and 1, 3 or 24 hour fixed-lead predictions | Six hourly targets issued together at the latest quarter hour |
| `VITE_MOCK=false` | HTTP observations and fixed-lead predictions when supplied by the API | Unavailable in the existing contract |

For HTTP mode set `VITE_API_BASE_URL` to an API root without a trailing slash. The default is `/api`. The static application does not host that service. A failed request stays in HTTP mode. `VITE_REALTIME=true` reports that realtime is unavailable and continues polling. There is no active WebSocket transport. Keep secrets out of Vite configuration.

Netlify still builds with `npm ci && npm run build`, publishes `dist` and serves the SPA routes from `index.html`. Use an external API root if there is no same-origin API.

## Inspect a station

1. Choose city, station and metric. The Dashboard, Explorer and Health pages share this selection in memory. The station map is a schematic with a coordinate toggle.
2. Compare the sample timestamp and age against the retrieval time below the chart. Times use the city's IANA timezone. Demo samples arrive on a 15-minute grid with occasional gaps, suspect values and delayed delivery.
3. Switch between 24 hours, 72 hours and 7 days. Pause locks the end instant and hides the live outlook. Resume returns to rolling time. The foreground view checks every 30 seconds and on tab return.
4. Change **Past lead**. This changes historical predictions only. Hover or tap the chart for local target and issue times. Use Ctrl + scroll to zoom. Open **Model diagnostics** for residuals or inspect observation quality and historical rows in Explorer.

## How the data is handled

- `app/selection.ts` resolves cities, stations and metrics before the route requests series. Rolling keys include the station, metric, unit and window length. They reuse one cache entry as time advances. Fixed keys include the end instant. Unused entries expire after two minutes.
- `shared/api/client.ts` requests one station and metric per series. Wire rows are validated by Zod, normalized and sorted in `shared/compute/series.ts`. A missing legacy station or unit inherits the scoped request. Explicit mismatches are rejected. A missing quality flag is unknown. Only good observations are used on the dashboard. Explorer keeps flagged records visible.
- A reading is stale after more than two expected sample intervals. The expected cadence comes from service metadata. Without it the UI reports age and displays separate points. The demo health report counts received samples, including flagged samples, against expected grid slots.
- `timestamp` is the UTC target. `generatedAt` is the issue instant. The difference must equal `horizonMinutes`. Historical targets are inside the inclusive requested window. The forward run has one issue instant and strictly future targets. The demo adds 68% of the prior day's change to the latest good value available at issue time. Bounds illustrate a range without an assigned probability.
- Diagnostics use elapsed predictions for the selected version, station, metric, compatible unit and lead. Identical copies count once. Conflicting duplicates are excluded. Unversioned history can be displayed alone but cannot be scored. Exclusions count skipped forecast rows, including unmatched targets. Bias is the mean of observed minus predicted. MAPE is limited to supported ratio metrics and omits zeros.
- The ECharts adapter renders bounds in absolute data coordinates. Missing data breaks the corresponding lines or intervals. There is no derived air-quality index.
