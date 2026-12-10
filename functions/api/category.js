import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { enrichSourceCategories } from '../_lib/enrich.js';
import { CATEGORIES } from '../_lib/categories.js';

export { CATEGORIES };
const MAX_HOME_PAGES = 2;
const TARGET_RESULTS = 12;

function normalizeSourceLabel(value = '') {
  return String(value).normalize('NFKC').replace(/[״”“"]/g, '"').replace(/[׳’']/g, "'").replace(/\\s+/g, ' ').trim();
}

function categoryIdFromSourceLabel(label) {
  const sourceLabel = normalizeSourceLabel(label);
  if (!sourceLabel) return null;
  for (const [id, name] of Object.entries(CATEGORIES)) {
    if (normalizeSourceLabel(name) === sourceLabel) return Number(id);
  }
  return null;
}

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
  return enrichSourceCategories(all);
}

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const id = url.searchParams.get('id');
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      if (!id || !CATEGORIES[id]) return errorResponse('מדור לא מוכר.', 400);

      // Category membership comes only from the label printed by COL on its card.
      // Untagged or unknown-tag articles are deliberately not assigned to a category.
      const homepageItems = await freshHomepageItems(page);
      const items = homepageItems
        .filter(item => Number(item.categoryId) === Number(id) || categoryIdFromSourceLabel(item.category || item.tag) === Number(id))
        .slice(0, TARGET_RESULTS);

      return jsonResponse({
        id: Number(id), name: CATEGORIES[id], page,
        hero: items[0] || null, items, count: items.length,
        hasMore: items.length === TARGET_RESULTS, cached: false,
        source: 'https://col.org.il',
      });
    }, 30);
  } catch (err) {
    console.error('COL /api/category failed:', err);
    return errorResponse('לא הצלחנו לטעון את המדור כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
