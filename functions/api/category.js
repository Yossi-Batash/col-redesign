import { fetchCol, jsonResponse, errorResponse } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { CATEGORIES } from '../_lib/categories.js';
import { classifyArticles } from '../_lib/classify.js';

export { CATEGORIES };

// The source's own category endpoints are broken (they serve 2020 articles),
// so categories are built from FRESH homepage articles classified by AI
// (title + excerpt -> one of the 13 categories). Five homepage pages per
// category page, so small categories still have a chance to appear.
const HOMEPAGE_PAGES_PER_CATEGORY_PAGE = 5;

async function freshCategoryItems(context, id, page) {
  const first = (page - 1) * HOMEPAGE_PAGES_PER_CATEGORY_PAGE + 1;
  const seen = new Set();
  const all = [];
  for (let p = first; p < first + HOMEPAGE_PAGES_PER_CATEGORY_PAGE; p += 1) {
    const { html } = await fetchCol(p > 1 ? `/?page=${p}` : '/', context);
    const { items } = parseList(html);
    for (const it of items) {
      if (!seen.has(it.id)) { seen.add(it.id); all.push(it); }
    }
  }
  const classified = await classifyArticles(context, all);
  // Empty map = AI unavailable/failed -> caller falls back to the source feed.
  if (!classified.size) return null;
  const mine = [];
  for (const it of all) {
    const c = classified.get(it.id);
    if (c && c.category === Number(id)) {
      mine.push({ ...it, category: Number(id), kind: c.kind });
    }
  }
  return mine;
}

async function sourceFeedItems(context, id, page) {
  const path = page > 1 ? `/category/${id}?page=${page}` : `/category/${id}`;
  const { html, cached } = await fetchCol(path, context);
  const { hero, items } = parseList(html);
  return { hero, items, cached };
}

// GET /api/category?id=2&page=1 — one news category
export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const id = url.searchParams.get('id');
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    if (!id || !CATEGORIES[id]) {
      return errorResponse('unknown category id', 400);
    }
    try {
      const mine = await freshCategoryItems(context, id, page);
      if (mine) {
        return jsonResponse({
          id: Number(id),
          name: CATEGORIES[id],
          page,
          hero: null,
          items: mine,
          count: mine.length,
          cached: false,
          classified: true,
          source: 'https://col.org.il',
        });
      }
    } catch { /* AI path failed -> fall through to the source feed */ }
    const { hero, items, cached } = await sourceFeedItems(context, id, page);
    return jsonResponse({
      id: Number(id),
      name: CATEGORIES[id],
      page,
      hero,
      items,
      count: items.length,
      cached,
      classified: false,
      source: `https://col.org.il/category/${id}`,
    });
  } catch (err) {
    return errorResponse(err.message || 'failed to load category');
  }
}
