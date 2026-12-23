#!/usr/bin/env node
// Generates one tiny static stub HTML file per car at c/<slug>.html.
// Each stub carries proper OpenGraph/Twitter meta tags (so WhatsApp,
// iMessage, Facebook etc. show the right car photo + name in link
// previews) and instantly redirects real visitors to car.html?car=<slug>.
//
// Reads cars from Firestore via the public REST API — no auth needed
// because the live site already reads `cars` anonymously.
//
// It also writes site-settings.js: what the owner set in the app for the
// website (WhatsApp number, pickup places, languages…), so every page opens
// with it (follow-settings.js).

import { mkdir, writeFile, readFile, readdir, unlink } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAirportPages } from './build-airport-pages.mjs';
import './car-names.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(ROOT, 'c');
const SITE = 'https://rihladrive.com';
const PROJECT_ID = 'udrive-3ced9';

// ── One car list: the cars come from the fleet-manager app's public feed
//    (see app-cars.js). Returns null until the app publishes listings, and
//    the Firestore reader below is used instead. ──────────────────────────
const APP_FEED = 'https://fleet-manager2-0.vercel.app/api/public-availability?account=udrive';
let appSite = null;                    // the website's own settings, from the same feed
async function fetchAppCars() {
  try {
    const res = await fetch(`${APP_FEED}&cb=${Date.now()}`);
    if (!res.ok) return null;
    const feed = await res.json();
    appSite = feed.site;
    const rows = (feed.cars || []).filter(r => r && r.car && r.car.name && Array.isArray(r.car.imgs) && r.car.imgs.length);
    if (!rows.length) return null;
    return rows.map((r, i) => ({
      id: String(r.car.id || r.rid), name: r.car.name, year: r.car.year || '', variant: r.car.variant || '',
      ppd: Number(r.car.ppd) || 0, dep: r.car.dep == null ? 300 : Number(r.car.dep) || 0, cat: r.car.cat || 'economy', color: r.car.color || '', hidden: false,
      order: typeof r.car.order === 'number' ? r.car.order : 1e9 + i,
      imgs: r.car.imgs, desc: r.car.desc || '',
      tx: r.car.tx || '', fuel: r.car.fuel || '', seats: Number(r.car.seats) || 0,
      main: r.car.main !== false,          // false = link only, kept out of the sitemap
    })).sort((a, b) => a.order - b.order);
  } catch { return null; }
}

// ── Fetch all cars from Firestore REST API ──────────────────────
async function fetchCars() {
  const fromApp = await fetchAppCars();
  if (fromApp) { console.log(`Using the app's car list (${fromApp.length} cars).`); return fromApp; }
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/cars?pageSize=300`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Firestore fetch failed: ${res.status} ${res.statusText}`);
  const json = await res.json();
  const docs = json.documents || [];
  return docs.map(doc => {
    const id = doc.name.split('/').pop();
    const f = doc.fields || {};
    return {
      id,
      name:    fv(f.name),
      year:    fv(f.year),
      variant: fv(f.variant),
      ppd:     Number(fv(f.ppd)) || 0,
      hidden:  fv(f.hidden) === true,
      order:   Number(fv(f.order)) || 0,
      imgs:    Array.isArray(fv(f.imgs)) ? fv(f.imgs) : [],
      desc:    fv(f.desc) || '',
    };
  }).sort((a, b) => a.order - b.order);
}

// Unwrap Firestore typed value (stringValue, integerValue, arrayValue, etc.)
function fv(v) {
  if (v == null) return '';
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fv);
  if ('mapValue' in v) {
    const o = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) o[k] = fv(val);
    return o;
  }
  return '';
}

// ── Slug logic — mirrors window.carSlug in cars-data.js ─────────
function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
// Name + variant only — the year stays out of shared URLs.
function carSlug(c, all) {
  const key = o => slugify(`${o.name} ${o.variant || ''}`);
  const base = key(c);
  const twins = all.filter(o => key(o) === base);
  if (twins.length > 1 && c.id != null) {
    const idTail = String(c.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
    if (idTail) return `${base}-${idTail}`;
  }
  return base;
}
// The old name + year + variant slug (mirrors window.carLegacySlug). Links
// already sent out use it, so each car keeps a stub at that path too.
function carLegacySlug(c, all) {
  const base = slugify(`${c.name} ${c.year || ''} ${c.variant || ''}`);
  if (c.variant) return base;
  const sameKey = all.filter(o =>
    o.name === c.name && String(o.year) === String(c.year) && !o.variant
  );
  if (sameKey.length > 1 && c.id != null) {
    const idTail = String(c.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
    if (idTail) return `${base}-${idTail}`;
  }
  return base;
}

// ── Cloudinary delivery URL normalisation (mirrors toDeliveryUrl) ─
function toDeliveryUrl(url) {
  if (!url || typeof url !== 'string' || !url.includes('/upload/')) return url;
  let out = url.replace(/\.(heic|heif)(\?.*)?$/i, '.jpg$2');
  if (!/\/upload\/(f_auto|.*[,/]f_auto)/.test(out)) {
    out = out.replace('/upload/', '/upload/f_auto,q_auto/');
  }
  return out;
}

// ── Link-preview image ───────────────────────────────────────────
// WhatsApp drops the thumbnail when og:image is too heavy (full-size listing
// photos run 0.5–2.3MB), so the preview gets a 1200×630 JPEG crop instead —
// the standard OG size, ~100–250KB. g_auto keeps the car in frame.
const OG_TRANSFORM = 'c_fill,g_auto,w_1200,h_630,q_auto,f_jpg';
function ogImage(url) {
  const d = toDeliveryUrl(url);
  if (d && d.includes('/upload/f_auto,q_auto/')) {
    return { url: d.replace('/upload/f_auto,q_auto/', `/upload/${OG_TRANSFORM}/`), sized: true };
  }
  return { url: d, sized: false };
}

// ── HTML escaping for safe attribute interpolation ──────────────
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function stubHtml(car, slug) {
  car = { ...car, name: CarNames.name(car) };   // "VW Tiguan · Gri" is called VW Tiguan on every page
  const title = `${car.name} | UDrive Car Rental`;
  const ogTitle = `${car.name} | UDrive`;
  // Just the price under the title; no line at all when the car has none.
  const desc = car.desc
    ? car.desc.slice(0, 200)
    : (car.ppd ? `From ${car.ppd}€/day.` : '');
  const descTag = (attr, name) => desc ? `\n<meta ${attr}="${name}" content="${esc(desc)}">` : '';
  const og = car.imgs[0] ? ogImage(car.imgs[0]) : { url: `${SITE}/brand_assets/Modern%20UDrive%20car%20rental%20logo.png`, sized: false };
  const img = og.url;
  const imgMeta = og.sized ? `
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">` : '';
  const target = `/car.html?car=${encodeURIComponent(slug)}`;
  // Shared client links land in focus mode (hides fleet nav). Canonical/OG stay clean.
  // A link that asks for a language (…/c/audi-a3?lang=ar) takes it along in the
  // script below; car.html opens in it, or passes over one it doesn't have.
  const redirectTarget = `${target}&focus=1`;
  // The page body is for readers that don't run scripts (AI tools pasting a
  // link, search engines): this one car's full photos and details. People
  // are sent on by the script above before the body shows. There is no
  // meta refresh on purpose: robots follow it to car.html, which is empty
  // until its script runs. Only this car, so the locked link stays locked.
  const facts = [
    car.ppd ? `From ${car.ppd}€/day` : '',
    car.tx, car.fuel, car.seats ? `${car.seats} seats` : '',
  ].filter(Boolean);
  const photos = car.imgs
    .map(u => toDeliveryUrl(u)).filter(u => typeof u === 'string' && u)
    .map((u, i) => `<img src="${esc(u)}" alt="${esc(car.name)} photo ${i + 1}" loading="lazy">`)
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>${descTag('name', 'description')}
<link rel="canonical" href="${SITE}${target}">

<meta property="og:type" content="website">
<meta property="og:site_name" content="UDrive Car Rental">
<meta property="og:title" content="${esc(ogTitle)}">${descTag('property', 'og:description')}
<meta property="og:image" content="${esc(img)}">${imgMeta}
<meta property="og:url" content="${SITE}/c/${esc(slug)}">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(ogTitle)}">${descTag('name', 'twitter:description')}
<meta name="twitter:image" content="${esc(img)}">

<style>body{font-family:sans-serif;max-width:720px;margin:0 auto;padding:16px}img{display:block;width:100%;height:auto;margin:0 0 12px}</style>
<script>var l=new URLSearchParams(location.search).get("lang");location.replace(${JSON.stringify(redirectTarget)}+(l?"&lang="+encodeURIComponent(l):""));</script>
</head>
<body>
<h1>${esc(car.name)}</h1>${car.desc ? `\n<p>${esc(car.desc)}</p>` : ''}${facts.length ? `\n<p>${esc(facts.join(' · '))}</p>` : ''}
${photos}
<p><a href="${redirectTarget}">View this car</a></p>
</body>
</html>
`;
}

// ── site-settings.js ────────────────────────────────────────────
// Checked and written by the pages' own rules (clean and file in
// follow-settings.js). Without usable settings in the feed the file stays as it
// is, and a number that can't be right leaves the one that is in it. A slip here
// must not stop the share pages.
async function writeSettings() {
  await import('./follow-settings.js');
  const path = join(ROOT, 'site-settings.js');
  const before = await readFile(path, 'utf8').catch(() => '');
  let was = null;
  try { was = Site.clean(JSON.parse(before.slice(before.indexOf('{'), before.lastIndexOf('}') + 1))); } catch { /* no file yet, or not readable */ }
  const now = Site.clean(appSite, was);
  if (!now) { console.log('No website settings in the feed: site-settings.js left as it is.'); return; }
  const after = Site.file(now);
  if (after === before) return;
  await writeFile(path, after);
  console.log('✔ wrote site-settings.js');
}

// ── Main ────────────────────────────────────────────────────────
const cars = (await fetchCars()).filter(c => !c.hidden && c.name);
await writeSettings().catch(e => console.warn('site-settings.js left as it is:', e.message));
await mkdir(OUT_DIR, { recursive: true });

const wanted = new Set();
let written = 0;
for (const car of cars) {
  const slug = carSlug(car, cars);
  if (!slug) continue;
  wanted.add(`${slug}.html`);
  await writeFile(join(OUT_DIR, `${slug}.html`), stubHtml(car, slug));
  written++;
}
// Old year-bearing paths: same preview, redirecting to the new slug. Written
// after the current ones so they can never overwrite a car's real page.
for (const car of cars) {
  const slug = carSlug(car, cars);
  const legacy = carLegacySlug(car, cars);
  if (!slug || !legacy || wanted.has(`${legacy}.html`)) continue;
  wanted.add(`${legacy}.html`);
  await writeFile(join(OUT_DIR, `${legacy}.html`), stubHtml(car, slug));
}

// A car that once shared its name with another was shared as "<slug>-<end of
// its id>". Keep that path alive after the twin leaves the site.
for (const car of cars) {
  const slug = carSlug(car, cars);
  const tail = String(car.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
  const alias = `${slugify(`${car.name} ${car.variant || ''}`)}-${tail}`;
  if (!slug || !tail || alias === slug || wanted.has(`${alias}.html`)) continue;
  wanted.add(`${alias}.html`);
  await writeFile(join(OUT_DIR, `${alias}.html`), stubHtml(car, slug));
}

// The airport pages: the home page again, with the airport's own words and address.
const airportUrls = await buildAirportPages({ root: ROOT, site: SITE, cars: cars.filter(c => c.main !== false).map(c => ({ ...c, slug: carSlug(c, cars) })) })
  .catch(e => { console.warn('Airport pages left as they are:', e.message); return null; });

// Sitemap for search engines: the home page, the airport pages and each car on the main list.
// Link-only cars stay out (they are shared by hand, not listed). No dates in
// it, so the hourly run only commits when the list of cars really changes.
{
  const kept = airportUrls || [...(await readFile(join(ROOT, 'sitemap.xml'), 'utf8').catch(() => '')).matchAll(/<loc>([^<]*-airport\/)<\/loc>/g)].map(m => m[1]);
  const urls = [`${SITE}/`, ...kept, ...cars.filter(c => c.main !== false).map(c => `${SITE}/car.html?car=${carSlug(c, cars)}`)];
  await writeFile(join(ROOT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
}

// Clean up stubs for cars that no longer exist / got hidden
const existing = await readdir(OUT_DIR).catch(() => []);
let removed = 0;
for (const f of existing) {
  if (f.endsWith('.html') && !wanted.has(f)) {
    await unlink(join(OUT_DIR, f));
    removed++;
  }
}

console.log(`✔ wrote ${written} share pages${removed ? `, removed ${removed} stale` : ''}`);
