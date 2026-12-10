import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const { html } = await fetchCol('/feed');
      const { hero, items } = parseList(html);
      return jsonResponse({ hero: hero || items[0] || null, items, count: items.length, cached: false, source: 'https://col.org.il/feed' });
    }, 60);
  } catch (err) {
    console.error('COL /api/feed failed:', err);
    return errorResponse('לא הצלחנו לטעון את הפיד כרגע. נא לנסות שוב.');
  }
}
