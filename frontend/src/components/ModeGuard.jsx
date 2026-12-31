import { useEffect, useState } from 'react';
import { API_BASE, APP_MODE, IS_DEMO, LIVE_URL } from '../config';

// The demo site only runs against a demo server, and the real site never against one.
// A mismatched deployment is stopped here, before anyone can type anything into it.
export default function ModeGuard({ children }) {
  const [state, setState] = useState(IS_DEMO ? 'checking' : 'ok');

  useEffect(() => {
    let cancelled = false;
    let tries = 0;
    const check = async () => {
      try {
        const res = await fetch(`${API_BASE}/health`);
        const { mode } = await res.json();
        if (!cancelled) setState(mode === APP_MODE ? 'ok' : 'wrong');
      } catch {
        if (cancelled) return;
        if (!IS_DEMO) return setState('ok'); // the real site shows normal errors instead
        tries += 1;
        setState(tries > 25 ? 'down' : 'waking');
        if (tries <= 25) setTimeout(check, 4000);
      }
    };
    check();
    return () => { cancelled = true; };
  }, []);

  if (state === 'ok') return children;
  const screen = {
    checking: ['Checking the server…'],
    waking: ['Waking up the demo server…', 'It sleeps when idle and can take up to a minute to start.'],
    down: ['The demo server is not responding.', 'Please try again in a few minutes.'],
    wrong: ['This site is connected to the wrong server.', `This ${APP_MODE} site must not use a ${IS_DEMO ? 'live' : 'demo'} server. Check VITE_API_URL.`],
  }[state];
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#d9d5cc] px-6 text-center">
      {['checking', 'waking'].includes(state) && <span className="h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" />}
      <p className="page-title text-lg font-bold text-slate-900">{screen[0]}</p>
      {screen[1] && <p className="max-w-sm text-sm text-slate-600">{screen[1]}</p>}
      {state === 'wrong' && IS_DEMO && LIVE_URL && <a className="btn-secondary" href={LIVE_URL}>Go to the library</a>}
    </div>
  );
}
