import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseArticle } from '../_lib/parse.js';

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
      const series=[
        {id:184816,city:'טומסק',numbers:Array.from({length:11},(_,i)=>i+17)},
        {id:184752,city:'נובוסיבירסק',numbers:[1,2,3,4,5,6,7,8,15,16]},
        {id:184714,city:'אומסק',numbers:[9,10,11,12,13,14]},
      ];
      const roots=await Promise.all(series.map(async group=>{
        try{return {...group,html:(await fetchCol('/news/'+group.id)).html};}
        catch{return {...group,html:''};}
      }));
      const episodes=new Map();
      for(const group of roots){
        for(const item of extractEpisodeLinks(group.html)){
          if(group.numbers.includes(item.number)&&!episodes.has(item.number))episodes.set(item.number,{...item,city:group.city});
        }
        const missing=group.numbers.filter(number=>!episodes.has(number));
        if(missing.length===1){
          const number=missing[0];
          episodes.set(number,{id:group.id,number,city:group.city,title:'שלוחים סטורי · פרק '+number});
        }
      }
      const ordered=[...episodes.values()].filter(item=>item.number>=1&&item.number<=27&&item.city===cityForEpisode(item.number))
        .sort((a,b)=>b.number-a.number).slice(0,27);
      const pageCache=new Map(roots.filter(x=>x.html).map(x=>[String(x.id),x.html]));
      const items=await mapLimit(ordered,4,async item=>{
        try{
          let html=pageCache.get(String(item.id));
          if(!html)html=(await fetchCol('/news/'+item.id)).html;
          const article=parseArticle(html,item.id);
          const directVideo=article.media?.find(media=>media.type==='video')?.url||'';
          const video=normalizeMediaUrl(directVideo)||normalizeMediaUrl(article.video)||videoFromHtml(html);
          const verification=await verifyVideoFile(video,item.id);
          return {
            ...item,title:article.title||item.title||'שלוחים סטורי · פרק '+item.number,
            excerpt:article.excerpt||'',image:article.image||article.gallery?.[0]||null,
            video:verification.ok?video:'',videoCandidate:video,videoVerified:verification.ok,
            videoStatus:verification.status,videoContentType:verification.contentType,videoError:verification.error,videoFinalUrl:verification.finalUrl,
            city:cityForEpisode(item.number),url:'/article/'+item.id,
          };
        }catch{
          return {...item,city:cityForEpisode(item.number),video:'',videoVerified:false,url:'/article/'+item.id};
        }
      });
      return jsonResponse({items,count:items.length,source:'https://col.org.il/main',expectedCount:27,
        videoVerifiedCount:items.filter(item=>item.videoVerified).length,
        seriesCounts:{tomsk:items.filter(x=>x.city==='טומסק').length,novosibirsk:items.filter(x=>x.city==='נובוסיבירסק').length,omsk:items.filter(x=>x.city==='אומסק').length}});
    },900);
  } catch(err) {
    console.error('COL /api/shluchim-story failed:',err);
    return errorResponse('לא הצלחנו לטעון את פרקי שלוחים סטורי כרגע.');
  }
}


async function mapLimit(items,limit,mapper){
  const results=new Array(items.length);
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(cursor<items.length){
      const index=cursor++;
      results[index]=await mapper(items[index],index);
    }
  }));
  return results;
}

async function verifyVideoFile(url,articleId){
  if(!url||!/^https?:\/\//i.test(url))return {ok:false,status:0,contentType:'',error:'invalid media URL'};
  try{
    const headers={'User-Agent':'Mozilla/5.0 (compatible; COLPreview/1.0)','Referer':'https://col.org.il/news/'+articleId,'Origin':'https://col.org.il','Accept':'video/*,*/*;q=0.9'};
    let current=url;
    for(let attempt=0;attempt<6;attempt++){
      const response=await fetch(current,{method:'HEAD',redirect:'manual',headers});
      if([301,302,303,307,308].includes(response.status)){
        const location=response.headers.get('location');
        if(!location)return {ok:false,status:response.status,contentType:'',error:'redirect without Location',finalUrl:current};
        current=new URL(location,current).href;
        continue;
      }
      const contentType=String(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
      const ok=response.ok&&contentType.startsWith('video/');
      return {ok,status:response.status,contentType,finalUrl:current,error:ok?'':'HTTP '+response.status+' '+contentType};
    }
    return {ok:false,status:0,contentType:'',error:'too many redirects',finalUrl:current};
  }catch(error){
    return {ok:false,status:0,contentType:'',error:String(error?.message||error),finalUrl:url};
  }
}
