import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseNewsSitemap } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const { html } = await fetchCol('/news-sitemap.xml');
      const items = parseNewsSitemap(html);
      return jsonResponse({ items, count: items.length, cached: false, source: 'https://col.org.il/news-sitemap.xml' });
    }, 120);
  } catch (err) {
    console.error('COL /api/sitemap failed:', err);
    return errorResponse('לא הצלחנו לטעון את הכותרות האחרונות כרגע. נא לנסות שוב.');
  }
}
