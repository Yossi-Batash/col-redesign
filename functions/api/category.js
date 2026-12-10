import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { CATEGORIES } from '../_lib/categories.js';
import { classifyArticles } from '../_lib/classify.js';

export { CATEGORIES };
const MAX_HOMEPAGE_PAGES = 2;
const TARGET_RESULTS = 12;

async function freshCategoryItems(context, id, page, fast = false) {
  // COL's native category route is authoritative for category identity.
  try {
    const sourcePath = \`/category/\${id}\${page > 1 ? \`?page=\${page}\` : ''}\`;
    const { html } = await fetchCol(sourcePath);
    const nativeItems = parseList(html).items;
    if (nativeItems.length) {
      const unique = nativeItems.filter((item, index, list) => list.findIndex((x) => x.id === item.id) === index);
      return { items: unique.slice(0, TARGET_RESULTS).map((item) => ({ ...item, category: Number(id), kind: 'news' })), aiStatus: 'source', classified: false };
    }
  } catch (err) { console.warn('COL native category route unavailable; using fresh homepage fallback:', err); }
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
  if (fast) return { items: all.slice(0, TARGET_RESULTS).map((item) => ({ ...item, category: null, kind: 'news' })), aiStatus: 'skipped', classified: false };
  const classified = await classifyArticles(context, all);
  if (!classified.size) return { items: all.slice(0, TARGET_RESULTS).map((item) => ({ ...item, category: null, kind: 'news' })), aiStatus: classified.aiStatus, classified: false };
  const matches = all.filter((item) => classified.get(item.id)?.category === Number(id))
    .map((item) => ({ ...item, category: Number(id), kind: classified.get(item.id).kind }));
  const fallback = matches.length ? matches : (classified.aiStatus === 'error' || classified.aiStatus === 'unavailable' || classified.aiStatus === 'empty' ? all.slice(0, TARGET_RESULTS).map((item) => ({ ...item, category: null, kind: 'news' })) : []);
  return { items: fallback.slice(0, TARGET_RESULTS), aiStatus: classified.aiStatus, classified: classified.aiStatus === 'ok' || classified.aiStatus === 'partial' };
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
      return jsonResponse({ id: Number(id), name: CATEGORIES[id], page,
        hero: fresh.items[0] || null, items: fresh.items, count: fresh.items.length,
        cached: false, classified: fresh.classified, aiStatus: fresh.aiStatus,
        source: 'https://col.org.il' });
    }, 60);
  } catch (err) {
    console.error('COL /api/category failed:', err);
    return errorResponse('לא הצלחנו לטעון את המדור כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
