import { fetchCol, jsonResponse, errorResponse } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';

// GET /api/feed — the col.org.il live feed (same cards as the homepage, newest first)
export async function onRequestGet(context) {
  try {
    const { html, cached } = await fetchCol('/feed', context);
    const { hero, items } = parseList(html);
    return jsonResponse({ hero, items, count: items.length, cached, source: 'https://col.org.il/feed' });
  } catch (err) {
    return errorResponse(err.message || 'failed to load feed');
  }
}
