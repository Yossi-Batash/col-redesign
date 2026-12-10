import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseMazlat } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const { html } = await fetchCol('/mazlat');
      const items = parseMazlat(html);
      return jsonResponse({ items, count: items.length, cached: false, source: 'https://col.org.il/mazlat' });
    }, 120);
  } catch (err) {
    console.error('COL /api/mazlat failed:', err);
    return errorResponse('לא הצלחנו לטעון את מדור מזל טוב כרגע. נא לנסות שוב.');
  }
}
