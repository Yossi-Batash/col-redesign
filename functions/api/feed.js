import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle, parseNewsSitemap, cityFromArticleText } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const [{ html }, sitemap] = await Promise.all([
        fetchCol('/feed'),
        fetchCol('/news-sitemap.xml').catch(() => ({ html: '' })),
      ]);
      const parsed = parseList(html);
      const firstPage = (parsed.items || []).filter((item) => item && item.id != null && String(item.id) !== String(parsed.hero?.id));
      let items;
      let hasMore = false;
      if (page === 1) {
        items = firstPage.slice(0, 15);
        hasMore = parseNewsSitemap(sitemap.html || '').length > items.length;
      } else {
        const seen = new Set(firstPage.map(item => String(item.id)));
        const archive = sitemapItems.filter(item => item.id != null && !seen.has(String(item.id)) && !excludedHeroIds.has(String(item.id)));
        const offset = (page - 2) * 15;
        items = archive.slice(offset, offset + 15);
        hasMore = archive.length > offset + items.length;
        const existing = new Set(items.map(item => String(item.id)));
        if (existing.size !== items.length) items = items.filter((item, index) => !items.slice(0, index).some(x => String(x.id) === String(item.id)));
      }
      const enrichCandidates = items.slice(0, 15);
      const recovered = await Promise.all(enrichCandidates.map(async (item) => {
        try {
          const { html: articleHtml } = await fetchCol('/news/' + item.id);
          const article = parseArticle(articleHtml, item.id);
          return [String(item.id), { image: article.image || null, gallery: article.gallery || [], excerpt: article.excerpt || '', datePublished: article.datePublished || sitemapDates.get(String(item.id)) || item.dateText || '', city: article.city || cityFromArticleText([item.title,item.excerpt].join(' ')) || '' }];
        } catch { return [String(item.id), {}]; }
      }));
      const enriched = new Map(recovered);
      items = items.map((item) => {
        const article = enriched.get(String(item.id)) || {};
        return { ...item, image: item.image || article.image || null, gallery: item.gallery?.length ? item.gallery : (article.gallery || []), excerpt: item.excerpt || article.excerpt || '', datePublished: item.datePublished || article.datePublished || sitemapDates.get(String(item.id)) || item.dateText || '', city: item.city || article.city || cityFromArticleText([item.title,item.excerpt].join(' ')) || '' };
      });
      return jsonResponse({ page, hero: null, items, count: items.length, hasMore, cached: false, source: 'https://col.org.il/feed' });
    }, 45);
  } catch (err) {
    console.error('COL /api/feed failed:', err);
    return errorResponse('לא הצלחנו לטעון את הפיד כרגע. נא לנסות שוב.');
  }
}
