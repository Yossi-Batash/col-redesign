import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../../_lib/fetch-col.js';
import { parseSearchResults } from '../../_lib/parse.js';

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const page = Math.max(1, Math.min(1000, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1));
  if (q.length < 2) return errorResponse('יש להזין לפחות שתי אותיות לחיפוש.', 400);
  try {
    return await cachedEndpoint(context, async () => {
      const source = `/search/news?q=${encodeURIComponent(q)}&page=${page}`;
      const { html } = await fetchCol(source);
      const items = parseSearchResults(html);
      return jsonResponse({
        query: q, page, items, count: items.length,
        total: null, hasMore: items.length >= 20,
        source: `https://col.org.il${source}`,
      });
    }, 30);
  } catch (err) {
    console.error('COL /api/search/news failed:', err);
    return errorResponse('לא הצלחנו לבצע את החיפוש כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
