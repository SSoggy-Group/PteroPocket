/**
 * Pteropocket CORS proxy — a tiny Cloudflare Worker.
 *
 * Why: Pterodactyl/Hydrodactyl only allow cross-origin browser calls to /api/client/*
 * when APP_CORS_ALLOWED_ORIGINS is set on the panel. If you can't (or don't want to)
 * change the panel, deploy this worker to YOUR Cloudflare account and point the app's
 * "CORS proxy URL" at it. It forwards requests and adds permissive CORS headers.
 *
 * Deploy (free tier is enough):
 *   npm i -g wrangler
 *   wrangler login
 *   wrangler deploy proxy/worker.js --name pteropocket-proxy
 * Then in the app set proxy URL to the https://pteropocket-proxy.<your-subdomain>.workers.dev URL.
 *
 * Privacy: the API key travels phone -> your worker -> your panel. The worker never
 * logs it. For extra safety you can instead pin the panel+key inside the worker
 * (env vars PANEL_URL / PANEL_API_KEY below) and leave the key field empty in the app.
 */
export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Max-Age': '86400',
    };
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    let target = url.searchParams.get('url');

    // Optional: pin the panel in the worker instead of trusting ?url=
    if (env.PANEL_URL) {
      const u = new URL(env.PANEL_URL);
      u.pathname = u.pathname.replace(/\/+$/, '') + new URL(target || '').pathname;
      u.search = new URL(target || '').search;
      target = u.toString();
    }
    if (!target) return new Response('missing ?url=', { status: 400, headers: cors });

    let t;
    try { t = new URL(target); } catch { return new Response('bad url', { status: 400, headers: cors }); }
    if (t.protocol !== 'https:' && t.protocol !== 'http:') {
      return new Response('bad protocol', { status: 400, headers: cors });
    }

    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('origin');
    headers.delete('referer');
    // Optional: inject the key server-side so it never leaves your infra toward the app
    if (env.PANEL_API_KEY) headers.set('Authorization', 'Bearer ' + env.PANEL_API_KEY);

    const init = {
      method: request.method,
      headers,
      redirect: 'follow',
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;

    const res = await fetch(t.toString(), init);
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) h.set(k, v);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};
