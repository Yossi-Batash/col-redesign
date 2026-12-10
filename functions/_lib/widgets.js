import { stripTags, parseList } from './parse.js';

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
  const lazy = block.match(/<(?:img|source)\b[^>]*(?:data-src|data-lazy-src|data-original)=["']([^"']+)["'][^>]*>/i);
  const normal = block.match(/<(?:img|source)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i);
  const raw = lazy ? lazy[1] : (normal ? normal[1] : '');
  if (!raw) return null;
  const src = raw.startsWith('//') ? 'https:' + raw : raw.startsWith('/') ? ORIGIN + raw : raw;
  return /^https:\/\//.test(src) ? src : null;
}

function linkFrom(block) {
  const m = block.match(/<a[^>]*href="([^"]+)"[^>]*>/i);
  if (!m) return '';
  return m[1].startsWith('/') ? ORIGIN + m[1] : m[1];
}

export function parseSidebar(html) {
  const wanted = ['הכי נצפים','סרטונים אחרונים','היום לפני'];
  const out = [];
  const seen = new Set();
  for (const label of wanted) {
    const index = html.lastIndexOf(label);
    if (index < 0) continue;
    const tail = html.slice(index, Math.min(html.length, index + 18000));
    const nextHeading = tail.slice(label.length).search(/<h[12]\b/i);
    const block = nextHeading > 0 ? tail.slice(0, label.length + nextHeading) : tail.slice(0, 5000);
    const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m, count = 0;
    while ((m = re.exec(block)) && count < 6) {
      const title = stripTags(m[2]).replace(/\s+/g,' ').trim();
      const href = m[1].startsWith('/') ? ORIGIN + m[1] : m[1];
      if (!title || title.length < 8 || !/^https:\/\/col\.org\.il\/(?:news|video|watch|section)\//.test(href)) continue;
      const key = label + ':' + href;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ label: label + ': ' + title, url: href, image: imageFrom(divBlockAt(html, index + m.index)) });
      count += 1;
    }
  }
  return out;
}

export function parseShluchimStory(html) {
  const first = html.indexOf('שלוחים סטורי');
  const marker = first >= 0 ? html.indexOf('שלוחים סטורי', first + 1) : -1;
  if (marker >= 0) {
    const end = html.indexOf('ענבי הגפן', marker);
    const imageStart = html.lastIndexOf('<img', marker);
    const blockStart = imageStart >= 0 ? imageStart : marker;
    const block = html.slice(blockStart, end > marker ? end : marker + 18000);
    const flat = stripTags(block).replace(/\s+/g, ' ').trim();
    const idMatch = block.match(/href=["'](?:https?:\/\/col\.org\.il)?\/news\/(\d+)/i);
    const episodes = [...flat.matchAll(/(טומסק|נובוסיבירסק|אומסק)\s*·\s*פרק\s*(\d+)/g)].map((m) => m[1] + ' · פרק ' + m[2]);
    const firstEpisode = flat.match(/(טומסק|נובוסיבירסק|אומסק)\s*·\s*פרק\s*(\d+)/);
    const lastEpisode = [...flat.matchAll(/(?:טומסק|נובוסיבירסק|אומסק)\s*·\s*פרק\s*\d+/g)].pop();
    const title = lastEpisode ? flat.slice(lastEpisode.index + lastEpisode[0].length).replace(/לכתבה.*$/,'').trim() : '';
    if (idMatch) {
      return [{
        id: Number(idMatch[1]), city: firstEpisode ? firstEpisode[1] : '',
        number: firstEpisode ? Number(firstEpisode[2]) : null,
        title: title || ('שלוחים סטורי · ' + (firstEpisode ? firstEpisode[1] + ' · פרק ' + firstEpisode[2] : 'הפרק האחרון')),
        image: imageFrom(block), url: ORIGIN + '/news/' + idMatch[1],
        episodes: [...new Set(episodes)],
      }];
    }
  }
  const parsed = parseList(html).items || [];
  const item = parsed.find((entry) => /שלוחים סטורי/i.test([entry.tag, entry.title, entry.excerpt].join(' ')));
  return item ? [{id:item.id, city:'', number:null, title:item.title, image:item.image || null, url:item.url || ORIGIN + '/news/' + item.id, episodes:[]}] : [];
}

export function parseUpcomingWeddings(html) {
  const start = html.indexOf('לוח אירועים');
  if (start < 0) return [];
  const end = html.indexOf('הכי נצפים', start);
  const block = html.slice(start, end > start ? end : start + 50000);
  const flat = stripTags(block).replace(/\s+/g, ' ').trim();
  const re = /([א-ת״׳']{1,12}\s+[א-ת״׳']{1,16})\s+חתונה\s+(היום|בעוד\s+\d+\s+ימים)\s+(חתונת.{5,350}?)(?=\s+(?:בית|אוהל|אולם|היכל|הפרדס)|\s+[א-ת״׳']{1,12}\s+[א-ת״׳']{1,16}\s+חתונה|$)\s+((?:בית|אוהל|אולם|היכל|הפרדס)[^.]{0,100}?)(?=\s+[א-ת״׳']{1,12}\s+[א-ת״׳']{1,16}\s+חתונה|$)/g;
  const weddings = [], seen = new Set();
  let m;
  while ((m = re.exec(flat))) {
    const date = m[2].trim(), couple = m[3].trim(), hall = m[4].trim();
    const key = couple.replace(/\s+/g, ' ').replace(/[׳״']/g, '').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    weddings.push({ id:key, title:couple, couple, date, hall, city:'', url:'', addUrl:null });
  }
  return weddings;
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
  const memorialAt=html.lastIndexOf('זכרון להולכים');
  if(memorialAt>=0){const memorialEnd=html.indexOf('שמחות אנ״ש',memorialAt);const memorialBlock=html.slice(memorialAt,memorialEnd>memorialAt?memorialEnd:memorialAt+10000);const names=[...memorialBlock.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>stripTags(m[1])).filter(x=>/ע[״"]ה|ע״ה|ע'ה/.test(x));if(names.length)sections.push({key:'memorial',title:'זכרון להולכים',text:[...new Set(names)].join('\n\n')});}
  return sections;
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
    if (markers.some((marker) => text.includes(marker)) && text.length > 25 && text.length < 5000) found.push({ block, text });
  }
  return found;
}

export function parseMazlat(html) {
  const candidates = candidateBlocks(html, ['מזל טוב ל','מזל טוב לחתן','מזל טוב להולדת','בקשרי השידוכין','בקשרי שידוכין','נולדו','הולדת']);
  const items = [];
  const seen = new Set();
  for (const candidate of candidates) {
    if (/<(?:style|script|nav|header|footer)\b/i.test(candidate.block) || /@media|\{[^}]{8,}\}|ראשי\s+רדיו|חדשות חב[״"]ד בישראל|מפת האתר|צור קשר/.test(candidate.text)) continue;
    const text = candidate.text.replace(/\bהוסף\s+(?:מזל\s+טוב|בקשרי\s+שידוכין|חתונה)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (text.length < 30 || text.length > 700) continue;
    const normalized = text.replace(/^(?:לפני\s+(?:\d+\s+)?(?:דקות|שעות|ימים)|(?:[א-ת״׳'"]+\s+){1,3}תשפ[״׳]?[א-ת״׳'"]+)\s*/,'').slice(0, 180);
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    const type = /בקשרי השידוכין|בקשרי שידוכין|שידוכין/.test(text) ? 'shidduch' : (/נולדו|הולדת|לידת|מזל טוב.*(?:בן|בת)/.test(text) ? 'born' : 'other');
    const dateMatch = text.match(/(?:היום|אתמול|לפני\s+(?:\d+\s+)?(?:דקות|שעות|ימים|שבועות)|(?:יום\s+)?[א-ת״׳'"]{2,12}\s+\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|(?:[א-ת״׳'"]+\s+){1,3}תשפ[״׳]?[א-ת״׳'"]+)/);
    const idMatch = candidate.block.match(/(?:data-id|id)="(\d+)"/);
    items.push({
      id: idMatch ? idMatch[1] : 'mazal-' + items.length + '-' + normalized.length,
      text, type, city: cityFromText(text), dateText: dateMatch ? dateMatch[0] : '',
      image: imageFrom(candidate.block), url: linkFrom(candidate.block) || ORIGIN + '/mazlat',
    });
    if (items.length >= 80) break;
  }
  return items;
}

function plainSection(html) {
  const clean=html.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
  const blocks=[...clean.matchAll(/<(?:p|li|blockquote)\b[^>]*>([\s\S]*?)<\/(?:p|li|blockquote)>/gi)].map(m=>stripTags(m[1])).filter(x=>x.length>12);
  let text=(blocks.length?blocks.join('\n\n'):stripTags(clean.replace(/<br\s*\/?>/gi,'\n'))).trim();
  if(text.length>12000){const cut=text.slice(0,12000);const end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('! '),cut.lastIndexOf('? '),cut.lastIndexOf('׃'));text=end>9000?cut.slice(0,end+1):cut;}
  return text;
}

function memorialParagraphs(html) {
  const clean=html.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'');
  const names=[...clean.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>stripTags(m[1])).filter(x=>/ע[״"]ה|ע״ה|ע'ה/.test(x));
  return [...new Set(names)].map(x=>x.trim()).join('\n\n') || plainSection(clean);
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
    const key=/דף גמרא יומי/.test(title)?'daf':(/לוח מנהגים|מנהגי היום/.test(title)?'customs':(/ימי חב/.test(title)?'chabad':(/זכרון להולכים|זיכרון להולכים/.test(title)?'memorial':'other')));
    if (sections.some((x)=>x.title===title)) continue;
    sections.push({ key,title,text:key==='memorial'?memorialParagraphs(body):plainSection(body) });
  }
  const h1=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const dateRibbon=[...html.matchAll(/<a\b([^>]*href=["']([^"']*(?:events|date)[^"']*)["'][^>]*)>([\s\S]*?)<\/a>/gi)]
    .map((a)=>({url:a[2].startsWith('/')?ORIGIN+a[2]:a[2],label:stripTags(a[3]),today:/active|current|today/i.test(a[1])}))
    .filter((x)=>/^[א-ת״׳]+/.test(x.label)&&x.label.length<30&&!/ראשי|חדשות|רדיו|חב[״"]ד בישראל/.test(x.label)).slice(0,16);
  const weddingHeading=headings.find((x)=>/חתונות היום|חתונות/.test(x.title));
  const weddingNext=weddingHeading&&headings.slice(headings.indexOf(weddingHeading)+1).find((x)=>x.level<=weddingHeading.level);
  const weddingHtml=weddingHeading?html.slice(weddingHeading.end,weddingNext?weddingNext.start:Math.min(html.length,weddingHeading.end+8000)):html;
  const weddingCandidates=candidateBlocks(weddingHtml,['·','&']);
  const weddingSeen=new Set();
  const weddings=weddingCandidates.map((x,i)=>{
    const lines=x.block.replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li|h[1-6])>/gi,'\n').split('\n').map((line)=>stripTags(line)).filter(Boolean);
    const text=lines.join(' · ').replace(/\s+/g,' ').trim();
    const coupleLine=lines.find((line)=>line.includes('&')||/חתונת|שמחת נישואי/.test(line))||lines[0]||text;const hallIdentity=lines.find((line)=>/בית|אולם|היכל|אוהל|זלטא/.test(line))||'';const key=(coupleLine+'|'+hallIdentity).normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().slice(0,180);if(!text||weddingSeen.has(key))return null;weddingSeen.add(key);
    const dateLine=lines.find((line)=>/(כסלו|טבת|שבט|אדר|ניסן|אייר|סיון|תמוז|אב|אלול|תשרי|חשוון|מרחשוון)/.test(line))||'';
    const hallLine=lines.find((line)=>line.includes('·')&&line!==dateLine)||'';
    const couple=lines.find((line)=>line.includes('&')||/חתונת|שמחת נישואי/.test(line))||lines[0]||'';
    const date=dateLine.split('·')[0].trim();
    const hall=hallLine.split('·')[0].trim();
    const city=hallLine.split('·')[1]?.trim()||'';
    return {id:i,title:text,date,hall,couple,city,url:linkFrom(x.block)||ORIGIN+'/events',addUrl:null};
  }).filter((x)=>x&&x.title.length>5).slice(0,20);
  return { title:'יומן חב״ד', day:h1?stripTags(h1[1]):'', dateRibbon, sections, weddings };
}
