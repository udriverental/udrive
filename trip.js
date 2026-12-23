// Trip form shared by index.html (pop-up) and car.html. Styles are in trip.css.
// book.html uses only the saved trip and the date words from here.
//  - a button for each pickup place the owner ticked in the app (follow-settings.js)
//  - Pickup / Return blocks with the date written in words
//  - one calendar for the whole site, RoadCal in trip-road.js; this file says which
//    days it set, how many they are, and tells the page ('trip' event)
//  - remembers the trip (airport, dates, times) so the next car opens with it
// The values live in inputs with the old ids (m-loc, m-pd, m-pt, m-rd, m-rt),
// so each page's own summary and WhatsApp code reads them as before.
// Listeners sit on the document because car.html rebuilds its form whenever
// the language changes.
(function () {
  const KEY = 'udriveTrip';
  const IDS = ['m-loc', 'm-pd', 'm-pt', 'm-rd', 'm-rt'];
  const STR = {
    en: { pd: 'Pickup', rd: 'Return', choose: 'Choose date', hintPd: 'Tap your pickup day',
          done: 'Done', timePd: 'Pickup time', timeRd: 'Return time',
          place: '📍 Pickup Location', choosePlace: 'Choose your pickup location',
          ask: 'When do you come?', askShort: 'Dates', pull: 'Pull the car to your return day', pullMe: 'Pull me to your last day',
          perDay: 'per day', days: n => `${n} day${n === 1 ? '' : 's'}`, forDays: n => `for ${n} day${n === 1 ? '' : 's'}`,
          send: 'Send on WhatsApp', asked: 'Asked ✓', notSent: 'Not sent yet?', openAgain: 'Open it again', close: 'Close' },
    sq: { pd: 'Marrja', rd: 'Kthimi', choose: 'Zgjidh datën', hintPd: 'Prekni ditën e marrjes',
          done: 'U krye', timePd: 'Ora e marrjes', timeRd: 'Ora e kthimit',
          place: '📍 Vendi i Marrjes', choosePlace: 'Zgjidhni vendin e marrjes',
          ask: 'Kur vini?', askShort: 'Datat', pull: 'Tërhiqeni makinën te dita e kthimit', pullMe: 'Më tërhiqni te dita e fundit',
          perDay: 'në ditë', days: n => `${n} ditë`, forDays: n => `për ${n} ditë`,
          send: 'Dërgo në WhatsApp', asked: 'E kërkuar ✓', notSent: 'Nuk e keni dërguar ende?', openAgain: 'Hapeni përsëri', close: 'Mbyll' },
    ar: { pd: 'الاستلام', rd: 'الارجاع', choose: 'اختر التاريخ', hintPd: 'اضغط على يوم الاستلام',
          done: 'تم', timePd: 'وقت الاستلام', timeRd: 'وقت الارجاع',
          place: '📍 مكان الاستلام', choosePlace: 'اختر مكان الاستلام',
          ask: 'متى توصل؟', askShort: 'التاريخ', pull: 'اسحب السيارة الى يوم الارجاع', pullMe: 'اسحبني لآخر يوم',
          perDay: 'في اليوم', days: n => AR_DAYS(n), forDays: n => `لمدة ${AR_DAYS(n)}`,
          send: 'ارسل على واتساب', asked: 'سألت عنها ✓', notSent: 'ما ارسلتها للحين؟', openAgain: 'افتحها مرة ثانية', close: 'اغلاق' },
  };
  const AR_DAYS = n => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${n} ايام` : `${n} يوم`);
  // Arabic: western digits and the ordinary calendar, whatever the phone's region.
  const LOCALE = { en: 'en-GB', ar: 'ar-u-nu-latn-ca-gregory' };
  // Albanian is written by hand: Chrome has no Albanian dates and shows English ones.
  const SQ_MONTHS = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
  const SQ_MONTHS_SHORT = ['jan', 'shk', 'mar', 'pri', 'maj', 'qer', 'korr', 'gush', 'sht', 'tet', 'nën', 'dhj'];
  const SQ_DAYS = ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'];
  const SQ_DAYS_NARROW = ['D', 'H', 'M', 'M', 'E', 'P', 'Sh'];
  // The pieces of a date the form shows, in the page's language.
  const words = {
    dayMonth: d => lang() === 'sq' ? `${d.getDate()} ${SQ_MONTHS_SHORT[d.getMonth()]}` : d.toLocaleDateString(LOCALE[lang()], { day: 'numeric', month: 'short' }),
    weekday: d => lang() === 'sq' ? SQ_DAYS[d.getDay()] : d.toLocaleDateString(LOCALE[lang()], { weekday: 'long' }),
    /* Over the days: "Mon", in Arabic and Albanian the letter as people know it. */
    weekdayHead: d => lang() === 'sq' ? SQ_DAYS_NARROW[d.getDay()] : d.toLocaleDateString(LOCALE[lang()], { weekday: lang() === 'ar' ? 'narrow' : 'short' }),
    weekdayShort: d => lang() === 'sq' ? SQ_DAYS[d.getDay()] : d.toLocaleDateString(LOCALE[lang()], { weekday: lang() === 'ar' ? 'long' : 'short' }),
    monthShort: d => lang() === 'sq' ? SQ_MONTHS_SHORT[d.getMonth()] : d.toLocaleDateString(LOCALE[lang()], { month: 'short' }),
    long: d => `${words.weekday(d)} ${d.getDate()} ${words.monthYear(d)}`,
    monthYear: d => lang() === 'sq' ? `${SQ_MONTHS[d.getMonth()].replace(/^./, c => c.toUpperCase())} ${d.getFullYear()}` : d.toLocaleDateString(LOCALE[lang()], { month: 'long', year: 'numeric' }),
  };
  // Date and time in a WhatsApp message, the same from all three pages.
  // short = without the year.
  function fmtDate(d, short) {
    if (lang() === 'sq') return `${d.getDate()} ${SQ_MONTHS[d.getMonth()]}${short ? '' : ' ' + d.getFullYear()}`;
    return d.toLocaleDateString(LOCALE[lang()], { day: '2-digit', month: 'short', ...(short ? {} : { year: 'numeric' }) });
  }
  function fmtTime(d) {
    if (lang() === 'sq') return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return d.toLocaleTimeString(LOCALE[lang()], { hour: '2-digit', minute: '2-digit' });
  }

  const el = id => document.getElementById(id);
  const lang = () => { const l = (document.documentElement.lang || 'en').slice(0, 2); return STR[l] ? l : 'en'; };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => iso(new Date());

  let leg = '';              // the box whose day is being chosen: 'pd', 'rd' or none
  let own = false;           // the visitor chose these days; until then they are only the week the form fills in
  let mine = '';             // the place tapped on this page: it stays, even if the owner takes it off meanwhile

  function save() {
    const t = {};
    IDS.forEach(id => { if (el(id)) t[id] = el(id).value; });
    if (own) t.own = 1;
    remember(t);
    document.dispatchEvent(new Event('trip'));
  }
  // The saved trip, for this form and for book.html, whose boxes have other ids:
  // { 'm-loc', 'm-pd', 'm-pt', 'm-rd', 'm-rt' }.
  // A place that is the only one was chosen for them, not by them: it isn't kept,
  // or it would still be ticked the day there are two.
  function remember(t) {
    if (window.Site && Site.places().length === 1) t = { ...t, 'm-loc': (saved() || {})['m-loc'] || '' };
    kept = t;
    try { localStorage.setItem(KEY, JSON.stringify(t)); } catch {}
  }
  // What was saved, or null. Dates that have passed, or a return that isn't
  // after the pickup, are left out; the airport stays.
  let kept = null;           // where nothing can be saved: for this page
  function saved() {
    let t = kept;
    try { t = JSON.parse(localStorage.getItem(KEY) || 'null') || kept; } catch {}
    if (!t || typeof t !== 'object') return null;
    const at = (d, h) => `${t[d]}T${t[h] || '00:00'}`;
    const ok = t['m-pd'] && t['m-rd'] && t['m-pd'] >= today() && at('m-rd', 'm-rt') > at('m-pd', 'm-pt');
    return ok ? t : { 'm-loc': t['m-loc'] || '' };
  }

  // The trip the visitor chose: { pd, rd, days }, or null. The prices of all cars follow it.
  function chosen() {
    const t = saved();
    return t && t.own && t['m-pd'] ? { pd: t['m-pd'], rd: t['m-rd'], days: days(t['m-pd'], t['m-pt'], t['m-rd'], t['m-rt']) } : null;
  }
  // How many days it would be, with the times in the form (or kept from before).
  function count(pd, rd) {
    const t = el('m-pt') ? values() : saved() || {};
    return days(pd, t['m-pt'] ?? '10:00', rd, t['m-rt'] ?? '10:00');
  }
  // The calendar set these days (rd empty: only the pickup so far). Everything else follows from the boxes.
  function choose(pd, rd) {
    own = true;
    if (el('m-pd')) { el('m-pd').value = pd; el('m-rd').value = rd; el('m-rd').dispatchEvent(new Event('change', { bubbles: true })); render(); }
    else save();
  }

  // A button for each pickup place. t = the page's words: its own for the two
  // airports, and "Airport" above the buttons as long as there is nothing else.
  // Drawn again when the language or the owner's list changes; what was chosen stays.
  function places(t) {
    const pick = el('m-loc-pick'), input = el('m-loc');
    if (!pick) return;
    const list = Site.places(mine), air = Site.airports(list), s = STR[lang()], drawn = JSON.stringify(list.map(p => [p.value, Site.placeName(p, t, lang())]));
    el('m-loc-label').textContent = air ? t.labelLoc : s.place;
    pick.nextElementSibling.textContent = air ? t.alertLoc : s.choosePlace;
    if (pick.dataset.drawn === drawn) return;         // the same buttons: a finger may be on one
    pick.dataset.drawn = drawn;
    const at = pick.contains(document.activeElement) ? document.activeElement.dataset.loc : null;
    pick.replaceChildren(...list.map(p => {
      const b = document.createElement('button');
      Object.assign(b, { type: 'button', className: 'loc-btn' });
      b.setAttribute('role', 'radio');
      b.dataset.loc = p.value;
      // A name in other letters than the page's keeps its own order, brackets and all.
      if (p.own) b.textContent = Site.placeName(p, t, lang());
      else { const name = document.createElement('bdi'); name.textContent = Site.placeName(p, t, lang()); b.append(name); }
      return b;
    }));
    pick.classList.toggle('many', list.length > 3);
    setLoc(input.value || (saved() || {})['m-loc']);
    if (at !== null) [...pick.children].find(b => b.dataset.loc === at)?.focus({ preventScroll: true });
  }

  // The place lives in a hidden input; the buttons show and set it. The only one
  // there is, is chosen already.
  function setLoc(value) {
    const input = el('m-loc');
    if (!input) return;
    const all = [...document.querySelectorAll('.loc-btn')], hit = all.find(b => b.dataset.loc === value) || (all.length === 1 ? all[0] : null);
    input.value = hit ? hit.dataset.loc : '';
    all.forEach(b => {
      const on = b.dataset.loc === input.value;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    if (input.value) el('m-loc-pick')?.classList.remove('f-missing');
  }

  // Build the Pickup / Return blocks inside #trip-dates.
  function mount() {
    const host = el('trip-dates');
    if (!host) return;
    const box = (d, t) => `
      <div class="trip-leg" data-leg="${d}">
        <span class="trip-leg-h"></span>
        <button type="button" class="trip-date" id="m-${d}-btn" data-leg="${d}" aria-expanded="false"></button>
        <input type="time" class="trip-time" id="m-${t}" value="10:00" />
        <input type="hidden" id="m-${d}" />
      </div>`;
    host.innerHTML = `
      <div class="trip-legs">${box('pd', 'pt')}<span class="trip-arrow" aria-hidden="true"></span>${box('rd', 'rt')}</div>`;
    leg = '';
    render();
  }

  // Redraw every text from the current values and language.
  function render() {
    if (!el('trip-dates') || !el('m-pd')) return;
    const s = STR[lang()];
    ['pd', 'rd'].forEach(d => {
      const legEl = document.querySelector(`.trip-leg[data-leg="${d}"]`);
      const btn = el(`m-${d}-btn`), v = el(`m-${d}`).value;
      legEl.querySelector('.trip-leg-h').textContent = s[d];
      legEl.classList.toggle('active', leg === d);
      if (v) {
        const date = fromIso(v);
        // Day and month large, weekday and year on a small line under it: short enough never to wrap.
        btn.innerHTML = `${words.dayMonth(date)}<small>${words.weekday(date)} ${date.getFullYear()}</small>`;
        legEl.classList.remove('f-missing');
      } else {
        btn.textContent = s.choose;
      }
      btn.classList.toggle('empty', !v);
      btn.setAttribute('aria-expanded', leg === d ? 'true' : 'false');
    });
    el('m-pt').setAttribute('aria-label', s.timePd);
    el('m-rt').setAttribute('aria-label', s.timeRd);
  }

  // Fill the form from the saved trip.
  function restore() {
    const t = saved();
    own = !!(t && t.own);
    if (t) {
      if (t['m-loc']) setLoc(t['m-loc']);
      ['m-pd', 'm-pt', 'm-rd', 'm-rt'].forEach(id => { if (el(id) && t[id]) el(id).value = t[id]; });
      /* A time they emptied stays empty: with 10:00 back in it, this form would count other days than the prices do. */
      if (t['m-pd']) ['m-pt', 'm-rt'].forEach(id => { if (el(id) && t[id] === '') el(id).value = ''; });
    }
    render();
  }
  // What stands in the form, and putting it back after the page was drawn again:
  // empty boxes too, and also where nothing can be saved.
  function values() {
    return el('m-pd') ? Object.fromEntries(IDS.map(id => [id, el(id).value])) : null;
  }
  function fill(t) {
    if (t['m-loc']) setLoc(t['m-loc']);
    IDS.slice(1).forEach(id => { el(id).value = t[id]; });
    render();
  }

  // True when the place and both dates are there; otherwise marks what's missing in red.
  function check() {
    const missing = [];
    if (!el('m-loc').value) missing.push(el('m-loc-pick'));
    ['pd', 'rd'].forEach(d => { if (!el(`m-${d}`).value) missing.push(document.querySelector(`.trip-leg[data-leg="${d}"]`)); });
    missing.forEach(m => m.classList.add('f-missing'));
    if (missing[0]) missing[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    return !missing.length;
  }

  /* Which box's day is being chosen; '' = none. The page shows the calendar (Trip.onLeg), here only the box lights up. */
  function setLeg(d) { leg = d; render(); }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('.loc-btn, .trip-date');
    if (!t) return;
    if (t.classList.contains('loc-btn')) { mine = t.dataset.loc; setLoc(mine); save(); return; }
    let want = t.dataset.leg;
    if (want === 'rd' && !el('m-pd').value) want = 'pd';         // no pickup yet: start there
    setLeg(leg === want ? '' : want);
    if (Trip.onLeg) Trip.onLeg(leg, t);
  });
  // The arrow keys go through the places, as in any "choose one" list. Here and
  // not further: on a car's page the same keys turn the photos.
  document.addEventListener('keydown', e => {
    const b = e.target.closest && e.target.closest('.loc-btn');
    if (!b || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const on = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight', back = on === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const step = e.key === 'ArrowDown' || e.key === on ? 1 : e.key === 'ArrowUp' || e.key === back ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const all = [...document.querySelectorAll('.loc-btn')], to = all[(all.indexOf(b) + step + all.length) % all.length];
    to.focus();
    to.click();
  });
  // Back from another page where the trip was changed, with this page kept by the browser as it was.
  window.addEventListener('pageshow', e => {
    if (!e.persisted || !el('m-pd')) return;
    restore();
    if (keepAhead()) return;
    el('m-rd').dispatchEvent(new Event('change', { bubbles: true }));   // the page's summary follows
  });
  document.addEventListener('change', e => { if (e.target && IDS.includes(e.target.id)) save(); });

  // Rental days: every started 24 hours counts as a day. Counted on the clock
  // times as written, so the night the clocks go back doesn't add a day.
  function days(pd, pt, rd, rt) {
    const ms = Date.parse(`${rd}T${rt || '00:00'}Z`) - Date.parse(`${pd}T${pt || '00:00'}Z`);
    return ms > 0 ? Math.ceil(ms / 86400000) : 0;
  }

  // A pickup that has passed (typed, or a page left open since yesterday) becomes
  // tomorrow, for as many days as it was. The app takes no request for days gone
  // by, so WhatsApp opened and nothing reached it. True = the boxes just changed.
  function ahead(pdId, rdId) {
    const p = el(pdId), r = el(rdId);
    if (!p || !r || !p.value || p.value >= today()) return false;
    const t = new Date(), later = n => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + n));
    const n = r.value ? Math.round((fromIso(r.value) - fromIso(p.value)) / 86400000) : 0;
    p.value = later(1);
    if (n >= 1 && n <= 90) r.value = later(1 + n);
    else if (r.value && r.value <= p.value) r.value = later(4);   // nonsense: the usual three days
    return true;
  }
  // The same for this form, with everything on the page that follows it.
  function keepAhead() {
    if (!ahead('m-pd', 'm-rd')) return false;
    render();
    el('m-rd').dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAhead(); });

  /* An airport's own page: that airport is ticked, here and on the cars opened from it. Another one tapped meanwhile stays. */
  if (window.PAGE && PAGE.place) {
    const place = Site.places().find(p => p.id === PAGE.place), was = document.referrer.startsWith(location.origin) && (saved() || {})['m-loc'];
    if (place && !was) remember({ ...(saved() || {}), 'm-loc': place.value });
  }

  window.Trip = { ahead, keepAhead, mount, places, render, restore, values, fill, check, setLoc, setLeg, choose, chosen, count, days, fmtDate, fmtTime, saved, remember, words, str: () => STR[lang()], onLeg: null };
  // index.html calls mount() once its pop-up is in the page, car.html after it draws its form. book.html has its own boxes.
})();
