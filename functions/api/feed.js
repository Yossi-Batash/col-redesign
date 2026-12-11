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
      const recovered = await Promise.all(items.map(async item => {
        if (item.image && item.title) {
          return [String(item.id), { ...item, city: item.city || cityFromArticleText([item.title,item.excerpt].filter(Boolean).join(' ')) || '' }];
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
      items = items.filter(item => item.city && /לפני|אתמול/.test(String(item.dateText || '')) && item.image);
      const debug=url.searchParams.has('debug')?{htmlLength:html.length,flashCount:railItems.length,swiperCount:swiperItems.length,swiperSample:swiperItems.slice(0,29).map(({id,city,dateText,image,title})=>({id,city,dateText,hasImage:!!image,title:title?.slice(0,60)})),firstSlideContext:(()=>{const i=html.search(/swiper-slide/i);return i>=0?html.slice(Math.max(0,i-1600),i+4200):''})(),swiperTags:(html.match(/swiper-slide/gi)||[]).length,newsHrefs:[...html.matchAll(/href=[\"']([^\"']*\/(?:news|article)\/\d+[^\"']*)[\"']/gi)].slice(0,45).map(x=>x[1]),heroAt:html.search(/<div\\b[^>]*class=[\"'][^\"']*\\bitem\\s+wgr/i),storyAt:html.search(/שלוחים\\s*סטורי/i)}:undefined;
      return jsonResponse({ page, hero: null, items, count: items.length, hasMore: items.length >= 40, cached: false, debug, source: 'https://col.org.il/feed' });
    }, 45);
  } catch (err) {
    console.error('COL /api/feed failed:', err);
    return errorResponse('לא הצלחנו לטעון את הפיד כרגע. נא לנסות שוב.');
  }
}
