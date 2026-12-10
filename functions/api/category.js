import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { CATEGORIES } from '../_lib/categories.js';
import { classifyArticles } from '../_lib/classify.js';

export { CATEGORIES };
const MAX_HOME_PAGES = 2;
const TARGET_RESULTS = 12;

async function freshHomepageItems(page) {
  const firstPage = (page - 1) * MAX_HOME_PAGES + 1;
  const all = [];
  const seen = new Set();
  for (let offset = 0; offset < MAX_HOME_PAGES; offset += 1) {
    const sourcePage = firstPage + offset;
    const { html } = await fetchCol(sourcePage > 1 ? `/?page=${sourcePage}` : '/');
    for (const item of parseList(html).items) {
      if (item?.id != null && !seen.has(String(item.id))) {
        seen.add(String(item.id));
        all.push(item);
      }
    }
  }
  return all;
}

async function freshCategoryItems(context, id, page, fast) {
  // Never use COL's category feed as a fallback: it can return an archived 2020 feed.
  // The homepage is the only fallback source, and its original order is preserved.
  const fresh = await freshHomepageItems(page);
  if (fast) {
    return { items: fresh.slice(0, TARGET_RESULTS).map(item => ({ ...item, category: null, kind: 'news' })), aiStatus: 'skipped', classified: false };
  }
  const classified = await classifyArticles(context, fresh);
  if (!classified.size) {
    return { items: fresh.slice(0, TARGET_RESULTS).map(item => ({ ...item, category: null, kind: 'news' })), aiStatus: classified.aiStatus || 'unavailable', classified: false };
  }
  const matches = fresh
    .filter(item => classified.get(item.id)?.category === Number(id))
    .map(item => ({ ...item, category: Number(id), kind: classified.get(item.id).kind || 'news' }));
  const fallback = matches.length ? matches : fresh.map(item => ({ ...item, category: null, kind: 'news' }));
  return { items: fallback.slice(0, TARGET_RESULTS), aiStatus: classified.aiStatus || 'ok', classified: classified.aiStatus === 'ok' || classified.aiStatus === 'partial' };
}

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const id = url.searchParams.get('id');
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const fast = url.searchParams.get('fast') === '1';
      if (!id || !CATEGORIES[id]) return errorResponse('מדור לא מוכר.', 400);
      const fresh = await freshCategoryItems(context, id, page, fast);
      return jsonResponse({
        id: Number(id), name: CATEGORIES[id], page,
        hero: fresh.items[0] || null, items: fresh.items, count: fresh.items.length,
        hasMore: fresh.items.length === TARGET_RESULTS, cached: false,
        classified: fresh.classified, aiStatus: fresh.aiStatus,
        source: 'https://col.org.il',
      });
    }, 30);
  } catch (err) {
    console.error('COL /api/category failed:', err);
    return errorResponse('לא הצלחנו לטעון את המדור כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
