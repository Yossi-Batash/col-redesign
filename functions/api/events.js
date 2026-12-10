import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseEvents, parseUpcomingWeddings, parseHomepageDiary } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const [eventsPage, homePage] = await Promise.all([fetchCol('/events'), fetchCol('/')]);
      const parsed = parseEvents(eventsPage.html);
      const homepageSections = parseHomepageDiary(homePage.html);
      for (const section of homepageSections) {
        const existing = parsed.sections.find((item) => item.key === section.key);
        if (existing) existing.text = [existing.text, section.text].filter(Boolean).join('\n\n');
        else parsed.sections.push(section);
      }
      const upcoming = parseUpcomingWeddings(homePage.html);
      const seen = new Set();
      parsed.weddings = [...upcoming, ...(parsed.weddings || [])].filter((w) => {
        const key = String(w.couple || w.title || '').replace(/\\s+/g, ' ').replace(/[׳״']/g, '').trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return jsonResponse({ ...parsed, cached: false, source: 'https://col.org.il/events' });
    }, 300);
  } catch (err) {
    console.error('COL /api/events failed:', err);
    return errorResponse('לא הצלחנו לטעון את יומן חב״ד כרגע. נא לנסות שוב.');
  }
}
