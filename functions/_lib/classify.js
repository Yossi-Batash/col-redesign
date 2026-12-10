// One Workers AI request at most per endpoint request. No per-article cache.
import { CATEGORIES } from './categories.js';

export const KINDS = ['news', 'lesson', 'opinion', 'event', 'kids', 'radio'];
export const KIND_RANK = { news: 0, event: 1, opinion: 2, kids: 3, radio: 3, lesson: 4 };
const MODEL = '@cf/meta/llama-3-8b-instruct';
const CATEGORY_LINES = Object.entries(CATEGORIES).map(([id, name]) => `${id} ${name}`).join(', ');
const SYSTEM_PROMPT = `You are a news editor for a Chabad news website. Classify each article by title and excerpt.\nCategories (numeric id): ${CATEGORY_LINES}\nKinds: news, lesson, opinion, event, kids, radio.\nReply only JSON: {"results":[{"i":0,"category":2,"kind":"news"}]}. Use 158 when unsure about category and news when unsure about kind.`;

function parseModelOutput(raw, items) {
  if (!raw) return new Map();
  const first = raw.indexOf('{'), last = raw.lastIndexOf('}');
  if (first < 0 || last <= first) return new Map();
  try {
    const parsed = JSON.parse(raw.slice(first, last + 1));
    const out = new Map();
    for (const row of (Array.isArray(parsed.results) ? parsed.results : [])) {
      const i = Number(row?.i), category = Number(row?.category);
      const kind = typeof row?.kind === 'string' ? row.kind : 'news';
      if (!Number.isInteger(i) || !items[i]) continue;
      out.set(items[i].id, { category: CATEGORIES[category] ? category : 158, kind: KINDS.includes(kind) ? kind : 'news' });
    }
    return out;
  } catch (err) { console.error('COL AI response parsing failed:', err); return new Map(); }
}

export async function classifyArticles(context, items) {
  const clean = (items || []).filter((item) => item && item.id != null).slice(0, 60);
  const result = new Map();
  result.aiStatus = 'unavailable';
  const ai = context?.env?.AI;
  if (!clean.length) { result.aiStatus = 'skipped'; return result; }
  if (!ai || typeof ai.run !== 'function') return result;
  try {
    const lines = clean.map((item, i) => `${i}. ${(item.title || '').slice(0, 140)} — ${(item.excerpt || '').slice(0, 200)}${item.tag ? ` [${item.tag}]` : ''}`);
    const response = await ai.run(MODEL, { messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: lines.join('\\n') },
    ], max_tokens: 900 });
    const classified = parseModelOutput(typeof response?.response === 'string' ? response.response : '', clean);
    for (const [id, value] of classified) result.set(id, value);
    result.aiStatus = classified.size ? 'ok' : 'empty';
  } catch (err) {
    result.aiStatus = 'error';
    console.error('COL Workers AI classification failed:', err);
  }
  return result;
}

// Attach classification to parsed items and sort for the homepage:
// hard news first, then events, opinion, kids/radio, lessons last.
// Within one kind the original (recency) order is kept (stable sort).
export function rankItems(items, classified) {
  const withKind = (items || []).map((it) => {
    const c = classified.get(it.id);
    return { ...it, category: c?.category ?? null, kind: c?.kind ?? 'news' };
  });
  withKind.sort((a, b) => (KIND_RANK[a.kind] ?? 0) - (KIND_RANK[b.kind] ?? 0));
  return withKind;
}

// The hero must be hard news. Never a lesson unless the whole list is lessons.
export function pickHero(items) {
  if (!items?.length) return null;
  return items.find((i) => i.kind === 'news')
    || items.find((i) => i.kind !== 'lesson')
    || items[0];
}
