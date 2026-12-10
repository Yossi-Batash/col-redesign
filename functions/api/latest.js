import { fetchCol, jsonResponse, errorResponse } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { classifyArticles, rankItems, pickHero } from '../_lib/classify.js';

// GET /api/latest?page=1 — homepage news (hero + latest grid)
//
// Ordering: serious news first. Items are AI-classified (title + excerpt)
// into a kind (news / event / opinion / kids / radio / lesson) and ranked so
// hard news leads, lessons and soft content sink to the bottom. The hero is
// always a hard-news item — never a shiur. If classification is unavailable
// (no AI binding, AI error) the original source order is kept, so the page
// never breaks.
export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const path = page > 1 ? `/?page=${page}` : '/';
    const { html, cached } = await fetchCol(path, context);
    const { hero: sourceHero, items } = parseList(html);
    let ranked = items;
    let hero = sourceHero;
    try {
      const classified = await classifyArticles(context, items);
      if (classified.size) {
        ranked = rankItems(items, classified);
        hero = pickHero(ranked) || sourceHero;
      }
    } catch { /* keep the original order */ }
    return jsonResponse({ page, hero, items: ranked, count: ranked.length, cached, source: 'https://col.org.il' });
  } catch (err) {
    return errorResponse(err.message || 'failed to load homepage');
  }
}
