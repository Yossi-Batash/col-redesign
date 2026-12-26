import { rewriteImageData } from './image-proxy.js';
// Fetch COL HTML without per-source or per-article cache operations.
const ORIGIN = 'https://col.org.il';
const UA = 'COL-Proxy/1.0';

export async function fetchCol(path) {
  const url = ORIGIN + path;
  const res = await fetch(url, { headers: {
    'User-Agent': UA,
    'Accept-Language': 'he-IL,he;q=0.9',
    Accept: 'text/html,application/xhtml+xml',
  } });
  if (!res.ok) {
    const err = new Error(`col.org.il responded ${res.status} for ${path}`);
    err.status = res.status;
    throw err;
  }
  return { html: await res.text(), cached: false };
}

// Cache one complete successful endpoint response, never individual articles.
export async function cachedEndpoint(context, build, ttl = 60) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheUrl = new URL(context.request.url);
  cacheUrl.searchParams.set('__cache_version', 'col-image-proxy-1');
  const freshRequest=cacheUrl.searchParams.has('fresh');
  const request = new Request(cacheUrl.toString(), { method: 'GET' });
  if (cache && !freshRequest) {
    try {
      const hit = await cache.match(request);
      if (hit) return hit;
    } catch (err) { console.error('COL endpoint cache read failed:', err); }
  }
  const response = await build();
  if (response.ok && cache && !freshRequest) {
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', `public, max-age=${ttl}, s-maxage=${ttl * 5}`);
    const copy = new Response(response.clone().body, { status: response.status, headers });
    try { context.waitUntil(cache.put(request, copy)); }
    catch (err) { console.error('COL endpoint cache write failed:', err); }
  }
  return response;
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(rewriteImageData(data)), { status, headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': status >= 400 ? 'no-store' : 'public, max-age=0, must-revalidate',
    'Access-Control-Allow-Origin': '*',
  } });
}

export function errorResponse(message, status = 502) {
  return jsonResponse({ error: message }, status);
}
