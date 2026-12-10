import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const { html } = await fetchCol('/feed' + (page > 1 ? '?page=' + page : ''));
      const parsed = parseList(html);
      let items = (parsed.items || []).filter((item) => item && item.id != null);
      const enrichCandidates = items.slice(0, 24);
      const recovered = await Promise.all(enrichCandidates.map(async (item) => {
        try {
          const { html: articleHtml } = await fetchCol('/news/' + item.id);
          const article = parseArticle(articleHtml, item.id);
          return [String(item.id), { image: article.image || null, gallery: article.gallery || [], excerpt: article.excerpt || '', datePublished: article.datePublished || '', city: article.city || '' }];
        } catch { return [String(item.id), {}]; }
      }));
      const enriched = new Map(recovered);
      items = items.map((item) => {
        const article = enriched.get(String(item.id)) || {};
        return { ...item, image: item.image || article.image || null, gallery: item.gallery?.length ? item.gallery : (article.gallery || []), excerpt: item.excerpt || article.excerpt || '', datePublished: item.datePublished || article.datePublished || '', city: item.city || article.city || '' };
      });
      return jsonResponse({ page, hero: parsed.hero || items[0] || null, items, count: items.length, hasMore: items.length >= 12, cached: false, source: 'https://col.org.il/feed' });
    }, 45);
  } catch (err) {
    console.error('COL /api/feed failed:', err);
    return errorResponse('לא הצלחנו לטעון את הפיד כרגע. נא לנסות שוב.');
  }
}
