import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle } from '../_lib/parse.js';

const SERIES = /הכל על השולחן|לבנימין אמר|פודקאסט|רדיו COL|ליל שישי עם הרצל/i;

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const { html } = await fetchCol('/feed');
      const { items } = parseList(html);
      const candidates = items.filter((item) => SERIES.test([item.tag, item.title, item.excerpt].join(' '))).slice(0, 24);
      const episodes = await Promise.all(candidates.map(async (item) => {
        try {
          const { html: articleHtml } = await fetchCol('/news/' + item.id);
          const article = parseArticle(articleHtml, item.id);
          return { id: item.id, title: article.title || item.title, excerpt: article.excerpt || item.excerpt || '', image: article.image || item.image || null, audio: article.audio || null, video: article.video || null, datePublished: article.datePublished || '', url: article.url, series: item.tag || 'פודקאסט COL' };
        } catch {
          return { id: item.id, title: item.title, excerpt: item.excerpt || '', image: item.image || null, audio: null, video: null, datePublished: '', url: item.url, series: item.tag || 'פודקאסט COL' };
        }
      }));
      return jsonResponse({ items: episodes, count: episodes.length, source: 'https://col.org.il/feed' });
    }, 60);
  } catch (err) {
    console.error('COL /api/podcast failed:', err);
    return errorResponse('לא הצלחנו לטעון את פרקי הפודקאסט כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
