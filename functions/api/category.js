import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle, parseNewsSitemap } from '../_lib/parse.js';
import { CATEGORIES } from '../_lib/categories.js';

export { CATEGORIES };
const FRESHNESS_WINDOW_MS = 45 * 24 * 60 * 60 * 1000;

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const id = url.searchParams.get('id');
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
      if (!id || !CATEGORIES[id]) return errorResponse('מדור לא מוכר.', 400);
      const path = '/feed?type=categories&id=' + encodeURIComponent(id) + (page > 1 ? '&page=' + page : '');
      const [{ html }, sitemap] = await Promise.all([fetchCol(path),fetchCol('/news-sitemap.xml').catch(()=>({html:''}))]);
      const parsed = parseList(html);
      const sourceItems = (parsed.items || []).filter((item) => item && item.id != null);
      const sitemapDates=new Map(parseNewsSitemap(sitemap.html||'').filter(item=>item.id&&item.dateText).map(item=>[String(item.id),item.dateText]));
      const datedItems=await Promise.all(sourceItems.map(async item=>{
        const sitemapDate=sitemapDates.get(String(item.id))||'';
        if(item.datePublished||sitemapDate)return {...item,datePublished:item.datePublished||sitemapDate};
        try{const {html:articleHtml}=await fetchCol('/news/'+item.id);const article=parseArticle(articleHtml,item.id);return {...item,datePublished:article.datePublished||item.datePath||''};}
        catch{return {...item,datePublished:item.datePath||''};}
      }));
      const lastUpdated=datedItems[0]?.datePublished||'';
      const publishedAt=Date.parse(lastUpdated);
      const stale = !Number.isFinite(publishedAt) || (Date.now() - publishedAt > FRESHNESS_WINDOW_MS);
      const items = stale ? [] : datedItems;
      return jsonResponse({
        id: Number(id), name: CATEGORIES[id], page,
        hero: items[0] || null, items, count: items.length,
        hasMore: !stale && items.length >= 12, stale,
        lastUpdated: Number.isFinite(publishedAt) ? new Date(publishedAt).toISOString() : null,
        cached: false, source: 'https://col.org.il' + path,
        membershipSource: 'COL category feed; tags and series are not used for membership',
      });
    }, 30);
  } catch (err) {
    console.error('COL /api/category failed:', err);
    return errorResponse('לא הצלחנו לטעון את המדור כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
