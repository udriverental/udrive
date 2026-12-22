// ─────────────────────────────────────────────────────────────
//  THE BOOKING POP-UP OF THE HOME PAGE (Dec 2026), looks in book-pop.css
//
//  It holds everything on one screen: price and green button stand still at the
//  bottom, the calendar (RoadCal) opens inside it, and a finger can pull it away.
//  Its height is that of the longer of the two, the form or the calendar, so
//  nothing jumps when one takes the other's place. What still doesn't fit (many
//  pickup places) scrolls above the price.
//  What it says and sends is in index.html, the trip in trip.js.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  const $ = id => document.getElementById(id), bg = $('modal-bg'), dark = bg.querySelector('.modal-dark'), box = $('modal'), body = $('modal-in'), foot = bg.querySelector('.modal-foot'), legs = $('trip-dates'), wrap = $('modal-cal');
  const fades = [bg.querySelector('.modal-place'), $('summary'), bg.querySelector('.modal-note')], sub = $('modal-sub');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), still = () => window.stillPage();
  const small = () => !matchMedia('(min-width: 600px) and (min-height: 560px)').matches;      // from the bottom, as in book-pop.css
  let isOpen = false, picking = false, y = 0, run = null, dim = null, q = 0, turn = null, up = 0, hides = fades, later = 0, back = null, cal = null;

  /* ── Place for everything ── */
  const GAP = 11, HEAD = 60;                 // over the calendar, and its months and weekdays
  function size() {
    if (!isOpen) return;
    const max = bg.clientHeight - (small() ? 14 : 48), rel = e => e.getBoundingClientRect().top - box.getBoundingClientRect().top;
    lay(0); const at = body.scrollTop; body.scrollTop = 0; box.style.height = 'auto';
    const form = box.offsetHeight, bar = foot.offsetHeight, days = legs.offsetHeight;
    /* Little room: the line with the car goes too while the calendar is there. A phone on its side: the dates as well. */
    const all = t => t + HEAD + 36 * 6 + 8 + bar, row = (h, t) => Math.floor((h - t - HEAD - 8 - bar) / 6);
    let top = rel(sub) + sub.offsetHeight + 14, under = top + days + GAP; hides = fades;
    if (all(under) > max) { top = rel(sub); under = top + days + GAP; hides = [...fades, sub]; }
    if (row(max, under) < 24) { under = rel(sub) + 4; hides = [...fades, sub, legs]; }
    const h = Math.min(max, Math.max(form, all(under))); box.style.height = h + 'px'; body.scrollTop = at;
    up = top - rel(legs); wrap.style.top = under + 'px';
    if (cal) cal.row(clamp(row(h, under), 22, 36));
    box.classList.toggle('long', body.scrollHeight > body.clientHeight + 1); topped();
    lay(picking ? 1 : 0);
  }
  const topped = () => box.classList.toggle('top', body.scrollTop <= 0);
  body.addEventListener('scroll', topped, { passive: true });
  /* 0 = the form, 1 = the calendar. The dates glide up, the rest makes room. */
  function lay(v) {
    q = v; legs.style.transform = v ? `translateY(${up * v}px)` : '';
    for (const e of [...fades, sub, legs]) e.style.opacity = v && hides.includes(e) ? clamp(1 - v * 2.2, 0, 1) : '';
    wrap.style.opacity = clamp(v * 2 - .8, 0, 1); wrap.style.transform = `translateY(${26 * (1 - v)}px)`;
  }
  function fold(on, leg) {
    clearTimeout(later);
    if (on) {
      if (!cal) cal = RoadCal(wrap, { live: (a, b) => calcSummary(a, b), set });
      if (!picking) { picking = true; box.classList.add('picking'); const from = q; size(); lay(from); }
      cal.open($('m-pd').value, $('m-rd').value, leg);
    } else if (!picking) return;
    picking = on; for (const e of fades) e.inert = on;
    if (!on) Trip.setLeg('');
    if (turn) turn.stop(); const me = turn = Hand.spring(q, +on, 0, lay, { response: .34, rest: .002 });
    me.done.then(() => { if (turn === me && !picking) box.classList.remove('picking'); });
  }
  /* Both days are there: the calendar goes, as it always did. Not while a finger is on it. */
  function set(a, b, more) { Trip.choose(a, b); clearTimeout(later); Trip.setLeg(b && !more ? '' : 'rd'); if (b && !more) later = setTimeout(() => fold(false), still() ? 0 : 720); }
  wrap.addEventListener('pointerdown', () => clearTimeout(later));
  Trip.onLeg = leg => fold(!!leg, leg);

  /* ── It comes and goes ── */
  const lift = v => { y = v; box.style.transform = v ? `translateY(${v}px)` : ''; dark.style.opacity = clamp(1 - Math.max(0, v) / box.offsetHeight, 0, 1); };
  const halt = () => { if (run) run.stop(); if (dim) dim.stop(); run = dim = null; box.getAnimations().forEach(a => a.cancel()); dark.getAnimations().forEach(a => a.cancel()); };
  const rest = on => { for (const e of document.body.children) if (e !== bg && !/^(SCRIPT|STYLE)$/.test(e.tagName)) e.inert = on; document.body.style.overflow = on ? 'hidden' : ''; };
  const gone = () => { if (isOpen) return; bg.classList.remove('open'); lift(0); };
  window.BookPop = {
    open() {
      Asked.hush(true); halt(); clearTimeout(later); const was = isOpen, from = bg.classList.contains('open') ? y : null; back = document.activeElement; isOpen = true;
      picking = false; if (turn) turn.stop(); box.classList.remove('picking'); for (const e of fades) e.inert = false; lay(0);
      BookPop.words(); bg.classList.add('open'); size(); body.scrollTop = 0; if (was) return;
      rest(true);
      if (still()) lift(0);
      else if (small()) { const h = box.offsetHeight; lift(from === null ? h : from); run = Hand.spring(y, 0, 0, lift, { response: .36 }); }
      else { lift(0); dark.animate([{ opacity: 0 }, { opacity: 1 }], 220); box.animate([{ transform: 'translateY(20px) scale(.98)', opacity: 0 }, {}], { duration: 280, easing: 'cubic-bezier(.16,1,.3,1)' }); }
      box.focus({ preventScroll: true });
    },
    /* at once: nobody sees it (WhatsApp is in front). v: the finger's speed. */
    close(at, v = 0) {
      if (!isOpen) return; isOpen = false; halt(); clearTimeout(later); rest(false);
      if (back && back.isConnected) back.focus({ preventScroll: true });
      if (at === true || still()) return gone();
      const h = box.offsetHeight + 20;
      if (v || (small() && y)) { run = Hand.spring(y, h, Math.max(v, 700), lift); run.done.then(gone); }
      else if (small()) { run = Hand.tween(200, k => lift(h * k * k)); run.done.then(gone); }
      else { dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }); box.animate([{}, { opacity: 0, transform: 'scale(.97)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' }).finished.then(() => { if (!isOpen) { halt(); gone(); } }, () => {}); }
    },
    /* The price at the bottom: text, what it is for, and whether there is one at all. */
    price(text, what, priced) {
      const b = $('s-total'), was = b.textContent; b.classList.toggle('ask', !priced); b.textContent = text; $('s-for').textContent = what;
      if (was && was !== text && isOpen && !still()) b.animate([{ opacity: .3, transform: 'translateY(6px)' }, {}], { duration: 200, easing: 'cubic-bezier(.16,1,.3,1)' });
    },
    /* Something has to be filled in: the form comes back and shows it in red (Trip.check). */
    missing() { fold(false); },
    words() { $('s-send').textContent = Trip.str().send; bg.querySelector('.modal-close-btn').setAttribute('aria-label', Trip.str().close); if (picking && cal) cal.words(); size(); },
  };
  dark.addEventListener('click', () => BookPop.close());
  /* From anywhere on it, once what is inside stands at its top. A finger that goes up scrolls as always. */
  let y0 = 0;
  Hand.drag(box, { axis: 'y', touch: true, can: d => small() && (y > 0 || (d > 0 && (picking || body.scrollTop <= 0))), start() { clearTimeout(later); halt(); y0 = y; }, move(dx, dy) { const v = y0 + dy; lift(v < 0 ? v * .25 : v); }, end(dx, dy, v) { if (y > 120 || y + Hand.flick(v.vy) > box.offsetHeight / 2) BookPop.close(false, Math.max(v.vy, 1)); else run = Hand.spring(y, 0, v.vy, lift); } });
  document.addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') { if (picking) fold(false); else BookPop.close(); }
  });
  let wide = innerWidth, high = innerHeight; addEventListener('resize', () => { if (innerWidth !== wide || Math.abs(innerHeight - high) > 40) { wide = innerWidth; high = innerHeight; size(); } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
})();
