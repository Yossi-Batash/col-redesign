// COL — חב״ד און ליין. SPA: hash routing, live data from /api/* (Cloudflare
// Pages Functions proxying col.org.il). Vanilla JS, no dependencies.

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nav = $('#mainNav');
const strip = $('#catStrip');
const footerCats = $('#footerCats');
const tickerTrack = $('#tickerTrack');

const esc = (s = '') =>
  s.replace(/קריית מלאכי/g, 'קרית מלאכי').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;');

/* ---------- inline SVG icons (currentColor, no emoji in the UI) ---------- */
const IC = {
  clock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/></svg>',
  pen: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>',
  link: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  whatsapp: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3 20l.9-4.7a8.5 8.5 0 1 1 16.6-3.6Z"/><path d="M8.2 8.1c.3-.6.6-.6 1-.6h.4c.2 0 .4.1.5.4l.8 1.8c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .7.5.9 1.3 1.6 2.2 2.1.3.2.5.2.7-.1l.8-.9c.2-.2.4-.3.7-.2l1.7.8c.3.1.4.3.4.5 0 .4-.2 1-.6 1.3-.5.5-1.2.7-2 .6-1.1-.2-2.5-.9-3.8-2.1-1.1-1-2-2.4-2.2-3.4-.2-.8 0-1.6.4-2.2Z"/></svg>',
  x: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.1L5.7 22H2.5l7.3-8.4L1.9 2h6.5l4.5 6.5L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.6L17.8 20Z"/></svg>',
  facebook: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.4 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.2V13H10v8h3.4z"/></svg>',
  mail: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  external: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>',
  alert: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4.5 12.5 10 18 19.5 6.5"/></svg>',
  sparkle: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1z"/></svg>',
};

let CATEGORIES = [];
let SECTIONS = [];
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
  let out=''; if(n>=1000){out+='ה׳';n%=1000;} if(n===15){out+='טו';n=0;}else if(n===16){out+='טז';n=0;}
  for(const [v,ch] of values)while(n>=v){out+=ch;n-=v;}
  return out.length===1?out+'׳':out.slice(0,-1)+'״'+out.slice(-1);
}
function hebrewDate(iso) {
 const source=iso?new Date(iso):new Date(); if(Number.isNaN(source.getTime()))return '';
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(source);
 const get=(t)=>p.find((x)=>x.type===t)?.value||'';
 const localNoon=new Date(`${get('year')}-${get('month')}-${get('day')}T12:00:00+02:00`);
 try {const parts=new Intl.DateTimeFormat('he-IL-u-ca-hebrew-nu-latn',{timeZone:'Asia/Jerusalem',weekday:'long',day:'numeric',month:'long',year:'numeric'}).formatToParts(localNoon);const val=(t)=>parts.find((x)=>x.type===t)?.value||'';return `${val('weekday')}, ${hebrewNumber(val('day'))} ב${val('month')} ${hebrewNumber(val('year'))}`;} catch {return new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem',weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(localNoon);}
}
function hebrewToday(){return hebrewDate(new Date());}
function relTime(iso){const d=new Date(iso);if(Number.isNaN(d.getTime()))return '';const mins=Math.max(0,Math.round((Date.now()-d)/60000));if(mins<1)return 'עכשיו';if(mins===1)return 'לפני דקה';if(mins<60)return `לפני ${mins} דקות`;const h=Math.floor(mins/60);if(h===1)return 'לפני שעה';if(h<24)return `לפני ${h} שעות`;const days=Math.floor(h/24);if(days===1)return 'אתמול';if(days<7)return `לפני ${days} ימים`;return hebrewDate(iso);}
function fmtDate(iso){return hebrewDate(iso);}
/* ---------- shared bits ---------- */
function toast(msg, icon) {
  const t = $('#toast');
  t.innerHTML = `${icon || ''}<span>${esc(msg)}</span>`;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

function clipText(value='',limit=170){const text=String(value).replace(/\s+/g,' ').trim();if(text.length<=limit)return text;const cut=text.slice(0,limit+1),boundary=cut.lastIndexOf(' ');return cut.slice(0,boundary>limit*.65?boundary:limit).trimEnd()+'...';}
function newsTimestamp(item){
  const published=Date.parse(item.datePublished||'');if(Number.isFinite(published))return published;
  const label=String(item.dateText||'');
  if(/עכשיו/.test(label))return Date.now();
  if(/לפני שעה/.test(label))return Date.now()-3600000;
  const match=label.match(/לפני\s+(\d+)\s+(דקות|שעות|ימים)/);
  if(match){const unit=match[2]==='דקות'?60000:match[2]==='שעות'?3600000:86400000;return Date.now()-Number(match[1])*unit;}
  if(/אתמול/.test(label))return Date.now()-86400000;
  return Number(item.id||0);
}
function cardHTML(it, i = 0) {
  const img = it.image ? '<img src="'+esc(it.image)+'" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<div class="shimmer" style="width:100%;height:100%"></div>';
  const tag = it.tag ? '<span class="tag-chip">'+esc(it.tag)+'</span>' : '';
  const when = it.datePublished ? relTime(it.datePublished) : (it.dateText || '');
  return '<article class="news-card reveal"><div class="thumb">'+img+tag+'</div><div class="body"><h3><a href="/article/'+it.id+'">'+esc(clipText(it.title,125))+'</a></h3>'+(it.excerpt?'<p class="excerpt">'+esc(clipText(it.excerpt))+'</p>':'')+'<div class="meta"><span>'+IC.clock+' '+esc(when)+'</span><span class="dot"></span><span>col.org.il</span></div></div></article>';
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
    const data=await api('/api/feed'),items=(data.items||[]).slice(0,24);
    if(!items.length){$('#ticker').style.display='none';return;}
    tickerTrack.innerHTML=items.map(it=>`<a href="#/article/${it.id}">${esc(it.title)}</a>`).join('');
  } catch { $('#ticker').style.display='none'; }
}

async function loadMazalTicker(){
 const ticker=$('#mazalTicker'),track=$('#mazalTickerTrack');if(!ticker||!track)return;
 ticker.hidden=false;
 try{
  const data=await api('/api/mazlat');
  const items=(data.items||[]).filter(x=>x.text&&x.text.length>24&&!x.text.includes('@media')&&!x.text.includes('ראשי רדיו')&&!x.text.includes('חדשות חב״ד בישראל')).slice(0,16);
  const unique=[...new Map(items.map(x=>[x.id||x.text,x])).values()];
  track.innerHTML=unique.map(x=>`<a href="#/mazal-tov">${esc(x.text)}</a>`).join('');
  ticker.hidden=!unique.length;
 }catch{ticker.hidden=true;}
}

/* ---------- home ---------- */
async function renderHome() {
  setActiveNav('#/'); const mazal=$('#mazalTicker'); if(mazal)mazal.hidden=false; loadMazalTicker(); app.innerHTML=skeletonHTML(8);
  try {
    if(!latestCache[1]){try{const saved=localStorage.getItem('col-home-cache');if(saved)latestCache[1]=JSON.parse(saved);}catch{}}
    let data=latestCache[1];
    if(!data){data=await api('/api/latest?page=1&fast=1');latestCache[1]=data;try{localStorage.setItem('col-home-cache',JSON.stringify(data));}catch{}}
    api('/api/latest?page=1').then(fresh=>{latestCache[1]=fresh;try{localStorage.setItem('col-home-cache',JSON.stringify(fresh));}catch{}}) .catch(()=>{});
    const items=(data.items||[]).filter((it)=>it&&it.id!=null).sort((a,b)=>newsTimestamp(b)-newsTimestamp(a));
    if(!items.length){app.innerHTML='<div class="state"><p>אין חדשות כרגע — נסו לרענן בעוד כמה דקות.</p></div>';return;}
    const hero=items[0];
    const feedData=await api('/api/feed').catch(()=>({items:[]}));
    const feedItems=(feedData.items||[]).filter(x=>x&&x.id!=null).slice(0,12);
    const feedCards=feedItems.map(cardHTML).join('');
    const categorySidebar=CATEGORIES.map(c=>`<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('');

    const categories=homeItems.map((c)=>`<a class="category-pill" href="#/${c.route}/${c.id}">${esc(c.name)} <span>←</span></a>`).join('');
    const sourceSidebar=(data.sidebar||[]).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join('');
    const storyItems=(data.shluchimStory||[]).slice().sort((a,b)=>Number(b.number||0)-Number(a.number||0));
    const storyWidget='<strong>הפרק הנוכחי — טומסק</strong>'+storyItems.slice(0,6).map(x=>'<a href="#/shluchim-story">'+esc(x.title)+'</a>').join('')+'<a href="#/shluchim-story">לכל הפרקים הקודמים ←</a>';
    const widgetLinks=(key)=>{const found=(data.sidebar||[]).filter(x=>x.label.startsWith(key+':'));return found.map(x=>'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.label.slice(key.length+1).trim())+'</a>').join('');};
    const mostViewed='<section class="sidebar-widget"><h3>הכי נצפים</h3>'+(widgetLinks('הכי נצפים')||'<a href="https://col.org.il">לכתבות הנצפות ב־COL ←</a>')+'</section>';
    const latestVideos='<section class="sidebar-widget"><h3>סרטונים אחרונים</h3>'+(widgetLinks('סרטונים')||'<a href="https://col.org.il">לסרטונים באתר COL ←</a>')+'</section>';
    const todayHistory='<section class="sidebar-widget"><h3>היום בהיסטוריה</h3>'+(widgetLinks('היום לפני')||'<a href="#/diary">יומן חב״ד ←</a>')+'</section>';
    const gridItems=items.slice(1); const slides=gridItems.slice(0,9);
    app.innerHTML=`
      <section class="home-hero" aria-label="הכתבה האחרונה">${hero.image?`<a class="home-hero-image" href="/article/${hero.id}"><img src="${esc(hero.image)}" alt="" fetchpriority="high"></a>`:''}<div class="home-hero-copy"><h1><a href="/article/${hero.id}">${esc(hero.title)}</a></h1>${hero.excerpt?`<p>${esc(clipText(hero.excerpt,220))}</p>`:''}</div></section>
      <section class="home-feed" aria-label="הפיד"><div class="section-head"><h2>הפיד</h2></div><div class="grid feed-grid">${feedCards||'<p class="source-note">אין כרגע פריטי חדשות מהירות.</p>'}</div></section>
      <section class="home-carousel" aria-label="כתבות נבחרות">
        <div class="carousel-toolbar"><div class="carousel-progress" id="carouselProgress">${slides.map((_,i)=>`<span class="carousel-progress-item"><i></i></span>`).join('')}</div>
          </div>
        <div class="carousel-viewport" id="carouselViewport"><div class="carousel-track" id="carouselTrack">${slides.map((it,i)=>`<a class="carousel-card" href="/article/${it.id}" data-slide="${i}">${it.image?`<img src="${esc(it.image)}" alt="" loading="eager" referrerpolicy="no-referrer">`:'<div class="carousel-placeholder"></div>'}<span class="carousel-shade"></span><span class="carousel-content">${it.tag?`<span class="hero-tag">${esc(it.tag)}</span>`:''}<strong>${esc(it.title)}</strong><small>${esc(it.datePublished?relTime(it.datePublished):(it.dateText||''))}</small></span></a>`).join('')}</div><div class="carousel-controls"><button type="button" class="carousel-arrow carousel-prev" id="carouselPrev" aria-label="הקודם">›</button><button type="button" class="carousel-arrow carousel-next" id="carouselNext" aria-label="הבא">‹</button></div></div>
        <div class="carousel-dots" id="carouselDots">${slides.map((_,i)=>`<button type="button" aria-label="כתבה ${i+1}" data-dot="${i}" class="${i===0?'active':''}"></button>`).join('')}</div>
      </section>
      <div class="section-head"><h2>כל החדשות</h2></div>
      <div class="grid" id="homeGrid">${gridItems.map((it,i)=>cardHTML(it,i)).join('')}</div>
      <div class="load-more-wrap"><button class="btn" id="loadMore">טען עוד</button></div>
    `;
    const homeContent=app.innerHTML;
    app.innerHTML=`<div class="home-layout"><div class="home-main">${homeContent}</div><aside class="home-sidebar" aria-label="מדורים ותוכן נוסף"><section class="sidebar-widget"><h2>13 המדורים</h2>${categorySidebar}</section><section class="sidebar-widget story-widget"><h3>שלוחים סטורי</h3>${storyWidget}</section><section class="sidebar-widget"><h3>מזל טוב</h3><a href="#/mazal-tov">לכל השמחות ←</a></section><section class="sidebar-widget"><h3>זמני היום</h3><a href="#/zmanim">זמני היום לפי עיר ←</a></section><section class="sidebar-widget"><h3>לוח אירועים</h3><a href="#/diary">אירועים וחתונות קרובות ←</a></section><section class="sidebar-widget"><h3>יומן חב״ד</h3><a href="#/diary">לוח ימי חב״ד וזכרונות ←</a></section>${mostViewed}${latestVideos}${todayHistory}</aside></div>`;
    const viewport=$('#carouselViewport'),track=$('#carouselTrack'),dots=[...document.querySelectorAll('[data-dot]')];let active=0,paused=false,timer=null;
    const visible=()=>window.matchMedia('(max-width:560px)').matches?1:(window.matchMedia('(max-width:900px)').matches?2:3);
    const sync=()=>{const count=visible(),max=Math.max(0,slides.length-count);active=Math.min(active,max);const width=track.firstElementChild?.getBoundingClientRect().width||0;track.style.transform=`translateX(${active*width}px)`;dots.forEach((d,i)=>{d.hidden=false;d.classList.toggle('active',i===active);});document.querySelectorAll('.carousel-progress-item').forEach((p,i)=>{p.hidden=false;p.classList.toggle('active',i===active);});};
    const move=(delta)=>{const max=Math.max(0,slides.length-visible());active=active+delta;if(active>max)active=0;if(active<0)active=max;sync();};
    $('#carouselPrev').addEventListener('click',()=>move(-1));$('#carouselNext').addEventListener('click',()=>move(1));dots.forEach((d)=>d.addEventListener('click',()=>{active=Number(d.dataset.dot);sync();}));
    const stop=()=>{paused=true;clearInterval(timer);};const start=()=>{paused=false;clearInterval(timer);timer=setInterval(()=>{if(!paused)move(1);},9000);};
    viewport.addEventListener('mouseenter',stop);viewport.addEventListener('mouseleave',start);viewport.addEventListener('focusin',stop);viewport.addEventListener('focusout',start);viewport.addEventListener('touchstart',stop,{passive:true});viewport.addEventListener('touchend',start,{passive:true});window.addEventListener('resize',sync,{passive:true});sync();start();
    const known=new Set(items.map((it)=>String(it.id)));let page=1;
    $('#loadMore').addEventListener('click',async(e)=>{const btn=e.currentTarget;btn.disabled=true;btn.textContent='טוען…';try{const nextPage=page+1;const next=latestCache[nextPage]||(latestCache[nextPage]=await api(`/api/latest?page=${nextPage}`));page=nextPage;const unique=(next.items||[]).filter((it)=>it&&it.id!=null&&!known.has(String(it.id)));unique.forEach((it)=>known.add(String(it.id)));if(unique.length){$('#homeGrid').insertAdjacentHTML('beforeend',unique.map(cardHTML).join(''));observeReveals();}if(!unique.length||!next.items?.length)btn.remove();}catch(err){toast('לא הצלחנו לטעון עוד: '+err.message);}if(btn.isConnected){btn.disabled=false;btn.textContent='טען עוד';}});
    observeReveals();
  }catch(err){app.innerHTML=errorHTML(err.message);}
}

/* ---------- feed page ---------- */
async function renderFeed() {
  setActiveNav('#/feed');
  app.innerHTML = `<div class="page-head"><h1>הפיד</h1><p>חדשות מהירות עם תמונות.</p></div>` + skeletonHTML(8);
  try {
    const data = await api('/api/feed');
    app.innerHTML = `
      <div class="page-head"><h1>הפיד <span class="count">${data.count} פריטים</span></h1>
      <p>חדשות מהירות עם תמונות.</p></div>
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
    const data=await api(`/api/category?id=${id}&fast=1`);
    app.innerHTML = `
      <div class="page-head"><h1>${esc(data.name)} <span class="count">${data.count} כתבות</span></h1>
      <p>מתוך col.org.il — <a href="${esc(data.source)}" target="_blank" rel="noopener" style="color:var(--red);font-weight:700">col.org.il ←</a></p></div>
      <div class="grid category-grid" id="catGrid">${data.items.map(cardHTML).join('')}</div>
      ${data.items.length >= 12 ? `<div class="load-more-wrap"><button class="btn" id="catMore">טען עוד</button></div>` : (!data.items.length ? '<div class="state">אין כתבות במדור זה כרגע.</div>' : '')}`;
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
          const count=$('.page-head .count'); if(count)count.textContent=known.size+' כתבות';
          observeReveals();
          if (!unique.length || !next.items.length) btn.remove();
        } catch (err) { toast('לא הצלחנו לטעון עוד: ' + err.message); }
        if(btn.isConnected){btn.disabled = false; btn.textContent = 'טען עוד';}
      });
    }
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

async function renderSection(id) {
  const section=SECTIONS.find(x=>x.id===Number(id)),name=section?section.name:'מדור';
  setActiveNav(`#/section/${id}`);
  app.innerHTML=`<div class="page-head"><h1>${esc(name)}</h1><p>טוען כתבות…</p></div>`+skeletonHTML(8);
  try{
    const data=await api(`/api/section?id=${id}&page=1`);
    app.innerHTML=`<div class="page-head"><h1>${esc(data.name)} <span class="count">${data.count} כתבות</span></h1><p>מתוך col.org.il — <a href="${esc(data.source)}" target="_blank" rel="noopener">col.org.il ←</a></p></div><div class="grid category-grid" id="sectionGrid">${data.items.map(cardHTML).join('')}</div>${data.hasMore?'<div class="load-more-wrap"><button class="btn" id="sectionMore">טען עוד</button></div>':''}`;
    observeReveals();const more=$('#sectionMore');if(more){let page=1;const known=new Set(data.items.map(x=>String(x.id)));more.addEventListener('click',async e=>{const btn=e.currentTarget;btn.disabled=true;btn.textContent='טוען…';try{const next=await api(`/api/section?id=${id}&page=${page+1}`);page++;const unique=(next.items||[]).filter(x=>!known.has(String(x.id)));unique.forEach(x=>known.add(String(x.id)));if(unique.length)$('#sectionGrid').insertAdjacentHTML('beforeend',unique.map(cardHTML).join(''));if(!unique.length||!next.hasMore)btn.remove();}catch(err){toast(err.message);}if(btn.isConnected){btn.disabled=false;btn.textContent='טען עוד';}});}
  }catch(err){app.innerHTML=errorHTML(err.message);}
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
      ${a.image ? `<figure class="article-hero"><img src="${esc(a.image)}" alt="${esc(a.title)}" referrerpolicy="no-referrer"><figcaption>${a.caption?esc(a.caption)+' · ':''}התוכן והתמונה: col.org.il</figcaption></figure>` : ''}
      <header class="article-head">
        ${a.tag ? `<span class="tag-chip">מדור: ${esc(a.tag)}</span>` : ''}<h1>${esc(a.title)}</h1>
        <div class="article-meta">${a.author?`<span>מאת: ${esc(a.author)}</span>`:'' }${a.datePublished ? `<span>${IC.clock} ${fmtDate(a.datePublished)}</span>` : ''}</div>
      </header>
      ${a.excerpt ? `<p class="lead">${esc(a.excerpt)}</p>` : ''}
      ${a.video ? `<div class="video-wrap"><iframe src="${esc(a.video)}" title="וידאו" allowfullscreen loading="lazy"></iframe></div>` : ''}
      <div class="article-body">${a.bodyHtml || ''}</div>
      <div class="article-actions">
        <span class="lbl">שיתוף:</span>
        <button class="share-btn icon-only" id="copyLink" aria-label="העתקת קישור" title="העתקת קישור">${IC.link}</button>
        <a class="share-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(a.title + ' — ' + a.url)}" aria-label="שיתוף בוואטסאפ" title="וואטסאפ">${IC.whatsapp}</a>
        <a class="share-btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(a.title)}&url=${encodeURIComponent(a.url)}" aria-label="שיתוף ב־X" title="X">${IC.x}</a>
        <a class="share-btn" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(a.url)}" aria-label="שיתוף בפייסבוק" title="פייסבוק">${IC.facebook}</a>
        <a class="share-btn" href="mailto:?subject=${encodeURIComponent(a.title)}&body=${encodeURIComponent(a.url)}" aria-label="שליחה בדוא״ל" title="דוא״ל">${IC.mail}</a>
        
      </div>
      <p class="article-source-link"><a class="btn ghost orig-link" target="_blank" rel="noopener" href="${esc(a.url)}">לכתבה ב־col.org.il ←</a></p>
      <a class="btn ghost" href="#/">→ חזרה לכל החדשות</a>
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
  app.innerHTML = `<div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}”</h1><p>מחפש בכל ארכיון החדשות…</p></div>` + skeletonHTML(4);
  try {
    let page=1;const seen=new Set();
    const data=await api(`/api/search/news?q=${encodeURIComponent(q)}&page=1`),items=data.items||[];
    app.innerHTML=`<div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}” <span class="count">${data.total||items.length} נמצאו</span></h1><p>תוצאות מכל ארכיון COL, לפי תאריך.</p></div><div class="grid" id="searchGrid">${items.map(cardHTML).join('')}</div>${data.hasMore?'<div class="load-more-wrap"><button class="btn" id="searchMore">טען עוד</button></div>':''}`;
    items.forEach(x=>seen.add(String(x.id)));observeReveals();
    const more=$('#searchMore');if(more)more.addEventListener('click',async(e)=>{const btn=e.currentTarget;btn.disabled=true;btn.textContent='טוען…';try{const next=await api(`/api/search/news?q=${encodeURIComponent(q)}&page=${page+1}`);page+=1;const unique=(next.items||[]).filter(x=>!seen.has(String(x.id)));unique.forEach(x=>seen.add(String(x.id)));if(unique.length)$('#searchGrid').insertAdjacentHTML('beforeend',unique.map(cardHTML).join(''));observeReveals();if(!next.hasMore||!unique.length)btn.remove();}catch(err){toast(err.message);}if(btn.isConnected){btn.disabled=false;btn.textContent='טען עוד';}});
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- router ---------- */

/* ---------- original COL widgets ---------- */
const ZMAN_CITIES = [
{name:'ירושלים',lat:31.778,lon:35.235,tz:'Asia/Jerusalem'},{name:'כפר חב״ד',lat:31.989,lon:34.851,tz:'Asia/Jerusalem'},{name:'קרית מלאכי',lat:31.729,lon:34.745,tz:'Asia/Jerusalem'},
{name:'צפת',lat:32.964,lon:35.496,tz:'Asia/Jerusalem'},{name:'חיפה',lat:32.794,lon:34.989,tz:'Asia/Jerusalem'},{name:'באר שבע',lat:31.252,lon:34.791,tz:'Asia/Jerusalem'},
{name:'תל אביב',lat:32.085,lon:34.782,tz:'Asia/Jerusalem'},{name:'ברוקלין',lat:40.678,lon:-73.944,tz:'America/New_York'},{name:'מיאמי',lat:25.762,lon:-80.192,tz:'America/New_York'},
{name:'פריז',lat:48.857,lon:2.352,tz:'Europe/Paris'},{name:'מוסקבה',lat:55.756,lon:37.617,tz:'Europe/Moscow'},{name:'לוס אנג׳לס',lat:34.052,lon:-118.244,tz:'America/Los_Angeles'},
{name:'מלבורן',lat:-37.814,lon:144.963,tz:'Australia/Melbourne'},{name:'מילאנו',lat:45.464,lon:9.19,tz:'Europe/Rome'},{name:'בואנוס איירס',lat:-34.604,lon:-58.382,tz:'America/Argentina/Buenos_Aires'},
{name:'קייב',lat:50.45,lon:30.523,tz:'Europe/Kyiv'},{name:'יוהנסבורג',lat:-26.204,lon:28.047,tz:'Africa/Johannesburg'},{name:'לונדון',lat:51.507,lon:-0.128,tz:'Europe/London'},
{name:'מונטריאול',lat:45.502,lon:-73.567,tz:'America/Toronto'},{name:'אנטוורפן',lat:51.219,lon:4.402,tz:'Europe/Brussels'}
];
const ZMAN_ROWS = [['עלות השחר','Alos16Point1Degrees'],['טלית ותפילין','Misheyakir11Point5Degrees'],['הנץ החמה','Sunrise'],['סוף זמן קריאת שמע (מג״א)','SofZmanShmaMGA72Minutes'],['סוף זמן קריאת שמע (גר״א)','SofZmanShmaGRA'],['סוף זמן תפילה (מג״א)','SofZmanTfilaMGA72Minutes'],['סוף זמן תפילה (גר״א)','SofZmanTfilaGRA'],['חצות היום','Chatzos'],['מנחה גדולה','MinchaGedola'],['מנחה קטנה','MinchaKetana'],['פלג המנחה','PlagHamincha'],['שקיעת החמה','Sunset'],['צאת הכוכבים','TzaisGeonim8Point5Degrees']];
function cityByName(name){return ZMAN_CITIES.find(c=>c.name===name)||ZMAN_CITIES[0];}
function dateInZone(zone,offset){const p=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const g=k=>p.find(x=>x.type===k)?.value;const d=new Date(g('year')+'-'+g('month')+'-'+g('day')+'T12:00:00');d.setDate(d.getDate()+offset);return d;}
function zmanTime(value,zone){if(!value||value==='N/A')return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('he-IL',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);}
async function renderZmanim(){
 setActiveNav('#/zmanim');window.scrollTo({top:0});
 app.innerHTML='<section class="page-head"><h1>זמני היום</h1><p>חישוב מקומי בדפדפן לפי מיקום ותאריך.</p></section><section class="zmanim-panel"><div class="zmanim-controls"><label>מיקום<select id="zmanCity">'+ZMAN_CITIES.map(c=>'<option value="'+esc(c.name)+'">'+esc(c.name)+'</option>').join('')+'</select></label><button class="btn ghost" id="useLocation">לפי המיקום שלי</button></div><div class="zmanim-tabs"><button class="active" data-day="0">היום</button><button data-day="1">מחר</button></div><div id="zmanimDate" class="zmanim-date"></div><div id="zmanimResult" class="zmanim-grid"></div><p class="zmanim-disclaimer">הזמנים מחושבים באמצעות KosherZmanim בדפדפן בלבד. יש לוודא זמני שבת וחג מול לוח מוסמך.</p></section>';
 let city=ZMAN_CITIES[0],offset=0;
 const calculate=()=>{
  const result=$('#zmanimResult'),date=dateInZone(city.tz,offset);
  $('#zmanimDate').textContent=new Intl.DateTimeFormat('he-IL-u-ca-hebrew',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:city.tz}).format(date)+' · '+city.name;
  if(!window.KosherZmanim?.getZmanimJson){result.innerHTML='<div class="state">ספריית חישוב הזמנים לא נטענה. בדקו חיבור לאינטרנט ונסו לרענן.</div>';return;}
  try{
   const data=window.KosherZmanim.getZmanimJson({date,timeZoneId:city.tz,locationName:city.name,latitude:city.lat,longitude:city.lon,elevation:0,complexZmanim:true});
   const times=data.Zmanim||data.BasicZmanim||{};
   result.innerHTML=ZMAN_ROWS.map(r=>'<div class="zman-card"><span>'+r[0]+'</span><strong>'+zmanTime(times[r[1]],city.tz)+'</strong></div>').join('');
    const sunrise=new Date(times.Sunrise),sunset=new Date(times.Sunset);if(!Number.isNaN(sunrise.getTime())&&!Number.isNaN(sunset.getTime())){const shaah=Math.round((sunset-sunrise)/12/60000);result.insertAdjacentHTML('beforeend','<div class="zman-card"><span>שעה זמנית</span><strong>'+shaah+' דקות</strong></div>');}
   const day=new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:city.tz}).format(date);
   if(day==='Friday')result.insertAdjacentHTML('beforeend','<div class="shabbat-times"><strong>זמני שבת</strong><span>הדלקת נרות: '+zmanTime(times.CandleLighting,city.tz)+'</span><span>כניסת שבת: '+zmanTime(times.Sunset,city.tz)+'</span></div>');else if(day==='Saturday')result.insertAdjacentHTML('beforeend','<div class="shabbat-times"><strong>צאת השבת</strong><span>הבדלה: '+zmanTime(times.TzaisGeonim8Point5Degrees||times.Tzais,city.tz)+'</span><span>רבינו תם: '+zmanTime(times.Tzais72Minutes||times.Tzais72||times.Tzais,city.tz)+'</span></div>');
  }catch(err){console.error('KosherZmanim failed:',err);result.innerHTML='<div class="state">לא הצלחנו לחשב את הזמנים למיקום הזה.</div>';}
 };
 $('#zmanCity').addEventListener('change',e=>{city=cityByName(e.target.value);calculate();});
 document.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>{offset=Number(b.dataset.day);document.querySelectorAll('[data-day]').forEach(x=>x.classList.toggle('active',x===b));calculate();}));
 $('#useLocation').addEventListener('click',()=>{const btn=$('#useLocation');if(!navigator.geolocation){toast('הדפדפן אינו תומך בזיהוי מיקום');return;}btn.disabled=true;btn.textContent='מאתר…';navigator.geolocation.getCurrentPosition(pos=>{city={name:'המיקום שלי',lat:pos.coords.latitude,lon:pos.coords.longitude,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Jerusalem'};calculate();btn.disabled=false;btn.textContent='לפי המיקום שלי';},()=>{toast('לא ניתן לקבל מיקום. אפשר לבחור עיר מהרשימה.');btn.disabled=false;btn.textContent='לפי המיקום שלי';},{timeout:10000,maximumAge:300000});});
 calculate();
}
async function renderMazalTov(){
 setActiveNav('#/mazal-tov');app.innerHTML='<div class="state">טוען שמחות…</div>';
 try{
  const data=await api('/api/mazlat'),items=(data.items||[]).filter(x=>x.text&&x.text.length>24&&!x.text.includes('@media')&&!x.text.includes('ראשי רדיו')),cities=[...new Set(items.map(x=>x.city).filter(Boolean))].sort();
  app.innerHTML='<section class="page-head"><h1>מזל טוב <span class="count" id="mazalCount">'+items.length+' ברכות</span></h1><p>שמחות אנ״ש ועדכונים מהקהילות.</p></section><div class="widget-toolbar"><label>סינון לפי עיר<select id="mazalCity"><option value="">כל הערים</option>'+cities.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><div class="widget-tabs"><button class="active" data-type="all">הכל</button><button data-type="shidduch">בקשרי שידוכין</button><button data-type="born">נולדו</button></div></div><div class="mazal-grid" id="mazalGrid"></div><div class="load-more-wrap"><button class="btn" id="mazalMore" hidden>טען עוד</button></div><div class="state" id="mazalEmpty" hidden>לא נמצאו שמחות בסינון שבחרתם.</div><p class="source-note">המידע מוצג עם קישור למקור באתר COL.</p>';
  let type='all',limit=20;const draw=()=>{const city=$('#mazalCity').value,visible=items.filter(x=>(type==='all'||x.type===type)&&(!city||x.city===city));$('#mazalGrid').innerHTML=visible.slice(0,limit).map(x=>'<article class="mazal-card">'+(x.image?'<img src="'+esc(x.image)+'" alt="" loading="lazy">':'')+'<div>'+(x.city?'<span class="mazal-city">'+esc(x.city)+'</span>':'')+'<p>'+esc(x.text)+'</p>'+('<small>תאריך: '+esc(x.dateText||'לא צוין במקור')+'</small>')+'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">למקור ב-COL ←</a></div></article>').join('');$('#mazalEmpty').hidden=visible.length>0;$('#mazalCount').textContent=visible.length+' ברכות';$('#mazalMore').hidden=visible.length<=limit;};
  $('#mazalCity').addEventListener('change',()=>{limit=20;draw();});document.querySelectorAll('[data-type]').forEach(b=>b.addEventListener('click',()=>{type=b.dataset.type;limit=20;document.querySelectorAll('[data-type]').forEach(x=>x.classList.toggle('active',x===b));draw();}));$('#mazalMore').addEventListener('click',()=>{limit+=20;draw();});draw();
 }catch(err){app.innerHTML=errorHTML(err.message);}
}
async function renderShluchimStory(){
  setActiveNav('#/shluchim-story');app.innerHTML='<div class="state">טוען שלוחים סטורי…</div>';
  try{
   const data=await api('/api/latest?page=1&fast=1'),items=data.shluchimStory||[],groups=new Map();
   items.forEach(x=>{if(!groups.has(x.city))groups.set(x.city,[]);groups.get(x.city).push(x);});
   app.innerHTML='<section class="page-head"><h1>שלוחים סטורי</h1><p>פרקי הסדרה לפי ערי השליחות.</p></section>'+(groups.size?[...groups].map(([city,list])=>'<section class="story-group"><div class="section-head"><h2>'+esc(city)+'</h2></div><div class="story-episodes">'+list.map(x=>'<article class="story-episode"><strong>'+esc(x.title)+'</strong><span>פרק '+x.number+'</span></article>').join('')+'</div></section>').join(''):'<div class="state">לא נמצאו פרקי שלוחים סטורי בדף המקור.</div>');
   observeReveals();
  }catch(err){app.innerHTML=errorHTML(err.message);}
}
async function renderDiary(){
 setActiveNav('#/diary');app.innerHTML='<div class="state">טוען יומן חב״ד…</div>';
 try{
  const data=await api('/api/events'),sections=data.sections||[];
   if(!sections.some(x=>x.key==='chabad'))sections.push({key:'chabad',title:'ימי חב״ד',text:'לא נמצאו ימי חב״ד מיוחדים לתאריך זה.'});
  const ribbon=(data.dateRibbon||[]).map((x,i)=>{const label=String(x.label||'').replace(/\s+/g,' ').trim();return '<a class="'+(x.today||/היום/.test(label)||i===0?'today':'')+'" href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(label)+'</a>';}).join('');
  const weddings=data.weddings||[];
  app.innerHTML='<section class="page-head"><h1>'+esc(data.title||'יומן חב״ד')+'</h1><p>'+esc(data.day||'לוח היום ומועדי חב״ד.')+'</p></section><div class="diary-date-ribbon"><strong class="today">היום</strong>'+ribbon+'</div><div class="diary-layout"><aside class="diary-sidebar"><h3>יומן חב״ד</h3><div class="diary-ribbon">'+ribbon+'</div><h3>אירועים קרובים</h3>'+(weddings.map(w=>'<div class="wedding-mini">'+esc(w.title)+'</div>').join('')||'<p>אין אירועים נוספים להצגה.</p>')+'</aside><div class="diary-main"><div class="diary-tabs"><button class="active" data-diary="all">הכל</button><button data-diary="daf">דף גמרא יומי</button><button data-diary="customs">לוח מנהגים</button><button data-diary="chabad">ימי חב״ד</button><button data-diary="memorial">זכרון להולכים</button></div><div id="diarySections">'+(sections.map(x=>'<section class="diary-section" data-section="'+esc(x.key)+'"><h2>'+esc(x.title)+'</h2><div>'+esc(x.text).replace(/\n/g,'<br>')+'</div></section>').join('')||'<p>לא נמצאו פרטי יומן.</p>')+'</div><section class="weddings" data-section="events"><h2>לוח אירועים ושמחות</h2>'+(weddings.map(w=>'<article class="wedding-card"><p>'+esc(w.couple||w.title)+'</p>'+(w.date?'<strong>'+esc(w.date)+'</strong>':'')+(w.hall?'<p>אולם: '+esc(w.hall)+'</p>':'')+(w.city?'<p>עיר: '+esc(w.city)+'</p>':'')+ '<div><a href="https://wa.me/?text='+encodeURIComponent(w.couple||w.title)+'" target="_blank" rel="noopener">שיתוף בוואטסאפ</a></div></article>').join('')||'<p>אין כרגע חתונות קרובות שמופיעות ביומן.</p>')+'</section></div></div>';
  document.querySelectorAll('[data-diary]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.diary;document.querySelectorAll('[data-diary]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-section]').forEach(x=>{x.hidden=key!=='all'&&x.dataset.section!==key;});}));
 }catch(err){app.innerHTML=errorHTML(err.message);}
}

function route() {
  const direct=location.pathname.match(/^\/(?:article|news)\/(\d+)\/?$/);
  const isHome=!direct&&(!location.hash||location.hash==='#/');const mazalTicker=$('#mazalTicker');if(mazalTicker)mazalTicker.hidden=!isHome;
  if(direct){return renderArticle(direct[1]);}
  const hash = location.hash || '#/';
  const [, path, param] = hash.match(/^#\/([^/]*)\/?(.*)$/) || [];
  document.getElementById('progress').style.width = '0%';
  if (path === 'article') return param ? renderArticle(param) : renderHome();
  if (path === 'category') return param ? renderCategory(param) : renderHome();
   if (path === 'section') return param ? renderSection(param) : renderHome();
  if (path === 'feed') return renderFeed();
  if (path === 'zmanim') return renderZmanim();
  if (path === 'mazal-tov') return renderMazalTov();
  if (path === 'shluchim-story') return renderShluchimStory();
  if (path === 'diary') return renderDiary();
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
    SECTIONS = meta.sections || [];
    nav.innerHTML = '<a href="#/">ראשי</a><a href="https://col.org.il/archive" target="_blank" rel="noopener">ארכיון</a><a href="#/mazal-tov">מזל טוב</a><a href="https://col.org.il/podcast" target="_blank" rel="noopener">פודקאסט</a><a href="#/feed">COL פיד</a><a href="#/diary">יומן חב״ד</a><a href="https://col.org.il/contact" target="_blank" rel="noopener">צור קשר</a><a href="#search" id="navSearch">חיפוש</a>';
    strip.innerHTML = '';
    footerCats.innerHTML = '<a href="#/feed">COL פיד</a><a href="#/diary">יומן חב״ד</a><a href="#/zmanim">זמני היום</a><a href="#/mazal-tov">מזל טוב</a>';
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

  $('#navSearch')?.addEventListener('click',(e)=>{e.preventDefault();$('#searchInput')?.focus();});
}

window.addEventListener('hashchange', route);
initChrome().then(route);
