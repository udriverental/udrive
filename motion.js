// ─────────────────────────────────────────────────────────────
//  WHAT MOVES ON EVERY PAGE (Dec 2026), looks in motion.css
//
//   Drive    the logo from the reels: a little car paints the U while the
//            cars load
//   Photos   a row of photos that moves with the finger
//   Opening  the photo of the car you tap grows into that car's page
//
//  Nothing here holds a page back: the cars show the moment they are in, and
//  a phone set to "reduce motion" gets the same pages standing still.
//  Used by index.html, car.html and book.html (home-motion.js has the rest of
//  the home page).
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.stillPage = still;

  /* ── The car ── (one drawing for the logo and for the road on the home page) */
  const DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
    + '<linearGradient id="uc-paint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#141416"/><stop offset=".5" stop-color="#3a3a3f"/><stop offset="1" stop-color="#141416"/></linearGradient>'
    + '<linearGradient id="uc-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9bccb"/><stop offset="1" stop-color="#3e4a56"/></linearGradient>'
    + '<symbol id="ucar" viewBox="-50 -84 100 168"><rect x="-44" y="-56" width="10" height="24" rx="3" fill="#0b0b0b"/><rect x="34" y="-56" width="10" height="24" rx="3" fill="#0b0b0b"/><rect x="-45" y="32" width="11" height="26" rx="3" fill="#0b0b0b"/><rect x="34" y="32" width="11" height="26" rx="3" fill="#0b0b0b"/><path d="M0-78C22-78 34-70 36-52L38-20C40-6 40 10 39 30L38 58C37 72 26 78 0 78C-26 78-37 72-38 58L-39 30C-40 10-40-6-38-20L-36-52C-34-70-22-78 0-78Z" fill="url(#uc-paint)"/><rect x="-10" y="-77" width="5" height="154" fill="#ee7531"/><rect x="5" y="-77" width="5" height="154" fill="#ee7531"/><path d="M-27-30C-14-36 14-36 27-30L23-8C10-11-10-11-23-8Z" fill="url(#uc-glass)"/><path d="M-23-8C-10-11 10-11 23-8L24 26C10 28-10 28-24 26Z" fill="#18181a"/><rect x="-10" y="-9" width="5" height="36" fill="#ee7531"/><rect x="5" y="-9" width="5" height="36" fill="#ee7531"/><path d="M-24 26C-10 28 10 28 24 26L21 40C8 43-8 43-21 40Z" fill="#44505c"/><path d="M-30-64Q-24-73-13-75L-14-70Q-23-68-29-61Z" fill="#fffbe6"/><path d="M30-64Q24-73 13-75L14-70Q23-68 29-61Z" fill="#fffbe6"/><path d="M-30 69Q0 79 30 69" fill="none" stroke="#ff3b30" stroke-width="3.5" stroke-linecap="round"/></symbol></defs></svg>';
  const car = () => { if (!document.getElementById('ucar')) document.body.insertAdjacentHTML('afterbegin', DEFS); };

  /* ── Drive ──
     The path, the timing and the slide in the bend are those of the logo film
     (Logos/udrive-logo-animation). It goes round until it is taken off the page. */
  const D = 'M308 208L308 515A162 162 0 0 0 632 515L632 208', ARM = 307, R = 162, LEN = ARM * 2 + Math.PI * R, SKEW = Math.tan(-10.7 * Math.PI / 180);
  const KEYS = [[.45, -.3, 0], [.85, .27, 1.7], [1.38, .7, .6], [1.66, 1, 1.7], [1.86, 1.38, 2.1]];   // seconds, how far, how fast
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const along = s => {
    if (s <= KEYS[0][0]) return KEYS[0][1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      const [t0, p0, v0] = KEYS[i], [t1, p1, v1] = KEYS[i + 1];
      if (s <= t1) { const h = t1 - t0, k = (s - t0) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * p0 + (k3 - 2 * k2 + k) * h * v0 + (-2 * k3 + 3 * k2) * p1 + (k3 - k2) * h * v1; }
    }
    return 1.38 + (s - 1.86) * 2.1;
  };
  const point = p => {
    const d = p * LEN; let x, y;
    if (d <= ARM) [x, y] = [308, 208 + d];
    else if (d <= ARM + Math.PI * R) { const a = Math.PI - (d - ARM) / R; [x, y] = [470 + R * Math.cos(a), 515 + R * Math.sin(a)]; }
    else [x, y] = [632, 515 - (d - ARM - Math.PI * R)];
    return [x + SKEW * (y - 515), y];
  };
  const drift = p => 58 * Math.pow(Math.sin(Math.PI * clamp((p - .26) / .46, 0, 1)), 1.1);
  let uid = 0;
  window.Drive = {
    car,
    /* What a page shows while it waits. The words are read out at once and
       appear under the logo when it takes long. */
    html: words => `<div class="u-wait" role="status"><span class="u-drive" aria-hidden="true"></span><span class="u-words">${words}</span></div>`,
    start(root) {
      const el = root && root.querySelector('.u-drive');
      if (!el || el.firstChild) return;
      car();
      const id = 'ud' + ++uid;
      el.innerHTML = `<svg viewBox="0 0 947 965"><defs><clipPath id="${id}c"><rect width="947" height="965" rx="172"/></clipPath><mask id="${id}m" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1400" height="1400"><path class="u-m" d="${D}" fill="none" stroke="#fff" stroke-width="240" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/></mask></defs><rect width="947" height="965" rx="172" fill="#ee7531"/><g class="u-road" transform="translate(470 515) skewX(-10.7) translate(-470 -515)"><path class="u-r" d="${D}" fill="none" stroke="#fff" stroke-width="210" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/><g mask="url(#${id}m)"><path d="${D}" fill="none" stroke="#111" stroke-width="14" pathLength="1000" stroke-dasharray="48 51"/></g></g><g clip-path="url(#${id}c)"><g class="u-c"><use href="#ucar" x="-55" y="-92.4" width="110" height="184.8"/></g></g></svg>`;
      const white = el.querySelector('.u-r'), dashes = el.querySelector('.u-m'), road = el.querySelector('.u-road'), c = el.querySelector('.u-c');
      const draw = s => {
        const p = along(s), [x, y] = point(p), [x2, y2] = point(p + .002);
        white.setAttribute('stroke-dashoffset', 1 - clamp(p, 0, 1)); dashes.setAttribute('stroke-dashoffset', 1 - clamp(p - .04, 0, 1));
        c.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.atan2(y2 - y, x2 - x) * 180 / Math.PI + 90 - drift(p)).toFixed(1)})`);
      };
      if (still()) { draw(3); return; }
      const t0 = performance.now(), ROUND = 2.75;      // seconds: the drive, a rest on the finished U, and again
      const step = now => {
        if (!el.isConnected) return;
        const t = (now - t0) / 1000, s = t % ROUND;
        draw(.34 + s * .86);
        road.setAttribute('opacity', s > 2.5 ? ((ROUND - s) / .25).toFixed(2) : 1);
        requestAnimationFrame(step);
      };
      draw(.34); requestAnimationFrame(step);
    },
    /* The cars are in: the logo drives off while they come up under it. */
    leave(root) {
      const el = root && root.querySelector('.u-wait .u-drive');
      if (!el || still() || !el.animate) return;
      const at = el.getBoundingClientRect(), copy = el.cloneNode(true);
      copy.style.cssText = `position:absolute;left:${at.left + scrollX}px;top:${at.top + scrollY}px;width:${at.width}px;margin:0;z-index:40;pointer-events:none`;
      document.body.append(copy);
      copy.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-26px) scale(.84)' }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).onfinish = () => copy.remove();
    },
  };

  /* ── Photos ──
     The phone scrolls the row itself and stops at every photo, so it moves with
     the finger from the first pixel, can be caught again and never blocks
     scrolling the page. A row is .ph-row with a .ph for each photo. A photo that
     waits has its address in data-src, and a small copy (data-small) that shows
     until it is in. The row says which photo is in front: `ph:turn`. */
  const rtl = row => getComputedStyle(row).direction === 'rtl';
  const LESS = !!(navigator.connection && navigator.connection.saveData);   // the phone's "use less data" switch: nothing ahead of time
  window.Photos = {
    at: row => row.phAt || 0,
    img: (row, i) => (row.children[i] ? row.children[i].querySelector('img') : null),
    load(row, i) {
      const img = this.img(row, i), url = img && img.dataset.src;
      if (!url) return;
      delete img.dataset.src;
      const fresh = !img.getAttribute('src');
      if (fresh && img.animate) { img.style.opacity = 0; img.addEventListener('load', () => { img.style.opacity = ''; if (!still()) img.animate([{ opacity: 0 }, { opacity: 1 }], 200); }, { once: true }); img.addEventListener('error', () => { img.style.opacity = ''; }, { once: true }); }
      img.src = url;
    },
    small(row, i) { const p = row.children[i]; if (p && p.dataset.small) { p.style.backgroundImage = `url("${p.dataset.small}")`; delete p.dataset.small; } },
    /* Someone is on photo i: what they can reach next. */
    near(row, i) {
      const n = row.children.length;
      if (n < 2) return;
      this.load(row, i);
      for (const d of [1, -1, 2]) this.small(row, (i + d + n) % n);
      if (!LESS) { this.load(row, (i + 1) % n); if (i > 0) this.load(row, i - 1); }
    },
    go(row, i, smooth = true) {
      const x = row.clientWidth * i * (rtl(row) ? -1 : 1);
      row.scrollTo({ left: x, behavior: smooth && !still() ? 'smooth' : 'instant' });
      if (!smooth) this._turned(row);
    },
    /* The arrows. Past the last photo it starts again behind a short fade. */
    step(row, d) {
      const n = row.children.length, to = this.at(row) + d;
      if (n < 2) return;
      if (to >= 0 && to < n) { this.near(row, to); this.go(row, to); return; }
      const t = (to + n) % n;
      this.near(row, t);
      if (still() || !row.animate) { this.go(row, t, false); return; }
      row.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' }).onfinish = e => { this.go(row, t, false); e.target.cancel(); row.animate([{ opacity: 0 }, { opacity: 1 }], 200); };
    },
    _turned(row) {
      const w = row.clientWidth, i = w ? clamp(Math.round(Math.abs(row.scrollLeft) / w), 0, row.children.length - 1) : 0;
      if (i === this.at(row)) return;
      row.phAt = i;
      this.near(row, i);
      row.dispatchEvent(new CustomEvent('ph:turn', { bubbles: true, detail: i }));
    },
  };
  /* One listener for all rows: `scroll` doesn't bubble, so it is caught on the way down. */
  document.addEventListener('scroll', e => { const r = e.target; if (r.classList && r.classList.contains('ph-row')) Photos._turned(r); }, { capture: true, passive: true });
  document.addEventListener('touchstart', e => { const r = e.target.closest && e.target.closest('.ph-row'); if (r) Photos.near(r, Photos.at(r)); }, { passive: true });

  /* On a touch screen the arrows let the finger through (motion.css), so a swipe
     can start on top of one. A tap there still turns the photo. */
  document.addEventListener('click', e => {
    const row = e.target.closest && e.target.closest('.ph-row');
    if (!row || matchMedia('(hover: hover)').matches) return;
    const arrow = [...row.parentElement.querySelectorAll('.slide-btn, .gal-prev, .gal-next')].find(b => { const r = b.getBoundingClientRect(); return r.width && Math.abs(e.clientX - r.left - r.width / 2) < r.width / 2 + 6 && Math.abs(e.clientY - r.top - r.height / 2) < r.height / 2 + 6; });
    if (arrow) { e.preventDefault(); e.stopPropagation(); arrow.click(); }
  }, true);

  /* ── Opening ──
     The browser carries the photo over to the next page and grows it there
     (view transitions: iPhones from iOS 18.2, Chrome). Anywhere else the car's
     page simply opens, at once, because the list came along (savedAppCars). */
  const keep = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
  const take = k => { try { const v = JSON.parse(sessionStorage.getItem(k) || 'null'); sessionStorage.removeItem(k); return v; } catch { return null; } };
  window.Opening = {
    /* The photo in front on the card, for the car's page: which one, the copy the
       phone already has, and whether the first one is a tall photo. */
    from(card) {
      document.querySelectorAll('.is-opening').forEach(e => e.classList.remove('is-opening'));
      const box = card.querySelector('.car-img-wrap'), row = box.querySelector('.ph-row'), i = row ? Photos.at(row) : 0;
      const img = row ? Photos.img(row, i) : box.querySelector('img'), first = row ? Photos.img(row, 0) : img;
      box.classList.add('is-opening');
      keep('udriveOpen', { id: card.dataset.carid || '', i, src: img && img.complete && img.naturalWidth ? img.currentSrc : '', tall: !!first && first.naturalHeight > first.naturalWidth });
    },
    arrived: () => take('udriveOpen'),
    leaving: (id, i) => keep('udriveBack', { id, i }),
    back: () => take('udriveBack'),
  };
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const card = e.target.closest && e.target.closest('a.car-card');
    if (card && card.querySelector('.car-img-wrap')) Opening.from(card);
  });
})();
