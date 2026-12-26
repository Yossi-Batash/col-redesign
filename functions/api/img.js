import { normalizeApprovedImageUrl } from '../_lib/image-proxy.js';

const CACHE_TTL = 60 * 60 * 24 * 7;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export async function onRequestGet(context) {
  const { request } = context;
  const requestUrl = new URL(request.url);
  const raw = requestUrl.searchParams.get('url') || '';
  const sourceUrl = normalizeApprovedImageUrl(raw);
  if (!sourceUrl || raw.length > 4096) {
    return new Response('כתובת תמונה אינה מורשית.', { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKeyUrl = new URL('/api/img', request.url);
  cacheKeyUrl.searchParams.set('url', sourceUrl.href);
  const cacheKey = new Request(cacheKeyUrl.toString(), { method: 'GET' });
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const headers = new Headers(hit.headers);
        headers.set('X-Image-Cache', 'HIT');
        return new Response(hit.body, { status: hit.status, headers });
      }
    } catch (error) {
      console.error('COL image cache read failed:', error);
    }
  }

  try {
    const upstream = await fetchApprovedImage(sourceUrl);
    if (!upstream.ok) {
      return new Response('לא ניתן לטעון את התמונה מהמקור.', {
        status: upstream.status === 404 ? 404 : 502,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    const contentType = String(upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      try { await upstream.body?.cancel(); } catch {}
      return new Response('המקור לא החזיר קובץ תמונה.', { status: 415, headers: { 'Cache-Control': 'no-store' } });
    }
    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > 20 * 1024 * 1024) {
      try { await upstream.body?.cancel(); } catch {}
      return new Response('קובץ התמונה גדול מדי.', { status: 413, headers: { 'Cache-Control': 'no-store' } });
    }

    const headers = new Headers({
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400, s-maxage=' + CACHE_TTL + ', stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'X-Image-Cache': 'MISS',
    });
    for (const name of ['etag', 'last-modified']) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    const response = new Response(upstream.body, { status: 200, headers });
    if (cache) {
      try {
        const cached = response.clone();
        if (typeof context.waitUntil === 'function') context.waitUntil(cache.put(cacheKey, cached));
        else await cache.put(cacheKey, cached);
      } catch (error) {
        console.error('COL image cache write failed:', error);
      }
    }
    return response;
  } catch (error) {
    console.error('COL image proxy failed:', error);
    return new Response('לא הצלחנו לטעון את התמונה כרגע.', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}

async function fetchApprovedImage(initialUrl) {
  let current = initialUrl;
  const headers = {
    'User-Agent': USER_AGENT,
    'Referer': 'https://col.org.il/',
    'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
  };
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(current.href, { method: 'GET', redirect: 'manual', headers });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get('location');
    try { await response.body?.cancel(); } catch {}
    if (!location) throw new Error('Image redirect has no Location header');
    const next = normalizeApprovedImageUrl(new URL(location, current).href);
    if (!next) throw new Error('Image redirect left the approved host list');
    current = next;
  }
  throw new Error('Image redirect limit exceeded');
}
