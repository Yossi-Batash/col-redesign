import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseArticle } from '../_lib/parse.js';
import { parseShluchimStory } from '../_lib/widgets.js';

function normalizeMediaUrl(raw) {
  let value=String(raw||'').trim().replace(/&amp;/g,'&').replace(/&#38;/g,'&');
  if(!value)return '';
  const player=value.match(/\/player\/\d+\?[^#]*?\bsrc=([^&]+)/i);
  if(player){
    try{value=decodeURIComponent(player[1]);}catch{value=player[1];}
    value=value.replace(/&amp;/g,'&');
  }
  return value.startsWith('//')?'https:'+value:value.startsWith('/')?'https://col.org.il'+value:value;
}
function episodeNumber(text) {
  const matches=[...String(text||'').matchAll(/(?:פרק\s*0?(\d{1,2})|(?:טומסק|נובוסיבירסק|אומסק)\s*[·|•-]\s*0?(\d{1,2}))/gi)];
  const n=matches.length?Number(matches[matches.length-1][1]||matches[matches.length-1][2]):null;
  return Number.isInteger(n)&&n>=1&&n<=27?n:null;
}
function cityForEpisode(number) {
  if(number>=17&&number<=27)return 'טומסק';
  if(number>=15&&number<=16)return 'נובוסיבירסק';
  if(number>=9&&number<=14)return 'אומסק';
  if(number>=1&&number<=8)return 'נובוסיבירסק';
  return '';
}
function articleSeriesCity(html) {
  const match=String(html||'').match(/(?:שלוחים\s*סטורי\s*[|·-]\s*|פרקי\s*)(טומסק|נובוסיבירסק|אומסק)/i);
  return match?.[1]||'';
}
function extractEpisodeLinks(html) {
  const source=String(html||''),out=[];
  const anchors=/<a\b([^>]*href=["']([^"']+)["'][^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while((match=anchors.exec(source))){
    const href=match[2],id=href.match(/\/(?:news|article)\/(\d+)/)?.[1];
    if(!id)continue;
    const title=String(match[3]).replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ').trim();
    const number=episodeNumber(title);
    if(!number)continue;
    const before=source.slice(0,match.index);
    const headings=[...before.matchAll(/פרקי\s*(טומסק|נובוסיבירסק|אומסק)/gi)];
    if(!headings.length)continue;
    const city=cityForEpisode(number);
    if(!city)continue;
    out.push({id:Number(id),number,city,title});
  }
  return out;
}
function videoFromHtml(html) {
  const source=String(html||'').replace(/&amp;/g,'&');
  const patterns=[
    /<(?:video|source)\b[^>]*(?:src|data-src|data-video)=["']([^"']+)["']/i,
    /<iframe\b[^>]*(?:src|data-src)=["']([^"']+)["']/i,
    /<meta\b[^>]*(?:property|name)=["']og:video(?::url)?["'][^>]*content=["']([^"']+)["']/i,
    /["'](?:file|videoUrl|video_url|src)["']\s*:\s*["']([^"']+)["']/i,
    /(?:file|videoUrl|video_url)\s*:\s*["']([^"']+)["']/i,
  ];
  for(const pattern of patterns){
    const match=source.match(pattern);
    if(!match)continue;
    const url=normalizeMediaUrl(match[1]);
    if(/(?:\.mp4|\.m3u8|\.webm)(?:[?#]|$)|youtube(?:-nocookie)?\.com|youtu\.be|vimeo\.com|player\./i.test(url))return url;
  }
  return '';
}

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const {html:homeHtml}=await fetchCol('/main');
      const seedCandidates=parseShluchimStory(homeHtml).filter(item=>item?.id&&item?.number>=1&&item?.number<=27);
      const seedMap=new Map();
      for(const seed of seedCandidates){if(!seedMap.has(Number(seed.number)))seedMap.set(Number(seed.number),seed);}
      const seeds=[...seedMap.values()].sort((a,b)=>b.number-a.number).slice(0,27);
      const seedPages=await Promise.all(seeds.map(async seed=>{
        try{return {seed,html:(await fetchCol('/news/'+seed.id)).html};}
        catch{return {seed,html:''};}
      }));
      const episodes=new Map();
      for(const {seed,html} of seedPages){
        const pageCity=articleSeriesCity(html);
        for(const item of extractEpisodeLinks(html)){
          if(!episodes.has(item.number))episodes.set(item.number,item);
        }
        const seedNumber=Number(seed.number)||episodeNumber(seed.title);
        if(seedNumber&&!episodes.has(seedNumber)){
          const city=cityForEpisode(seedNumber);
          if(city)episodes.set(seedNumber,{id:Number(seed.id),number:seedNumber,city,title:seed.title||''});
        }
        if(!pageCity&&seedNumber&&!episodes.has(seedNumber)){
          const city=cityForEpisode(seedNumber);
          if(city)episodes.set(seedNumber,{id:Number(seed.id),number:seedNumber,city,title:seed.title||''});
        }
      }
      const ordered=[...episodes.values()].filter(item=>item.number>=1&&item.number<=27&&item.city===cityForEpisode(item.number))
        .sort((a,b)=>b.number-a.number).slice(0,27);
      const pageCache=new Map(seedPages.filter(x=>x.html).map(x=>[String(x.seed.id),x.html]));
      const items=await Promise.all(ordered.map(async item=>{
        try{
          let html=pageCache.get(String(item.id));
          if(!html)html=(await fetchCol('/news/'+item.id)).html;
          const article=parseArticle(html,item.id);
          const directVideo=article.media?.find(media=>media.type==='video')?.url||'';
          const video=normalizeMediaUrl(directVideo)||normalizeMediaUrl(article.video)||videoFromHtml(html);
          return {
            ...item,title:article.title||item.title||'שלוחים סטורי · פרק '+item.number,
            excerpt:article.excerpt||'',image:article.image||article.gallery?.[0]||null,
            video,city:cityForEpisode(item.number),url:'/article/'+item.id,
          };
        }catch{
          return {...item,city:cityForEpisode(item.number),video:'',url:'/article/'+item.id};
        }
      }));
      return jsonResponse({items,count:items.length,source:'https://col.org.il/main',expectedCount:27});
    },900);
  } catch(err) {
    console.error('COL /api/shluchim-story failed:',err);
    return errorResponse('לא הצלחנו לטעון את פרקי שלוחים סטורי כרגע.');
  }
}
