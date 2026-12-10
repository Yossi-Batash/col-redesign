import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../../_lib/fetch-col.js';
import { parseList } from '../../_lib/parse.js';

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const page = Math.max(1, Math.min(1000, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1));
  if (q.length < 2) return errorResponse('יש להזין לפחות שתי אותיות לחיפוש.', 400);
  try {
    return await cachedEndpoint(context, async () => {
      const source = `/search/news?q=${encodeURIComponent(q)}&page=${page}`;
      const { html } = await fetchCol(source);
      const parsed = parseList(html);
      const seen = new Set();
      const terms = q.toLocaleLowerCase('he').split(/\s+/).filter(Boolean);
      const items = parsed.items.filter((item) => {
        const haystack = `${item.title || ''} ${item.excerpt || ''}`.toLocaleLowerCase('he');
        if (!terms.every((term) => haystack.includes(term))) return false;
        if (!item || item.id == null || seen.has(String(item.id))) return false;
        seen.add(String(item.id));
        return true;
      });
      return jsonResponse({
        query: q, page, items, count: items.length,
        total: null, hasMore: items.length >= 20,
        source: `https://col.org.il/search/news?q=${encodeURIComponent(q)}&page=${page}`,
      });
    }, 45);
  } catch (err) {
    console.error('COL /api/search/news failed:', err);
    return errorResponse('לא הצלחנו לבצע את החיפוש כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
