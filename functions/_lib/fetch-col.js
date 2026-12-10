// Fetch col.org.il server-side with a short edge cache (5 min).
// The browser never talks to col.org.il directly, so no CORS problems.

const ORIGIN = 'https://col.org.il';
const UA = 'Mozilla/5.0 (compatible; COL-Redesign-Proxy/1.0; +https://col.org.il)';

export async function fetchCol(path, context) {
  const url = ORIGIN + path;
  const cache = caches.default;
  const cacheKey = new Request(url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return { html: await cached.text(), cached: true };

  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      'Accept-Language': 'he-IL,he;q=0.9',
      Accept: 'text/html,application/xhtml+xml',
    },
  });
  if (!res.ok) {
    const err = new Error(`col.org.il responded ${res.status} for ${path}`);
    err.status = res.status;
    throw err;
  }
  const html = await res.text();
  // Store a copy in the edge cache for 5 minutes.
  context.waitUntil(
    cache.put(
      cacheKey,
      new Response(html, { headers: { 'Cache-Control': 'public, max-age=300' } }),
    ),
  );
  return { html, cached: false };
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=300',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

export function errorResponse(message, status = 502) {
  return jsonResponse({ error: message }, status);
}
