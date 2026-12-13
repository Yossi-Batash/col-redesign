import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseArticle, parseList, parseFlashList, parseSwiperFeedSlides } from '../_lib/parse.js';

function articleTokens(value) {
  const stop = new Set(['של','על','עם','את','אל','או','גם','כי','לא','אם','הוא','היא','זה','זו','כל','בין','אחרי','לפני','עוד','חדשות','כתבה','באתר','הרב','רבי','רב']);
  return new Set(String(value || '').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)?.filter(word => !stop.has(word)) || []);
}

function rankRelated(article, candidates, limit = 4) {
  const currentTokens = articleTokens([article.title, article.excerpt, article.tag, article.category].join(' '));
  const unique = [...new Map((candidates || []).filter(item => item && item.id != null && String(item.id) !== String(article.id)).map(item => [String(item.id), item])).values()];
  const sameTaxonomy = item => Boolean((article.categoryId && Number(item.categoryId) === Number(article.categoryId)) || (article.category && item.category && String(item.category).trim() === String(article.category).trim()) || (article.tag && item.tag && String(item.tag).trim() === String(article.tag).trim()));
  const taxonomy = unique.filter(sameTaxonomy);
  const scored = unique.map(item => {
    const tokens = articleTokens([item.title, item.excerpt, item.tag, item.category].join(' '));
    let overlap = 0;
    for (const token of currentTokens) if (tokens.has(token)) overlap++;
    return { item, score: overlap / Math.max(1, Math.sqrt(currentTokens.size * tokens.size)) };
  }).filter(entry => entry.score >= 0.12 && !taxonomy.some(item => String(item.id) === String(entry.item.id))).sort((a, b) => b.score - a.score);
  const selected = [...taxonomy, ...scored.map(entry => entry.item)];
  const seen = new Set(selected.map(item => String(item.id)));
  for (const item of unique) {
    if (selected.length >= limit) break;
    if (!seen.has(String(item.id))) { selected.push(item); seen.add(String(item.id)); }
  }
  return selected.slice(0, limit);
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

      // Prefer exact source category/tag archives, then headline/topic similarity.
      const relatedSources = [Promise.resolve(sourceItems)];
      if (article.categoryId) relatedSources.push(fetchCol(`/category/${article.categoryId}`).then(result => parseList(result.html).items).catch(() => []));
      if (article.tagUrl && /^\/(?:tag|tags|topic|topics|category|categories)\//i.test(article.tagUrl)) relatedSources.push(fetchCol(article.tagUrl).then(result => parseList(result.html).items).catch(() => []));
      const relatedLists = await Promise.all(relatedSources);
      article.related = rankRelated(article, relatedLists.flat(), 4);
      return jsonResponse({ ...article, cached: false });
    }, 300);
  } catch (err) {
    console.error('COL /api/article failed:', err);
    return errorResponse('לא הצלחנו לטעון את הכתבה כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
