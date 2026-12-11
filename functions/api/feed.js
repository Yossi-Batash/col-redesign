import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseSwiperFeedSlides, parseFlashList, parseArticle, cityFromArticleText } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const { html } = await fetchCol(page>1?'/feed?page='+page:'/');
      const parsed = parseList(html);
      const railItems = parseFlashList(html);
      const swiperItems = parseSwiperFeedSlides(html);
      const sourceItems = railItems.length >= 20 ? railItems : (swiperItems.length >= 20 ? swiperItems : (railItems.length >= swiperItems.length ? railItems : swiperItems));
      let items = [...new Map([...(sourceItems.length ? sourceItems : parsed.items||[])]
        .filter(item=>item&&item.id!=null)
        .map(item=>[String(item.id),item])).values()].slice(0,40);
      const hasMore = items.length===40;
      const recovered = await mapLimit(items, 6, async item => {
        try {
          const { html: articleHtml } = await fetchCol('/news/' + item.id);
          const article = parseArticle(articleHtml, item.id);
          const primary=article.image||null;
          const gallery=[...new Set((article.gallery||[]).filter(url=>url&&url!==primary))];
          return [String(item.id), {
            image: primary,
            gallery,
            excerpt: article.excerpt || '',
            datePublished: article.datePublished || item.dateText || '',
            city: article.city || cityFromArticleText([item.title, item.excerpt, article.excerpt, article.bodyHtml].join(' ').replace(/<[^>]+>/g,' ')) || '',
          }];
        } catch { return [String(item.id), {}]; }
      });
      const enriched = new Map(recovered);
      items = items.map(item => {
        const article = enriched.get(String(item.id)) || {};
        return {
          ...item,
          image: item.image || article.image || null,
          gallery: [...new Set([...(item.gallery||[]),...(article.gallery||[])].filter(url=>url&&url!==(item.image||article.image)))],
          excerpt: item.excerpt || article.excerpt || '',
          datePublished: item.datePublished || article.datePublished || item.dateText || '',
          city: item.city || article.city || cityFromArticleText([item.title, item.excerpt, article.excerpt, article.bodyHtml].join(' ').replace(/<[^>]+>/g,' ')) || '',
        };
      });
      items = items.filter(item => item.city && /לפני|אתמול/.test(String(item.dateText || '')) && item.image);
      return jsonResponse({ page, hero: null, items, count: items.length, hasMore: items.length >= 40, cached: false, source: 'https://col.org.il/feed' });
    }, 45);
  } catch (err) {
    console.error('COL /api/feed failed:', err);
    return errorResponse('לא הצלחנו לטעון את הפיד כרגע. נא לנסות שוב.');
  }
}


async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await mapper(items[index], index);
    }
  }));
  return results;
}
