import { env } from '@/shared/config/env';
export const AboutPage = () => (
  <section className="panel">
    <h1>About AIRAL</h1>
    <p>AIRAL displays air quality observations and forecasts for stations in Albania.</p>
    <p>
      {env.mock
        ? 'Demo mode simulates every reading and forecast. Scores illustrate the calculation only.'
        : 'HTTP mode uses the configured service. It supports historical predictions at fixed leads.'}
    </p>
  </section>
);
