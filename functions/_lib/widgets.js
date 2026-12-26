import { stripTags, parseList, decodeEntities } from './parse.js';

const ORIGIN = 'https://col.org.il';

function divBlockAt(html, index) {
  const open = html.lastIndexOf('<div', index);
  if (open < 0) return '';
  const token = /<div\b[^>]*>|<\/div>/gi;
  token.lastIndex = open;
  let depth = 0, match;
  while ((match = token.exec(html))) {
    if (match[0].startsWith('</')) depth -= 1;
    else depth += 1;
    if (depth === 0) return html.slice(open, token.lastIndex);
  }
  return html.slice(open, Math.min(html.length, index + 5000));
}

function imageFrom(block) {
  const source=String(block||''),candidates=[];
  for(const anchor of source.matchAll(/<a\b[^>]*href=["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["'][^>]*>/gi))candidates.push(anchor[1]);
  for(const tag of source.matchAll(/<(?:img|source)\b[^>]*>/gi)){
    const attrs=tag[0];
    const value=attrs.match(/\b(?:data-src|data-lazy-src|data-original|src)=["']([^"']+)["']/i)?.[1];
    if(value)candidates.push(value);
  }
  for(const match of source.matchAll(/(?:data-bg|data-background|background-image)\s*[:=]\s*["']?[^"']*?url\((?:["']?)([^)"']+)(?:["']?)\)/gi))candidates.push(match[1]);
  const raw=candidates.find(value=>!/(?:share_arrow_close|share_arrow|sprite|placeholder|blank\.gif|logo|banners?_payed|whats?app|wa[_-]?logo|advert|promo)/i.test(value)&&!/^data:image/i.test(value));
  if(!raw)return null;
  const src=raw.startsWith('//')?'https:'+raw:raw.startsWith('/')?ORIGIN+raw:raw;
  try {
    const host=new URL(src).hostname.toLowerCase();
    return ['media.col.org.il','col.org.il','lh3.googleusercontent.com','collive.com'].includes(host)?src:null;
  } catch { return null; }
}


function linkedImageNear(html,index,maxDistance=5000){
  const matches=[...String(html||'').matchAll(/<a\b[^>]*href=["']([^"']*(?:media\.col\.org\.il|collive\.com|lh3\.googleusercontent\.com|col\.org\.il|\/files\/uploads\/)[^"']+\.(?:jpe?g|png|webp)(?:[?#][^"']*)?)["'][^>]*>/gi)];
  const nearest=matches.map(match=>({index:match.index,url:match[1]})).sort((a,b)=>Math.abs(a.index-index)-Math.abs(b.index-index))[0];
  if(!nearest||Math.abs(nearest.index-index)>maxDistance)return null;
  const raw=nearest.url,src=raw.startsWith('//')?'https:'+raw:raw.startsWith('/')?ORIGIN+raw:raw;
  return /^https?:\/\//i.test(src)?src:null;
}

function linkFrom(block) {
  const m = block.match(/<a[^>]*href="([^"]+)"[^>]*>/i);
  if (!m) return '';
  return m[1].startsWith('/') ? ORIGIN + m[1] : m[1];
}

export function parseSidebar(html) {
  const definitions = [
    { label: 'הכי נצפים', markers: ['הכי נצפים', 'הכי נצפות', 'נצפה באתר', 'נצפו באתר'] },
    { label: 'סרטונים אחרונים', markers: ['סרטונים אחרונים', 'וידאו אחרונים'] },
    { label: 'היום בהיסטוריה', markers: ['היום בהיסטוריה', 'היום לפני'] },
  ];
  const out = [];
  const boundaryMarkers=['הכי נצפים','יומן חב״ד','יומן חב"ד','סרטונים אחרונים','היום לפני','היום בהיסטוריה','לוח אירועים','זמני היום','COL פיד'];
  const headings=[...html.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)]
    .map(match=>({index:match.index,end:match.index+match[0].length,text:stripTags(match[1]).replace(/\s+/g,' ').trim()}));
  const allMarkers=definitions.flatMap(item=>item.markers);
  for(const definition of definitions){
    let best=[],bestBlock='',bestStart=0;
    const headingPositions=headings.filter(item=>definition.markers.some(marker=>item.text.includes(marker)));
    const headingStarts=headingPositions.map(item=>({start:item.end,headingIndex:item.index}));
    const markerStarts=definition.markers.flatMap(marker=>[...html.matchAll(new RegExp(marker,'g'))].map(match=>({start:match.index+marker.length,headingIndex:match.index})));
    const positions=[...new Map([...headingStarts,...markerStarts].map(item=>[item.headingIndex,item])).values()];
    for(const position of positions){
      const nextMarkerPositions=boundaryMarkers.map(marker=>html.indexOf(marker,position.start)).filter(index=>{
        if(index<=position.start)return false;
        const open=html.lastIndexOf('<a',index),close=html.lastIndexOf('</a>',index);
        return open<=close;
      });
      const nextBoundary=nextMarkerPositions.length?Math.min(...nextMarkerPositions):html.length;
      const end=Math.min(html.length,position.start+18000,nextBoundary);
      const block=html.slice(position.start,end);
      const container=divBlockAt(html,position.headingIndex);
      const containerStart=container?html.indexOf(container):position.start;
      const regions=[{html:block,start:position.start}];
      if(container&&container.length>block.length&&container.length<26000)regions.push({html:container,start:containerStart});
      for(const region of regions){
        const matches=[...region.html.matchAll(/<a\b([^>]*href=["']([^"']+)["'][^>]*)>([\s\S]*?)<\/a>/gi)];
        const usable=matches.map(match=>{
          const href=match[2].startsWith('/')?ORIGIN+match[2]:match[2];
          const id=href.match(/\/(?:news|article|video|watch)\/(\d+)/)?.[1]||href.match(/[?&](?:id|video)=(\d+)/)?.[1];
          const titleNode=match[3].match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i)
            ||match[3].match(/<[^>]*class=["'][^"']*(?:title|headline)[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i)
            ||match[3].match(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/i);
          const imageAlt=match[3].match(/<img\b[^>]*alt=["']([^"']+)["']/i)?.[1]||'';
          const localBlock=divBlockAt(region.html,match.index);
          const localHeading=localBlock.match(/<(?:h[1-6]|p|strong|b)\b[^>]*>([\s\S]*?)<\/(?:h[1-6]|p|strong|b)>/i)?.[1]||'';
          const afterAnchor=stripTags(region.html.slice(match.index+match[0].length,match.index+match[0].length+900)).replace(/\s+/g,' ').trim();
          const title=decodeEntities(stripTags(titleNode?titleNode[1]:match[3])||imageAlt||afterAnchor||stripTags(localHeading)||stripTags(localBlock)).replace(/^Image:\s*/i,'').replace(/\s+/g,' ').replace(/\s+(?:לפני\s+\d+\s+(?:שעות?|ימים?|דקות?)|אתמול|היום).*$/,'').trim();
          return id&&title.length>=6?{id,href,title,index:region.start+match.index}:null;
        }).filter(Boolean);
        if(usable.length>best.length){best=usable;bestBlock=region.html;bestStart=region.start;}
      }
    }
    const seen=new Set();
    for(const item of best){
      if(seen.has(item.id))continue;
      seen.add(item.id);
      const anchorEnd=html.indexOf('</a>',item.index);
      const anchorBlock=anchorEnd>item.index?html.slice(item.index,anchorEnd+4):'';
      const contextBefore=html.slice(Math.max(0,item.index-1800),item.index);
      const contextAfter=html.slice(item.index,Math.min(html.length,item.index+500));
      out.push({label:definition.label+': '+item.title,title:item.title,url:item.href,
        image:imageFrom(anchorBlock)||linkedImageNear(bestBlock,item.index-bestStart,2600)||imageFrom(divBlockAt(html,item.index))||imageFrom(contextBefore)||imageFrom(contextAfter),
        id:Number(item.id)});
      if(seen.size>=12)break;
    }
  }
  return out;
}

export function parseShluchimStory(html) {
  const markers = [...html.matchAll(/שלוחים\s*סטורי/gi)].map(match => match.index);
  let block = '';
  for (const index of markers) {
    const tail = html.slice(index, Math.min(html.length, index + 90000));
    if (/(?:ענבי הגפן|זמני היום)/.test(tail)) {
      const stop = [tail.indexOf('ענבי הגפן'), tail.indexOf('זמני היום')].filter(x => x > 0);
      block = stop.length ? tail.slice(0, Math.min(...stop)) : tail;
      break;
    }
    if (!block || tail.length > block.length) block = tail;
  }
  const candidates = [], seen = new Set();
  const links = /<a\b([^>]*href=["'](?:https?:\/\/col\.org\.il)?\/(?:news|article)\/(\d+)[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = links.exec(block))) {
    const id = Number(match[2]);
    if (!id || seen.has(id)) continue;
    const title = stripTags(match[3]).replace(/\s+/g, ' ').trim();
    const contextStart = Math.max(0, match.index - 1800);
    const contextEnd = Math.min(block.length, links.lastIndex + 1800);
    const context = block.slice(contextStart, contextEnd);
    const contextText = stripTags(context).replace(/\s+/g, ' ');
    const anchorTextOffset = stripTags(block.slice(contextStart, match.index)).replace(/\s+/g, ' ').length;
    const episodes = [...contextText.matchAll(/(?:פרק\s*0?(\d{1,2})\s*(?:·|[-|•])?\s*(טומסק|נובוסיבירסק|אומסק)?|(טומסק|נובוסיבירסק|אומסק)\s*[·|•-]?\s*פרק\s*0?(\d{1,2}))/gi)];
    const episode = episodes.sort((a,b) => Math.abs(a.index-anchorTextOffset)-Math.abs(b.index-anchorTextOffset))[0];
    const number = episode ? Number(episode[1] || episode[4]) : null;
    const city = episode ? (episode[2] || episode[3] || '') : '';
    const media = context.match(/<(?:video|source|iframe)\b[^>]*(?:src|data-src|data-video)=["']([^"']+)["']/i)
      || context.match(/(?:content|url|file)["']?\s*[:=]\s*["']([^"']+\.(?:mp4|m3u8|webm)(?:\?[^"']*)?)/i);
    const rawMedia = media ? media[1] : '';
    const mediaUrl = rawMedia ? (rawMedia.startsWith('//') ? 'https:' + rawMedia : rawMedia.startsWith('/') ? ORIGIN + rawMedia : rawMedia) : '';
    const localBlock = divBlockAt(block, match.index) || context;
    const image = imageFrom(localBlock) || imageFrom(context);
    seen.add(id);
    candidates.push({ id, city, number, title, image, video: mediaUrl, url: ORIGIN + '/news/' + id });
  }
  if (!candidates.length) {
    const parsed = parseList(html).items || [];
    for (const item of parsed) {
      const title = [item.tag,item.title,item.excerpt].filter(Boolean).join(' ');
      if (!item?.id || !/שלוחים\s*סטורי|טומסק|נובוסיבירסק|אומסק/i.test(title) || seen.has(Number(item.id))) continue;
      seen.add(Number(item.id));
      candidates.push({ id:Number(item.id), city:'', number:null, title:item.title, image:item.image||null, video:'', url:item.url||ORIGIN+'/news/'+item.id });
    }
  }
  return candidates.sort((a,b)=>(b.number||0)-(a.number||0) || Number(b.id)-Number(a.id));
}

export function parseUpcomingWeddings(html) {
  const start = html.lastIndexOf('לוח אירועים');
  if (start < 0) return [];
  const next = html.indexOf('הכי נצפים', start);
  const block = html.slice(start, next > start ? next : Math.min(html.length, start + 30000));
  const candidates = candidateBlocks(block, ['חתונה'])
    .filter((entry) => /(?:היום|בעוד\s+\d+\s+ימים)/.test(entry.text) && /חתונת|חתונה/.test(entry.text))
    .sort((a, b) => a.block.length - b.block.length);
  const weddings = new Map();
  for (const candidate of candidates) {
    const lines = candidate.block
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|span|strong|a|h[1-6])>/gi, '\n')
      .split('\n')
      .map((line) => stripTags(line).replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const text = lines.join(' · ').replace(/\s+/g, ' ').trim();
    const date = text.match(/היום|בעוד\s+\d+\s+ימים/)?.[0] || '';
    const hall = text.match(/(?:בית|אולם|היכל|אוהל|הפרדס)\s+[^/|·,]{1,90}/)?.[0]?.trim() || '';
    const titleMatch = text.match(/חתונת\s+(.+?)(?=\s*(?:\/|·|בית\s|אולם\s|היכל\s|אוהל\s|הפרדס\s|היום|בעוד\s+\d+\s+ימים|$))/);
    const couple = titleMatch ? 'חתונת ' + titleMatch[1].trim() : '';
    if (!date || !couple || !hall || couple.length < 10 || couple.length > 220) continue;
    const normalize = (value) => String(value).normalize('NFKC').replace(/[׳״'’]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const city=cityFromText(text),key=normalize(couple),previous=weddings.get(key);
    if(!previous||(!previous.hall&&hall)||(!previous.city&&city)||(!previous.date&&date)||text.length>previous.sourceLength){
      weddings.set(key,{id:key,title:couple,couple,date:date||previous?.date||'',hall:hall||previous?.hall||'',city:city||previous?.city||'',url:linkFrom(candidate.block)||previous?.url||'',addUrl:null,sourceLength:text.length});
    }
  }
  return [...weddings.values()].map(({sourceLength, ...wedding}) => wedding).slice(0, 12);
}

export function parseHomepageDiary(html) {
  const startCandidates=[html.lastIndexOf('יומן חב״ד'),html.lastIndexOf('יומן חב"ד'),html.lastIndexOf('ימי חב״ד'),html.lastIndexOf('ימי חב"ד')].filter(x=>x>=0);
  if(!startCandidates.length)return [];
  const start=Math.max(...startCandidates);
  const endCandidates=[html.indexOf('שמחות אנ״ש',start),html.indexOf('שמחות אנ"ש',start),html.indexOf('הכי נצפים',start)].filter(x=>x>start);
  const end=endCandidates.length?Math.min(...endCandidates):Math.min(html.length,start+18000);
  const block=html.slice(start,end);
  const anchors=[...block.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>stripTags(m[1]).replace(/\s+/g,' ').trim()).filter(x=>x.length>4);
  const customs=[...new Set(anchors.filter(x=>!/יומן חב[״"]ד|ימי חב[״"]ד|לוח מנהגים|ראשי|חדשות/.test(x)))];
  const text=stripTags(block).replace(/\s+/g,' ').trim();
  const content=customs.length?customs.join('\n\n'):text.slice(0,6000);
  const sections=[];
  if(content.length>8)sections.push({key:'chabad',title:'ימי חב״ד',text:content});
  const memorialPositions=[...html.matchAll(/זכרון להולכים/g)].map(match=>match.index);
  const memorialCandidates=memorialPositions.map(at=>{
    const end=html.indexOf('שמחות אנ״ש',at);
    const source=html.slice(at,end>at?end:at+15000);
    const plain=stripTags(source).replace(/\s+/g,' ').trim();
    const matches=[...plain.matchAll(/(?:מרת|הרה["״]ח(?:\s+הת['״׳]?)?|הרב|ר['״׳])\s*[^|·]{1,100}?ע[״"']ה(?:\s*(?:תש|תר)[א-ת״׳'"]{2,8})?/g)].map(value=>value[0].trim());
    return {source,matches};
  }).sort((a,b)=>b.matches.length-a.matches.length);
  if(memorialCandidates.length){
    const memorialBlock=memorialCandidates[0].source;
    const anchors=[...memorialBlock.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>stripTags(m[1]).replace(/\s+/g,' ').trim()).filter(x=>/ע[״"]ה|ע״ה|ע'ה/.test(x));
    const candidates=[...anchors,...memorialCandidates[0].matches];
    const unique=new Map();
    for(const name of candidates){
      const identity=diaryIdentity(name,'memorial');
      if(!identity||identity==='|')continue;
      const old=unique.get(identity);
      if(!old||name.length>old.length)unique.set(identity,name);
    }
    if(unique.size)sections.push({key:'memorial',title:'זכרון להולכים',text:[...unique.values()].join('\n\n')});
  }
  return sections.map(section=>({...section,text:dedupeDiaryText(section.title,section.text,section.key)}));
}

function cityFromText(text) {
  const known = ['קרית מלאכי','קריית מלאכי','כפר חב״ד','כפר חב"ד','ירושלים','צפת','לוד','רחובות','ראשון לציון','אלעד','ביתר','מגדל העמק','פתח תקוה','קריית גת','בית שמש','קראון הייטס','לונדון','פריז','מוסקבה','קייב','מלבורן','יוהנסבורג','מונטריאול','אנטוורפן','ניו יורק','מיאמי','לוס אנג׳לס','חיפה','באר שבע','תל אביב'];
  if (text.includes('קרית מלאכי') || text.includes('קריית מלאכי')) return 'קרית מלאכי';
  return known.find((city) => text.includes(city)) || '';
}

function candidateBlocks(html, markers) {
  const tags = /<(article|li|div)\b[^>]*>/gi;
  const found = [];
  let m;
  while ((m = tags.exec(html))) {
    let block = '';
    if (m[1] === 'div') block = divBlockAt(html, m.index);
    else {
      const close = m[1] === 'article' ? /<\/article\s*>/ig : /<\/li\s*>/ig;
      close.lastIndex = tags.lastIndex;
      const end = close.exec(html);
      block = end ? html.slice(m.index, close.lastIndex) : '';
    }
    if (!block) continue;
    const text = stripTags(block);
    if (markers.some((marker) => text.includes(marker)) && text.length > 25 && text.length < 5000) found.push({ block, text, index: m.index });
  }
  return found;
}

export function parseMazlat(html) {
  const candidates=candidateBlocks(html,['מזל טוב ל','מזל טוב לחתן','מזל טוב להולדת','בקשרי השידוכין','בקשרי שידוכין','נולדו','הולדת']).sort((a,b)=>a.index-b.index);
  const imageKey=value=>String(value||'').split(/[?#]/)[0].toLowerCase();
  const imageLinks=[...html.matchAll(/(?:https?:)?\/\/(?:media\.col\.org\.il|col\.org\.il|lh3\.googleusercontent\.com|collive\.com)\/[^"'()<>\s]+\.(?:jpe?g|png|webp)(?:\?[^"'()<>\s]*)?/gi)]
    .map(match=>({index:match.index,url:match[0].startsWith('//')?'https:'+match[0]:match[0]}))
    .filter((item,index,all)=>all.findIndex(other=>imageKey(other.url)===imageKey(item.url))===index)
    .sort((x,y)=>x.index-y.index);
  const items=[],seen=new Set(),usedImages=new Set();
  for(const candidate of candidates){
    if(/<(?:style|script|nav|header|footer)\b/i.test(candidate.block)||/@media|\{[^}]{8,}\}|ראשי\s+רדיו|חדשות חב[״"]ד בישראל|מפת האתר|צור קשר/.test(candidate.text))continue;
    const text=candidate.text.replace(/הוסף\s+(?:מזל\s+טוב|בקשרי\s+שידוכין|חתונה)/g,' ').replace(/מנחם\s+והיה\s+נימן/g,'מנחם וחיה נוימן').replace(/\s+/g,' ').trim();
    if(text.length<30||text.length>700)continue;
    const normalized=text.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ');
    if(seen.has(normalized))continue;
    seen.add(normalized);
    const type=/בקשרי השידוכין|בקשרי שידוכין|שידוכין/.test(text)?'shidduch':(/נולדו|הולדת|לידת|מזל טוב.*(?:בן|בת)/.test(text)?'born':'other');
    const dateMatch=text.match(/(?:היום|אתמול|לפני\s+(?:\d+\s+)?(?:דקות|שעות|ימים|שבועות)|(?:יום\s+)?[א-ת״׳'"]{2,12}\s+\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|(?:[א-ת״׳'"]+\s+){1,3}תשפ[״׳]?[א-ת״׳'"]+)/);
    const idMatch=candidate.block.match(/(?:data-id|id)=["'](\d+)["']/);
    const at=Number.isFinite(candidate.index)?candidate.index:html.indexOf(candidate.block);
    const linked=type==='shidduch'?imageLinks.filter(item=>!usedImages.has(imageKey(item.url))).sort((x,y)=>Math.abs(x.index-at)-Math.abs(y.index-at))[0]:null;
    const linkedImage=linked&&Math.abs(linked.index-at)<=14000?linked:null;
    const inline=imageFrom(candidate.block);
    let image=linkedImage?.url|| (type==='shidduch'&&inline&&!/(?:share_arrow_close|share_arrow|sprite|placeholder|logo)/i.test(inline)?inline:null);
    if(type==='shidduch'&&image&&usedImages.has(imageKey(image)))image=null;
    if(type==='shidduch'&&!image){const alternate=imageLinks.filter(item=>!usedImages.has(imageKey(item.url))).sort((x,y)=>Math.abs(x.index-at)-Math.abs(y.index-at))[0];if(alternate&&Math.abs(alternate.index-at)<=22000)image=alternate.url;}
    if(type==='shidduch'&&image)usedImages.add(imageKey(image));
    items.push({
      id:idMatch?idMatch[1]:'mazal-'+items.length+'-'+normalized.length,
      text,type,city:cityFromText(text),dateText:dateMatch?dateMatch[0]:'',
      image,url:linkFrom(candidate.block)||ORIGIN+'/mazlat',
      emphasis:[...candidate.block.matchAll(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi)].map(match=>stripTags(match[1]).trim()).filter(value=>value.length>2&&text.includes(value)),
    });
    if(items.length>=80)break;
  }
  return items;
}

function plainSection(html) {
  const clean=html.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
  const rawBlocks=[...clean.matchAll(/<(?:p|li|blockquote)\b[^>]*>([\s\S]*?)<\/(?:p|li|blockquote)>/gi)].map(m=>stripTags(m[1]).replace(/\s+/g,' ').trim()).filter(x=>x.length>12);
  const seenBlocks=new Set();
  const blocks=rawBlocks.filter((value)=>{const key=value.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim();if(seenBlocks.has(key))return false;seenBlocks.add(key);return true;});
  let text=(blocks.length?blocks.join('\n\n'):stripTags(clean.replace(/<br\s*\/?>/gi,'\n'))).trim();
  if(text.length>12000){const cut=text.slice(0,12000);const end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('! '),cut.lastIndexOf('? '),cut.lastIndexOf('׃'));text=end>9000?cut.slice(0,end+1):cut;}
  return text;
}

function normalizeDiaryPart(value) {
  return String(value||'')
    .replace(/\([^)]*\)/g,' ')
    .replace(/\s*[·,–—/-]\s*(?:לוד|קרית אתא|קריית אתא|הר המנוחות|ירושלים|כפר חב[״"]ד|נתניה|תל אביב|בני ברק|חיפה|צפת|אשדוד|רחובות|בית שמש)\s*$/,' ')
    .normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
}

export function diaryIdentity(value,key='other') {
  const line=String(value||'').trim();
  if(key!=='memorial')return normalizeDiaryPart(line);
  const match=line.match(/^(.*?)\s*ע[״"']ה\s*[·,–—-]?\s*(.*)$/);
  if(!match)return normalizeDiaryPart(line);
  const name=normalizeDiaryPart(match[1]);
  const tail=normalizeDiaryPart(match[2]);
  const year=(match[2].normalize('NFKC').replace(/[׳״'’]/g,'').match(/(?:תש|תר)[א-ת]{2,5}/)||[])[0]||tail;
  return name+'|'+normalizeDiaryPart(year);
}

function memorialParagraphs(html) {
  const clean=html.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'');
  const linkedNames=[...clean.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)]
    .map(m=>stripTags(m[1]).replace(/\s+/g,' ').trim())
    .filter(x=>/ע[״"]ה|ע״ה|ע'ה/.test(x))
    .flatMap(value=>value.split(/[,;·]\s*(?=[^,;·]{1,100}ע[״"']ה)/).map(part=>part.trim()).filter(part=>/ע[״"']ה/.test(part)));
  const plainText=stripTags(clean).replace(/\s+/g,' ');
  const plainNames=[...plainText.matchAll(/(?:מרת|הרה["״]ח(?:\s+הת["׳']?)?|הרב|ר['״׳])\s*[^|·]{1,100}?ע[״"']ה(?:\s*(?:תש|תר)[א-ת״׳'" ]{2,8})?/g)].map(value=>value[0].trim());
  const names=[...linkedNames,...plainNames];
  const byIdentity=new Map();
  for(const name of names){
    const identity=diaryIdentity(name,'memorial');
    if(!identity||identity==='|')continue;
    const previous=byIdentity.get(identity);
    if(!previous||name.length>previous.length)byIdentity.set(identity,name);
  }
  return [...byIdentity.values()].join('\n\n') || plainSection(clean);
}

export function dedupeDiaryText(title,text,key='other') {
  const normalize=value=>normalizeDiaryPart(value);
  const titleKey=normalize(title),seen=new Set(),lines=[];
  for(const raw of String(text||'').split(/\n+/)){
    let line=raw.trim();
    if(!line)continue;
    const lineKey=normalize(line);
    if(!lineKey||lineKey===titleKey)continue;
    if(titleKey&&lineKey.startsWith(titleKey+' ')){
      line=line.slice(String(line).search(/\S/)+String(title).length).replace(/^\s*[·,:–—-]?\s*/,'').trim();
      if(!line)continue;
    }
    const identity=diaryIdentity(line,key);
    if(!identity||seen.has(identity))continue;
    seen.add(identity);lines.push(line);
  }
  return lines.join('\n\n');
}

export function parseEvents(html) {
  const headingRe = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  const headings = [];
  let m;
  while ((m = headingRe.exec(html))) headings.push({ level:Number(m[1]), title:stripTags(m[2]), start:m.index, end:headingRe.lastIndex });
  const sections = [];
  for (let i=0;i<headings.length;i+=1) {
    const h=headings[i];
    if (h.level !== 2 && h.level !== 3) continue;
    const next=headings.slice(i+1).find((x)=>x.level<=h.level);
    const body=html.slice(h.end,next?next.start:Math.min(html.length,h.end+18000));
    const title=h.title;
    const key=/דף גמרא יומי/.test(title)?'daf':(/לוח מנהגים|מנהגי היום|דחנוכה|חנוכה/.test(title)?'customs':(/ימי חב/.test(title)?'chabad':(/זכרון להולכים|זיכרון להולכים/.test(title)?'memorial':'other')));
    const titleKey=title.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
    const sectionText=dedupeDiaryText(title,key==='memorial'?memorialParagraphs(body):plainSection(body),key);
    const bodyKey=sectionText.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
    const identity=titleKey+'|'+bodyKey;
    if(!bodyKey||sections.some((x)=>x.identity===identity))continue;
    sections.push({ key,title,text:sectionText,identity });
  }
  const sectionKeys=new Set();
  for(let i=sections.length-1;i>=0;i-=1){
    const normalized=sections[i].text.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/יום שישי/g,'יום שישי').replace(/\s+/g,' ').trim();
    const key=normalized.slice(0,1200);
    if(!key||sectionKeys.has(key))sections.splice(i,1);
    else sectionKeys.add(key);
  }
  const h1=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const dateRibbon=[...html.matchAll(/<a\b([^>]*href=["']([^"']*(?:events|date)[^"']*)["'][^>]*)>([\s\S]*?)<\/a>/gi)]
    .map((a)=>({url:a[2].startsWith('/')?ORIGIN+a[2]:a[2],label:stripTags(a[3]),today:/active|current|today/i.test(a[1])}))
    .filter((x)=>/^[א-ת״׳]+/.test(x.label)&&x.label.length<30&&!/ראשי|חדשות|רדיו|חב[״"]ד בישראל/.test(x.label))
    .filter((item,index,all)=>all.findIndex(other=>other.label.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim()===item.label.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim())===index)
    .slice(0,16);
  const weddingHeading=headings.find((x)=>/חתונות היום|חתונות/.test(x.title));
  const weddingNext=weddingHeading&&headings.slice(headings.indexOf(weddingHeading)+1).find((x)=>x.level<=weddingHeading.level);
  const weddingHtml=weddingHeading?html.slice(weddingHeading.end,weddingNext?weddingNext.start:Math.min(html.length,weddingHeading.end+8000)):html;
  const weddingCandidates=candidateBlocks(weddingHtml,['·','&']);
  const weddingSeen=new Set();
  const weddings=weddingCandidates.map((x,i)=>{
    const lines=x.block.replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li|h[1-6])>/gi,'\n').split('\n').map((line)=>stripTags(line)).filter(Boolean);
    const text=lines.join(' · ').replace(/\s+/g,' ').trim();
    const couple=lines.find((line)=>/חתונת|שמחת נישואי/.test(line))||'';
    const dateLine=lines.find((line)=>/(כסלו|טבת|שבט|אדר|ניסן|אייר|סיון|תמוז|אב|אלול|תשרי|חשוון|מרחשוון)/.test(line))||'';
    const hallLine=lines.find((line)=>line.includes('·')&&line!==dateLine)||'';
    // This section is followed by memorial and weekday cards; only actual
    // wedding-title/date/venue combinations belong in the weddings list.
    if(!couple||!dateLine||!hallLine)return null;
    const hallIdentity=lines.find((line)=>/בית|אולם|היכל|אוהל|זלטא/.test(line))||hallLine;
    const key=(couple+'|'+hallIdentity).normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().slice(0,180);
    if(!text||weddingSeen.has(key))return null;weddingSeen.add(key);
    const date=dateLine.split('·')[0].trim();
    const hall=hallLine.split('·')[0].trim();
    const city=hallLine.split('·')[1]?.trim()||'';
    return {id:i,title:text,date,hall,couple,city,url:linkFrom(x.block)||ORIGIN+'/events',addUrl:null};
  }).filter((x)=>x&&x.title.length>5).slice(0,20);
  return { title:'יומן חב״ד', day:h1?stripTags(h1[1]):'', dateRibbon, sections:sections.map(({identity,...section})=>section), weddings };
}
