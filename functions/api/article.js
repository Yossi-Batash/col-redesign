import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseArticle, parseList, parseFlashList, parseSwiperFeedSlides } from '../_lib/parse.js';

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
      return jsonResponse({ ...article, cached: false });
    }, 300);
  } catch (err) {
    console.error('COL /api/article failed:', err);
    return errorResponse('לא הצלחנו לטעון את הכתבה כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
