import { fetchCol, jsonResponse, errorResponse } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';

export const CATEGORIES = {
  2: 'חב״ד בישראל',
  1: 'חב״ד בעולם',
  160: 'כינוסים ואירועים',
  152: 'קהילות',
  168: 'בחצרות קדשינו',
  161: 'שמחות אנ״ש',
  132: 'יוצאים לשליחות',
  166: 'נשות חב״ד',
  165: 'ברוך דיין האמת',
  3: 'בעולם החרדי',
  158: 'חדשות כלליות',
  172: 'לילדים',
  173: 'רדיו COL',
};

// GET /api/category?id=2&page=1 — one news category
export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const id = url.searchParams.get('id');
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    if (!id || !CATEGORIES[id]) {
      return errorResponse('unknown category id', 400);
    }
    const path = page > 1 ? `/category/${id}?page=${page}` : `/category/${id}`;
    const { html, cached } = await fetchCol(path, context);
    const { hero, items } = parseList(html);
    return jsonResponse({
      id: Number(id),
      name: CATEGORIES[id],
      page,
      hero,
      items,
      count: items.length,
      cached,
      source: `https://col.org.il/category/${id}`,
    });
  } catch (err) {
    return errorResponse(err.message || 'failed to load category');
  }
}
