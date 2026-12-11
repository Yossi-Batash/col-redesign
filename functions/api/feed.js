import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle, parseNewsSitemap, cityFromArticleText } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const [{ html }, sitemap, home] = await Promise.all([
        fetchCol('/feed'),
        fetchCol('/news-sitemap.xml').catch(() => ({ html: '' })),
        fetchCol('/main').catch(() => ({ html: '' })),
      ]);
      const parsed = parseList(html);
      const homeParsed = parseList(home.html || '');
      const heroMarkup = (home.html || '').match(/<div\b[^>]*>/gi)?.find(tag => /\bclass=["'][^"']*\bitem\s+wgr\b/i.test(tag) && /\bdata-id=["']\d+/i.test(tag));
      const heroMarkupId = heroMarkup?.match(/\bdata-id=["'](\d+)/i)?.[1] ?? null;
      const homeHeroId = homeParsed.hero?.id ?? heroMarkupId ?? null;
      const excludedHeroIds = new Set([184836, parsed.hero?.id, homeHeroId, heroMarkupId].filter(id => id != null).map(String));
      const sitemapItems = parseNewsSitemap(sitemap.html || '');
      const sitemapDates = new Map(sitemapItems.filter(item => item.id && item.dateText).map(item => [String(item.id), item.dateText]));
      const combinedFirstPage = [...(parsed.items || []), ...(homeParsed.items || [])];
      const firstPage = [...new Map(combinedFirstPage
        .filter(item => item && item.id != null && !excludedHeroIds.has(String(item.id)))
        .map(item => [String(item.id), item])).values()];
      const firstPageIds = new Set(firstPage.map(item => String(item.id)));
      for (const item of sitemapItems) {
        if (firstPage.length >= 20) break;
        if (item.id != null && !excludedHeroIds.has(String(item.id)) && !firstPageIds.has(String(item.id))) {
          firstPage.push(item);
          firstPageIds.add(String(item.id));
        }
      }
      firstPage.splice(20);
      let items;
      let hasMore = false;
      if (page === 1) {
        items = firstPage.slice(0, 20);
        hasMore = sitemapItems.length > items.length;
      } else {
        const seen = new Set(firstPage.map(item => String(item.id)));
        const archive = sitemapItems.filter(item => item.id != null && !seen.has(String(item.id)) && !excludedHeroIds.has(String(item.id)));
        const offset = (page - 2) * 20;
        items = archive.slice(offset, offset + 20);
        hasMore = archive.length > offset + items.length;
      }
      const recovered = await Promise.all(items.map(async item => {
        if (item.image && item.title) {
          return { ...item, city: item.city || cityFromArticleText([item.title,item.excerpt].filter(Boolean).join(' ')) || '' };
        }
        try {
          const { html: articleHtml } = await fetchCol('/news/' + item.id);
          const article = parseArticle(articleHtml, item.id);
          return [String(item.id), {
            image: article.image || null,
            gallery: article.gallery || [],
            excerpt: article.excerpt || '',
            datePublished: article.datePublished || sitemapDates.get(String(item.id)) || item.dateText || '',
            city: article.city || cityFromArticleText([item.title, item.excerpt, article.excerpt, article.bodyHtml].join(' ').replace(/<[^>]+>/g,' ')) || '',
          }];
        } catch { return [String(item.id), {}]; }
      }));
      const enriched = new Map(recovered);
      items = items.map(item => {
        const article = enriched.get(String(item.id)) || {};
        return {
          ...item,
          image: item.image || article.image || null,
          gallery: item.gallery?.length ? item.gallery : (article.gallery || []),
          excerpt: item.excerpt || article.excerpt || '',
          datePublished: item.datePublished || article.datePublished || sitemapDates.get(String(item.id)) || item.dateText || '',
          city: item.city || article.city || cityFromArticleText([item.title, item.excerpt, article.excerpt, article.bodyHtml].join(' ').replace(/<[^>]+>/g,' ')) || '',
        };
      });
      return jsonResponse({ page, hero: null, items, count: items.length, hasMore, cached: false, source: 'https://col.org.il/feed' });
    }, 45);
  } catch (err) {
    console.error('COL /api/feed failed:', err);
    return errorResponse('לא הצלחנו לטעון את הפיד כרגע. נא לנסות שוב.');
  }
}
