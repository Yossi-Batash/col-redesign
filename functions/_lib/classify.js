// AI classification of fresh COL articles (title + excerpt) into the 13 known
// categories + a content kind, using Cloudflare Workers AI (free tier,
// @cf/meta/llama-3-8b-instruct via the Pages Functions `AI` binding).
//
// Cost control: every article is classified ONCE. Results are cached per
// article in the edge cache (caches.default, same pattern as fetch-col.js),
// so the AI is only called for articles never seen before, in small batches
// of 12. A homepage refresh therefore costs ~0 AI calls; only genuinely new
// articles trigger a call. Any failure (no binding, bad output, AI error)
// returns an empty map — callers MUST fall back to their previous behavior
// and never break the page.

import { CATEGORIES } from './categories.js';

export const KINDS = ['news', 'lesson', 'opinion', 'event', 'kids', 'radio'];

// Homepage rank: lower = higher on the page. Hard news first, lessons last.
export const KIND_RANK = { news: 0, event: 1, opinion: 2, kids: 3, radio: 3, lesson: 4 };

const MODEL = '@cf/meta/llama-3-8b-instruct';
const BATCH = 12;
const CACHE_TTL = 86400; // 1 day; a classification never changes

const CATEGORY_LINES = Object.entries(CATEGORIES)
  .map(([id, name]) => `${id} ${name}`)
  .join(', ');

const SYSTEM_PROMPT = `You are a news editor for a Chabad news website. Classify each article by its title and excerpt.

Categories (reply with the numeric id):
${CATEGORY_LINES}

Kinds — the FORMAT of the piece, not its topic:
- news: hard news, a report, an announcement, a death notice, community news
- lesson: a Torah lesson / shiur / lecture / sermon / farbrengen teaching
- opinion: an opinion column or editorial
- event: coverage whose main point is an event that happened (a gathering, wedding, farbrengen, lighting ceremony)
- kids: content for children
- radio: a radio show

Reply with a JSON object only, nothing else:
{"results":[{"i":0,"category":2,"kind":"news"}]}
Use the index i of each article as given. When unsure about the category, use 158. When unsure about the kind, use "news".`;

function cacheKey(id) {
  return `https://col-classify.internal/article/${id}`;
}

function validResult(r, i) {
  const category = Number(r?.category);
  const kind = typeof r?.kind === 'string' ? r.kind : 'news';
  return {
    i,
    category: CATEGORIES[category] ? category : 158,
    kind: KINDS.includes(kind) ? kind : 'news',
  };
}

function parseModelOutput(text) {
  if (!text) return [];
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return [];
  try {
    const obj = JSON.parse(text.slice(start, end + 1));
    const arr = Array.isArray(obj.results) ? obj.results : [];
    return arr.map((r, idx) => validResult(r, typeof r?.i === 'number' ? r.i : idx));
  } catch {
    return [];
  }
}

async function classifyBatch(env, items) {
  const lines = items.map((it, i) => {
    const title = (it.title || '').slice(0, 140);
    const excerpt = (it.excerpt || '').slice(0, 200);
    const tag = it.tag ? ` [${it.tag}]` : '';
    return `${i}. ${title} — ${excerpt}${tag}`;
  });
  const res = await env.AI.run(MODEL, {
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: lines.join('\n') },
    ],
    max_tokens: 700,
  });
  const text = typeof res?.response === 'string' ? res.response : '';
  const parsed = parseModelOutput(text);
  const out = new Map();
  for (const r of parsed) {
    const it = items[r.i];
    if (it) out.set(it.id, { category: r.category, kind: r.kind });
  }
  return out;
}

// Classify items (each {id, title, excerpt, tag?}) -> Map(id -> {category, kind}).
// Returns an empty Map when the AI binding is missing or every call fails.
export async function classifyArticles(context, items) {
  const result = new Map();
  const clean = (items || []).filter((it) => it && it.id != null);
  if (!clean.length) return result;
  const env = context?.env || {};
  if (!env.AI || typeof env.AI.run !== 'function') return result;

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const misses = [];
  if (cache) {
    const checks = await Promise.all(clean.map(async (it) => {
      try {
        const hit = await cache.match(cacheKey(it.id));
        if (hit) {
          const data = await hit.json().catch(() => null);
          if (data && data.category && data.kind) return { it, data };
        }
      } catch { /* treat as miss */ }
      return { it, data: null };
    }));
    for (const { it, data } of checks) {
      if (data) result.set(it.id, data);
      else misses.push(it);
    }
  } else {
    misses.push(...clean);
  }

  const puts = [];
  for (let s = 0; s < misses.length; s += BATCH) {
    const chunk = misses.slice(s, s + BATCH);
    try {
      const batch = await classifyBatch(env, chunk);
      for (const [id, data] of batch) {
        result.set(id, data);
        if (cache) {
          puts.push(cache.put(
            cacheKey(id),
            new Response(JSON.stringify(data), {
              headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_TTL}` },
            }),
          ));
        }
      }
    } catch { /* skip this chunk; those items stay unclassified */ }
  }
  if (puts.length && typeof context.waitUntil === 'function') {
    context.waitUntil(Promise.allSettled(puts));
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
