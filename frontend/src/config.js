// Which site this build is: the real library, or the public demo. Set at build time (Vercel env vars).
export const IS_DEMO = import.meta.env.VITE_APP_MODE === 'demo';
export const APP_MODE = IS_DEMO ? 'demo' : 'production';
export const DEMO_URL = import.meta.env.VITE_DEMO_URL || '';
export const LIVE_URL = import.meta.env.VITE_LIVE_URL || '';
// Local development falls back to the local API; a production build never points at localhost.
export const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');
