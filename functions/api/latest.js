import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { classifyArticles, rankItems } from '../_lib/classify.js';
import { parseBanners, parseMazlat } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const { html } = await fetchCol(page > 1 ? `/?page=${page}` : '/');
      const { items } = parseList(html);
      const banners = parseBanners(html);
      const mazalTov = parseMazlat(html).slice(0, 8);
      const classified = await classifyArticles(context, items);
      const hasClassification = classified.size > 0;
      const ranked = hasClassification ? rankItems(items, classified) : items;
      return jsonResponse({
        page, hero: ranked[0] || null, items: ranked,
        count: ranked.length, cached: false, classified: hasClassification, banners, mazalTov,
        aiStatus: classified.aiStatus || 'unavailable', source: 'https://col.org.il',
      });
    }, 60);
  } catch (err) {
    console.error('COL /api/latest failed:', err);
    return errorResponse('לא הצלחנו לטעון את החדשות כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
