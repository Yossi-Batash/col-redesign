const ORIGIN = 'https://col.org.il';

export async function onRequestGet({ params }) {
  const id = String(params?.id || '');
  if (!/^\d+$/.test(id)) return new Response('קישור פרסומת לא תקין.', { status: 400, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' } });
  try {
    const upstream = await fetch(ORIGIN + '/ads/click/' + id, { redirect: 'manual', headers: { 'User-Agent': 'COL-Proxy/1.0', 'Accept-Language': 'he-IL,he;q=0.9' } });
    const location = upstream.headers.get('Location');
    if (location && upstream.status >= 300 && upstream.status < 400) {
      const target = new URL(location, ORIGIN);
      if (!['http:', 'https:'].includes(target.protocol)) return new Response('קישור פרסומת לא תקין.', { status: 502, headers: { 'Cache-Control': 'no-store' } });
      return new Response(null, { status: 302, headers: { Location: target.href, 'Cache-Control': 'no-store' } });
    }
    return new Response(upstream.body, { status: upstream.status, headers: { 'Content-Type': upstream.headers.get('Content-Type') || 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('COL ad click passthrough failed:', err);
    return new Response('לא הצלחנו לפתוח את הקישור כרגע.', { status: 502, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}
