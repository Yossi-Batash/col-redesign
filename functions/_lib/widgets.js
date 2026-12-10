import { stripTags } from './parse.js';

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
  const m = block.match(/<(?:img|source)[^>]*(?:src|data-src|data-lazy-src)="([^"]+)"[^>]*>/i);
  if (!m) return null;
  const src = m[1].startsWith('//') ? 'https:' + m[1] : m[1].startsWith('/') ? ORIGIN + m[1] : m[1];
  return /^https:\/\//.test(src) ? src : null;
}

function linkFrom(block) {
  const m = block.match(/<a[^>]*href="([^"]+)"[^>]*>/i);
  if (!m) return '';
  return m[1].startsWith('/') ? ORIGIN + m[1] : m[1];
}

function bannerFromBlock(block, type) {
  const image = imageFrom(block);
  if (!image) return null;
  const href = linkFrom(block);
  const idMatch = (href + ' ' + block).match(/ads\/click\/(\d+)/i) || (href + ' ' + block).match(/ad(?:s)?[_-]?id[=: ]+(\d+)/i);
  return { type, image, href: idMatch ? '/api/ads/click/' + idMatch[1] : href || image, adId: idMatch ? Number(idMatch[1]) : null };
}

function matchingDivs(html, token) {
  const re = /<div\b[^>]*>/gi;
  const out = [];
  let m;
  while ((m = re.exec(html))) {
    if (m[0].includes(token)) {
      const block = divBlockAt(html, m.index);
      if (block) out.push(block);
    }
  }
  return out;
}

export function parseBanners(html) {
  const rootIndex = html.indexOf('bannerBlock');
  const bannerHtml = rootIndex >= 0 ? divBlockAt(html, rootIndex) : html;
  const between = matchingDivs(bannerHtml, 'banner_between_news_big').map((b) => bannerFromBlock(b, 'between')).find(Boolean) || null;
  const global = matchingDivs(bannerHtml, 'banner_global_top').flatMap((b) => {
    const items = [...b.matchAll(/<a\b[\s\S]*?<\/a>/gi)].map((m) => bannerFromBlock(m[0], 'global')).filter(Boolean);
    return items.length ? items : [bannerFromBlock(b, 'global')].filter(Boolean);
  }).slice(0, 4);
  const ear = matchingDivs(bannerHtml, 'ear_banner').map((b) => bannerFromBlock(b, 'ear')).find(Boolean) || null;
  const click = html.indexOf('/ads/click/11862') >= 0 ? html.indexOf('/ads/click/11862') : html.indexOf('11862');
  const whatsapp = click >= 0 ? bannerFromBlock(divBlockAt(html, click), 'whatsapp') : null;
  return { between, global, ear, whatsapp };
}

function cityFromText(text) {
  const known = ['קרית מלאכי','קריית מלאכי','כפר חב״ד','כפר חב"ד','ירושלים','צפת','לוד','רחובות','ראשון לציון','אלעד','ביתר','מגדל העמק','פתח תקוה','קריית גת','בית שמש','קראון הייטס','לונדון','פריז','מוסקבה','קייב','מלבורן','יוהנסבורג','מונטריאול','אנטוורפן','ניו יורק','מיאמי','לוס אנג׳לס','חיפה','באר שבע','תל אביב'];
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
    const text = candidate.text.replace(/\s+/g, ' ').trim();
    if (text.length < 30 || text.length > 700) continue;
    const normalized = text.replace(/לפני\s+\d+\s+(?:דקות|שעות|ימים)/g,'').slice(0, 140);
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    const type = /בקשרי השידוכין|בקשרי שידוכין|שידוכין/.test(text) ? 'shidduch' : (/נולדו|הולדת|לידת|מזל טוב.*(?:בן|בת)/.test(text) ? 'born' : 'other');
    const dateMatch = text.match(/(?:היום|אתמול|לפני\s+(?:\d+\s+)?(?:דקות|שעות|ימים|שבועות)|(?:יום\s+)?[א-ת״׳]{2,10}\s+\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|(?:[א-ת״׳]+\s+){1,3}תשפ[״׳]?[א-ת״׳]+)/);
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
    sections.push({ key,title,text:plainSection(body) });
  }
  const h1=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const dateRibbon=[...html.matchAll(/<a\b[^>]*href="([^"]*(?:events|date)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)]
    .map((a)=>({url:a[1].startsWith('/')?ORIGIN+a[1]:a[1],label:stripTags(a[2])}))
    .filter((x)=>/^[א-ת״׳]+/.test(x.label)&&x.label.length<30&&!/ראשי|חדשות|רדיו|חב[״"]ד בישראל/.test(x.label)).slice(0,16);
  const weddingHeading=headings.find((x)=>/חתונות היום|חתונות/.test(x.title));
  const weddingNext=weddingHeading&&headings.slice(headings.indexOf(weddingHeading)+1).find((x)=>x.level<=weddingHeading.level);
  const weddingHtml=weddingHeading?html.slice(weddingHeading.end,weddingNext?weddingNext.start:Math.min(html.length,weddingHeading.end+8000)):html;
  const weddingCandidates=candidateBlocks(weddingHtml,['·','&']);
  const weddingSeen=new Set();
  const weddings=weddingCandidates.map((x,i)=>{
    const lines=x.block.replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li|h[1-6])>/gi,'\n').split('\n').map((line)=>stripTags(line)).filter(Boolean);
    const text=lines.join(' · ').replace(/\s+/g,' ').trim();
    const key=(lines.find((line)=>line.includes('&')||/חתונת|שמחת נישואי/.test(line))||lines[0]||text).replace(/\s+/g,' ').slice(0,90);if(!text||weddingSeen.has(key))return null;weddingSeen.add(key);
    const dateLine=lines.find((line)=>/(כסלו|טבת|שבט|אדר|ניסן|אייר|סיון|תמוז|אב|אלול|תשרי|חשוון|מרחשוון)/.test(line))||'';
    const hallLine=lines.find((line)=>line.includes('·')&&line!==dateLine)||'';
    const couple=lines.find((line)=>line.includes('&')||/חתונת|שמחת נישואי/.test(line))||lines[0]||'';
    const date=dateLine.split('·')[0].trim();
    const hall=hallLine.split('·')[0].trim();
    const city=hallLine.split('·')[1]?.trim()||'';
    return {id:i,title:text,date,hall,couple,city,url:linkFrom(x.block)||ORIGIN+'/events',addUrl:ORIGIN+'/redEmail/index_wedding'};
  }).filter((x)=>x&&x.title.length>5).slice(0,20);
  return { title:'יומן חב״ד', day:h1?stripTags(h1[1]):'', dateRibbon, sections, weddings };
}
