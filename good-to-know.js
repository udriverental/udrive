// ─────────────────────────────────────────────────────────────
//  GOOD TO KNOW, on a car link sent to a client (car.html?…&focus=1)
//
//  The client already gave their dates in the chat, so instead of the booking
//  box the page ends with what they get: airport pickup, no credit card, no
//  hidden fees, the deposit back in cash. The little car from the logo drives
//  down a road past the four points, once, as they come on screen.
//  No airport is named here on purpose: with two names a client could think the
//  car can go back at the other one for free.
//  Needs motion.js (the drawing of the car). Looks in good-to-know.css.
//  A phone set to "reduce motion" gets the road drawn whole, the car at its end.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  const T = {
    en: {
      title: 'Good to know',
      pickup: ['Airport pickup', 'Day or night, we wait for you at arrivals.'],
      card:   ['No credit card', "You don't need one to rent with us."],
      fees:   ['No hidden fees', 'You know the price before you land.'],
      cash:   ['Deposit back in cash', dep => `You get your <b>${dep}€</b> back when you return the car, right there at the airport.`],
    },
    sq: {
      title: 'Mirë ta dini',
      pickup: ['Marrja në aeroport', 'Ditën apo natën, ju presim te mbërritjet.'],
      card:   ['Pa kartë krediti', 'Nuk ju duhet për të marrë makinën.'],
      fees:   ['Pa tarifa të fshehura', 'E dini çmimin para se të zbarkoni.'],
      cash:   ['Depozita kthehet në cash', dep => `I merrni <b>${dep}€</b> mbrapsht kur ktheni makinën, aty në aeroport.`],
    },
    ar: {
      title: 'معلومات تهمك',
      pickup: ['الاستلام من المطار', 'بالليل او بالنهار، ننتظرك في صالة الوصول.'],
      card:   ['بدون بطاقة ائتمان', 'ما تحتاجها عشان تستأجر معنا.'],
      fees:   ['بدون رسوم خفية', 'تعرف السعر قبل ما توصل.'],
      cash:   ['وديعتك ترجع لك كاش', dep => `ترجع لك <b>\u200E${dep}€</b> وقت ما ترجع السيارة، وانت بالمطار.`],
    },
  };
  const LINE = 'fill="none" stroke="#eeeef5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    pickup: `<g class="k-plane" ${LINE}><path d="M8 34L22 30L12 14L18 12L34 26L48 21C53 19.5 57 21 57 23.5C57 26 54 28 50 29.5L20 40C15 42 11 40 8 34Z"/></g><path d="M8 54H54" fill="none" stroke="#ea5a1e" stroke-width="3" stroke-linecap="round"/>`,
    card:   `<g ${LINE}><rect x="7" y="15" width="48" height="33" rx="5"/><path d="M7 26H55M14 39H24"/></g><path class="k-strike" d="M10 55L52 8" fill="none" stroke="#ea5a1e" stroke-width="4" stroke-linecap="round"/>`,
    fees:   `<g ${LINE}><path d="M14 7H48V55L42.3 50L36.7 55L31 50L25.3 55L19.7 50L14 55Z"/><path d="M22 17H40"/></g><path class="k-tick" d="M23 32L29 38L40 26" fill="none" stroke="#ea5a1e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    cash:   '<g class="k-cash"><rect x="5" y="17" width="52" height="29" rx="4" fill="#1f8a4c"/><circle cx="31" cy="31.5" r="7.5" fill="none" stroke="#d6f5e3" stroke-width="2.5"/><path d="M12 24H15M47 39H50" stroke="#d6f5e3" stroke-width="2.5" stroke-linecap="round"/></g>',
  };
  const START = 26, STOP = 40;      // where the car waits, and how far before the road's end it parks
  const SPEED = 230;                // px a second at most: a quick scroll doesn't make the car jump
  let far = 0;                      // how much of the road is driven (0 to 1): kept when the page is drawn again (another language)
  let watch = null;                 // what listens for the road on the page now

  window.GoodToKnow = {
    html(lang, dep) {
      const t = T[lang] || T.en;
      const stop = k => `<li class="k-stop"><svg viewBox="0 0 62 62" aria-hidden="true">${ICON[k]}</svg><div><h3>${t[k][0]}</h3><p>${typeof t[k][1] === 'function' ? t[k][1](dep) : t[k][1]}</p></div></li>`;
      // A car without a deposit has none to give back.
      return `<section class="know" aria-labelledby="know-title"><h2 class="know-title" id="know-title">${t.title}</h2>
        <div class="know-map"><div class="k-road" aria-hidden="true"></div><ul>${['pickup', 'card', 'fees', ...(dep > 0 ? ['cash'] : [])].map(stop).join('')}</ul></div></section>`;
    },
    start(root) {
      if (watch) { watch(); watch = null; }
      const map = root && root.querySelector('.know-map');
      if (!map) return;
      window.Drive.car();
      const road = map.querySelector('.k-road'), stops = [...map.querySelectorAll('.k-stop')], still = window.stillPage();
      let H = 0, W = 0, lit, inner, car, mids = [], now = 0, moving = false, last = 0;
      const x = y => W / 2 + 6 * Math.sin(y / H * Math.PI * 3);
      const put = y => {
        const turn = Math.atan2(4, x(y + 2) - x(y - 2)) * 180 / Math.PI + 90;
        car.style.transform = `translate(${x(y)}px,${y}px) rotate(${turn}deg)`;
        const white = y + STOP * Math.max(0, 1 - (H - STOP - y) / 60);     // the last bit in front of the parked car is white too
        lit.style.transform = `translateY(${white - H}px)`; inner.style.transform = `translateY(${H - white}px)`;
        stops.forEach((s, i) => { if (y >= mids[i]) s.classList.add('on'); });
      };
      /* The road is as long as the words beside it, so it is drawn to measure
         (and again when the fonts come in or the phone is turned). */
      const draw = () => {
        const h = map.offsetHeight, w = road.offsetWidth;
        if (!h || (h === H && w === W)) return;
        H = h; W = w;
        let d = `M${x(16)} 16`; for (let y = 20; y <= H - 16; y += 4) d += `L${x(y).toFixed(1)} ${y}`;
        const svg = (c, wide, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
        const box = paths => `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${paths}</svg>`;
        road.innerHTML = `${box(svg('#1f1f31', 30))}<div class="k-lit"><div>${box(svg('#f6f4ee', 30) + svg('#111', 2.2, 'stroke-dasharray="8 9" style="stroke-linecap:butt"'))}</div></div><svg class="k-car" viewBox="-50 -84 100 168"><use href="#ucar" x="-50" y="-84" width="100" height="168"/></svg>`;
        lit = road.querySelector('.k-lit'); inner = lit.firstChild; car = road.querySelector('.k-car');
        const top = map.getBoundingClientRect().top;
        mids = stops.map(s => { const r = s.getBoundingClientRect(); return Math.min(r.top - top + r.height / 2 - 14, H - STOP); });
        if (still) far = 1;
        now = START + far * (H - STOP - START);
        put(now);
      };
      /* The car follows the reader down the page and never goes back up. With the
         whole road on screen it drives to the end. */
      const goal = () => {
        const r = map.getBoundingClientRect();
        if (r.top > innerHeight * .85) return now;
        return Math.max(now, r.bottom <= innerHeight ? H - STOP : Math.min(H - STOP, innerHeight * .66 - r.top));
      };
      const step = at => {
        if (!map.isConnected) return;
        const gap = goal() - now, dt = Math.min(.05, (at - last) / 1000 || .016);
        last = at;
        if (gap < .5) { moving = false; return; }
        now += Math.min(gap, SPEED * dt, Math.max(gap * 5 * dt, .3));
        far = (now - START) / (H - STOP - START);
        put(now);
        requestAnimationFrame(step);
      };
      const wake = () => { if (!still && H && !moving && goal() - now >= .5) { moving = true; last = 0; requestAnimationFrame(step); } };
      draw(); wake();
      const size = new ResizeObserver(() => { draw(); wake(); });
      size.observe(map);
      addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);
      watch = () => { size.disconnect(); removeEventListener('scroll', wake); removeEventListener('resize', wake); };
    },
  };
})();
