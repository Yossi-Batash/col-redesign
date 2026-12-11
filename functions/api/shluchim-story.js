import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle } from '../_lib/parse.js';
import { parseShluchimStory } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const [home, taggedPages] = await Promise.all([
        fetchCol('/main'),
        Promise.all([1,2,3,4].map(page => fetchCol('/feed?id=136389&type=tags' + (page > 1 ? '&page=' + page : '')).catch(() => ({html:''})))),
      ]);
      const merged = new Map();
      for (const item of [...parseShluchimStory(home.html), ...taggedPages.flatMap(page => parseList(page.html || '').items || [])]) {
        if (!item?.id) continue;
        const title = [item.title,item.excerpt,item.tag].filter(Boolean).join(' ');
        const episode=title.match(/(טומסק|נובוסיבירסק|אומסק)\s*[·|•-]?\s*פרק\s*(\d+)/i);
        const enrichedItem={...item,city:item.city||episode?.[1]||'',number:item.number|| (episode?Number(episode[2]):null)};
        if (/שלוחים\s*סטורי|טומסק|נובוסיבירסק|אומסק/i.test(title) || enrichedItem.number) merged.set(String(item.id), enrichedItem);
      }
      const entries = [...merged.values()].sort((a,b)=>(b.number||0)-(a.number||0) || Number(b.id)-Number(a.id));
      const enriched = await Promise.all(entries.slice(0,40).map(async (item,index) => {
        try {
          const {html} = await fetchCol('/news/'+item.id);
          const article = parseArticle(html,item.id);
          const rawVideo = article.media?.find(x=>x.type==='video')?.url || article.video || item.video || '';\n          const video = rawVideo.startsWith('//') ? 'https:' + rawVideo : rawVideo.startsWith('/') ? 'https://col.org.il' + rawVideo : rawVideo;
          const subtitles = article.media?.find(x=>x.type==='subtitle')?.url || '';
          const number=item.number||Number((article.title+' '+article.excerpt+' '+item.title).match(/פרק\s*(\d+)/i)?.[1])||null;
          const city=item.city||(number>=17?'טומסק':number>=15?'נובוסיבירסק':number>=9?'אומסק':number>=1?'נובוסיבירסק':'');
          return {...item,number,city,title:article.title||item.title,excerpt:article.excerpt||'',image:item.image||article.image||article.gallery?.[0]||'',video,subtitles,gallery:article.gallery||[],url:'/article/'+item.id};
        } catch { return {...item,url:'/article/'+item.id}; }
      }));
      return jsonResponse({items:enriched, count:enriched.length, source:'https://col.org.il/feed?id=136389&type=tags'});
    }, 900);
  } catch (err) {
    console.error('COL /api/shluchim-story failed:',err);
    return errorResponse('לא הצלחנו לטעון את פרקי שלוחים סטורי כרגע.');
  }
}
