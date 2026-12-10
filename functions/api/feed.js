import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const { html } = await fetchCol('/feed');
      const parsed = parseList(html);
      let items = (parsed.items || []).filter((item) => item && item.id != null);
      const missing = items.slice(0, 18).filter((item) => !item.image);
      const recovered = await Promise.all(missing.map(async (item) => {
        try {
          const { html: articleHtml } = await fetchCol('/news/' + item.id);
          const article = parseArticle(articleHtml, item.id);
          return [String(item.id), article.image || null];
        } catch { return [String(item.id), null]; }
      }));
      const images = new Map(recovered);
      items = items.map((item) => item.image ? item : {...item, image:images.get(String(item.id)) || null});
      return jsonResponse({ hero: parsed.hero || items[0] || null, items, count: items.length, cached: false, source: 'https://col.org.il/feed' });
    }, 45);
  } catch (err) {
    console.error('COL /api/feed failed:', err);
    return errorResponse('לא הצלחנו לטעון את הפיד כרגע. נא לנסות שוב.');
  }
}
