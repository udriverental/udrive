// ─────────────────────────────────────────────────────────────
//  ONE CAR LIST — the website's cars come from the fleet-manager app.
//
//  The app publishes, per company, every car switched on for the website:
//  its listing (name, photos, price, description…) and its busy dates.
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
window.imgSize = function (url, w) {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) return url;
  return url.replace(/\/upload\/f_auto,q_auto(?:,[^/]*)?\//, '/upload/f_auto,q_auto,c_limit,w_' + w + '/');
};
window.APP_FEED = 'https://fleet-manager2-0.vercel.app/api/public-availability?account=udrive';
window.loadAppCars = async function (toDeliveryUrl) {
  const fix = typeof toDeliveryUrl === 'function' ? toDeliveryUrl : (u => u);
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 6000) : null;
  try {
    const res = await fetch(window.APP_FEED, ctl ? { signal: ctl.signal } : undefined);
    if (!res.ok) return null;
    const feed = await res.json();
    const rows = (feed && Array.isArray(feed.cars) ? feed.cars : []).filter(r => r && r.car && r.car.name);
    if (!rows.length) return null;
    const cars = rows.map((r, i) => {
      const c = r.car;
      return {
        id:       String(c.id || r.rid),
        name:     c.name || '',
        year:     c.year || '',
        variant:  c.variant || '',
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
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

// ─────────────────────────────────────────────────────────────
//  MAKER LOGO ON THE PHOTOS — the same small white chip with the brand's
//  mark that the fleet-manager app puts on its car photos. The make is read
//  off the start of the car's name ("VW Golf", "Range Rover Evoque"); a name
//  that doesn't start with a known make simply gets no logo.
//  The logos in brand-logos/ are copies of fleet-manager assets/logos/
//  (shrunk to 112px), and this list follows its Catalog.MAKES.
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
  // The chip's HTML for a car name ('' when the make isn't known).
  window.makeBadge = function (name) {
    var id = window.makeIdOf(name);
    return id ? '<span class="make-badge" aria-hidden="true"><img src="brand-logos/' + id + '.png" alt="" onerror="this.parentNode.remove()"></span>' : '';
  };

  var css = document.createElement('style');
  css.textContent =
    '.make-badge{--mb:30px;position:absolute;left:11px;bottom:11px;z-index:2;pointer-events:none;' +
    'width:var(--mb);height:var(--mb);padding:4px;box-sizing:border-box;border-radius:8px;background:#fff;' +
    'box-shadow:0 1px 2px rgba(7,7,15,.35),0 4px 12px rgba(7,7,15,.25);display:flex;align-items:center;justify-content:center}' +
    '.make-badge img{width:100%;height:100%;object-fit:contain;display:block}' +
    'html[lang="ar"] .make-badge{left:auto;right:11px}' +
    '.gal-main .make-badge{--mb:40px;left:14px;bottom:14px;padding:5px;border-radius:10px}' +
    'html[lang="ar"] .gal-main .make-badge{left:auto;right:14px}' +
    '@media (max-width:600px){.make-badge{--mb:26px;left:8px;bottom:8px;padding:3.5px;border-radius:7px}' +
    'html[lang="ar"] .make-badge{left:auto;right:8px}' +
    '.gal-main .make-badge{--mb:34px;left:12px;bottom:12px;padding:4.5px;border-radius:9px}' +
    'html[lang="ar"] .gal-main .make-badge{left:auto;right:12px}' +
    '.cars-grid.cols-2 .make-badge{--mb:22px;left:6px;bottom:6px;padding:3px;border-radius:6px}' +
    'html[lang="ar"] .cars-grid.cols-2 .make-badge{left:auto;right:6px}}';
  document.head.appendChild(css);
})();
