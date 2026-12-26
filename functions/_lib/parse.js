// Shared HTML parsers for col.org.il (Next.js, server-rendered HTML, no RSS/API).
// Runs inside Cloudflare Pages Functions — zero dependencies, regex only.

const ORIGIN = 'https://col.org.il';
const APPROVED_IMAGE_HOSTS = new Set(['media.col.org.il','col.org.il','lh3.googleusercontent.com','collive.com']);

import { CATEGORIES } from './categories.js';

function categoryFromMarkup(markup = '') {
  const source = String(markup || '');
  const idMatch = source.match(/(?:data-category(?:-id)?|data-cat|category_id)=["']?(\d+)/i)
    || source.match(/(?:\/category\/|[?&]id=)(\d+)(?:[&#"'\s]|$)/i);
  if (idMatch && CATEGORIES[idMatch[1]]) return { categoryId: Number(idMatch[1]), category: CATEGORIES[idMatch[1]] };
  const candidates = [];
  const addCandidate = value => { const text=stripTags(String(value||'')).replace(/\s+/g,' ').trim(); if(text)candidates.push(text); };
  if (!/[<>]/.test(source)) addCandidate(source);
  for (const meta of source.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs=Object.fromEntries([...meta[0].matchAll(/([\w:-]+)=["']([^"']*)["']/g)].map(item=>[item[1].toLowerCase(),decodeEntities(item[2])]));
    if (['article:section','og:section','category'].includes(String(attrs.property||attrs.name||'').toLowerCase())) addCandidate(attrs.content);
  }
  const labelRe=/<(?:a|span|div|p)[^>]*class=["'][^"']*(?:newsBranding|image_branding|articleCategory|article-category|news-category|category-label|category_name)[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|span|div|p)>/gi;
  for(const match of source.matchAll(labelRe))addCandidate(match[1]);
  for(const candidate of candidates){
    const normalized=candidate.normalize('NFKC').replace(/[״”“"]/g,'"').replace(/[׳’']/g,"'").replace(/\s+/g,' ').trim();
    for(const [id,name] of Object.entries(CATEGORIES)){
      const expected=name.normalize('NFKC').replace(/[״”“"]/g,'"').replace(/[׳’']/g,"'").replace(/\s+/g,' ').trim();
      if(normalized===expected)return {categoryId:Number(id),category:name};
    }
    if (candidate.length <= 60 && !/^(?:מערכת COL|COL|מקודם|ממומן|פרסומת)$/i.test(candidate)) return {categoryId:null,category:candidate};
  }
  return {categoryId:null,category:null};
}

export function decodeEntities(s = '') {
  return s
    .replace(/<!-- -->/g, '')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripTags(s = '') {
  return decodeEntities(s.replace(/<[^>]+>/g, ' '));
}

// ---------- list pages: homepage, /category/N, /feed, /section/N ----------

function sourceImage(block) {
  const lazy = block.match(/<(?:img|source)\b[^>]*(?:data-src|data-lazy-src|data-original)=["']([^"']+)["'][^>]*>/i);
  const normal = block.match(/<(?:img|source)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i);
  const background=block.match(/background-image\s*:\s*url\((?:&quot;|[\"']?)(https?:\/\/[^\"')&]+)(?:&quot;|[\"']?)\)/i);
  const raw = lazy ? lazy[1] : (normal ? normal[1] : (background ? decodeEntities(background[1]) : ''));
  if (!raw || /^(?:data:image|about:blank|#)/i.test(raw)) return null;
  const url = raw.startsWith('//') ? 'https:' + raw : (raw.startsWith('/') ? ORIGIN + raw : raw);
  return /^https?:\/\//i.test(url) ? url : null;
}

function extractNewsTagData(markup) {
  const source = String(markup || '');
  const opening = /<div\b[^>]*class=["'][^"']*\bnewsTags\b[^"']*["'][^>]*>/i.exec(source);
  if (!opening) return { tag: '', tagUrl: '' };
  const inner = extractDivInner(source, opening.index) || opening[0];
  const links = [...inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
    .map(match => ({
      text: stripTags(match[2]).replace(/\s+/g, ' ').trim(),
      href: match[1].match(/href=["']([^"']+)["']/i)?.[1] || ''
    })).filter(item => item.text);
  const tag = [...new Set(links.map(item => item.text))].join(', ');
  const rawUrl = links.find(item => item.href)?.href || '';
  const tagUrl = rawUrl ? (rawUrl.startsWith('http') ? new URL(rawUrl).pathname + new URL(rawUrl).search : rawUrl) : '';
  return { tag, tagUrl };
}

function parseCard(block, id) {
  const image = sourceImage(block);
  const categoryInfo = categoryFromMarkup(block);
  const sourceTags = extractNewsTagData(block);
  const tagM = block.match(/<(?:div|span|a)[^>]*class=["'][^"']*(?:newsBranding|image_branding|articleCategory|article-category|news-category|category-label|category_name)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|span|a)>/i);
  const linkCandidates = [...block.matchAll(/<a\b([^>]*href=["'](?:https?:\/\/col\.org\.il)?\/news\/(\d+)[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi)];
  const linkM = linkCandidates.find((match) => /title=["']/i.test(match[1])) || linkCandidates.find((match) => stripTags(match[3]).trim().length > 5) || null;
  const titleAttr = linkM && linkM[1].match(/title=["']([^"']+)["']/i);
  const titleM = linkM ? [linkM[0], titleAttr ? decodeEntities(titleAttr[1]) : stripTags(linkM[3]), linkM[2]] : null;
  const excerptM = block.match(/<p[^>]*class=["'][^"']*(?:articleText|feedText|excerpt|description)[^"']*["'][^>]*>([\s\S]*?)<\/p>/i) || block.match(/<p class="articleText">([\s\S]*?)<a class="readmore"/);
  const dateM = block.match(/<a class="bottomtip" rel="date" href="\/date\/([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  const timeM = !dateM && block.match(/<(?:div|span)[^>]*class=["'][^"']*(?:timestamp|relative|ago|published-time)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|span)>/i);
  const cityM = block.match(/<(?:div|span)[^>]*class=["'][^"']*(?:city|location)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|span)>/i);
  const flatLabel = stripTags(block).replace(/\s+/g, ' ');
  const cityTimeM = flatLabel.match(/([א-ת][א-ת״׳ -]{1,28})\s*[-–|·]\s*(לפני\s+(?:\d+\s+)?(?:דקות|שעה|שעתיים|שעות|יום|יומיים|ימים|שבוע|שבועיים|שבועות|חודש)|אתמול)/);
  if (!titleM) return null;
  return {
    id: Number(id || titleM[2]),
    title: decodeEntities(titleM[1]),
    excerpt: excerptM ? stripTags(excerptM[1]).replace(/\|\s*(לכתבה|לקריאה|צפו|להאזנה|לצפייה|לסיפור המלא).*$/, '').trim() : '',
    image,
    tag: sourceTags.tag || (tagM ? stripTags(tagM[1]) : (categoryInfo.category || '')),
    tagUrl: sourceTags.tagUrl,
    category: categoryInfo.category,
    categoryId: categoryInfo.categoryId,
    kind: 'news',
    dateText: dateM ? stripTags(dateM[2]) : (timeM && stripTags(timeM[1]).trim() ? stripTags(timeM[1]) : (cityTimeM ? cityTimeM[2] : '')),
    city: cityM ? stripTags(cityM[1]).trim() : (cityTimeM ? cityTimeM[1].trim() : ''),
    datePath: dateM ? dateM[1] : '',
    url: `${ORIGIN}/news/${id || titleM[2]}`,
  };
}

function parseHero(html) {
  const m = html.match(/<div class="item wgr[^"]*" data-id="(\d+)"[^>]*>([\s\S]*?)<div class="date_block">([^<]*)<\/div>/);
  if (!m) return null;
  const block = m[2];
  const image = sourceImage(block);
  const categoryInfo = categoryFromMarkup(block);
  const tagM = block.match(/<(?:div|span|a)[^>]*class=["'][^"']*(?:newsBranding|image_branding|articleCategory|article-category|news-category|category-label|category_name)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|span|a)>/i);
  const titleM = block.match(/<h2>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/);
  const excerptM = block.match(/<div class="short">\s*<span>([\s\S]*?)<\/span>/);
  if (!titleM) return null;
  return {
    id: Number(m[1]),
    title: stripTags(titleM[1]),
    excerpt: excerptM ? stripTags(excerptM[1]) : '',
    image,
    tag: tagM ? stripTags(tagM[1]) : (categoryInfo.category || ''),
    category: categoryInfo.category,
    categoryId: categoryInfo.categoryId,
    kind: 'news',
    dateText: (m[3] || '').trim(),
    datePath: '',
    url: `${ORIGIN}/news/${m[1]}`,
  };
}

export function parseList(html) {
  const items = [];
  const seen = new Set();
  const parsedHero = parseHero(html);
  const hero = parsedHero && !/מקודם|ממומן|פרסומת/.test(parsedHero.tag || '') ? parsedHero : null;
  if (hero) {
    items.push(hero);
    seen.add(hero.id);
  }
  const re = /<article[^>]*data-id="(\d+)"[^>]*>([\s\S]*?)<\/article>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const item = parseCard(m[2], m[1]);
    if (item && !/מקודם|ממומן|פרסומת/.test(item.tag || '') && !seen.has(item.id)) {
      items.push(item);
      seen.add(item.id);
    }
  }
  // Feed page variant: <div class="feed_item news" data-type="news" data-id="...">
  // Homepage markup mixes article cards with feed_item cards. Parse both
  // collections unconditionally; the seen set removes cross-markup duplicates.
  const feedRe = /<div class="feed_item[^"]*" data-type="news" data-id="(\d+)"[^>]*>([\s\S]*?)(?=<div class="feed_item|$)/g;
  while ((m = feedRe.exec(html)) !== null) {
    const item = parseCard(m[2], m[1]);
    if (item && !/מקודם|ממומן|פרסומת/.test(item.tag || '') && !seen.has(item.id)) {
      items.push(item);
      seen.add(item.id);
    }
  }
  // Some list pages render cards without <article> (older markup)
  if (items.length < 3) {
    const re2 = /<div class="b_block medium_thumb[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/g;
    while ((m = re2.exec(html)) !== null) {
      const idM = m[1].match(/\/news\/(\d+)/);
      if (!idM) continue;
      const item = parseCard(m[1], idM[1]);
      if (item && !/מקודם|ממומן|פרסומת/.test(item.tag || '') && !seen.has(item.id)) {
        items.push(item);
        seen.add(item.id);
      }
    }
  }
  return { hero: hero || null, items };
}

// Extract every item from the actual homepage swiper rail, not only the first visible cards.
export function parseSwiperFeedSlides(html) {
  const htmlSource=String(html||'');
  const homeStart=htmlSource.search(/<div\b[^>]*id=[\"']home_top_photos[\"']/i);
  const source=homeStart>=0?extractDivInner(htmlSource,homeStart):htmlSource;
  const items=[],seen=new Set();
  const slideRe=/<div\b[^>]*class=["'][^"']*\bswiper-slide\b[^"']*["'][^>]*>/gi;
  let match;
  while((match=slideRe.exec(source))!==null){
    const block=extractDivInner(source,match.index);
    if(!block)continue;
    const links=[...block.matchAll(/<a\b([^>]*href=["'](?:https?:\/\/col\.org\.il)?\/(?:news|article)\/(\d+)[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi)];
    const link=links.find(x=>stripTags(x[3]).trim().length>5);
    if(!link)continue;
    const id=Number(link[2]);if(!id||seen.has(id))continue;
    const item=parseCard(block,id);
    if(!item||/מקודם|ממומן|פרסומת/.test(item.tag||''))continue;
    // The site's Swiper keeps city inside the slide, but puts the relative
    // timestamp and lazy thumbnail on adjacent wrapper nodes.
    const contextStart=Math.max(0,match.index-8000),contextEnd=Math.min(source.length,match.index+block.length+8000);
    const context=source.slice(contextStart,contextEnd);
    const dateMatches=[...context.matchAll(/לפני\s+(?:\d+\s+)?(?:דקות|שעה|שעתיים|שעות|ימים|שבוע|שבועות)|אתמול/g)];
    const nearestDate=dateMatches.map(value=>({index:value.index,text:value[0]})).sort((a,b)=>Math.abs(a.index-(match.index-contextStart))-Math.abs(b.index-(match.index-contextStart)))[0];
    const imageMatches=[...context.matchAll(/<(?:img|source)\b[^>]*(?:data-src|data-lazy-src|data-original|src)=["']([^"']+)["'][^>]*>/gi)];
    const nearestImage=imageMatches.map(value=>({index:value.index,url:value[1]}))
      .filter(value=>/(?:media\.col\.org\.il|col\.org\.il|lh3\.googleusercontent\.com|collive\.com|\/files\/uploads\/)/i.test(value.url)&&!/(?:logo|whatsapp|advert|banner|promo|sprite|placeholder)/i.test(value.url))
      .sort((a,b)=>Math.abs(a.index-(match.index-contextStart))-Math.abs(b.index-(match.index-contextStart)))[0];
    let image=item.image||nearestImage?.url||'';
    if(image.startsWith('//'))image='https:'+image;else if(image.startsWith('/'))image=ORIGIN+image;
    items.push({...item,image:image||null,dateText:item.dateText||nearestDate?.text||''});
    seen.add(id);
  }
  return items;
}

// Parse only the short breaking-news strip that precedes the homepage hero.
export function parseFlashList(html) {
  const source=String(html||'');
  const storyAt=source.search(/שלוחים\s*סטורי/i);
  const top=storyAt>0?source.slice(0,storyAt):source;
  const items=[],seen=new Set();
  const re=/<a\b([^>]*href=["'](?:https?:\/\/col\.org\.il)?\/(?:news|article)\/(\d+)[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while((match=re.exec(top))){
    const id=Number(match[2]);
    const titleAttr=match[1].match(/\btitle=["']([^"']+)["']/i);
    const title=(titleAttr?decodeEntities(titleAttr[1]):stripTags(match[3])).replace(/\s+/g,' ').trim();
    if(!id||title.length<18||title.length>300||seen.has(id))continue;
    const previousAnchor=top.lastIndexOf('</a>',match.index);
    const label=stripTags(top.slice(previousAnchor>=0?previousAnchor+4:Math.max(0,match.index-500),match.index)).replace(/\s+/g,' ').trim();
    const cityTime=label.match(/([א-ת][א-ת״׳ ,.'-]{1,36}?)\s*[-–]\s*(לפני\s+(?:\d+\s+)?(?:דקות|שעה|שעות|ימים|שבועות)|אתמול)/);
    if(!cityTime)continue;
    const contextStart=Math.max(0,match.index-2200),contextEnd=Math.min(top.length,re.lastIndex+1600);
    const context=top.slice(contextStart,contextEnd);
    const imageTags=[...context.matchAll(/<(?:img|source)\b[^>]*(?:src|data-src|data-lazy-src|data-original)=["']([^"']+)["'][^>]*>/gi)];
    const nearest=imageTags.map(item=>({index:item.index,url:item[1]})).filter(item=>/(?:media\.col\.org\.il|col\.org\.il|lh3\.googleusercontent\.com|collive\.com|\/files\/uploads\/)/i.test(item.url)&&!/(?:logo|whatsapp|advert|banner|promo|sprite)/i.test(item.url)).sort((a,b)=>Math.abs(a.index-(match.index-contextStart))-Math.abs(b.index-(match.index-contextStart)))[0];
    let image=nearest?.url||'';
    if(image.startsWith('//'))image='https:'+image;else if(image.startsWith('/'))image=ORIGIN+image;
    if(!/^https?:\/\//i.test(image))continue;
    seen.add(id);
    items.push({id,title,excerpt:'',image,tag:'',dateText:cityTime[2],datePath:'',city:cityTime[1].trim(),url:ORIGIN+'/news/'+id});
    if(items.length>=40)break;
  }
  return items;
}

// Search results use a different COL markup from ordinary category cards.
export function parseSearchResults(html) {
  const items = [];
  const seen = new Set();
  const links = /<a\b([^>]*href=["'](?:https?:\/\/col\.org\.il)?\/news\/(\d+)[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = links.exec(html))) {
    const id = Number(match[2]);
    if (!id || seen.has(id)) continue;
    const before = html.slice(Math.max(0, match.index - 5000), match.index);
    const after = html.slice(links.lastIndex, Math.min(html.length, links.lastIndex + 3500));
    const articleOpen = before.lastIndexOf('<article');
    const divOpen = before.lastIndexOf('<div');
    const start = Math.max(articleOpen, divOpen, 0);
    const nextArticle = after.search(/<\/(?:article|div)>/i);
    const block = html.slice(start, links.lastIndex + (nextArticle > 0 ? nextArticle : 1800));
    const titleAttr = match[1].match(/title=["']([^"']+)["']/i);
    const title = (titleAttr ? stripTags(titleAttr[1]) : stripTags(match[3])).replace(/\s+/g, ' ').trim();
    if (title.length < 5 || title.length > 300 || /^(?:קרא עוד|לכתבה|המשך קריאה)$/i.test(title)) continue;
    const image = block.match(/<(?:img|source)[^>]*(?:src|data-src|data-lazy-src)=["'](https?:)?(\/\/(?:media\.col\.org\.il|col\.org\.il|lh3\.googleusercontent\.com|collive\.com)[^"']+)["']/i);
    const date = block.match(/<time[^>]*>([\s\S]*?)<\/time>|class=["'][^"']*(?:date|time)[^"']*["'][^>]*>([\s\S]*?)<\//i);
    const excerpt = block.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    seen.add(id);
    items.push({
      id, title,
      excerpt: excerpt ? stripTags(excerpt[1]).slice(0, 260) : '',
      image: image ? (image[1] ? 'https:' : '') + image[2] : null,
      tag: '', dateText: date ? stripTags(date[1] || date[2]) : '',
      datePath: '', url: `${ORIGIN}/news/${id}`,
    });
  }
  return items;
}

// ---------- Google News sitemap: https://col.org.il/news-sitemap.xml ----------
// Structured XML: <loc>, <news:title>, <news:publication_date>, <image:loc>.
// No excerpt, but it is the most reliable "latest headlines" source.

export function parseNewsSitemap(xml) {
  const items = [];
  const re = /<url>([\s\S]*?)<\/url>/g;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const block = m[1];
    const loc = block.match(/<loc>([^<]+)<\/loc>/);
    const title = block.match(/<news:title>([\s\S]*?)<\/news:title>/);
    const date = block.match(/<news:publication_date>([^<]+)<\/news:publication_date>/);
    const img = block.match(/<image:loc>([^<]+)<\/image:loc>/);
    if (!loc || !title) continue;
    const idM = loc[1].match(/\/news\/(\d+)/);
    items.push({
      id: idM ? Number(idM[1]) : null,
      title: decodeEntities(title[1]),
      excerpt: '',
      image: img ? img[1] : null,
      tag: '',
      dateText: date ? date[1] : '',
      datePath: '',
      url: loc[1],
    });
  }
  return items;
}

// ---------- article page ----------

const ALLOWED_TAGS = new Set(['p', 'strong', 'b', 'em', 'i', 'u', 'a', 'br', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3', 'img']);

function isPromotionalArticleImage(value) {
  const path=String(value||'').toLowerCase().split('?')[0];
  return /(?:banners?_payed|banner|whatsapp|wa_logo|whats-app|advert|advertis|sponsor|promo|logo[_-]?whatsapp)/i.test(path);
}
function extractDivInner(html, openIndex) {
  const openEnd=html.indexOf('>',openIndex);
  if(openEnd<0)return '';
  let depth=1, cursor=openEnd+1;
  const token=/<\/?div\b[^>]*>/gi;token.lastIndex=cursor;
  let match;
  while((match=token.exec(html))){
    if(/^<\s*\/div/i.test(match[0]))depth--;
    else if(!/\/\s*>$/.test(match[0]))depth++;
    if(depth===0)return html.slice(openEnd+1,match.index);
  }
  return '';
}
function sanitizeBody(html) {
  let out = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  // Keep only allowed tags; strip attributes except href/src/alt/title on a/img
  out = out.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (whole, tag, attrs) => {
    const t = tag.toLowerCase();
    if (!ALLOWED_TAGS.has(t)) return '';
    if (whole.startsWith('</')) return `</${t}>`;
    if (t === 'a') {
      const href = attrs.match(/href="([^"]+)"/);
      return href ? `<a href="${href[1]}" target="_blank" rel="noopener">` : '<a>';
    }
    if (t === 'img') {
      const src = attrs.match(/(?:data-src|data-lazy-src|data-original|src)="((?:https?:)?\/\/(?:media\.col\.org\.il|col\.org\.il|lh3\.googleusercontent\.com|collive\.com)[^"]+|\/[^"]+)"/i);
      const alt = attrs.match(/alt="([^"]*)"/i);
      const rawImageUrl = src?.[1] || '';
      const imageUrl = rawImageUrl.startsWith('//') ? 'https:' + rawImageUrl : (rawImageUrl.startsWith('/') ? ORIGIN + rawImageUrl : rawImageUrl);
      if (!imageUrl || /banners?_pay(ed)?_links|whats?app|wa[_-]?logo|advert|banner|promo/i.test(imageUrl+' '+(alt?.[1]||''))) return '';
      return '<img src="'+imageUrl+'" alt="'+decodeEntities(alt ? alt[1] : '')+'" loading="lazy">';
    }
    if (t === 'br') return '<br>';
    return `<${t}>`;
  });
  return out;
}

export function cityFromArticleText(value = '') {
  const text = String(value).normalize('NFKC').replace(/[״”]/g, '"');
  const cities = ['נובוסיבירסק','טומסק','אומסק','ראשון לציון','מגדל העמק','קריית מלאכי','קרית מלאכי','פתח תקווה','קריית גת','באר שבע','תל אביב','כפר חב"ד','בית שמש','קראון הייטס','ניו יורק','לוס אנג׳לס','מונטריאול','אנטוורפן','יוהנסבורג','נתניה','ירושלים','רחובות','צפת','לוד','אלעד','ביתר','חיפה','עזה','אשקלון','אילת','כפר סבא','רמת גן','בני ברק','חדרה','טבריה','פריז','לונדון','מוסקבה','קייב','מלבורן','מיאמי'];
  return cities.map(city=>({city,index:text.indexOf(city.normalize('NFKC').replace(/[״”]/g, '"'))})).filter(item=>item.index>=0).sort((a,b)=>a.index-b.index)[0]?.city||'';
}

function extractArticleTextBlocks(html) {
  const source=String(html||''),out=[];
  const opening=/<([a-z][a-z0-9:-]*)\b([^>]*(?:class=["'][^"']*\b(?:articleText|articleBody|articleContent|article-body|article-content|entry-content)\b[^"']*["']|itemprop=["']articleBody["'])[^>]*)>/gi;
  let match;
  while((match=opening.exec(source))!==null){
    const tag=match[1].toLowerCase(),attrs=match[0],openEnd=opening.lastIndex;
    if(/\bshort\b/i.test(attrs))continue;
    const token=new RegExp('<\\/?'+tag+'\\b[^>]*>','gi');token.lastIndex=match.index;
    let depth=0,current,end=-1;
    while((current=token.exec(source))!==null){
      if(/^<\s*\//.test(current[0]))depth--;
      else if(!/\/\s*>$/.test(current[0]))depth++;
      if(depth===0){end=current.index;break;}
    }
    if(end>=openEnd)out.push({attrs,html:source.slice(openEnd,end)});
    if(end>=0)opening.lastIndex=end+tag.length+3;
  }
  return out;
}

function extractArticleGalleryImages(html) {
  const source = String(html || '');
  const stopAt = source.search(/הוסף תגובה|תגובות|נצפה באתר|עוד באתר|למקרה שפספסתם/i);
  const articleHtml = stopAt >= 0 ? source.slice(0, stopAt) : source;
  const scopes = extractArticleTextBlocks(articleHtml).map(block => block.html);
  // COL keeps some photo galleries in a sibling image container rather than in articleText.
  const galleryOpen = /<div\b[^>]*class=["'][^"']*(?:articleImage|articleGallery|article-gallery|articleImages|article-images|articlePhotos|article-photos|item_gallery|photo-gallery|gallery-container)[^"']*["'][^>]*>/gi;
  let match;
  while ((match = galleryOpen.exec(articleHtml)) !== null) {
    const inner = extractDivInner(articleHtml, match.index);
    if (inner) scopes.push(inner);
  }
  const urls = [];
  for (const match of scopes.join('\n').matchAll(/<(?:img|source)\b[^>]*(?:src|data-src|data-lazy-src|data-original)=["']([^"']+)["'][^>]*>/gi)) {
    const raw = decodeEntities(match[1]);
    const url = raw.startsWith('//') ? 'https:' + raw : (raw.startsWith('/') ? ORIGIN + raw : raw);
    let host='';
    try { host=new URL(url).hostname.toLowerCase(); } catch {}
    if (/^https?:\/\//i.test(url) && APPROVED_IMAGE_HOSTS.has(host)
      && !isPromotionalArticleImage(url) && !/(?:c0d9ca76|dd419b2a|4a6cc7c8|f483ad18|1abbf90e|fb8902d8|6ce7c830|484496fc|e1f6eac1)/i.test(url)
      && !url.toLowerCase().split('?')[0].endsWith('.gif')) urls.push(url);
  }
  return [...new Set(urls)];
}

export function parseArticle(html, id) {
  let meta = {};
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (ld) {
    try {
      const parsed = JSON.parse(ld[1]);
      if (parsed['@type'] === 'NewsArticle') meta = parsed;
    } catch { /* fall through to HTML parsing */ }
  }
  const excerptM = html.match(/<div class="articleText short">([\s\S]*?)<\/div>/);
  const imgM = html.match(/<div class="articleImage"><img[^>]*src="([^"]+)"[^>]*>/);
  const capM = html.match(/<div class="imageContent">([\s\S]*?)<\/div>/);
  const mediaAt = html.search(/(?:צפו בוידאו|צפו בריאיון|להאזנה|האזינו לפרק)/i);
  const mediaBlock = mediaAt >= 0 ? html.slice(mediaAt, Math.min(html.length, mediaAt + 18000)) : html;
  const mediaEnd = mediaBlock.search(/הוסף תגובה|תגובות/i);
  const mediaSection = mediaEnd > 0 ? mediaBlock.slice(0, mediaEnd) : mediaBlock;
  const allMediaHtml = html;
  const videoM = allMediaHtml.match(/<(?:iframe|video)\b[^>]*(?:src|data-src)=["'](https?:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)\/(?:embed\/|watch\?v=)[^"']+)["']/i)
    || mediaSection.match(/<(?:iframe|video)[^>]*(?:src|data-src)=["'](https?:\/\/[^"']+)["']/i)
    || allMediaHtml.match(/<(?:source|video)\b[^>]*(?:src|data-src)=["']((?:https?:)?\/\/[^"']+\.(?:mp4|webm|m3u8)(?:\?[^"']*)?|\/[^"']+\.(?:mp4|webm|m3u8)(?:\?[^"']*)?)["']/i)
    || allMediaHtml.match(/<(?:iframe|video)\b[^>]*(?:src|data-src)=["']([^"']+)["']/i);
  const directAudioM = allMediaHtml.match(/<audio\b[^>]*(?:src|data-src)=["'](https?:\/\/[^"']+)["']/i)
    || allMediaHtml.match(/<audio\b[^>]*>[\s\S]{0,1800}?<source\b[^>]*(?:src|data-src)=["'](https?:\/\/[^"']+)["']/i)
    || allMediaHtml.match(/<source\b[^>]*type=["']audio\/[^"']+["'][^>]*(?:src|data-src)=["'](https?:\/\/[^"']+)["']/i);
  const audioLinkM = mediaSection.match(/<a\b[^>]*href=["'](https?:\/\/[^"']+\.(?:mp3|m4a|aac|ogg|wav)(?:\?[^"']*)?)["']/i);
  const audioM = directAudioM || audioLinkM || html.match(/<meta\b[^>]*(?:property|name)=["']og:audio(?::url)?["'][^>]*content=["'](https?:\/\/[^"']+)["']/i);
  const spotifyStart = html.indexOf('מעדיפים להאזין') >= 0 ? html.indexOf('מעדיפים להאזין') : html.indexOf('להאזנה');
  const spotifyScope = spotifyStart >= 0 ? html.slice(spotifyStart, Math.min(html.length, spotifyStart + 9000)) : mediaSection;
  const audioEmbedFrameM = spotifyScope.match(/<iframe\b[^>]*src=["'](https?:\/\/(?:open\.spotify\.com|w\.soundcloud\.com)\/[^"']+)["']/i)
    || mediaSection.match(/<iframe\b[^>]*src=["'](https?:\/\/(?:open\.spotify\.com|w\.soundcloud\.com)\/[^"']+)["']/i);
  const audioEmbedM = audioEmbedFrameM
    || spotifyScope.match(/<a\b[^>]*href=["'](https:\/\/open\.spotify\.com\/(?:episode|track)\/[^"']+)["']/i)
    || mediaSection.match(/<a\b[^>]*href=["'](https:\/\/open\.spotify\.com\/(?:episode|track)\/[^"']+)["']/i);
  const normalizeEmbed = (raw) => {
    if (!raw) return null;
    const value = decodeEntities(raw).replace(/&amp;/g, '&');
    const spotify = value.match(/open\.spotify\.com\/(?:embed\/)?(episode|show|track)\/([A-Za-z0-9]+)/i);
    if (spotify) return 'https://open.spotify.com/embed/' + spotify[1] + '/' + spotify[2] + '?utm_source=generator&theme=0';
    const youtube = value.match(/(?:youtube\.com|youtube-nocookie\.com)\/(?:embed\/|watch\?v=)([A-Za-z0-9_-]{6,})/i);
    if (youtube) return 'https://www.youtube.com/embed/' + youtube[1];
    const player=value.match(/\/player\/\d+\?([^#]+)/i);
    if(player){const params=new URLSearchParams(player[1].replace(/&amp;/g,'&'));const source=params.get('src');if(source){try{return decodeURIComponent(source);}catch{return source;}}}
    return value;
  };
  const resolvedVideo = normalizeEmbed(videoM ? videoM[1] : '');
  const resolvedAudioEmbed = normalizeEmbed(audioEmbedM ? audioEmbedM[1] : '');

  const seriesHeading=html.match(/פרקי\s*(טומסק|נובוסיבירסק|אומסק)/i);
  const seriesCity=seriesHeading?.[1]||'';
  const seriesStart=seriesHeading?seriesHeading.index:-1;
  const seriesHtml=seriesStart>=0?html.slice(seriesStart,Math.min(html.length,seriesStart+24000)).split('סדרות קודמות')[0]:'';
  const series=[],seriesSeen=new Set();
  const seriesLinks=/<a\b[^>]*href=["']([^"']*(?:news|article)\/\d+[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let seriesMatch;
  while((seriesMatch=seriesLinks.exec(seriesHtml))!==null){
    const id=seriesMatch[1].match(/\/(?:news|article)\/(\d+)/)?.[1];
    const title=stripTags(seriesMatch[2]).replace(/\s+/g,' ').trim();
    const number=Number(title.match(/(?:פרק|פרקי)\s*(\d{1,2})/i)?.[1]||0);
    const contextStart=Math.max(0,seriesMatch.index-5000);
    const context=html.slice(contextStart,Math.min(html.length,seriesLinks.lastIndex+5000));
    const anchorOffset=seriesMatch.index-contextStart;
    const nearbyImages=[...context.matchAll(/<(?:img|source)\b[^>]*(?:src|data-src|data-original|data-lazy-src)=["']([^"']+)["'][^>]*>/gi)]
      .map(match=>({index:match.index,url:match[1]}))
      .filter(match=>(match.url.startsWith('http:')||match.url.startsWith('https:')||match.url.startsWith('//'))&&!/(?:logo|whatsapp|advert|banner|promo|sprite|placeholder)/i.test(match.url));
    const nearestImage=nearbyImages.sort((left,right)=>Math.abs(left.index-anchorOffset)-Math.abs(right.index-anchorOffset))[0];
    const backgrounds=[...context.matchAll(/(?:background(?:-image)?\s*:\s*url\(["']?([^"')]+)["']?\)|(?:data-bg|data-background|data-image)=["']([^"']+)["'])/gi)]
      .map(match=>({index:match.index,url:match[1]||match[2]}))
      .filter(match=>(match.url.startsWith('http:')||match.url.startsWith('https:')||match.url.startsWith('//'))&&!/(?:logo|whatsapp|advert|banner|promo|sprite|placeholder)/i.test(match.url));
    const nearestBackground=backgrounds.sort((left,right)=>Math.abs(left.index-anchorOffset)-Math.abs(right.index-anchorOffset))[0];
    const rawImage=seriesMatch[2].match(/<img\b[^>]*(?:src|data-src|data-original|data-lazy-src)=["']([^"']+)["']/i)?.[1]||nearestImage?.url||nearestBackground?.url||'';
    const image=rawImage?(rawImage.startsWith('//')?'https:'+rawImage:rawImage.startsWith('/')?ORIGIN+rawImage:decodeEntities(rawImage)):'';
    if(id&&number&&!seriesSeen.has(id)){seriesSeen.add(id);series.push({id:Number(id),number,title:title||'פרק '+number,url:'/article/'+id,image});}
  }
  series.sort((x,y)=>x.number-y.number);
  if((seriesCity||Number(id)===184830)&&!series.some(item=>item.id===Number(id))){
    const currentTitle=meta.headline?decodeEntities(meta.headline):stripTags(html.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1]||'');
    const currentNumber=Array.from({length:11},(_,index)=>17+index).find(number=>!series.some(item=>item.number===number))||Math.max(16,...series.map(item=>item.number))+1;
    series.push({id:Number(id),number:currentNumber,title:currentTitle||'פרק '+currentNumber,url:'/article/'+id,image:imgM?.[1]?(imgM[1].startsWith('/')?ORIGIN+imgM[1]:imgM[1]):''});
    series.sort((x,y)=>x.number-y.number);
  }
  if(/טומסק/.test(seriesCity)||Number(id)===184830){
    for(let index=series.length-1;index>=0;index--){
      if(series[index].number<17||series[index].number>27)series.splice(index,1);
    }
    const currentImageRaw=Array.isArray(meta.image)?meta.image[0]:(typeof meta.image==='string'?meta.image:(meta.image?.url||imgM?.[1]||''));
    const currentImage=currentImageRaw?(currentImageRaw.startsWith('//')?'https:'+currentImageRaw:currentImageRaw.startsWith('/')?ORIGIN+currentImageRaw:decodeEntities(currentImageRaw)):'';
    const currentEpisode=series.find(item=>item.id===Number(id));
    if(currentEpisode){
      currentEpisode.number=27;
      currentEpisode.title=meta.headline?decodeEntities(meta.headline):currentEpisode.title;
      if(!currentEpisode.image&&!isPromotionalArticleImage(currentImage))currentEpisode.image=currentImage;
    }else{
      series.push({id:Number(id),number:27,title:meta.headline?decodeEntities(meta.headline):'פרק 27',url:'/article/'+id,image:isPromotionalArticleImage(currentImage)?'':currentImage});
    }
    series.sort((a,b)=>a.number-b.number);
    if(series.length===11)series.forEach((item,index)=>{item.number=17+index;});
  }
  const previousStart=html.indexOf('סדרות קודמות');
  const previousSeries=[];
  if(previousStart>=0){
    const previousHtml=html.slice(previousStart,previousStart+5000);
    const previousLinks=/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let previousMatch;
    while((previousMatch=previousLinks.exec(previousHtml))!==null){
      const title=stripTags(previousMatch[2]).trim();
      const after=stripTags(previousHtml.slice(previousLinks.lastIndex,previousLinks.lastIndex+160)).replace(/&nbsp;/g,' ').trim();
      const count=Number(after.match(/^[\s·•]*[（(]\s*(\d+)\s*[）)]/)?.[1]||0);
      if(/נובוסיבירסק|אומסק/.test(title))previousSeries.push({title,count,url:decodeEntities(previousMatch[1])});
    }
  }
  const titleM = html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
  const titleCandidates=[meta.headline,titleM?stripTags(titleM[1]):''].map(value=>decodeEntities(String(value||'')).replace(/\s+/g,' ').trim()).filter(Boolean);
  const canonicalTitle=titleCandidates.sort((a,b)=>b.length-a.length)[0]||'';
  const articleTitleForBody = canonicalTitle;
  const normalizeArticleText = value => String(value||'').normalize('NFKC').replace(/\s+/g,' ').trim();
  const normalizedArticleTitle = normalizeArticleText(articleTitleForBody);
  const isDuplicateArticleTitle = value => {
    const normalized=normalizeArticleText(value);
    return Boolean(normalizedArticleTitle&&normalized&&(normalized===normalizedArticleTitle||normalized.startsWith(normalizedArticleTitle)||normalizedArticleTitle.startsWith(normalized)));
  };
  const bodyParts = [];
  for(const block of extractArticleTextBlocks(html)){
    if(/\bshort\b/i.test(block.attrs))continue;
    const clean=sanitizeBody(block.html).trim();
    if(clean&&stripTags(clean).length>35&&!isDuplicateArticleTitle(stripTags(clean)))bodyParts.push(clean);
  }
  if(!bodyParts.length&&excerptM?.[1]){
    const clean=sanitizeBody(excerptM[1]);
    if(clean&&stripTags(clean).length>35&&!isDuplicateArticleTitle(stripTags(clean)))bodyParts.push(clean);
  }
  if(!bodyParts.length){
    const fallback=typeof meta.articleBody==='string'?meta.articleBody:(typeof meta.description==='string'?meta.description:'');
    const clean=sanitizeBody(fallback);
    if(clean&&stripTags(clean).length>35&&!isDuplicateArticleTitle(stripTags(clean)))bodyParts.push(clean);
  }

  const firstParagraph = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((match) => stripTags(match[1]))
    .find((value) => value.length > 55 && !isDuplicateArticleTitle(value) && !/^(?:מערכת COL|צילום:|לכתבה המלאה|תגובות|שתפו)/.test(value)) || '';
  const excerptCandidate=meta.description?decodeEntities(meta.description):(excerptM?stripTags(excerptM[1]):(bodyParts[0]?stripTags(bodyParts[0]):firstParagraph));
  const articleExcerpt=isDuplicateArticleTitle(excerptCandidate)?'':excerptCandidate;
  const sectionMeta = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => {
    const attrs = Object.fromEntries([...match[0].matchAll(/([\w:-]+)=["']([^"']*)["']/g)].map(item => [item[1].toLowerCase(), decodeEntities(item[2])]));
    return ['article:section','og:section','category'].includes(String(attrs.property || attrs.name || '').toLowerCase()) ? attrs.content : '';
  }).find(Boolean) || '';
  const categoryInfo = categoryFromMarkup(meta.articleSection || sectionMeta);
  const sourceTags = extractNewsTagData(html);
  const tagM = html.match(/<(?:div|span|a)[^>]*class=["'][^"']*(?:newsBranding|image_branding|articleCategory|article-category|news-category|category-label|category_name|article-tag|news-tag|tag-label)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|span|a)>/i);
  const rawTag = sourceTags.tag || (tagM ? stripTags(tagM[1]) : '');
  const tagLinkCandidates = [...html.matchAll(/<a\b([^>]*href=["'][^"']*\/(?:tag|tags|topic|topics|category|categories)\/[^"']+["'][^>]*)>([\s\S]*?)<\/a>/gi)];
  const tagLinkM = tagLinkCandidates.find(match => rawTag && stripTags(match[2]).replace(/\s+/g,' ').trim() === rawTag.replace(/\s+/g,' ').trim()) || null;
  const tagUrlRaw = sourceTags.tagUrl || tagLinkM?.[1].match(/href=["']([^"']+)["']/i)?.[1] || tagM?.[0].match(/href=["']([^"']+)["']/i)?.[1] || '';
  const tagUrl = tagUrlRaw ? (tagUrlRaw.startsWith('http') ? new URL(tagUrlRaw).pathname + new URL(tagUrlRaw).search : tagUrlRaw) : '';
  const tagCategory = categoryFromMarkup(rawTag);
  const resolvedCategory = categoryInfo.category ? categoryInfo : (tagCategory.categoryId ? tagCategory : { categoryId: null, category: null });
  const authorM = html.match(/<span[^>]*class=["'][^"']*\beditorName\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
  const author = authorM ? stripTags(authorM[1]).replace(/\s+/g, ' ').trim() : '';
  return {
    id: Number(id),
    title: canonicalTitle,
    excerpt: articleExcerpt,
    image: Array.isArray(meta.image) ? meta.image[0] : (typeof meta.image === 'string' ? meta.image : (meta.image && meta.image.url ? meta.image.url : (imgM ? imgM[1] : null))),
    caption: capM ? stripTags(capM[1]) : '',
    tag: rawTag || resolvedCategory.category || '',
    tagUrl,
    author,
    category: resolvedCategory.category,
    categoryId: resolvedCategory.categoryId,
    kind: 'news',
    author: meta.author && meta.author.name ? meta.author.name : '',
    datePublished: meta.datePublished || '',
    dateModified: meta.dateModified || '',
    city: cityFromArticleText([meta.contentLocation, meta.address && meta.address.addressLocality, html.match(/(?:addressLocality|og:locality|place:location:locality)["']?\s*[:=]\s*["']([^"']+)/i)?.[1], meta.articleSection, tagM ? stripTags(tagM[1]) : '', meta.headline, meta.description, bodyParts.join(' ')].filter(Boolean).join(' ')),
    bodyHtml: bodyParts.join('\n') || (firstParagraph ? '<p>'+decodeEntities(firstParagraph)+'</p>' : ''),
    seriesTitle:seriesCity?'פרקי '+seriesCity:'',
    series,
    previousSeries,
    video: resolvedVideo,
    audio: audioM ? audioM[1] : null,
    audioEmbed: resolvedAudioEmbed,
    gallery: extractArticleGalleryImages(html),
    media: [
      ...[...html.matchAll(/<(?:video|source)\b[^>]*(?:src|data-src)=["']([^"']+\.(?:mp4|webm|m3u8)(?:\?[^"']*)?)["']/gi)].map(match => ({type:'video',url:match[1]})),
      ...[...html.matchAll(/<(?:audio|source)\b[^>]*(?:src|data-src)=["']([^"']+\.(?:mp3|m4a|aac|ogg|wav)(?:\?[^"']*)?)["']/gi)].map(match => ({type:'audio',url:match[1]})),
      ...[...html.matchAll(/<a\b[^>]*href=["']([^"']+\.pdf(?:\?[^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(match => ({type:'pdf',url:match[1],title:stripTags(match[2])})),
      ...[...html.matchAll(/<track\b[^>]*src=["']([^"']+\.vtt(?:\?[^"']*)?)["'][^>]*>/gi)].map(match => ({type:'subtitle',url:match[1]})),
    ],
    url: `${ORIGIN}/news/${id}`,
  };
}
