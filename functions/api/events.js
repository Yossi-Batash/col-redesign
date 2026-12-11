import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseEvents, parseUpcomingWeddings, parseHomepageDiary, dedupeDiaryText } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const [eventsPage, homePage] = await Promise.all([fetchCol('/events'), fetchCol('/main')]);
      const parsed = parseEvents(eventsPage.html);
      const homepageSections = parseHomepageDiary(homePage.html);
      for (const section of homepageSections) {
        const existing = parsed.sections.find((item) => item.key === section.key);
        if (existing) {
          const unique=new Map();
          for(const paragraph of [existing.text,section.text].filter(Boolean).join('\n').split(/\n+/)){
            const value=paragraph.trim();
            if(!value)continue;
            const memorialParts=value.match(/^(.*?)\s*ע[״"']ה\s*[·,–-]?\s*(.*)$/);
            const clean=value=>String(value||'').replace(/\([^)]*\)/g,' ').replace(/\s*[·,–-]\s*(?:לוד|קרית אתא|קריית אתא|הר המנוחות|ירושלים|כפר חב[״"]ד)\s*$/,' ').normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
            const key=section.key==='memorial'&&memorialParts
              ? clean(memorialParts[1])
              : clean(value);
            if(key&&!unique.has(key))unique.set(key,value);
          }
          existing.text=dedupeDiaryText(existing.title,[...unique.values()].join('\n\n'),existing.key);
        } else parsed.sections.push(section);
      }
      for(const section of parsed.sections){
        const seenParagraphs=new Set();
        section.text=dedupeDiaryText(section.title,String(section.text||''),section.key).split(/\n+/).map(value=>value.trim()).filter(value=>{
          if(!value)return false;
          const parts=value.match(/^(.*?)\s*ע[״"']ה\s*[·,–-]?\s*(.*)$/);
          const clean=part=>String(part||'').replace(/\([^)]*\)/g,' ').replace(/\s*[·,–-]\s*(?:לוד|קרית אתא|קריית אתא|הר המנוחות|ירושלים|כפר חב[״"]ד|נתניה|תל אביב|בני ברק|חיפה|צפת|אשדוד|רחובות|בית שמש)\s*$/,' ').normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
          const key=section.key==='memorial'&&parts?clean(parts[1]):clean(value);
          if(!key||seenParagraphs.has(key))return false;
          seenParagraphs.add(key);return true;
        }).join('\n\n');
      }
      const upcoming = parseUpcomingWeddings(homePage.html);
      const weddingKey = (w) => {
        const normalize = (value) => String(value || '').normalize('NFKC').replace(/[׳״'’]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
        const name=normalize(w.couple || w.title).replace(/\([^)]*\)/g,' ').replace(/\s*[·,–-]\s*(?:לוד|קרית אתא|קריית אתא|הר המנוחות|ירושלים|כפר חב[״\"]ד)\s*$/,' ').replace(/\s+/g,' ').trim(); return name;
      };
      const weddings = new Map();
      for (const wedding of [...upcoming, ...(parsed.weddings || [])]) {
        const key = weddingKey(wedding);
        if (!key || key === '|') continue;
        const previous = weddings.get(key);
        if (!previous || (!previous.hall && wedding.hall) || (!previous.city && wedding.city) || (!previous.date && wedding.date) || (previous.title.length < wedding.title.length)) {
          weddings.set(key, { ...previous, ...wedding, date: wedding.date || previous?.date || '', hall: wedding.hall || previous?.hall || '', city: wedding.city || previous?.city || '' });
        }
      }
      parsed.weddings = [...weddings.values()];
      return jsonResponse({ ...parsed, cached: false, source: 'https://col.org.il/events' });
    }, 300);
  } catch (err) {
    console.error('COL /api/events failed:', err);
    return errorResponse('לא הצלחנו לטעון את יומן חב״ד כרגע. נא לנסות שוב.');
  }
}
