import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseArticle, parseList, parseFlashList, parseSwiperFeedSlides } from '../_lib/parse.js';

const RELATED_STOP_WORDS = new Set([
  'של','עם','על','את','אל','אין','הוא','היא','הם','הן','זה','זו','כי','אם','גם','לא','כן','כל','עוד','בין','אחרי','לפני','תוך','כמו','מאז','כדי','אשר','אחד','אחת','שני','שתי','היום','אתמול','מחר','בעקבות','לרגל','לקראת','במסגרת','במהלך','בקרב','לאחר','הראשון','הראשונה','החדש','החדשה','חדשות','חבד','חב״ד','הרב','רבי','ר׳','רב',
]);

function relatedTokens(value = '') {
  return new Set(String(value).normalize('NFKC').toLowerCase()
    .replace(/[״׳”“"'׳]/g, ' ')
    .match(/[א-ת]{2,}|[a-z]{3,}/g)?.filter(token => token.length > 2 && !RELATED_STOP_WORDS.has(token)) || []);
}

function topicSimilarity(left, right) {
  const a = relatedTokens(left), b = relatedTokens(right);
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared++;
  return shared / Math.min(a.size, b.size);
}

function uniqueArticles(items, currentId) {
  const seen = new Set([String(currentId)]);
  return (items || []).filter(item => {
    if (!item || item.id == null) return false;
    const id = String(item.id);
    if (seen.has(id) || !String(item.title || '').trim()) return false;
    seen.add(id);
    return true;
  });
}

function selectRelatedArticles(article, categoryItems, tagItems, latestItems) {
  const candidates = uniqueArticles([...categoryItems, ...tagItems, ...latestItems], article.id);
  const normalizeTag = value => String(value || '').normalize('NFKC').replace(/[״׳”“"'׳]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const articleTag = normalizeTag(article.tag);
  const sameCategory = candidates.filter(item =>
    (article.categoryId && Number(item.categoryId) === Number(article.categoryId)) ||
    (article.tagId && Number(item.tagId) === Number(article.tagId)) ||
    (articleTag && normalizeTag(item.tag) === articleTag)
  );
  const selected = uniqueArticles(sameCategory, article.id).slice(0, 4);
  const selectedIds = new Set(selected.map(item => String(item.id)));
  if (selected.length < 4) {
    const similar = candidates
      .filter(item => !selectedIds.has(String(item.id)))
      .map(item => ({ item, score: topicSimilarity(article.title, item.title) }))
      .filter(entry => entry.score >= 0.25)
      .sort((a, b) => b.score - a.score)
      .map(entry => entry.item);
    for (const item of similar) {
      if (selected.length >= 4) break;
      selected.push(item);
      selectedIds.add(String(item.id));
    }
  }
  if (selected.length < 4) {
    for (const item of uniqueArticles(latestItems, article.id)) {
      if (selected.length >= 4) break;
      if (selectedIds.has(String(item.id))) continue;
      selected.push(item);
      selectedIds.add(String(item.id));
    }
  }
  return selected.slice(0, 4);
}

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const id = url.searchParams.get('id');
      if (!id || !/^[0-9]+$/.test(id)) return errorResponse('מספר כתבה חסר או לא תקין.', 400);
      const [{html},homeSource]=await Promise.all([fetchCol(`/news/${id}`),fetchCol('/')]);
      const article=parseArticle(html,id);
      const homepage=homeSource.html||'';
      const sourceItems=[...parseList(homepage).items,...parseFlashList(homepage),...parseSwiperFeedSlides(homepage)];
      const homeItem=sourceItems.filter(item=>String(item.id)===String(id)).sort((a,b)=>String(b.title||'').length-String(a.title||'').length)[0];
      if(homeItem?.title&&homeItem.title.length>String(article.title||'').length)article.title=homeItem.title;
      if (!article.title) return errorResponse('הכתבה לא נמצאה.', 404);

      let categoryItems=[],tagItems=[];
      const sourceLookups=[];
      if(article.categoryId)sourceLookups.push(fetchCol(`/category/${article.categoryId}`).then(source=>({type:'category',html:source.html||''})).catch(error=>({type:'category',error})));
      if(article.tagId)sourceLookups.push(fetchCol(`/feed?type=tags&id=${article.tagId}`).then(source=>({type:'tag',html:source.html||''})).catch(error=>({type:'tag',error})));
      const lookupResults=await Promise.all(sourceLookups);
      for(const lookup of lookupResults){
        if(lookup.error){console.warn('COL related source lookup failed:',lookup.type,lookup.error?.message||lookup.error);continue;}
        const parsedItems=parseList(lookup.html).items;
        if(lookup.type==='category'){
          categoryItems=parsedItems.map(item=>({...item,categoryId:item.categoryId||article.categoryId,category:item.category||article.category,tag:item.tag||article.tag||article.category||''}));
        }else{
          tagItems=parsedItems.map(item=>({...item,tagId:item.tagId||article.tagId,tag:item.tag||article.tag||''}));
        }
      }
      article.related=selectRelatedArticles(article,categoryItems,tagItems,sourceItems);
      return jsonResponse({ ...article, cached: false });
    }, 300);
  } catch (err) {
    console.error('COL /api/article failed:', err);
    return errorResponse('לא הצלחנו לטעון את הכתבה כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
