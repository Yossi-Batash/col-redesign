import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { CATEGORIES } from '../_lib/categories.js';
import { classifyArticles } from '../_lib/classify.js';

export { CATEGORIES };
const MAX_HOMEPAGE_PAGES = 2;
const TARGET_RESULTS = 12;

async function freshCategoryItems(context, id, page) {
  const firstPage = (page - 1) * MAX_HOMEPAGE_PAGES + 1;
  const all = [];
  const seen = new Set();
  // Sequential reads are intentional: never fan out subrequests.
  for (let offset = 0; offset < MAX_HOMEPAGE_PAGES; offset += 1) {
    const p = firstPage + offset;
    const { html } = await fetchCol(p > 1 ? `/?page=${p}` : '/');
    const parsed = parseList(html);
    for (const item of parsed.items) {
      if (!seen.has(item.id)) { seen.add(item.id); all.push(item); }
    }
  }
  const classified = await classifyArticles(context, all);
  if (!classified.size) return { items: null, aiStatus: classified.aiStatus };
  const matches = all.filter((item) => classified.get(item.id)?.category === Number(id))
    .map((item) => ({ ...item, category: Number(id), kind: classified.get(item.id).kind }));
  return { items: matches.slice(0, TARGET_RESULTS), aiStatus: classified.aiStatus };
}

async function sourceFeedItems(id, page) {
  const path = page > 1 ? `/category/${id}?page=${page}` : `/category/${id}`;
  const { html } = await fetchCol(path);
  return parseList(html);
}

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const id = url.searchParams.get('id');
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      if (!id || !CATEGORIES[id]) return errorResponse('מדור לא מוכר.', 400);
      const fresh = await freshCategoryItems(context, id, page);
      if (fresh.items) return jsonResponse({ id: Number(id), name: CATEGORIES[id], page,
        hero: fresh.items[0] || null, items: fresh.items, count: fresh.items.length,
        cached: false, classified: true, aiStatus: fresh.aiStatus, source: 'https://col.org.il' });
      const { hero, items } = await sourceFeedItems(id, page);
      return jsonResponse({ id: Number(id), name: CATEGORIES[id], page, hero: hero || items[0] || null,
        items, count: items.length, cached: false, classified: false,
        aiStatus: fresh.aiStatus, source: `https://col.org.il/category/${id}` });
    }, 60);
  } catch (err) {
    console.error('COL /api/category failed:', err);
    return errorResponse('לא הצלחנו לטעון את המדור כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
