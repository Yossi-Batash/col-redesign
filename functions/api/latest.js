import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { enrichSourceCategories } from '../_lib/enrich.js';
import { parseSidebar, parseShluchimStory } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const { html } = await fetchCol(page > 1 ? `/?page=${page}` : '/');
      const parsed = parseList(html);\n      const items = await enrichSourceCategories(parsed.items);
      // Keep COL's own order and labels. No inferred category or model ranking.
      return jsonResponse({
        page, hero: items[0] || null, items,
        count: items.length, cached: false,
        sidebar: parseSidebar(html), shluchimStory: parseShluchimStory(html),
        source: 'https://col.org.il',
      });
    }, 60);
  } catch (err) {
    console.error('COL /api/latest failed:', err);
    return errorResponse('לא הצלחנו לטעון את החדשות כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
