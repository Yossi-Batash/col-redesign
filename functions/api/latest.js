import { fetchCol, jsonResponse, errorResponse } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';

// GET /api/latest?page=1 — homepage news (hero + latest grid)
export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const path = page > 1 ? `/?page=${page}` : '/';
    const { html, cached } = await fetchCol(path, context);
    const { hero, items } = parseList(html);
    return jsonResponse({ page, hero, items, count: items.length, cached, source: 'https://col.org.il' });
  } catch (err) {
    return errorResponse(err.message || 'failed to load homepage');
  }
}
