// ─────────────────────────────────────────────────────────────
//  THE AIRPORT PAGES (Dec 2026)
//
//  /tirana-airport/ and /pristina-airport/, each also under /sq/ and /ar/: for
//  people who search for a car at that airport, in their own language. Each is
//  index.html again with the airport's title, description, headline, questions
//  and today's cars written into it, so a search engine reads it without running
//  anything. For a visitor it works as the home page does.
//
//  Made by build-share-pages.mjs (the GitHub job). Never edit the pages: change
//  the words here, or index.html, and run `node build-share-pages.mjs`.
//  Only what is true goes in here: no reviews, no promises the owner didn't make.
// ─────────────────────────────────────────────────────────────
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

const LANGS = ['en', 'sq', 'ar'];
const path = (air, lang) => `${lang === 'en' ? '' : '/' + lang}/${air}/`;

/* at = the airport in a sentence, name = on its own. */
const AIRPORTS = [
  { id: 'tia', dir: 'tirana-airport', flag: '🇦🇱', en: { at: 'Tirana Airport', name: 'Tirana Airport (TIA)' }, sq: { at: 'Aeroportin e Tiranës', name: 'Aeroporti i Tiranës (TIA)' }, ar: { at: 'مطار تيرانا', name: 'مطار تيرانا (TIA)' } },
  { id: 'prn', dir: 'pristina-airport', flag: '🇽🇰', en: { at: 'Pristina Airport', name: 'Pristina Airport (PRN)' }, sq: { at: 'Aeroportin e Prishtinës', name: 'Aeroporti i Prishtinës (PRN)' }, ar: { at: 'مطار بريشتينا', name: 'مطار بريشتينا (PRN)' } },
];

/* a = the airport, from = the lowest price a day (0 = none set), dep = the deposit when it is the same for every car (else 0). */
const WORDS = {
  en: (a, flag, from, dep) => ({
    title: `Car rental at ${a.name}, no credit card | UDrive`,
    desc: `Rent a car at ${a.at}${from ? ` from ${from}€ a day` : ''}. We wait for you at arrivals, you pay in cash and you don't need a credit card. Your deposit comes back in cash when you return the car.`,
    eye: a.name, h1: `Car rental at ${a.at}`, line: `${flag} No credit card · We wait for you at arrivals`,
    about: `Renting a car at ${a.at}`,
    qa: [
      ['Where do I get the car?', 'At arrivals, any time of the day or night. Your car is there when you come out.'],
      ['Do I need a credit card?', `No. You pay in cash, and the deposit is in cash too${dep ? ` (${dep}€)` : ''}. You get it back when you return the car at the airport.`],
      ['How do I book?', 'Choose your days and a car, and send it to us on WhatsApp. We answer you there and confirm the car.'],
    ],
  }),
  sq: (a, flag, from, dep) => ({
    title: `Makina me qira në ${a.at}, pa kartë krediti | UDrive`,
    desc: `Merrni makinë me qira në ${a.at}${from ? ` nga ${from}€ në ditë` : ''}. Ju presim te mbërritjet, paguani cash dhe nuk ju duhet kartë krediti. Depozita ju kthehet cash kur ktheni makinën.`,
    eye: a.name, h1: `Makina me qira në ${a.at}`, line: `${flag} Pa kartë krediti · Ju presim te mbërritjet`,
    about: `Si merrni makinë në ${a.at}`,
    qa: [
      ['Ku e marr makinën?', 'Te mbërritjet, në çdo orë, ditën apo natën. Makina është aty kur të dilni.'],
      ['A më duhet kartë krediti?', `Jo. Paguani cash, dhe edhe depozita është cash${dep ? ` (${dep}€)` : ''}. Ju kthehet kur ktheni makinën në aeroport.`],
      ['Si rezervoj?', 'Zgjidhni ditët dhe makinën dhe na i dërgoni në WhatsApp. Ju përgjigjemi aty dhe ju konfirmojmë makinën.'],
    ],
  }),
  ar: (a, flag, from, dep) => ({
    title: `تاجير سيارات في ${a.at} بدون بطاقة ائتمان | UDrive`,
    desc: `استأجر سيارتك من ${a.at}${from ? ` من ${from}€ في اليوم` : ''}. نستقبلك في صالة الوصول والدفع كاش وما تحتاج بطاقة ائتمان. والوديعة ترجع لك كاش وقت ما ترجع السيارة.`,
    eye: a.name, h1: `تاجير سيارات في ${a.at}`, line: `${flag} بدون بطاقة ائتمان · نستقبلك في صالة الوصول`,
    about: `كيف تستأجر من ${a.at}`,
    qa: [
      ['وين استلم السيارة؟', 'في صالة الوصول، اي وقت بالليل او بالنهار. تطلع وتلقى سيارتك جاهزة.'],
      ['احتاج بطاقة ائتمان؟', `لا. الدفع كاش والوديعة بعد كاش${dep ? ` (\u200E${dep}€)` : ''}، وترجع لك وقت ما ترجع السيارة في المطار.`],
      ['كيف احجز؟', 'اختر ايامك والسيارة وارسل لنا على واتساب. نرد عليك هناك ونأكد لك السيارة.'],
    ],
  }),
};

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* Every change has to find its place: index.html may have moved on, and a page half made must not go out. */
function put(html, find, to) {
  const hits = html.split(find).length - 1;
  if (typeof find === 'string' ? hits !== 1 : !find.test(html)) throw new Error(`index.html no longer has ${String(find).slice(0, 70)}`);
  return html.replace(find, typeof to === 'function' ? to : () => to);
}
/* The page's own words, read out of index.html (const T). */
function wordsOf(html) {
  const from = html.indexOf('const T = {'), to = html.indexOf('\n};\n', from);
  if (from < 0 || to < 0) throw new Error('index.html no longer has const T');
  return new Function(html.slice(from, to + 3) + 'return T;')();
}
/* The photo as the home page asks for it: imgSize(…, 1200, true) in app-cars.js. */
const cover = url => (String(url).includes('res.cloudinary.com')
  ? String(url).replace(/\.(heic|heif)(\?.*)?$/i, '.jpg$2').replace(/\/upload\/(?:f_auto,q_auto[^/]*\/)?/, '/upload/f_auto,q_auto:best,c_limit,w_1200/') : String(url));

/* A car as it stands there until the list is in. It opens the car's page; the rest comes with the list,
   also the photos further down (data-src): fetched together they made the top ones wait. */
function card(c, i, cars, t, lang) {
  return `<a class="car-card is-written" href="/car.html?car=${encodeURIComponent(c.slug)}"><div class="car-img-wrap"><img class="car-img" ${i < 6 ? '' : 'data-'}src="${esc(cover(c.imgs[0]))}" alt="${esc(CarNames.name(c))}"${i < 4 ? ' fetchpriority="high"' : ''} /><div class="car-img-shade"></div><span class="cat-badge cat-${esc(c.cat)}">${t.cat[c.cat] || ''}</span></div>`
    + `<div class="car-body"><h2 class="car-name">${CarNames.html({ ...c, name: esc(c.name) }, cars, lang)}</h2><div class="car-specs"><span class="spec-chip">👤 ${esc(t.seats(c.seats || 5))}</span><span class="spec-chip">⚙️ ${esc(t.tx[c.tx] || c.tx)}</span></div>`
    + `<div class="car-bottom"><div class="car-price-block">${c.ppd > 0 ? `<span class="car-price-num">${c.ppd}€</span> <span class="car-price-unit">${t.perDay}</span>` : ''}</div><span class="book-btn">${t.bookNow}</span></div></div></a>`;
}

function page(index, T, a, lang, langs, cars, site) {
  const prices = cars.map(c => c.ppd).filter(p => p > 0), deps = new Set(cars.map(c => c.dep));
  const w = WORDS[lang](a[lang], a.flag, prices.length ? Math.min(...prices) : 0, deps.size === 1 ? [...deps][0] : 0);
  const mine = { fleetEye: w.eye, fleetTitle: w.h1, navTagline: w.line }, t = { ...T[lang], ...mine }, url = site + path(a.dir, lang);
  let h = index;
  // What the page is
  h = put(h, '<html lang="en">', `<html lang="${lang}"${lang === 'ar' ? ' dir="rtl"' : ''}>`);
  const top = '<meta name="viewport" content="width=device-width, initial-scale=1.0" />';     // under the charset, which has to come first
  h = put(h, top, `${top}\n  <!-- Made from index.html by build-airport-pages.mjs: change it there, not here. -->\n  <script>window.PAGE = ${JSON.stringify({ place: a.id, lang, langs: Object.fromEntries(langs.map(l => [l, path(a.dir, l)])), words: mine }).replace(/</g, '\\u003c')};</script>`);
  h = put(h, /<title>[^<]*<\/title>/, `<title>${esc(w.title)}</title>`);
  h = put(h, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(w.desc)}" />`);
  for (const p of ['property="og', 'name="twitter']) {
    h = put(h, new RegExp(`<meta ${p}:title" content="[^"]*" />`), `<meta ${p}:title" content="${esc(w.title)}" />`);
    h = put(h, new RegExp(`<meta ${p}:description" content="[^"]*" />`), `<meta ${p}:description" content="${esc(w.desc)}" />`);
  }
  h = put(h, `<meta property="og:url" content="${site}/" />`, `<meta property="og:url" content="${url}" />`);
  h = put(h, `<link rel="canonical" href="${site}/" />`, [`<link rel="canonical" href="${url}" />`, ...langs.map(l => `<link rel="alternate" hreflang="${l}" href="${site}${path(a.dir, l)}" />`), `<link rel="alternate" hreflang="x-default" href="${site}${path(a.dir, langs[0])}" />`].join('\n  '));
  // Its words, in its language
  h = h.replace(/(<(\w+)[^>]*\sdata-i18n="(\w+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, (all, open, tag, key, was, close) => (typeof t[key] === 'string' ? open + t[key] + close : all));
  h = h.replace(/(<button class="lang-btn)( on)?(" data-lang="(\w+)")/g, (all, b, on, rest, l) => b + (l === lang ? ' on' : '') + rest);
  for (const x of AIRPORTS) h = put(h, `data-airport="${x.id}" href="/${x.dir}/"`, `data-airport="${x.id}" href="${path(x.dir, lang)}"`);
  // The cars and the questions
  h = put(h, /<div class="cars-grid" id="cars-grid">[\s\S]*?<\/div>\s*<\/div>(?=\s*<script>Drive\.start)/, `<div class="cars-grid cols-2" id="cars-grid">\n${cars.map((c, i) => card(c, i, cars, t, lang)).join('\n')}\n  </div>`);
  h = put(h, '<div id="place-qa"></div>', `<section class="place-qa"><h2>${esc(w.about)}</h2>${w.qa.map(([q, x]) => `<h3>${esc(q)}</h3><p>${esc(x)}</p>`).join('')}</section>`);
  // The files lie one or two folders up
  h = h.replace(/\b(src|href|srcset)="(?!https?:|\/|#|data:|mailto:|\$|\{)([^"]+)"/g, (all, at, to) => `${at}="/${to}"`);
  return h;
}

/* Gives back the addresses for the sitemap. */
export async function buildAirportPages({ root, site, cars }) {
  await import('./follow-settings.js');
  await import('./car-names.js');
  const settings = await readFile(join(root, 'site-settings.js'), 'utf8').catch(() => '');
  const now = Site.clean(JSON.parse(settings.slice(settings.indexOf('{'), settings.lastIndexOf('}') + 1)));
  const listed = cars.filter(c => c.slug && c.imgs[0]);
  if (!now || !listed.length) throw new Error('no settings or no cars');
  const index = await readFile(join(root, 'index.html'), 'utf8'), T = wordsOf(index), langs = LANGS.filter(l => now.langs.includes(l)), pages = [];
  for (const a of AIRPORTS) if (now.locations.some(l => l.id === a.id)) for (const lang of langs) pages.push([path(a.dir, lang), page(index, T, a, lang, langs, listed, site)]);
  /* An airport or a language that was switched off in the app takes its pages along. */
  for (const a of AIRPORTS) for (const l of LANGS) if (!pages.some(p => p[0] === path(a.dir, l))) await rm(join(root, path(a.dir, l)), { recursive: true, force: true });
  for (const [at, html] of pages) { await mkdir(join(root, at), { recursive: true }); await writeFile(join(root, at, 'index.html'), html); }
  console.log(`✔ wrote ${pages.length} airport pages`);
  return pages.map(p => site + p[0]);
}
