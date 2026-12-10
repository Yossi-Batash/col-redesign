import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle } from '../_lib/parse.js';
import { parseShluchimStory } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const [home, tagged] = await Promise.all([
        fetchCol('/main'),
        fetchCol('/feed?id=136389&type=tags').catch(() => ({html:''})),
      ]);
      const merged = new Map();
      for (const item of [...parseShluchimStory(home.html), ...(parseList(tagged.html).items || [])]) {
        if (!item?.id) continue;
        const title = [item.title,item.excerpt,item.tag].filter(Boolean).join(' ');
        if (/שלוחים\s*סטורי|טומסק|נובוסיבירסק|אומסק/i.test(title) || item.number) merged.set(String(item.id), item);
      }
      const entries = [...merged.values()].sort((a,b)=>(b.number||0)-(a.number||0));
      const enriched = await Promise.all(entries.slice(0,40).map(async item => {
        try {
          const {html} = await fetchCol('/news/'+item.id);
          const article = parseArticle(html,item.id);
          const video = article.media?.find(x=>x.type==='video')?.url || article.video || item.video || '';
          const subtitles = article.media?.find(x=>x.type==='subtitle')?.url || '';
          return {...item,title:article.title||item.title,excerpt:article.excerpt||'',image:item.image||article.image||article.gallery?.[0]||'',video,subtitles,gallery:article.gallery||[],url:'/article/'+item.id};
        } catch { return {...item,url:'/article/'+item.id}; }
      }));
      return jsonResponse({items:enriched, count:enriched.length, source:'https://col.org.il/feed?id=136389&type=tags'});
    }, 900);
  } catch (err) {
    console.error('COL /api/shluchim-story failed:',err);
    return errorResponse('לא הצלחנו לטעון את פרקי שלוחים סטורי כרגע.');
  }
}
