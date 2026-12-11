import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseNewsSitemap, parseArticle } from '../_lib/parse.js';
import { parseSidebar, parseShluchimStory } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const [primary,sitemap,home]=await Promise.all([fetchCol(page>1?'/?page='+page:'/').catch(error=>({html:'',error})),fetchCol('/news-sitemap.xml').catch(()=>({html:''})),fetchCol('/main').catch(()=>({html:''}))]);
      const html=primary.html||(page===1?home.html:'');
      if(!html)throw primary.error||new Error('COL homepage returned no HTML');
      const parsed=parseList(html),dates=new Map(parseNewsSitemap(sitemap.html||'').filter(x=>x.id&&x.dateText).map(x=>[String(x.id),x.dateText]));
      const items=parsed.items.map(item=>({...item,datePublished:item.datePublished||dates.get(String(item.id))||''})).sort((a,b)=>{const da=Date.parse(a.datePublished||'')||0,db=Date.parse(b.datePublished||'')||0;return db-da;});
      const hero=parsed.hero?{...parsed.hero,datePublished:parsed.hero.datePublished||dates.get(String(parsed.hero.id))||''}:null;
      return jsonResponse({
        page, hero: hero || items[0] || null, items,
        count: parsed.items.length, cached: false,
        sidebar: parseSidebar(home.html || html), shluchimStory: parseShluchimStory(home.html || html),
        source: 'https://col.org.il',
      });
    }, 45);
  } catch (err) {
    console.error('COL /api/latest failed:', err);
    return errorResponse('לא הצלחנו לטעון את החדשות כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
