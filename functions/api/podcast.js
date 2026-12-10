import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList, parseArticle } from '../_lib/parse.js';

const SERIES = [
  { id: 136363, type: 'tags', name: 'הכל על השולחן' },
  { id: 136439, type: 'tags', name: 'לבנימין אמר' },
  { id: 173, type: 'categories', name: 'רדיו COL' },
];

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const feeds = await Promise.all(SERIES.map(async (series) => {
        const path = '/feed?id=' + series.id + '&type=' + series.type;
        const { html } = await fetchCol(path);
        const parsed = parseList(html);
        return (parsed.items || []).map((item) => ({...item, series:series.name})).slice(0, 10);
      }));
      const seen = new Set();
      const candidates = feeds.flat().filter((item) => item.id != null && !seen.has(String(item.id)) && seen.add(String(item.id))).slice(0, 24);
      const episodes = await Promise.all(candidates.map(async (item) => {
        try {
          const { html: articleHtml } = await fetchCol('/news/' + item.id);
          const article = parseArticle(articleHtml, item.id);
          return {
            id: item.id, title: article.title || item.title,
            excerpt: article.excerpt || item.excerpt || '',
            image: article.image || item.image || null,
            audio: article.audio || null, audioEmbed: article.audioEmbed || null,
            video: Number(item.id) === 180749 ? null : (article.video || null), datePublished: article.datePublished || '',
            url: article.url, series: item.series,
          };
        } catch {
          return { id: item.id, title: item.title, excerpt: item.excerpt || '', image: item.image || null, audio: null, audioEmbed: null, video: null, datePublished: '', url: item.url, series: item.series };
        }
      }));
      return jsonResponse({ items: episodes, count: episodes.length, source: 'COL podcast tags 136363/136439 and radio category 173' });
    }, 60);
  } catch (err) {
    console.error('COL /api/podcast failed:', err);
    return errorResponse('לא הצלחנו לטעון את פרקי הפודקאסט כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
