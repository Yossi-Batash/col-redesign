import { fetchCol, jsonResponse, errorResponse } from '../_lib/fetch-col.js';
import { parseNewsSitemap } from '../_lib/parse.js';

// GET /api/sitemap — latest headlines from the Google News sitemap
// (structured XML: title + publication date + image; no excerpt)
export async function onRequestGet(context) {
  try {
    const { html, cached } = await fetchCol('/news-sitemap.xml', context);
    const items = parseNewsSitemap(html);
    return jsonResponse({ items, count: items.length, cached, source: 'https://col.org.il/news-sitemap.xml' });
  } catch (err) {
    return errorResponse(err.message || 'failed to load sitemap');
  }
}
