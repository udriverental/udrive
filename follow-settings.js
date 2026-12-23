// ─────────────────────────────────────────────────────────────
//  WHAT THE OWNER SETS IN THE APP (Settings → Website), on every page:
//  the WhatsApp number, the line under the logo, the pickup places, the
//  languages and which one opens first, and the six "Good to know" boxes.
//
//  site-settings.js, loaded just before this, has them as they were when
//  build-share-pages.mjs last ran, so a page opens right without waiting. The
//  app's list then brings the newest along with the cars (app-cars.js): what
//  differs is put on the page at once (follow), and Site.changed, written by
//  each page, redraws its own part.
//
//  All of it was typed by a person: it goes through clean() and is only ever
//  shown as text. The name, logo, colour and other wording in the app's list
//  belong to the template other companies use. This site keeps its own.
//  build-share-pages.mjs runs clean() and file() too, so the rules stand once.
// ─────────────────────────────────────────────────────────────
(function (root) {
  'use strict';
  /* The number when the app sends none, or one that can't be right: without a
     number no client reaches us. The pages carry it too, for the day this file
     does not load. */
  const WA = '355693999646';
  const LANGS = ['en', 'sq', 'ar'];
  /* The two airports keep this site's own words on the button (`own`, in each
     page's T) and in a booking (`says`). `app` is what the app calls them. */
  const AIRPORTS = [
    { id: 'tia', app: 'Tirana Airport', says: 'Tirana International Airport (TIA)', own: 'airportTia' },
    { id: 'prn', app: 'Prishtina Airport', says: 'Pristina Airport (PRN)', own: 'airportPrn' },
  ];
  /* The boxes and their titles, word for word those of the app's website
     template (fleeta repo: site-template/site-core.js). */
  const GOOD_TO_KNOW = { en: 'Good to know', sq: 'Mirë ta dini', ar: 'معلومات تهمك' };
  const CONDS = {
    condDeposit:  { en: 'Deposit', sq: 'Depozita', ar: 'الوديعة' },
    condIncluded: { en: 'What is included', sq: 'Çfarë përfshihet', ar: 'السعر يشمل' },
    condAge:      { en: 'Age and licence', sq: 'Mosha dhe patenta', ar: 'العمر والرخصة' },
    condPay:      { en: 'How to pay', sq: 'Si paguhet', ar: 'طريقة الدفع' },
    condMileage:  { en: 'Mileage and fuel', sq: 'Kilometrat dhe karburanti', ar: 'الكيلومترات والوقود' },
    condCancel:   { en: 'Cancelling', sq: 'Anulimi', ar: 'الإلغاء' },
  };

  // ── The rules ──
  /* Cut to length by whole characters. Half of one would stop the booking message from being made. */
  const cut = (s, max) => [...s.replace(/[\ud800-\udfff]/gu, '').trim()].slice(0, max).join('').trim();
  const line = (v, max) => (typeof v === 'string' ? cut(v.replace(/[\u0000-\u001f\u007f]+/g, ' '), max) : '');
  /* A condition keeps its line breaks. The app's server sends the signs < > " in
     it as &lt; &gt; &quot;: back to what was typed, since here it is only text. */
  const SIGNS = { lt: '<', gt: '>', quot: '"' };
  const text = (v, max) => (typeof v === 'string'
    ? cut(v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/&(lt|gt|quot);/g, (_, k) => SIGNS[k]), max) : '');

  const airport = l => AIRPORTS.find(a => a.id === l.id);
  const says = l => (airport(l) || {}).says || l.name;
  function cleanPlaces(list) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach((l, i) => {
      const name = line(l && l.name, 60);
      if (!name) return;
      /* An airport taken off and put back in the app returns as a plain place: known by its name. */
      const air = AIRPORTS.find(a => a.id === l.id || a.app.toLowerCase() === name.toLowerCase());
      let label = line(l.label, 60) || name;
      if (l.label && typeof l.label === 'object') {
        label = {};
        LANGS.forEach(k => { const w = line(l.label[k], 60); if (w) label[k] = w; });
        if (!Object.keys(label).length) label = name;
      }
      const place = { id: air ? air.id : line(l.id, 60).replace(/[^\w-]/g, '') || 'l' + (i + 1), name, label };
      if (!out.some(p => says(p) === says(place))) out.push(place);
    });
    return out.length <= 12 ? out : [];
  }
  /* Settings as the app's list or site-settings.js has them, made safe to use.
     null when there is nothing in them we can use: then they are no settings at
     all. `was` = the ones until now, for the number. */
  function clean(s, was) {
    if (!s || typeof s !== 'object') return null;
    /* A country code never starts with 0, and WhatsApp opens nothing for a number that does. */
    const wa = /^[1-9]\d{7,14}$/.test(s.wa) ? String(s.wa) : '';
    const langs = LANGS.filter(l => Array.isArray(s.langs) && s.langs.includes(l));
    const locations = cleanPlaces(s.locations);
    if (!wa && !langs.length && !locations.length) return null;
    const offered = langs.length ? langs : LANGS.slice(), typed = s.conds || s.texts || {}, conds = {};
    LANGS.forEach(l => {
      conds[l] = {};
      Object.keys(CONDS).forEach(k => { const t = text(typed[l] && typed[l][k], 400); if (t) conds[l][k] = t; });
    });
    return {
      wa: wa || (was && was.wa) || WA,
      tagline: line(s.tagline, 90),
      langs: offered,
      lang: offered.includes(s.lang) ? s.lang : offered[0],
      locations: locations.length ? locations : AIRPORTS.map(a => ({ id: a.id, name: a.app, label: a.app })),
      conds,
    };
  }
  /* The whole of site-settings.js. The same settings give the same bytes, so the job saves only a real change. */
  const file = s => 'window.SITE_SETTINGS = ' + JSON.stringify(s).replace(/[<\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + ';\n';

  const Site = root.Site = { clean, file };
  if (!root.document) return;       // build-share-pages.mjs needs only the rules

  // ── On a page ──
  const html = document.documentElement, KEY = 'udriveLang';
  let now = clean(root.SITE_SETTINGS) || clean({ wa: WA });
  Object.defineProperty(Site, 'now', { get: () => now });

  /* ── The number ── */
  const NUMBER = /^https:\/\/wa\.me\/\d*/, waHome = () => 'https://wa.me/' + now.wa;
  Site.wa = message => waHome() + (message ? '?text=' + encodeURIComponent(message) : '');
  /* What stands on the page already gets the settings: every WhatsApp link the
     number, the line under the logo the owner's words. Called right after the
     top of a page, so nobody sees or taps the old ones. */
  Site.dress = () => {
    document.querySelectorAll('a[href^="https://wa.me/"]').forEach(a => a.setAttribute('href', a.getAttribute('href').replace(NUMBER, waHome())));
    if (now.tagline) document.querySelectorAll('[data-i18n="navTagline"]').forEach(el => { el.textContent = now.tagline; el.dir = 'auto'; });
    html.classList.toggle('own-line', !!now.tagline);
  };
  /* Nothing filled in: the page's own line (its words, with their &amp;) comes back. */
  Site.tagline = words => {
    if (!now.tagline) document.querySelectorAll('[data-i18n="navTagline"]').forEach(el => { el.innerHTML = words; el.removeAttribute('dir'); });
    Site.dress();
  };

  /* ── The language ──
     The visitor's own choice wins, wherever it was made: tapped, asked for by a
     link that ends in ?lang=ar (reels and posts made in one language), or kept
     from an earlier page. Otherwise the phone's own: the first of its languages
     the site speaks. For everybody else the one the owner set. Neither is ever
     written down on the visitor's phone: only a choice is. A language that isn't
     offered (any more) is passed over. */
  let tapped = '';                  // only where nothing can be kept (private mode)
  const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const phone = () => (navigator.languages || [navigator.language]).map(l => String(l || '').toLowerCase().split('-')[0]);
  const keep = l => { try { localStorage.setItem(KEY, l); } catch { /* checked next */ } return kept() === l; };
  Site.offers = l => now.langs.includes(l);
  /* Kept now, so the address lets go of it: else Back or a reload would undo a
     language chosen later. */
  function clearAddress() {
    const u = new URL(location.href);
    if (!u.searchParams.has('lang')) return;
    u.searchParams.delete('lang');
    try { history.replaceState(history.state, '', u); } catch { /* the address stays */ }
  }
  Site.lang = () => {
    /* An airport's page is in the language of its address. It goes along to the next pages only if none was chosen before. */
    const page = root.PAGE && root.PAGE.lang;
    if (page && Site.offers(page)) { if (!kept() && !tapped) keep(page); return page; }
    const asked = new URLSearchParams(location.search).get('lang');
    if (!tapped && Site.offers(asked) && keep(asked)) clearAddress();
    return [tapped, asked, kept(), ...phone()].find(Site.offers) || now.lang;
  };
  /* The visitor taps a language. */
  Site.choose = l => {
    if (!Site.offers(l)) return Site.lang();
    tapped = keep(l) ? '' : l;
    if (!tapped) clearAddress();
    return l;
  };
  /* The pages are written in English and their script, further down, puts the
     other languages in. Until it has, nothing shows, so no English flashes by.
     A second at most, whatever happens. */
  Site.start = () => {
    if (Site.lang() === (html.lang || 'en')) return;      // an airport's page is written in its own
    html.classList.add('opening-words');
    setTimeout(Site.shown, 1000);
  };
  Site.shown = () => html.classList.remove('opening-words');

  /* ── The pickup places ──
     `mine`: the place tapped on this page. It stays in the list even when the
     owner takes it off in that very moment; on the next page it is gone. */
  const seen = new Map();
  Site.places = mine => {
    const list = now.locations.map(l => ({ id: l.id, value: says(l), own: (airport(l) || {}).own, label: l.label, name: l.name }));
    list.forEach(p => seen.set(p.value, p));
    if (mine && seen.has(mine) && !list.some(p => p.value === mine)) list.push(seen.get(mine));
    return list;
  };
  /* What the button says. t = the page's words, which has its own for the airports. */
  Site.placeName = (p, t, lang) => (p.own ? t[p.own] : typeof p.label === 'string' ? p.label : p.label[lang] || p.label.en || p.name);
  /* Only airports: the page may go on saying "airport". */
  Site.airports = list => list.every(p => p.own);

  /* ── "Good to know" ──
     A box not written in the visitor's language shows as written in another: a
     client should still find the rule. Nothing written, nothing on the page.
     Looks in conds.css. */
  const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  Site.conds = lang => {
    const rows = Object.keys(CONDS).map(k => {
      const from = [lang, now.lang, ...LANGS].find(l => now.conds[l][k]);
      return from ? `<div class="conds-item"><dt>${CONDS[k][lang]}</dt><dd${from === lang ? '' : ` lang="${from}" dir="auto"`}>${esc(now.conds[from][k])}</dd></div>` : '';
    }).filter(Boolean);
    return rows.length ? `<section class="conds" aria-labelledby="conds-title"><h2 class="conds-title" id="conds-title">${GOOD_TO_KNOW[lang]}</h2><dl class="conds-list conds-${rows.length}">${rows.join('')}</dl></section>` : '';
  };

  /* ── Put on the page ── */
  const style = document.createElement('style');
  document.head.append(style);
  function put() {
    /* The buttons of the languages on offer. One left: nothing to switch. In the
       footer a dot goes along with its button. */
    const off = LANGS.filter(l => !Site.offers(l));
    const hide = off.length > 1 ? ['.lang-sw', '.footer-langs']
      : off.flatMap(l => [`.lang-btn[data-lang="${l}"]`, `.footer-lang[data-lang="${l}"]`, `.footer-lang[data-lang="${l === 'ar' ? 'sq' : l}"] + span`]);
    style.textContent = '.opening-words body > *{visibility:hidden}' + (hide.length ? hide.map(x => 'html ' + x).join(',') + '{display:none}' : '');
    /* For search engines: the number in the page's description of the business. */
    const card = document.querySelector('script[type="application/ld+json"]');
    if (card) try { card.textContent = JSON.stringify({ ...JSON.parse(card.textContent), telephone: '+' + now.wa }); } catch { /* it stays as written */ }
    Site.dress();
  }
  /* The app's list came: what the owner changed since is put on the page at once. */
  Site.follow = site => {
    const next = clean(site, now);
    if (!next || JSON.stringify(next) === JSON.stringify(now)) return;
    Site.places();                  // the ones until now stay known
    now = next;
    put();
    if (Site.changed) Site.changed();
  };
  put();
  document.addEventListener('DOMContentLoaded', () => { Site.shown(); Site.dress(); });
})(globalThis);
