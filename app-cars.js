// ─────────────────────────────────────────────────────────────
//  ONE CAR LIST — the website's cars come from the fleet-manager app.
//
//  The app publishes, per company, every car switched on for the website:
//  its listing (name, photos, price, description…) and its busy dates, and
//  with them the website's own settings (follow-settings.js).
//  window.loadAppCars() fetches that list and returns the cars in the shape
//  the pages already use, or null when the app has no listings for this
//  company yet (the pages then fall back to the old website database, so
//  nothing changes for visitors until the cars are moved into the app).
//
//  Cross-project contract: fleet-manager src/modules/web-listing.js
//  (WebListing.listing) builds `car`; Store._extractPublicAvailability
//  publishes it. Keep the field names in step by hand.
// ─────────────────────────────────────────────────────────────
// Photos: the original file stays untouched on the photo host (full quality,
// reachable by taking the "f_auto,q_auto,…" part out of the address). Pages ask
// for a copy no wider than they show, so a card never downloads a 3 MB photo.
// `best` asks for the finest quality instead of the ordinary one. Each new
// width or quality is one more stored copy of every photo, so the whole site
// keeps to these: 320 (small strip), 1200 (cards), PHOTO_BIG, PHOTO_FULL.
window.imgSize = function (url, w, best) {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) return url;
  return url.replace(/\/upload\/f_auto,q_auto(?:[:,][^/]*)?\//, '/upload/f_auto,q_auto' + (best ? ':best' : '') + ',c_limit,w_' + w + '/');
};
window.PHOTO_BIG = 1600;    // the big photo on a car's page (always `best`)
window.PHOTO_FULL = 2400;   // full screen (always `best`); c_limit never enlarges
window.APP_FEED = 'https://fleet-manager2-0.vercel.app/api/public-availability?account=udrive';
window.APP_FEED_DATA = null;   // the last download as it came (book.html reads the busy dates from it)
/* The list as it came, kept for this visit: the next page opens with it at once
   and the fresh one takes over when it is in. Ten minutes at most, and never for
   the free dates (book.html asks for those itself). */
const FEED_KEPT = 'udriveFeed', FEED_MINUTES = 10;
function keptFeed() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(FEED_KEPT) || 'null');
    return kept && Date.now() - kept.at < FEED_MINUTES * 60000 ? kept.feed : null;
  } catch (e) { return null; }
}
/* The list also carries what the owner set for the website (follow-settings.js).
   It goes on the page before the cars do, and must never hold them back. */
function tellSettings(feed) {
  if (!feed || !window.Site) return;
  try { Site.follow(feed.site); } catch (e) { console.error(e); }
}
const openedWith = keptFeed();
tellSettings(openedWith);
// Back to a page the phone kept as it was: the page in between may have brought newer settings.
window.addEventListener('pageshow', e => { if (e.persisted) tellSettings(keptFeed()); });
window.savedAppCars = function (toDeliveryUrl) {
  try { return carsFromFeed(openedWith, toDeliveryUrl); } catch (e) { return null; }
};
function carsFromFeed(feed, toDeliveryUrl) {
  const fix = typeof toDeliveryUrl === 'function' ? toDeliveryUrl : (u => u);
  const rows = (feed && Array.isArray(feed.cars) ? feed.cars : []).filter(r => r && r.car && r.car.name);
  const cars = rows.map((r, i) => {
    const c = r.car;
    return {
      id:       String(c.id || r.rid),
      name:     c.name || '',
      year:     c.year || '',
      variant:  c.variant || '',
      color:    c.color || '',       // the colour picked in the app, shown when two cars share a name (car-names.js)
      cat:      c.cat || 'economy',
      tx:       c.tx || 'Automatic',
      fuel:     c.fuel || 'Diesel',
      seats:    c.seats || 5,
      ppd:      Number(c.ppd) || 0,
      dep:      c.dep == null ? 300 : Number(c.dep) || 0,
      imgs:     Array.isArray(c.imgs) ? c.imgs.map(fix) : [],
      features: Array.isArray(c.features) ? c.features : [],
      desc:     c.desc || '',
      descAr:   c.descAr || '',
      descSq:   c.descSq || '',
      linkOnly: c.main === false,   // reachable by its own link, left off the main list
      _order:   typeof c.order === 'number' ? c.order : 1e9 + i,
    };
  }).filter(c => c.imgs.length);          // the pages draw imgs[0] on every card
  cars.sort((a, b) => a._order - b._order);
  cars.forEach(c => { delete c._order; });
  return cars.length ? cars.map(c => (window.fillFromHardcoded ? window.fillFromHardcoded(c) : c)) : null;
}
window.loadAppCars = async function (toDeliveryUrl) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 60000) : null;   // a slow list still counts: watchAppCars decides when to offer Try again
  try {
    const res = await fetch(window.APP_FEED, ctl ? { signal: ctl.signal } : undefined);
    if (!res.ok) return null;
    const feed = await res.json();
    tellSettings(feed);
    const cars = carsFromFeed(feed, toDeliveryUrl);
    if (!cars) return null;
    window.APP_FEED_DATA = feed;
    try { sessionStorage.setItem(FEED_KEPT, JSON.stringify({ at: Date.now(), feed })); } catch (e) { /* private mode */ }
    return cars;
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/* Brings the car list to a page and says honestly how it went:
     onCars(cars)  the list is here, however late it came
     onFail()      it could not be loaded (three quick tries), or the line has
                   been silent for 15 seconds. That download is left running: if
                   it still answers, onCars follows.
   Gives back retry(), for the page's "Try again" button. Back online after a
   failure retries by itself. */
window.watchAppCars = function (toDeliveryUrl, onCars, onFail) {
  let done = false, failed = false, run = 0;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const start = async () => {
    const mine = ++run;
    failed = false;
    const fail = () => { if (!done && !failed && mine === run) { failed = true; onFail(); } };
    const silent = setTimeout(fail, 15000);
    for (const wait of [1000, 3000, 0]) {
      const cars = await window.loadAppCars(toDeliveryUrl);
      if (done) break;
      if (cars) { done = true; onCars(cars); break; }
      if (!wait || failed || mine !== run) break;
      await pause(wait);
      if (done || mine !== run) break;
    }
    clearTimeout(silent);
    fail();
  };
  window.addEventListener('online', () => { if (failed && !done) start(); });
  start();
  return start;
};

// ─────────────────────────────────────────────────────────────
//  MAKER LOGO ON THE PHOTOS — the brand's mark on each car photo, as the
//  fleet-manager app does (here bigger, with no tile behind it). The make is read
//  off the start of the car's name ("VW Golf", "Range Rover Evoque"); a name
//  that doesn't start with a known make simply gets no logo.
//  The logos in brand-logos/ are copies of fleet-manager assets/logos/
//  (empty edges trimmed, at most 240×120), and this list follows its Catalog.MAKES.
// ─────────────────────────────────────────────────────────────
(function () {
  var MAKES = [["vw",["volkswagen","vw"]],["mercedes",["mercedes-benz","mercedes benz","mercedes","mercedesbenz"]],["bmw",["bmw"]],["audi",["audi"]],["toyota",["toyota"]],["ford",["ford"]],["renault",["renault"]],["peugeot",["peugeot"]],["skoda",["škoda","skoda"]],["opel",["opel","vauxhall"]],["hyundai",["hyundai"]],["kia",["kia"]],["citroen",["citroën","citroen"]],["fiat",["fiat"]],["nissan",["nissan"]],["dacia",["dacia"]],["seat",["seat"]],["volvo",["volvo"]],["rangerover",["range rover","rangerover"]],["landrover",["land rover","landrover"]],["jeep",["jeep"]],["mazda",["mazda"]],["mitsubishi",["mitsubishi"]],["honda",["honda"]],["suzuki",["suzuki"]],["mini",["mini"]],["alfa",["alfa romeo","alfa","alfaromeo"]],["porsche",["porsche"]],["tesla",["tesla"]],["chevrolet",["chevrolet"]],["smart",["smart"]],["lexus",["lexus"]],["abarth",["abarth"]],["acura",["acura"]],["alpine",["alpine"]],["astonmartin",["aston martin","aston"]],["bentley",["bentley"]],["byd",["byd"]],["cadillac",["cadillac"]],["changan",["changan"]],["chery",["chery"]],["chrysler",["chrysler"]],["cupra",["cupra"]],["daewoo",["daewoo"]],["dodge",["dodge"]],["ds",["ds"]],["ferrari",["ferrari"]],["geely",["geely"]],["gac",["gac","trumpchi"]],["genesis",["genesis"]],["gmc",["gmc"]],["haval",["haval","gwm"]],["hummer",["hummer"]],["infiniti",["infiniti"]],["isuzu",["isuzu"]],["iveco",["iveco"]],["jaguar",["jaguar","jag"]],["jetour",["jetour"]],["lada",["lada"]],["lamborghini",["lamborghini"]],["lancia",["lancia"]],["leapmotor",["leapmotor"]],["lincoln",["lincoln"]],["lotus",["lotus"]],["lynkco",["lynk & co","lynk"]],["maserati",["maserati"]],["mclaren",["mclaren"]],["mg",["mg"]],["polestar",["polestar"]],["ram",["ram"]],["rollsroyce",["rolls-royce","rolls royce","rolls"]],["rover",["rover"]],["saab",["saab"]],["ssangyong",["ssangyong","kgm"]],["subaru",["subaru"]],["xpeng",["xpeng"]],["zastava",["zastava"]]];
  // Longest first, so "Range Rover" is found before "Rover".
  var PREFIXES = [];
  MAKES.forEach(function (m) { m[1].forEach(function (p) { PREFIXES.push([p, m[0]]); }); });
  PREFIXES.sort(function (a, b) { return b[0].length - a[0].length; });

  window.makeIdOf = function (name) {
    var s = String(name || '').trim().toLowerCase();
    for (var i = 0; i < PREFIXES.length; i++) {
      var p = PREFIXES[i][0];
      if (s.indexOf(p) === 0 && (s.length === p.length || /[\s\d·-]/.test(s.charAt(p.length)))) return PREFIXES[i][1];
    }
    return '';
  };
  // Measured from the logo files themselves (average lightness of the mark):
  // black or dark-navy marks would vanish on a dark photo, so they show in
  // white (lightness flipped, colour kept); grey and silver marks are
  // brightened. Coloured marks (BMW, Kia, Ford…) stay exactly as they are.
  var LIFT = {audi:1,cupra:1,gac:1,hummer:1,jaguar:1,jetour:1,leapmotor:1,lincoln:1,lynkco:1,maserati:1,mclaren:1,nissan:1,polestar:1,saab:1,toyota:1,xpeng:1,vw:1,changan:1,ssangyong:1};
  var SILVER = {astonmartin:1,chrysler:1,dacia:1,ds:1,iveco:1,lexus:1,mercedes:1,opel:1,renault:1,rollsroyce:1,volvo:1,bentley:1,cadillac:1,infiniti:1,mazda:1,mini:1,peugeot:1,ram:1};
  /* A photo that didn't load: the car's name in its place, made here, so it needs
     no internet either (a picture from another site failed too, and asked again
     without end). The photo itself comes when the connection is back. */
  window.noPhoto = function (img) {
    var url = img.src;
    if (url.indexOf('data:') === 0) return;
    var name = String(img.alt || '').replace(/[<>&"]/g, ' ');
    img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#111120"/><text x="200" y="158" fill="#77779a" font-family="sans-serif" font-size="24" font-weight="700" text-anchor="middle">' + name + '</text></svg>');
    window.addEventListener('online', function () { if (img.isConnected && img.src.indexOf('data:') === 0) img.src = url; }, { once: true });
  };

  // The logo's HTML for a car name ('' when the make isn't known).
  window.makeBadge = function (name) {
    var id = window.makeIdOf(name);
    return id ? '<span class="make-badge' + (LIFT[id] ? ' make-badge--lift' : SILVER[id] ? ' make-badge--silver' : '') + '" aria-hidden="true"><img src="/brand-logos/' + id + '.png?v=2" alt="" onerror="this.parentNode.remove()"></span>' : '';
  };

  // No tile: the bare mark sits on the photo with a soft shadow under it, and a
  // faint dark glow behind so it still reads on snow or a white wall. The box
  // is wider than tall so round marks (VW) and long ones (Audi) look alike in size.
  var SHADOW = 'drop-shadow(0 1px 1.5px rgba(0,0,0,.5)) drop-shadow(0 3px 10px rgba(0,0,0,.45))';
  var css = document.createElement('style');
  css.textContent =
    '.make-badge{--mb:30px;position:absolute;left:13px;bottom:12px;z-index:2;pointer-events:none;' +
    'width:calc(var(--mb) * 2.3);height:var(--mb)}' +
    '.make-badge::before{content:"";position:absolute;left:-60%;right:-25%;top:-70%;bottom:-70%;z-index:-1;' +
    'background:radial-gradient(closest-side,rgba(7,7,15,.42),rgba(7,7,15,0));}' +
    '.make-badge img{width:100%;height:100%;object-fit:contain;object-position:left bottom;display:block;filter:' + SHADOW + '}' +
    '.make-badge--lift img{filter:invert(1) hue-rotate(180deg) ' + SHADOW + '}' +
    '.make-badge--silver img{filter:brightness(1.4) ' + SHADOW + '}' +
    'html[lang="ar"] .make-badge{left:auto;right:13px}html[lang="ar"] .make-badge img{object-position:right bottom}' +
    'html[lang="ar"] .make-badge::before{left:-25%;right:-60%}' +
    '.gal-main .make-badge{--mb:46px;left:20px;bottom:18px}' +
    'html[lang="ar"] .gal-main .make-badge{left:auto;right:20px}' +
    '@media (max-width:600px){.make-badge{--mb:26px;left:10px;bottom:10px}' +
    'html[lang="ar"] .make-badge{left:auto;right:10px}' +
    '.gal-main .make-badge{--mb:38px;left:16px;bottom:14px}' +
    'html[lang="ar"] .gal-main .make-badge{left:auto;right:16px}' +
    '.cars-grid.cols-2 .make-badge{--mb:20px;left:8px;bottom:8px}' +
    'html[lang="ar"] .cars-grid.cols-2 .make-badge{left:auto;right:8px}}';
  document.head.appendChild(css);
})();
