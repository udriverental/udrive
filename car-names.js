// ─────────────────────────────────────────────────────────────
//  WHAT A CAR IS CALLED ON SCREEN (Dec 2026)
//
//  Two cars on the list may share a name (two RAV4s, two Jettas): then each says
//  its colour behind it. The colour is the one picked in the app (`color`), or
//  the car's label when that is a colour. A colour typed into the name itself
//  ("VW Tiguan · Gri") is left off. Only what is shown: links and searches go on
//  using c.name as it is.
//  Used by index.html, car.html, book.html and build-share-pages.mjs.
// ─────────────────────────────────────────────────────────────
(function (root) {
  'use strict';
  const COLOURS = {
    white:  { en: 'White',  sq: 'E bardhë',    ar: 'ابيض',   also: ['bardhe', 'bardhë', 'e bardhe', 'e bardhë'] },
    black:  { en: 'Black',  sq: 'E zezë',      ar: 'اسود',   also: ['zi', 'zeze', 'zezë', 'e zeze', 'e zezë'] },
    silver: { en: 'Silver', sq: 'Argjend',     ar: 'فضي',    also: ['argjend'] },
    grey:   { en: 'Grey',   sq: 'Gri',         ar: 'رمادي',  also: ['gray', 'gri'] },
    blue:   { en: 'Blue',   sq: 'Blu',         ar: 'ازرق',   also: ['blu'] },
    navy:   { en: 'Navy',   sq: 'Blu e errët', ar: 'كحلي',   also: [] },
    red:    { en: 'Red',    sq: 'E kuqe',      ar: 'احمر',   also: ['kuq', 'kuqe', 'e kuqe'] },
    green:  { en: 'Green',  sq: 'Jeshile',     ar: 'اخضر',   also: ['jeshil', 'jeshile'] },
    beige:  { en: 'Beige',  sq: 'Bezhë',       ar: 'بيج',    also: ['bezhe', 'bezhë'] },
    brown:  { en: 'Brown',  sq: 'Kafe',        ar: 'بني',    also: ['kafe'] },
    orange: { en: 'Orange', sq: 'Portokalli',  ar: 'برتقالي', also: ['portokalli'] },
    yellow: { en: 'Yellow', sq: 'E verdhë',    ar: 'اصفر',   also: ['verdhe', 'verdhë', 'e verdhe', 'e verdhë'] },
  };
  const known = word => { const w = String(word || '').trim().toLowerCase(); return COLOURS[w] ? w : Object.keys(COLOURS).find(k => COLOURS[k].also.includes(w)) || ''; };
  const typed = c => { const m = String(c.name || '').match(/^(.+?)\s+·\s+([^·]+)$/); return m && known(m[2]) ? m : null; };
  const name = c => (typed(c) ? typed(c)[1] : String(c.name || ''));
  /* The colour in the visitor's language, only where another car on the list has the same name. '' = nothing to add. */
  const colour = (c, all, lang) => {
    const mine = name(c).toLowerCase();
    if (c.linkOnly || !(all || []).some(o => o && !o.linkOnly && String(o.id) !== String(c.id) && name(o).toLowerCase() === mine)) return '';
    const k = known(c.color) || known(c.variant) || (typed(c) ? known(typed(c)[2]) : '');
    return k ? COLOURS[k][lang] || COLOURS[k].en : '';
  };
  root.CarNames = {
    name, colour, known,
    /* For a card or a title. */
    html: (c, all, lang) => { const w = colour(c, all, lang); return name(c) + (w ? ` <span class="car-colour">${w}</span>` : ''); },
    /* For a message. */
    text: (c, all, lang) => [name(c), colour(c, all, lang)].filter(Boolean).join(' '),
  };
})(globalThis);
