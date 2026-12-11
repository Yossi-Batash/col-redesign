import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseNewsSitemap, parseArticle } from '../_lib/parse.js';
import { parseSidebar, parseShluchimStory } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const [primary,sitemap,homeFallback]=await Promise.all([fetchCol(page>1?'/?page='+page:'/'),fetchCol('/news-sitemap.xml').catch(()=>({html:''})),page>1?fetchCol('/main').catch(()=>({html:''})):Promise.resolve(null)]);
      const html=primary.html;
      if(!html)throw new Error('COL homepage returned no HTML');
      const homeHtml=homeFallback?.html||html;
      const parsed=parseList(html),sitemapItems=parseNewsSitemap(sitemap.html||''),dates=new Map(sitemapItems.filter(x=>x.id&&x.dateText).map(x=>[String(x.id),x.dateText])),sitemapTitles=new Map(sitemapItems.filter(x=>x.id&&x.title).map(x=>[String(x.id),x.title]));
      const items=parsed.items.map(item=>({...item,datePublished:item.datePublished||dates.get(String(item.id))||''})).sort((a,b)=>{const da=Date.parse(a.datePublished||'')||0,db=Date.parse(b.datePublished||'')||0;return db-da;});
      const sidebar=parseSidebar(homeHtml);
      for(const item of sidebar){const title=sitemapTitles.get(String(item.id));if(title){item.title=title;item.label=String(item.label||'').split(':')[0]+': '+title;}}
      const sidebarArticleIds=[...new Set(sidebar.filter(item=>item.id&&(!sitemapTitles.has(String(item.id))||!item.image)).map(item=>String(item.id)))];
      const sidebarArticles=new Map(await Promise.all(sidebarArticleIds.map(async id=>{try{const {html:articleHtml}=await fetchCol('/news/'+id);return [id,parseArticle(articleHtml,id)];}catch{return [id,null];}})));
      for(const item of sidebar){
        const article=sidebarArticles.get(String(item.id));
        if(!article)continue;
        if(article.title&&!sitemapTitles.has(String(item.id))){item.title=article.title;item.label=String(item.label||'').split(':')[0]+': '+article.title;}
        if(!item.image)item.image=article.image||article.gallery?.[0]||null;
      }
      const hero=parsed.hero?{...parsed.hero,datePublished:parsed.hero.datePublished||dates.get(String(parsed.hero.id))||''}:null;
      return jsonResponse({
        page, hero: hero || items[0] || null, items,
        count: parsed.items.length, cached: false,
        sidebar, shluchimStory: parseShluchimStory(homeHtml),
        source: 'https://col.org.il',
      });
    }, 45);
  } catch (err) {
    console.error('COL /api/latest failed:', err);
    return errorResponse('לא הצלחנו לטעון את החדשות כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
