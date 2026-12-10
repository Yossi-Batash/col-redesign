// One Workers AI request at most per endpoint request. No per-article cache.
import { CATEGORIES } from './categories.js';

export const KINDS = ['news', 'lesson', 'opinion', 'event', 'kids', 'radio'];
export const KIND_RANK = { news: 0, event: 1, opinion: 2, kids: 3, radio: 3, lesson: 4 };
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const CATEGORY_LINES = Object.entries(CATEGORIES).map(([id, name]) => `${id} ${name}`).join(', ');
const SYSTEM_PROMPT = `You are a news editor for a Chabad news website. Classify each article by title and excerpt.\nCategories (numeric id): ${CATEGORY_LINES}\nKinds: news, lesson, opinion, event, kids, radio.\nReply only JSON: {"results":[{"i":0,"category":2,"kind":"news"}]}. Use 158 when unsure about category and news when unsure about kind.`;

function parseModelOutput(raw, items) {
  if (!raw) return new Map();
  let parsed;
  try {
    if (typeof raw === 'string') {
      const first = raw.indexOf('{'), last = raw.lastIndexOf('}');
      if (first < 0 || last <= first) return new Map();
      parsed = JSON.parse(raw.slice(first, last + 1));
    } else if (typeof raw === 'object') {
      parsed = raw;
      if (typeof parsed.response === 'string') {
        const text = parsed.response, first = text.indexOf('{'), last = text.lastIndexOf('}');
        if (first < 0 || last <= first) return new Map();
        parsed = JSON.parse(text.slice(first, last + 1));
      } else if (parsed.response && typeof parsed.response === 'object') {
        parsed = parsed.response;
      }
    } else return new Map();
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
    const schema = {
      type: 'object',
      properties: { results: { type: 'array', minItems: clean.length, maxItems: clean.length, items: {
        type: 'object',
        properties: {
          i: { type: 'integer', minimum: 0, maximum: clean.length - 1 },
          category: { type: 'integer', enum: Object.keys(CATEGORIES).map(Number) },
          kind: { type: 'string', enum: KINDS },
        },
        required: ['i', 'category', 'kind'],
        additionalProperties: false,
      } } },
      required: ['results'],
      additionalProperties: false,
    };
    const response = await ai.run(MODEL, { messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: lines.join('\n') },
    ], response_format: { type: 'json_schema', json_schema: schema }, temperature: 0, max_tokens: 1800 });
    const classified = parseModelOutput(response?.response ?? response, clean);
    for (const [id, value] of classified) result.set(id, value);
    result.aiStatus = classified.size === clean.length ? 'ok' : (classified.size ? 'partial' : 'empty');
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
