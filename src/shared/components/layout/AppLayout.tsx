import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Moon,
  Sun,
  LayoutDashboard,
  Table2,
  Activity,
  Info,
  RefreshCw,
  FlaskConical,
  Wind
} from 'lucide-react';
import { useTheme } from '@/shared/hooks/useTheme';
import { pollSeconds, useAppState } from '@/app/selection';
import { env } from '../../config/env';
import { Toolbar } from '../Toolbar';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/explorer', label: 'Explorer', icon: Table2 },
  { to: '/health', label: 'Health', icon: Activity },
  { to: '/about', label: 'About', icon: Info }
];
export function AppLayout() {
  const { theme, toggleTheme } = useTheme();
  const s = useAppState();
  const { pathname } = useLocation();
  const dashboard = pathname === '/';
  const about = pathname.startsWith('/about');
  return (
    <>
      <header className="mast">
        <div className="wrap">
          <Link to="/" className="logo">
            <Wind size={35} strokeWidth={2.6} />
            AIRAL
          </Link>
          <nav>
            {nav.map(({ icon: Icon, label, to }) => (
              <NavLink key={to} to={to}>
                <Icon size={17} />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="tools">
            {env.mock ? (
              <span className="demo">
                <FlaskConical size={15} />
                Demo data
              </span>
            ) : (
              <span>HTTP data</span>
            )}
            <button onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {!about && (
          <>
            <div className="heading">
              <h1>
                {dashboard
                  ? 'Station overview'
                  : pathname.startsWith('/health')
                    ? 'Station health'
                    : 'Data explorer'}
              </h1>
              <span className="poll">
                <RefreshCw size={14} />
                {s.fixed !== undefined
                  ? 'Fixed · ' + s.local.stamp(s.fixed)
                  : 'Polling every ' + pollSeconds + 's'}
              </span>
            </div>
            {env.realtime && (
              <p className="notice">
                Realtime unavailable. {s.fixed === undefined ? 'Polling enabled.' : 'Window paused.'}
              </p>
            )}
            <Toolbar dashboard={dashboard} />
          </>
        )}
        {(about || (s.city && s.station && s.metric)) && <Outlet />}
        <footer>
          AIRAL · {env.mock ? 'Simulated data for demonstration only' : 'HTTP API'}
          {s.meta.data && ' · ' + s.meta.data.appVersion}
        </footer>
      </main>
    </>
  );
}
