import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle, parseNewsSitemap, cityFromArticleText } from '../_lib/parse.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const { html } = await fetchCol(page>1?'/feed?page='+page:'/feed');
      const parsed = parseList(html);
      const excludedIds = new Set(['184836','184841','184826','184819','184837','184838','184839','184830','184816','184818','184817']);
      let items = [...new Map((parsed.items||[])
        .filter(item=>item&&item.id!=null&&!excludedIds.has(String(item.id))&&!/שלוחים\s*סטורי|פרק\s*\d+.*טומסק|טומסק.*פרק\s*\d+/i.test([item.tag,item.title,item.excerpt].join(' ')))
        .map(item=>[String(item.id),item])).values()].slice(0,20);
      const hasMore = items.length===20;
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
            datePublished: article.datePublished || item.dateText || '',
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
          datePublished: item.datePublished || article.datePublished || item.dateText || '',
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
