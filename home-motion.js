// ─────────────────────────────────────────────────────────────
//  WHAT MOVES ON THE HOME PAGE (Dec 2026), looks in home-motion.css
//
//   Glide   pick a car type and the cars slide to their place
//   Clip    the coast behind the title
//   Road    the car that drives down the page as you scroll
//
//  Loads after motion.js. "Reduce motion" on the phone: no clip, nothing
//  slides, and the road is drawn whole with the car at its end.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  const SPRING = 'cubic-bezier(.16,1,.3,1)', clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ── Glide ──
     change() shows and hides cards (and may give them another size). Measured
     before and after, so a second tap carries on from where the cards are. Only
     cards near the screen move; the rest are simply there. */
  window.Glide = function (grid, change) {
    const tall = innerHeight, seen = r => r.width && r.bottom > -tall / 2 && r.top < tall * 1.5;
    const cards = [...grid.querySelectorAll('.car-card')], was = new Map();
    cards.forEach(c => { const r = c.getBoundingClientRect(); if (!c.hidden && !c.classList.contains('is-going') && seen(r)) was.set(c, r); });
    cards.forEach(c => { if (c.goneNow) c.goneNow(); (c.glide || []).forEach(a => a.cancel()); c.glide = []; });
    change();
    if (stillPage() || !grid.animate) return;
    const box = grid.getBoundingClientRect(); let k = 0;
    const move = (c, frames, o) => { const a = c.animate(frames, { easing: SPRING, fill: 'backwards', ...o }); c.glide.push(a); return a; };
    cards.filter(c => !c.hidden).forEach(c => {
      const to = c.getBoundingClientRect(), from = was.get(c);
      if (!seen(to)) return;
      k++;
      if (!from) { move(c, [{ opacity: 0, transform: 'scale(.92)' }, {}], { duration: 380, delay: 90 + Math.min(k, 8) * 24 }); return; }
      const x = from.left - to.left, y = from.top - to.top, s = from.width / to.width;
      if (Math.abs(x) + Math.abs(y) > 1 || Math.abs(s - 1) > .01) move(c, [{ transformOrigin: '0 0', transform: `translate(${x}px,${y}px) scale(${s})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 520 });
    });
    /* The ones that leave fade where they stood, out of the way of the others. */
    cards.filter(c => c.hidden && was.has(c)).forEach(c => {
      const r = was.get(c);
      c.hidden = false; c.classList.add('is-going');
      Object.assign(c.style, { left: r.left - box.left + 'px', top: r.top - box.top + 'px', width: r.width + 'px' });
      c.goneNow = () => { c.goneNow = null; c.hidden = true; c.classList.remove('is-going'); Object.assign(c.style, { left: '', top: '', width: '' }); };
      const a = move(c, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.94)' }], { duration: 170, easing: 'ease-out', fill: 'forwards' });
      a.onfinish = () => { if (c.goneNow) c.goneNow(); a.cancel(); };
    });
  };

  /* The orange button slides from one type to the next. Three parts, so only
     its middle stretches and the round ends stay round. */
  window.slideTab = function (from, to) {
    const tabs = to.parentElement;
    tabs.querySelectorAll('.tab-pill').forEach(p => p.remove());
    if (!from || from === to || stillPage() || !to.animate) return;
    const pill = document.createElement('span'), cap = to.offsetHeight / 2;
    pill.className = 'tab-pill'; pill.innerHTML = '<i></i><b></b><i></i>';
    pill.style.setProperty('--cap', cap + 'px');
    const at = b => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth }), a = at(from), z = at(to), o = { duration: 420, easing: SPRING, fill: 'both' };
    tabs.append(pill);
    tabs.classList.add('is-gliding');
    const [l, m, r] = pill.children, put = (e, f) => e.animate([f(a), f(z)], o);
    put(l, p => ({ transform: `translate(${p.x}px,${p.y}px)` }));
    put(m, p => ({ transform: `translate(${p.x + cap}px,${p.y}px) scaleX(${(p.w - cap * 2) / 100})` }));
    put(r, p => ({ transform: `translate(${p.x + p.w - cap}px,${p.y}px) ` })).onfinish = () => { if (!pill.isConnected) return; tabs.classList.remove('is-gliding'); pill.remove(); };
  };

  /* ── Clip ──
     A still picture until the cars are in, so it never holds them up; then the
     same view starts to move. Not on "use less data" or a slow line. */
  window.startClip = function () {
    const box = document.querySelector('.top-clip'), line = navigator.connection || {};
    if (!box || box.firstChild || stillPage() || line.saveData || /2g|3g/.test(line.effectiveType || '')) return;
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', src: `/brand_assets/coast${matchMedia('(min-width: 700px)').matches ? '-wide' : ''}.mp4?v=1` });
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.addEventListener('playing', () => v.classList.add('on'), { once: true });
    box.append(v);
    /* Off the screen it rests. */
    new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting) v.play().catch(() => { /* low power mode: the picture stays */ }); else v.pause(); }).observe(box);
  };

  /* ── Road ──
     The car stands a little under the middle of the screen while the page
     scrolls past it. Everything is moved, nothing is painted again: the white
     road lies in a window (.r-lit) whose lower edge follows the car. */
  const P = 'M195 28C195 100 300 110 300 230C300 350 90 360 90 500C90 640 300 650 300 800C300 950 90 950 90 1120C90 1296 195 1276 195 1376L195 1404', START = 40, END = 1392, TALL = 1440;
  const road = document.querySelector('.road-map');
  if (road) {
    const svg = (paths) => `<svg viewBox="0 0 390 ${TALL}" aria-hidden="true">${paths}</svg>`, line = (c, w, more = '') => `<path d="${P}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
    road.insertAdjacentHTML('afterbegin', `<div class="r-dark">${svg(line('#191926', 52))}</div><div class="r-lit"><div>${svg(line('#f6f4ee', 52) + line('#111', 3.5, 'stroke-dasharray="14 15" style="stroke-linecap:butt"'))}</div></div>`);
    road.insertAdjacentHTML('beforeend', '<svg class="r-car" viewBox="-50 -84 100 168" aria-hidden="true"><use href="#ucar" x="-50" y="-84" width="100" height="168"/></svg>');
    if (!document.getElementById('ucar')) window.Drive.car();
    const lit = road.querySelector('.r-lit'), inner = lit.firstChild, car = road.querySelector('.r-car'), stops = [...road.querySelectorAll('.r-stop')];
    const pts = (() => { const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('d', P); const L = q.getTotalLength(); return Array.from({ length: 401 }, (_, i) => { const p = q.getPointAtLength(L * i / 400); return [p.x, p.y]; }); })();
    const put = y => {
      const u = road.offsetHeight / TALL, off = (road.offsetWidth - 390 * u) / 2;
      let i = 1; while (i < 400 && pts[i][1] < y) i++;
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], k = clamp((y - y0) / (y1 - y0 || 1), 0, 1), a = pts[Math.max(0, i - 5)], b = pts[Math.min(400, i + 5)];
      car.style.transform = `translate(${off + (x0 + (x1 - x0) * k) * u}px,${y * u}px) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI + 90}deg)`;
      lit.style.transform = `translateY(${(y - TALL) * u}px)`; inner.style.transform = `translateY(${(TALL - y) * u}px)`;
      stops.forEach(s => s.classList.toggle('on', y > Number(s.dataset.y)));
    };
    if (stillPage()) { put(END); addEventListener('resize', () => put(END)); }
    else {
      let now = START, ticking = false, near = false;
      const goal = () => clamp((innerHeight * .58 - road.getBoundingClientRect().top) / (road.offsetHeight / TALL), START, END);
      /* A mouse wheel jumps, a car doesn't: it closes most of the gap each frame. */
      const step = () => { const to = goal(); now = Math.abs(to - now) < .5 ? to : now + (to - now) * .28; put(now); if (near && now !== to) requestAnimationFrame(step); else ticking = false; };
      const wake = () => { if (near && !ticking) { ticking = true; requestAnimationFrame(step); } };
      put(START);
      new IntersectionObserver(e => { near = e[e.length - 1].isIntersecting; if (near) wake(); }, { rootMargin: '20% 0px' }).observe(road);
      addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);
    }
  }
})();
