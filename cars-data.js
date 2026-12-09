// ═══════════════════════════════════
// UDrive — Shared car data
// Used by index.html (fleet grid) AND car.html (single-car shareable page).
// Keep this as the single source of truth for hardcoded fleet data.
// ═══════════════════════════════════

// The cars come from the fleet-manager app (app-cars.js). The old built-in list
// was removed so a feed hiccup can never show cars or prices from before the app.
window.CARS = [];

// Snapshot of the hardcoded fleet (frozen before Firebase replaces window.CARS)
// so we can use it as a fallback source for fields admin hasn't filled in yet,
// e.g. car descriptions written before the admin form had a desc input.
window.__hardcodedCARS = (window.CARS || []).slice();

// Fill missing fields on a Firebase-fetched car from the hardcoded equivalent
// (matched by name + year + variant). Used by the Firebase mappers in
// index.html and car.html so admin docs without a description still show one.
window.fillFromHardcoded = function(car) {
  if (!car) return car;
  const fallback = (window.__hardcodedCARS || []).find(h =>
    h.name === car.name &&
    String(h.year) === String(car.year) &&
    (h.variant || '') === (car.variant || '')
  );
  if (!fallback) return car;
  if (!car.desc) car.desc = fallback.desc || '';
  return car;
};

// Slug helper — turns "VW Golf 8" into "vw-golf-8" so URLs are share-friendly.
// Used by both pages: index.html builds the share link, car.html resolves ?car=.
//
// Built from name + variant only — the year is deliberately left out so shared
// links don't reveal the car's age. If two cars in the fleet would get the same
// slug, a short hash of the doc id is appended so each still has a unique URL.
// Stable across reloads because doc ids don't change. Set a distinct variant in
// admin to get a clean human-readable suffix instead of the hash.
window.carSlug = function(c, allCars) {
  if (!c) return '';
  const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const key = o => slugify(`${o.name} ${o.variant || ''}`);
  const base = key(c);

  const list = Array.isArray(allCars) ? allCars : (window.CARS || []);
  const twins = list.filter(o => o && key(o) === base);
  if (twins.length > 1 && c.id != null) {
    const idTail = String(c.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
    if (idTail) return `${base}-${idTail}`;
  }
  return base;
};

// The pre-Oct-2026 slug (name + year + variant). Links already sent out still
// carry it, so lookups fall back to it — never use it to build new links.
window.carLegacySlug = function(c, allCars) {
  if (!c) return '';
  const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const base = slugify(`${c.name} ${c.year || ''} ${c.variant || ''}`);
  if (c.variant) return base;

  const list = Array.isArray(allCars) ? allCars : (window.CARS || []);
  const sameKey = list.filter(o =>
    o && o.name === c.name && String(o.year) === String(c.year) && !o.variant
  );
  if (sameKey.length > 1 && c.id != null) {
    const idTail = String(c.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
    if (idTail) return `${base}-${idTail}`;
  }
  return base;
};

window.findCarBySlugOrId = function(slugOrId) {
  if (!slugOrId) return null;
  const list = window.CARS || [];
  const target = String(slugOrId).toLowerCase();

  // 1. Exact slug match (includes variant if both sides have it)
  const exact = list.find(c => window.carSlug(c) === target);
  if (exact) return exact;

  // 2. Old links that still carry the year (see carLegacySlug).
  const legacy = list.find(c => window.carLegacySlug(c) === target);
  if (legacy) return legacy;

  // 3. Fallback for shareable links built before a car had its variant set:
  //    strip a trailing variant word that follows a 4-digit year (e.g.
  //    "vw-passat-2013-blue" -> "vw-passat-2013") and try again. Keeps
  //    old WhatsApp links alive if Firebase data ever drops the variant.
  const stripVariant = s => s.replace(/-(\d{4})-[a-z]+$/, '-$1');
  const noVariant = stripVariant(target);
  if (noVariant !== target) {
    const lenient = list.find(c => stripVariant(window.carLegacySlug(c)) === noVariant);
    if (lenient) return lenient;
  }

  // 4. Lookup by id (Firestore string id or numeric).
  const byId = list.find(c => String(c.id) === String(slugOrId));
  if (byId) return byId;

  // 5. A link made while two cars shared a name carries the end of the car's
  //    id ("vw-golf-black-x1y2"). If its twin has since left the site the car's
  //    address is plain "vw-golf-black" again: match on the id ending.
  const m = target.match(/^(.*)-([a-z0-9]{4})$/);
  if (m) {
    const tailOf = c => String(c.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
    const twin = list.find(c => tailOf(c) === m[2] && window.carSlug(c).replace(/-[a-z0-9]{4}$/, '') === m[1].replace(/-[a-z0-9]{4}$/, ''))
              || list.find(c => tailOf(c) === m[2] && window.carSlug(c) === m[1]);
    if (twin) return twin;
  }

  // 6. The label (colour) changed since the link went out, or wasn't on the
  //    site then: find the car by its name ("vw-touran", "vw-touran-x1y2",
  //    "volvo-xc90-grey"). After the name may come nothing, a colour or the
  //    end of the car's id; anything else ("vw-golf-gti") is another car, and
  //    a link that still fits several same-name cars opens none of them.
  //    Same rule as the app's site-template/site-core.js.
  const OLD_LABELS = ['white', 'black', 'silver', 'grey', 'gray', 'blue', 'navy', 'red', 'green', 'beige', 'brown', 'orange', 'yellow',
    'gold', 'zi', 'bardhe', 'gri', 'argjend', 'blu', 'kuq', 'jeshil', 'kafe', 'portokalli', 'verdhe'];
  const slugify = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const tailOf = c => String(c.id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(-4);
  let named = [], bestLen = 0;
  for (const c of list) {
    const n = slugify(c.name || '');
    if (!n || (target !== n && !target.startsWith(n + '-'))) continue;
    const rest = target.slice(n.length + 1);
    if (rest && rest === tailOf(c)) return c;
    if (rest && !OLD_LABELS.includes(rest)) continue;
    if (n.length > bestLen) { named = [c]; bestLen = n.length; }
    else if (n.length === bestLen) named.push(c);
  }
  return named.length === 1 ? named[0] : null;
};
