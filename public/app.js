// COL — חב״ד און ליין. SPA: hash routing, live data from /api/* (Cloudflare
// Pages Functions proxying col.org.il). Vanilla JS, no dependencies.

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nav = $('#mainNav');
const strip = $('#catStrip');
const footerCats = $('#footerCats');
const tickerTrack = $('#tickerTrack');

const esc = (s = '') =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- inline SVG icons (currentColor, no emoji in the UI) ---------- */
const IC = {
  clock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/></svg>',
  pen: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>',
  link: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  whatsapp: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3 20l.9-4.7a8.5 8.5 0 1 1 16.6-3.6Z"/><path d="M8.2 8.1c.3-.6.6-.6 1-.6h.4c.2 0 .4.1.5.4l.8 1.8c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .7.5.9 1.3 1.6 2.2 2.1.3.2.5.2.7-.1l.8-.9c.2-.2.4-.3.7-.2l1.7.8c.3.1.4.3.4.5 0 .4-.2 1-.6 1.3-.5.5-1.2.7-2 .6-1.1-.2-2.5-.9-3.8-2.1-1.1-1-2-2.4-2.2-3.4-.2-.8 0-1.6.4-2.2Z"/></svg>',
  x: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.1L5.7 22H2.5l7.3-8.4L1.9 2h6.5l4.5 6.5L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.6L17.8 20Z"/></svg>',
  external: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>',
  alert: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4.5 12.5 10 18 19.5 6.5"/></svg>',
  sparkle: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1z"/></svg>',
};

let CATEGORIES = [];
let latestCache = {}; // page -> data
let sitemapCache = null;

async function api(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const message=data.error||''; throw new Error(/[א-ת]/.test(message)?message:'לא הצלחנו לטעון את המידע כרגע. נא לנסות שוב בעוד רגע.'); }
  return data;
}

/* ---------- Hebrew date / relative time ---------- */
function hebrewNumber(value) {
  let n=Number(value); if(!Number.isFinite(n)||n<=0)return '';
  const values=[[400,'ת'],[300,'ש'],[200,'ר'],[100,'ק'],[90,'צ'],[80,'פ'],[70,'ע'],[60,'ס'],[50,'נ'],[40,'מ'],[30,'ל'],[20,'כ'],[10,'י'],[9,'ט'],[8,'ח'],[7,'ז'],[6,'ו'],[5,'ה'],[4,'ד'],[3,'ג'],[2,'ב'],[1,'א']];
  let out=''; while(n>=1000){out+='ה׳';n-=1000;} if(n===15){out+='טו';n=0;}else if(n===16){out+='טז';n=0;}
  for(const [v,ch] of values)while(n>=v){out+=ch;n-=v;}
  return out.length===1?out+'׳':out.slice(0,-1)+'״'+out.slice(-1);
}
function hebrewDate(iso) {
 const d=iso?new Date(iso):new Date(); if(isNaN(d))return '';
 const parts=new Intl.DateTimeFormat('he-IL-u-ca-hebrew-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).formatToParts(d);
 const get=(t)=>parts.find((p)=>p.type===t)?.value||'';
 return `${get('weekday')}, ${hebrewNumber(get('day'))} ב${get('month')} ${hebrewNumber(get('year'))}`;
}
function hebrewToday(){return hebrewDate(new Date().toISOString());}
function relTime(iso){const d=new Date(iso);if(isNaN(d))return '';const mins=Math.max(0,Math.round((Date.now()-d)/60000));if(mins<1)return 'עכשיו';if(mins<60)return `לפני ${mins} דקות`;const h=Math.floor(mins/60);if(h<24)return `לפני ${h} שעות`;const days=Math.floor(h/24);if(days===1)return 'אתמול';if(days<7)return `לפני ${days} ימים`;return hebrewDate(iso);}
function fmtDate(iso){return hebrewDate(iso);}
/* ---------- shared bits ---------- */
function toast(msg, icon) {
  const t = $('#toast');
  t.innerHTML = `${icon || ''}<span>${esc(msg)}</span>`;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

function cardHTML(it, i = 0) {
  const img = it.image
    ? `<img src="${esc(it.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : `<div class="shimmer" style="width:100%;height:100%"></div>`;
  const tag = it.tag ? `<span class="tag-chip">${esc(it.tag)}</span>` : '';
  const when = it.datePublished ? relTime(it.datePublished) : (it.dateText || '');
  return `
  <article class="news-card reveal">
    <a class="thumb" href="#/article/${it.id}" aria-label="${esc(it.title)}">${img}${tag}</a>
    <div class="body">
      <h3><a href="#/article/${it.id}">${esc(it.title)}</a></h3>
      ${it.excerpt ? `<p class="excerpt">${esc(it.excerpt)}</p>` : ''}
      <div class="meta">
        <span>${IC.clock} ${esc(when)}</span><span class="dot"></span>
        <a href="${esc(it.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">col.org.il ${IC.external}</a>
      </div>
    </div>
  </article>`;
}

function skeletonHTML(n = 8) {
  return `<div class="grid">${Array.from({ length: n }, () => `
    <div class="skel"><div class="sk-img shimmer"></div>
      <div class="sk-line shimmer" style="width:82%"></div>
      <div class="sk-line shimmer" style="width:64%"></div>
      <div class="sk-line shimmer" style="width:40%"></div>
    </div>`).join('')}</div>`;
}

function observeReveals() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
  document.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
}

function errorHTML(msg) {
  return `<div class="state"><span class="big">${IC.alert}</span>
    <p><strong>לא הצלחנו לטעון את החדשות כרגע</strong></p>
    <p>${esc(msg)}</p>
    <button class="btn" onclick="location.reload()">נסו שוב</button></div>`;
}

function setActiveNav(href) {
  document.querySelectorAll('.main-nav a, .cat-strip a').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('href') === href);
  });
}

/* ---------- ticker ---------- */
async function loadTicker() {
  try {
    if (!sitemapCache) sitemapCache = await api('/api/sitemap');
    const items = sitemapCache.items.slice(0, 14);
    if (!items.length) { $('#ticker').style.display = 'none'; return; }
    const half = items.map((it) => {
      const when = relTime(it.dateText);
      return `<a href="#/article/${it.id}">${esc(it.title)}${when ? ` <span>• ${when}</span>` : ''}</a>`;
    }).join('');
    tickerTrack.innerHTML = half + half; // duplicated for a seamless loop
  } catch { $('#ticker').style.display = 'none'; }
}

/* ---------- home ---------- */
async function renderHome() {
  setActiveNav('#/'); app.innerHTML=skeletonHTML(8);
  try {
    const data=latestCache[1]||(latestCache[1]=await api('/api/latest?page=1'));
    const items=(data.items||[]).filter((it)=>it&&it.id!=null);
    if(!items.length){app.innerHTML='<div class="state"><p>אין חדשות כרגע — נסו לרענן בעוד כמה דקות.</p></div>';return;}
    const categories=CATEGORIES.map((c)=>`<a class="category-pill" href="#/category/${c.id}">${esc(c.name)} <span>←</span></a>`).join('');
    const slides=items.slice(0,9);
    app.innerHTML=`
      <section class="home-carousel" aria-label="כתבות נבחרות">
        <div class="carousel-toolbar"><div class="carousel-progress" id="carouselProgress">${slides.map((_,i)=>`<span class="carousel-progress-item"><i></i></span>`).join('')}</div>
          <div class="carousel-controls"><button type="button" class="carousel-arrow" id="carouselPrev" aria-label="הקודם">›</button><button type="button" class="carousel-arrow" id="carouselNext" aria-label="הבא">‹</button></div></div>
        <div class="carousel-viewport" id="carouselViewport"><div class="carousel-track" id="carouselTrack">${slides.map((it,i)=>`<a class="carousel-card" href="#/article/${it.id}" data-slide="${i}">${it.image?`<img src="${esc(it.image)}" alt="" loading="${i===0?'eager':'lazy'}" referrerpolicy="no-referrer">`:'<div class="carousel-placeholder"></div>'}<span class="carousel-shade"></span><span class="carousel-content">${it.tag?`<span class="hero-tag">${esc(it.tag)}</span>`:''}<strong>${esc(it.title)}</strong><small>${esc(it.datePublished?relTime(it.datePublished):(it.dateText||''))}</small></span></a>`).join('')}</div></div>
        <div class="carousel-dots" id="carouselDots">${slides.map((_,i)=>`<button type="button" aria-label="כתבה ${i+1}" data-dot="${i}" class="${i===0?'active':''}"></button>`).join('')}</div>
      </section>
      <section class="home-categories"><div class="section-head"><h2>מדורים</h2></div><div class="category-pills">${categories}</div></section>
      <div class="section-head"><h2>החדשות האחרונות</h2><a class="more" href="#/feed">לכל הפיד ←</a></div>
      <div class="grid" id="homeGrid">${items.map(cardHTML).join('')}</div>
      <div class="load-more-wrap"><button class="btn" id="loadMore">טענו עוד חדשות ↓</button></div>
    `;
    const viewport=$('#carouselViewport'),track=$('#carouselTrack'),dots=[...document.querySelectorAll('[data-dot]')];let active=0,paused=false,timer=null;
    const visible=()=>window.matchMedia('(max-width:560px)').matches?1:(window.matchMedia('(max-width:900px)').matches?2:3);
    const sync=()=>{const count=visible(),max=Math.max(0,slides.length-count);active=Math.min(active,max);const width=track.firstElementChild?.getBoundingClientRect().width||0;track.style.transform=`translateX(${active*width}px)`;dots.forEach((d,i)=>{d.hidden=i>max;d.classList.toggle('active',i===active);});document.querySelectorAll('.carousel-progress-item').forEach((p,i)=>{p.hidden=i>max;p.classList.toggle('active',i===active);});};
    const move=(delta)=>{const max=Math.max(0,slides.length-visible());active=active+delta;if(active>max)active=0;if(active<0)active=max;sync();};
    $('#carouselPrev').addEventListener('click',()=>move(-1));$('#carouselNext').addEventListener('click',()=>move(1));dots.forEach((d)=>d.addEventListener('click',()=>{active=Number(d.dataset.dot);sync();}));
    const stop=()=>{paused=true;clearInterval(timer);};const start=()=>{paused=false;clearInterval(timer);timer=setInterval(()=>{if(!paused)move(1);},9000);};
    viewport.addEventListener('mouseenter',stop);viewport.addEventListener('mouseleave',start);viewport.addEventListener('focusin',stop);viewport.addEventListener('focusout',start);viewport.addEventListener('touchstart',stop,{passive:true});viewport.addEventListener('touchend',start,{passive:true});window.addEventListener('resize',sync,{passive:true});sync();start();
    const known=new Set(items.map((it)=>String(it.id)));let page=1;
    $('#loadMore').addEventListener('click',async(e)=>{const btn=e.currentTarget;btn.disabled=true;btn.textContent='טוען…';try{const nextPage=page+1;const next=latestCache[nextPage]||(latestCache[nextPage]=await api(`/api/latest?page=${nextPage}`));page=nextPage;const unique=(next.items||[]).filter((it)=>it&&it.id!=null&&!known.has(String(it.id)));unique.forEach((it)=>known.add(String(it.id)));if(unique.length){$('#homeGrid').insertAdjacentHTML('beforeend',unique.map(cardHTML).join(''));observeReveals();}if(!unique.length||!next.items?.length)btn.remove();}catch(err){toast('לא הצלחנו לטעון עוד: '+err.message);}if(btn.isConnected){btn.disabled=false;btn.textContent='טענו עוד חדשות ↓';}});
    observeReveals();
  }catch(err){app.innerHTML=errorHTML(err.message);}
}

/* ---------- feed page ---------- */
async function renderFeed() {
  setActiveNav('#/feed');
  app.innerHTML = `<div class="page-head"><h1>הפיד של COL</h1><p>כל העדכונים האחרונים, בזמן אמת.</p></div>` + skeletonHTML(8);
  try {
    const data = await api('/api/feed');
    app.innerHTML = `
      <div class="page-head"><h1>הפיד של COL <span class="count">${data.count} פריטים</span></h1>
      <p>כל העדכונים האחרונים, בזמן אמת.</p></div>
      <div class="grid">${data.items.map(cardHTML).join('')}</div>`;
    observeReveals();
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- category page ---------- */
async function renderCategory(id) {
  const cat = CATEGORIES.find((c) => c.id === Number(id));
  const name = cat ? cat.name : `מדור ${id}`;
  setActiveNav(`#/category/${id}`);
  app.innerHTML = `<div class="page-head"><h1>${esc(name)}</h1><p>טוען כתבות…</p></div>` + skeletonHTML(8);
  try {
    const data = await api(`/api/category?id=${id}`);
    app.innerHTML = `
      <div class="page-head"><h1>${esc(data.name)} <span class="count">${data.count} כתבות</span></h1>
      <p>מתוך col.org.il — <a href="${esc(data.source)}" target="_blank" rel="noopener" style="color:var(--red);font-weight:700">col.org.il ←</a></p></div>
      <div class="grid" id="catGrid">${data.items.map(cardHTML).join('')}</div>
      ${data.items.length ? `<div class="load-more-wrap"><button class="btn" id="catMore">טענו עוד ↓</button></div>` : '<div class="state">אין כתבות במדור זה כרגע.</div>'}`;
    observeReveals();
    const more = $('#catMore');
    if (more) {
      let page = 1; const known = new Set(data.items.map((it) => String(it.id)));
      more.addEventListener('click', async (e) => {
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'טוען…';
        try {
          const next = await api(`/api/category?id=${id}&page=${page + 1}`);
          page += 1;
          const unique = next.items.filter((it) => !known.has(String(it.id))); unique.forEach((it) => known.add(String(it.id)));
          if (unique.length) $('#catGrid').insertAdjacentHTML('beforeend', unique.map((it, i) => cardHTML(it, i)).join(''));
          observeReveals();
          if (!next.items.length) btn.remove();
        } catch (err) { toast('לא הצלחנו לטעון עוד: ' + err.message); }
        btn.disabled = false; btn.textContent = 'טענו עוד ↓';
      });
    }
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- article page ---------- */
async function renderArticle(id) {
  setActiveNav('');
  app.innerHTML = `<div class="article-wrap"><div class="spin" style="margin-top:80px"></div><p class="state">טוען כתבה…</p></div>`;
  window.scrollTo({ top: 0 });
  try {
    const a = await api(`/api/article?id=${id}`);
    let related = (latestCache[1] ? latestCache[1].items : []).filter((i) => i.id !== a.id).slice(0, 4);
    app.innerHTML = `
    <article class="article-wrap">
      ${a.image ? `<figure class="article-hero"><img src="${esc(a.image)}" alt="${esc(a.title)}" referrerpolicy="no-referrer">${a.caption ? `<figcaption>${esc(a.caption)}</figcaption>` : ''}</figure>` : ''}
      <header class="article-head">
        ${a.tag ? `<span class="tag-chip">${esc(a.tag)}</span>` : ''}<h1>${esc(a.title)}</h1>
        <div class="article-meta"><span>${IC.pen} ${esc(a.author)}</span>${a.datePublished ? `<span>${IC.clock} ${fmtDate(a.datePublished)} • ${relTime(a.datePublished)}</span>` : ''}</div>
      </header>
      ${a.excerpt ? `<p class="lead">${esc(a.excerpt)}</p>` : ''}
      ${a.video ? `<div class="video-wrap"><iframe src="${esc(a.video)}" title="וידאו" allowfullscreen loading="lazy"></iframe></div>` : ''}
      <div class="article-body">${a.bodyHtml || ''}</div>
      <div class="article-actions">
        <span class="lbl">שיתוף:</span>
        <button class="share-btn icon-only" id="copyLink" aria-label="העתקת קישור" title="העתקת קישור">${IC.link}</button>
        <a class="share-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(a.title + ' — ' + a.url)}" aria-label="שיתוף בוואטסאפ" title="וואטסאפ">${IC.whatsapp}</a>
        <a class="share-btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(a.title)}&url=${encodeURIComponent(a.url)}" aria-label="שיתוף ב־X" title="X">${IC.x}</a>
        <a class="btn ghost orig-link" target="_blank" rel="noopener" href="${esc(a.url)}">לכתבה ב־col.org.il ←</a>
      </div>
      <a class="btn ghost" href="#/">← חזרה לכל החדשות</a>
    </article>
    <div id="relatedWrap">${related.length ? `
      <div class="section-head"><h2>עוד חדשות</h2></div>
      <div class="grid">${related.map(cardHTML).join('')}</div>` : ''}</div>`;
    observeReveals();
    $('#copyLink').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(a.url); toast('הקישור הועתק', IC.check); }
      catch { toast(a.url); }
    });
    // Direct article links have no cached homepage — fetch it for "more news".
    if (!related.length && !latestCache[1]) {
      try {
        latestCache[1] = await api('/api/latest?page=1');
        related = latestCache[1].items.filter((i) => i.id !== a.id).slice(0, 4);
        const wrap = $('#relatedWrap');
        if (wrap && related.length) {
          wrap.innerHTML = `<div class="section-head"><h2>עוד חדשות</h2></div>
            <div class="grid">${related.map(cardHTML).join('')}</div>`;
          observeReveals();
        }
      } catch { /* related news is optional */ }
    }
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- search ---------- */
async function renderSearch(q) {
  setActiveNav('');
  app.innerHTML = `<div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}”</h1><p>מחפש בחדשות האחרונות…</p></div>` + skeletonHTML(4);
  try {
    const data = latestCache[1] || (latestCache[1] = await api('/api/latest?page=1'));
    const data2 = await api('/api/latest?page=2').catch(() => ({ items: [] }));
    const all = [...data.items, ...data2.items];
    const query=q.toLocaleLowerCase('he'); const titleHits=all.filter((i)=>(i.title||'').toLocaleLowerCase('he').includes(query)); const bodyHits=all.filter((i)=>!(i.title||'').toLocaleLowerCase('he').includes(query)&&((i.excerpt||'').toLocaleLowerCase('he').includes(query))); const hits=[...titleHits,...bodyHits];
    app.innerHTML = `
      <div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}” <span class="count">${hits.length} נמצאו</span></h1>
      <p>חיפוש ב־${all.length} הכתבות האחרונות.</p></div>
      ${hits.length ? `<div class="grid">${hits.map(cardHTML).join('')}</div>` : '<div class="state"><span class="big">' + IC.search + '</span><p>לא נמצאו כתבות עם המילים האלו בחדשות האחרונות.</p></div>'}`;
    observeReveals();
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- router ---------- */
function route() {
  const hash = location.hash || '#/';
  const [, path, param] = hash.match(/^#\/([^/]*)\/?(.*)$/) || [];
  document.getElementById('progress').style.width = '0%';
  if (path === 'article') return param ? renderArticle(param) : renderHome();
  if (path === 'category') return param ? renderCategory(param) : renderHome();
  if (path === 'feed') return renderFeed();
  if (path === 'search') {
    let q = param || '';
    try { q = decodeURIComponent(q); } catch { /* keep raw */ }
    return renderSearch(q);
  }
  return renderHome();
}

/* ---------- chrome: nav, theme, clock, scroll ---------- */
async function initChrome() {
  $('#hebrewDate').textContent = hebrewToday();
  try {
    const meta = await api('/api/meta');
    CATEGORIES = meta.categories;
    const main = CATEGORIES.slice(0, 5);
    nav.innerHTML = `<a href="#/">ראשי</a>` + main.map((c) => `<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('') + `<a href="#/feed">הפיד</a>`;
    strip.innerHTML = CATEGORIES.map((c) => `<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('');
    footerCats.innerHTML = CATEGORIES.map((c) => `<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('');
    setActiveNav(location.hash || '#/');
  } catch { /* nav stays empty; pages still work via API */ }

  // Theme
  const saved = localStorage.getItem('col-theme');
  if (saved) document.documentElement.setAttribute('data-theme', saved);
  $('#themeToggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? '' : 'dark';
    if (cur) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('col-theme', cur);
  });

  // Search
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#searchInput').value.trim();
    if (q) location.hash = `#/search/${encodeURIComponent(q)}`;
  });

  // Reading progress + back-to-top
  const toTop = $('#toTop');
  window.addEventListener('scroll', () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const p = max > 0 ? (h.scrollTop / max) * 100 : 0;
    $('#progress').style.width = p + '%';
    toTop.classList.toggle('show', h.scrollTop > 700);
  }, { passive: true });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  loadTicker();
}

window.addEventListener('hashchange', route);
initChrome();
route();
