import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { parseSidebar, parseShluchimStory } from '../_lib/widgets.js';
import { classifyArticles, rankItems } from '../_lib/classify.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const { html } = await fetchCol(page > 1 ? `/?page=${page}` : '/');
      const { items } = parseList(html);
      const fast = url.searchParams.get('fast') === '1';
      const classified = fast ? Object.assign(new Map(), { aiStatus: 'skipped' }) : await classifyArticles(context, items);
      const hasClassification = classified.size > 0;
      const ranked = hasClassification ? rankItems(items, classified) : items.map((item) => ({ ...item, category: null, kind: 'news' }));
      const chronological = items.map((item) => ({ ...item, category: classified.get(item.id)?.category ?? null, kind: classified.get(item.id)?.kind ?? 'news' }));
      return jsonResponse({
        page, hero: ranked[0] || null, items: chronological,
        count: ranked.length, cached: false, classified: hasClassification, sidebar: parseSidebar(html), shluchimStory: parseShluchimStory(html),
        aiStatus: classified.aiStatus || 'unavailable', source: 'https://col.org.il',
      });
    }, 60);
  } catch (err) {
    console.error('COL /api/latest failed:', err);
    return errorResponse('לא הצלחנו לטעון את החדשות כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
