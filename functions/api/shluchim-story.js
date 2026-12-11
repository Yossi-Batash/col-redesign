import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle } from '../_lib/parse.js';
import { parseShluchimStory } from '../_lib/widgets.js';

function normalizeMediaUrl(raw) {
  const value=String(raw||'').trim();
  if(!value)return '';
  return value.startsWith('//')?'https:'+value:value.startsWith('/')?'https://col.org.il'+value:value;
}
function episodeNumber(text) {
  const matches=[...String(text||'').matchAll(/(?:פרק\s*0?(\d{1,2})|(?:טומסק|נובוסיבירסק|אומסק)\s*[·|•-]\s*0?(\d{1,2}))/gi)];
  const n=matches.length?Number(matches[matches.length-1][1]||matches[matches.length-1][2]):null;
  return Number.isInteger(n)&&n>=1&&n<=27?n:null;
}
function cityForEpisode(number, text) {
  if(number>=17&&number<=27)return 'טומסק';
  if(number>=15&&number<=16)return 'נובוסיבירסק';
  if(number>=9&&number<=14)return 'אומסק';
  if(number>=1&&number<=8)return 'נובוסיבירסק';
  return String(text||'').match(/טומסק|נובוסיבירסק|אומסק/)?.[0]||'';
}
function videoFromHtml(html) {
  const patterns=[
    /<(?:video|source)\b[^>]*(?:src|data-src)=["']([^"']+)["']/i,
    /<iframe\b[^>]*(?:src|data-src)=["']([^"']+)["']/i,
    /<meta\b[^>]*(?:property|name)=["']og:video(?::url)?["'][^>]*content=["']([^"']+)["']/i,
    /["'](?:file|videoUrl|video_url|src)["']\s*:\s*["']([^"']+\.(?:mp4|m3u8|webm)(?:\?[^"']*)?)["']/i,
  ];
  for(const pattern of patterns){const match=String(html||'').match(pattern);if(match)return normalizeMediaUrl(match[1]);}
  return '';
}

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const [home, taggedPages] = await Promise.all([
        fetchCol('/main'),
        Promise.all([1,2,3,4].map(page => fetchCol('/feed?id=136389&type=tags' + (page > 1 ? '&page=' + page : '')).catch(() => ({html:''})))),
      ]);
      const merged = new Map();
      const sourceItems=[...parseShluchimStory(home.html),...taggedPages.flatMap(page=>parseList(page.html||'').items||[])];
      for(const item of sourceItems){
        if(!item?.id)continue;
        const title=[item.title,item.excerpt,item.tag].filter(Boolean).join(' ');
        const detectedNumber=item.number||episodeNumber(title);
        if(!/שלוחים\s*סטורי|טומסק|נובוסיבירסק|אומסק|קמינסקי|דודי קפלר/i.test(title)&&!detectedNumber)continue;
        const previous=merged.get(String(item.id))||{};
        const number=detectedNumber||previous.number||null;
        const city=cityForEpisode(number,[item.city,previous.city,title].join(' '));
        merged.set(String(item.id),{...previous,...item,number,city,title:item.title||previous.title||title});
      }
      const enriched=await Promise.all([...merged.values()].map(async item=>{
        try{
          const {html}=await fetchCol('/news/'+item.id);
          const article=parseArticle(html,item.id);
          const text=[item.title,article.title,article.excerpt,article.bodyHtml].filter(Boolean).join(' ').replace(/<[^>]+>/g,' ');
          const number=item.number||episodeNumber(text);
          const city=cityForEpisode(number,[item.city,text].join(' '));
          const rawVideo=article.media?.find(x=>x.type==='video')?.url||article.video||item.video||videoFromHtml(html);
          const image=item.image||article.image||article.gallery?.[0]||'';
          return {...item,number,city,title:article.title||item.title,excerpt:article.excerpt||item.excerpt||'',image,video:normalizeMediaUrl(rawVideo),subtitles:article.media?.find(x=>x.type==='subtitle')?.url||'',gallery:article.gallery||[],url:'/article/'+item.id};
        }catch{return {...item,url:'/article/'+item.id,city:cityForEpisode(item.number,item.city)};}
      }));
      const numbered=new Map();
      const unnumbered=[];
      for(const item of enriched){
        if(Number.isInteger(item.number)&&item.number>=1&&item.number<=27){
          if(!numbered.has(item.number))numbered.set(item.number,item);
        }else unnumbered.push(item);
      }
      const ordered=[...numbered.values()].sort((a,b)=>b.number-a.number);
      const extras=unnumbered.filter(item=>!ordered.some(known=>String(known.id)===String(item.id))).sort((a,b)=>Number(b.id)-Number(a.id));
      const items=[...ordered,...extras];
      return jsonResponse({items,count:items.length,source:'https://col.org.il/main'});
    }, 900);
  } catch (err) {
    console.error('COL /api/shluchim-story failed:',err);
    return errorResponse('לא הצלחנו לטעון את פרקי שלוחים סטורי כרגע.');
  }
}
