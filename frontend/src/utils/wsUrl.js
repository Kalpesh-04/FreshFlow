/**
 * Resolves the WebSocket endpoint URL for both local dev (Vite proxy)
 * and split production deployments (Vercel frontend + Railway/Render backend).
 */
export function buildWsUrl(queryParams = '') {
  const customBase = import.meta.env.VITE_WS_URL;
  let base;

  if (customBase) {
    base = customBase.replace(/\/$/, '');
  } else {
    const apiBase = import.meta.env.VITE_API_URL || '';
    if (/^https?:\/\//i.test(apiBase)) {
      const origin = apiBase.replace(/\/api\/?$/i, '').replace(/\/$/, '');
      base = `${origin.replace(/^http/i, 'ws')}/ws`;
    } else {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      base = `${protocol}//${window.location.host}/ws`;
    }
  }

  return queryParams ? `${base}?${queryParams}` : base;
}
