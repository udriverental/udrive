// ─────────────────────────────────────────────────────────────
//  THE TRIP AS A ROAD (Dec 2026), looks in trip-road.css
//
//   Hand      what follows a finger: a drag, and a spring that carries its speed
//   RoadCal   the one calendar of the site: tap the pickup day, the UDrive car
//             lands on it, pull it (or tap) to the return day
//   TripSheet that calendar over the page: from "When do you come?" on the home
//             page, from the Pickup / Return boxes on a car's page
//   TripPrice every car shows the price of the chosen trip
//   Asked     back from WhatsApp: the stamp on the car, and the way back there
//
//  The trip itself (dates, times, the rule for days, what is remembered) lives in
//  trip.js, loaded before this. A day in here is a whole number (days since
//  1970), so the clocks going back can't move it. Arabic: `s` runs along the
//  week from its first day, and only px() turns it round for the screen.
//  Used by index.html and car.html, never on a link sent to a client (focus=1).
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (!window.Trip) return;       // trip.js did not arrive: the cars show without this, Reserve opens WhatsApp (plainWA on both pages)
  const still = () => window.stillPage(), rtl = () => document.documentElement.dir === 'rtl';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const EASE = 'cubic-bezier(.16,1,.3,1)', flick = v => v * .499;      // where a flick would come to rest
  const el = (cls, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const anim = (e, frames, o) => (still() || !e.animate ? null : e.animate(frames, { easing: EASE, fill: 'backwards', ...o }));

  /* ── Hand ── */
  const Hand = window.Hand = {
    swallow: false,                 // a drag has just ended: its click is not a tap
    flick,
    spring(from, to, v, f, { response = .32, rest = .5 } = {}) {
      let on = true, x = from, last = performance.now(), spare = 0, done; const w = 2 * Math.PI / response;
      const run = { to, stop() { on = false; }, done: new Promise(r => { done = r; }) };
      const step = now => {
        if (!on) return;
        spare += Math.min((now - last) / 1000, .05); last = now;
        while (spare >= 1 / 240) { v += (-w * w * (x - run.to) - 2 * w * v) / 240; x += v / 240; spare -= 1 / 240; }
        if (still() || (Math.abs(x - run.to) < rest && Math.abs(v) < rest * 10)) { on = false; f(run.to); done(); return; }
        f(x); requestAnimationFrame(step);
      };
      if (still()) { on = false; f(to); done(); } else requestAnimationFrame(step);
      return run;
    },
    tween(ms, f, ease = k => k) {
      let on = true, done; const run = { stop() { on = false; }, done: new Promise(r => { done = r; }) }, t0 = performance.now();
      const step = now => { if (!on) return; const k = clamp((now - t0) / ms, 0, 1); f(ease(k)); if (k < 1) requestAnimationFrame(step); else { on = false; done(); } };
      if (still()) { on = false; f(1); done(); } else { f(ease(0)); requestAnimationFrame(step); }
      return run;
    },
    /* One finger (or the mouse) in one direction: 'x', 'y' or 'xy'. can() decides at the first clear movement
       whether it is ours; if not, the page scrolls as always. A second finger or the phone's own swipe from the
       left edge ends it. */
    drag(e, { axis = 'x', touch = false, can = () => true, start = () => {}, move, end = () => {} }) {
      let id = null, x0 = 0, y0 = 0, on = false, smp = [], sx = 0, sy = 0;
      const main = (a, b) => (axis === 'y' ? [b, a] : [a, b]);
      const mine = (a, b) => axis === 'xy' || Math.abs(a) > Math.abs(b) * 1.1;
      e.addEventListener('pointerdown', ev => { if (id !== null || ev.button || (touch && ev.pointerType === 'mouse') || (ev.pointerType === 'touch' && ev.clientX < 24)) return; id = ev.pointerId; x0 = ev.clientX; y0 = ev.clientY; on = false; smp = []; far(addEventListener); });
      e.addEventListener('pointermove', ev => {
        if (ev.pointerId !== id) return;
        let dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (!on) {
          if (Math.hypot(dx, dy) < 5) return;
          const [a, b] = main(dx, dy);
          if (!mine(a, b) || !can(a, ev)) { id = null; return; }
          on = true; Hand.swallow = true; try { e.setPointerCapture(id); } catch { /* already up */ }
          x0 = ev.clientX; y0 = ev.clientY; dx = dy = 0; start(ev);
        }
        smp.push({ x: ev.clientX, y: ev.clientY, t: ev.timeStamp }); if (smp.length > 40) smp.shift();
        move(dx, dy, ev);
      });
      /* A mouse can let go beside the element before the drag began: without this it would go on when it only passes over. */
      const far = f => { f('pointerup', up); f('pointercancel', up); };
      const up = ev => {
        if (id !== null && ev.pointerId !== id) return;
        far(removeEventListener); if (id === null) return;
        id = null; if (!on) return; on = false; setTimeout(() => { Hand.swallow = false; }, 60);
        const z = smp[smp.length - 1], a = z && smp.find(q => z.t - q.t <= 100), rest = !z || ev.type === 'pointercancel' || ev.timeStamp - z.t > 80 || z.t <= a.t, dt = rest ? 1 : (z.t - a.t) / 1000;
        end(ev.clientX - x0, ev.clientY - y0, { vx: rest ? 0 : (z.x - a.x) / dt, vy: rest ? 0 : (z.y - a.y) / dt, cancelled: ev.type === 'pointercancel' });
      };
      e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
      e.addEventListener('touchstart', ev => { sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; }, { passive: true });
      /* The phone decides at the very first movement whether it scrolls, before a pointer event tells us. */
      e.addEventListener('touchmove', ev => { if (ev.touches.length !== 1 || !ev.cancelable) return; const [a, b] = main(ev.touches[0].clientX - sx, ev.touches[0].clientY - sy); if (on || (id !== null && (Math.abs(a) > 3 || axis === 'xy') && mine(a, b) && can(a, ev))) ev.preventDefault(); }, { passive: false });
    },
  };
  /* Any tap right after a drag is that drag's own. */
  document.addEventListener('click', e => { if (Hand.swallow) { e.preventDefault(); e.stopPropagation(); Hand.swallow = false; } }, true);

  /* ── Days ── */
  const num = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  const isoOf = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const local = n => { const [y, m, d] = isoOf(n).split('-').map(Number); return new Date(y, m - 1, d); };
  const monthOf = n => { const d = new Date(n * 864e5); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  const MONTHS = 18, w = () => window.Trip.words, s = () => window.Trip.str();

  /* ── RoadCal ──
     live(pd, rd)  while the finger is moving (rd '' = only the pickup yet)
     set(pd, rd)   let go, or tapped
     Dates go in and out as the site has them, '2027-06-10'. */
  window.RoadCal = function (host, { live = () => {}, set = () => {} }) {
    let W = 350, C = 50, R = 36, pd = 0, rd = 0, now = today(), base = monthOf(now), m = 0, x = 0, slide = null, aim = '', held = false;
    host.classList.add('rc');
    host.innerHTML = `<div class="rc-mon"></div><div class="rc-wk" aria-hidden="true"></div><div class="rc-win"><div class="rc-strip"></div></div>`;
    const chips = host.querySelector('.rc-mon'), week = host.querySelector('.rc-wk'), strip = host.querySelector('.rc-strip');
    const px = v => (rtl() ? W - v : v);        // along the week → across the screen, and back

    /* Three months side by side, the middle one on show. Each has its own days, road, orange dot and car. */
    let pages = [0, 0, 0].map(() => {
      const e = el('rc-page', `${'<div class="rc-road"><i></i><i></i><i></i><i></i><i></i><i></i></div>'.repeat(6)}<div class="rc-dot"></div><div class="rc-days">${'<button type="button"></button>'.repeat(42)}</div><div class="rc-car"><span><svg viewBox="-50 -84 100 168" aria-hidden="true"><use href="#ucar" x="-50" y="-84" width="100" height="168"/></svg><b></b></span></div><div class="rc-bub"><b></b></div>`);
      const q = c => e.querySelector(c), p = { e, roads: [...e.querySelectorAll('.rc-road')], cells: [...q('.rc-days').children], dot: q('.rc-dot'), car: q('.rc-car'), bub: q('.rc-bub'), a: 0, z: 0, runs: {}, first: 0 };
      strip.append(e); ends(p); return p;
    });
    if (!document.getElementById('ucar')) window.Drive.car();
    const mid = () => pages[1];
    const cell = (p, n) => { const i = n - p.first, r = Math.floor(i / 7), c = i - r * 7; return { s: c * C + C / 2, y: r * R + R / 2, along: clamp(r * W + c * C + C / 2, 0, 6 * W), in: i >= 0 && i < 42 }; };
    const put = (e, v, y) => { e._s = v; e._y = y; e.style.transform = `translate(${px(v)}px,${y}px)`; };
    /* The road is one line that goes on in the next week: from a to z, counted in pixels along it. */
    const road = p => p.roads.forEach((e, r) => {
      const a = p.a - r * W, z = p.z - r * W, on = rd && z > 0 && a < W && z > a, start = Math.max(0, a - 14.5), stop = Math.max(0, W - z - 9);
      e.style.clipPath = on ? `inset(0 ${rtl() ? start : stop}px 0 ${rtl() ? stop : start}px round 14.5px)` : 'inset(0 100% 0 0)';
    });
    const paint = p => p.cells.forEach((b, i) => {
      const n = p.first + i, d = new Date(n * 864e5);
      if (b._n !== n || b._l !== document.documentElement.lang) { b._n = n; b._l = document.documentElement.lang; b.dataset.day = isoOf(n); b.textContent = d.getUTCDate(); b.setAttribute('aria-label', w().long(local(n))); }
      b.className = (monthOf(n) !== p.month ? 'out ' : '') + (n === now ? 'today ' : '') + (n === pd ? 'pick' : rd && n > pd && n <= rd ? 'on' : '');
      b.disabled = n < now; b.setAttribute('aria-pressed', n === pd || n === rd);
    });
    const halt = p => { for (const k in p.runs) p.runs[k].stop(); p.runs = {}; };
    const roof = p => { p.car.querySelector('b').textContent = pd ? new Date((rd || pd) * 864e5).getUTCDate() : ''; };
    /* Everything of a month in its place, standing still. */
    const rest = p => {
      halt(p); paint(p); if (!held) p.bub.classList.remove('on'); roof(p);
      const a = pd && cell(p, pd), z = pd && cell(p, rd || pd);
      p.dot.style.display = a && a.in ? '' : 'none'; p.car.style.display = z && z.in ? '' : 'none';
      if (!pd) { p.z = 0; road(p); return; }
      p.a = pd < p.first ? 0 : a.along; p.z = z.along; put(p.dot, a.s, a.y); put(p.car, z.s, z.y); road(p);
    };
    const load = (p, k) => { const one = Date.UTC(Math.floor((base + k) / 12), (base + k) % 12, 1) / 864e5; p.month = base + k; p.first = one - (new Date(one * 864e5).getUTCDay() + 6) % 7; p.e.style.visibility = k < 0 || k >= MONTHS ? 'hidden' : ''; rest(p); };
    const place = v => { x = v; pages.forEach((p, i) => { p.e.style.transform = `translateX(${(i - 1) * (W + 28) * (rtl() ? -1 : 1) + x}px)`; p.e.inert = i !== 1; }); };

    /* Months: the new one is there at once and only the picture catches up, so it can be caught on the way.
       It is drawn anew each time: the trip may have changed since, and after two quick taps the page beside is still an old month. */
    const chip = quick => {
      [...chips.children].forEach((c, i) => { c.classList.toggle('on', i === m); c.setAttribute('aria-pressed', i === m); });
      const b = chips.children[m]; if (!b) return;
      const c = chips.getBoundingClientRect(), r = b.getBoundingClientRect(), by = r.left + r.width / 2 - c.left - c.width / 2;
      chips.scrollBy({ left: by, behavior: quick || still() ? 'instant' : 'smooth' });
    };
    const turn = (to, v = 0) => {
      const d = Math.sign(to - m), P = (W + 28) * (rtl() ? -1 : 1);
      if (slide) slide.stop(); slide = null;
      if (d) { load(pages[1 + d], to); m = to; if (d > 0) pages.push(pages.shift()); else pages.unshift(pages.pop()); place(x + d * P); chip(); }
      const me = slide = Hand.spring(x, 0, v, place, { response: .34 });
      me.done.then(() => { if (slide === me) { slide = null; sides(); } });
    };
    const sides = () => { load(pages[0], m - 1); load(pages[2], m + 1); };
    let x1 = 0;
    Hand.drag(strip, { start() { if (slide) slide.stop(); slide = null; x1 = x; sides(); }, move(dx) { const v = x1 + dx, fwd = rtl() ? v > 0 : v < 0, wall = v && (fwd ? m === MONTHS - 1 : m === 0); place(wall ? v * .3 : v); }, end(dx, dy, v) { const go = (x + flick(v.vx)) * (rtl() ? -1 : 1); turn(clamp(m + (go < -W / 2 ? 1 : go > W / 2 ? -1 : 0), 0, MONTHS - 1), v.vx); } });
    chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) turn([...chips.children].indexOf(b)); });
    chips.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); chips.scrollLeft += e.deltaY * (rtl() ? -1 : 1); } }, { passive: false });

    /* ── One end of the trip in the hand: the car (return) or the orange dot (pickup) ── */
    const out = f => f(isoOf(pd), rd ? isoOf(rd) : '');
    const chase = (p, k, to) => { if (p.runs[k]) { p.runs[k].to = to; return; } const r = p.runs[k] = Hand.spring(p[k], to, 0, v => { p[k] = v; road(p); }, { response: .16 }); r.done.then(() => { if (p.runs[k] === r) delete p.runs[k]; }); };
    const bubble = (p, e, n, text) => { p.bub.firstChild.textContent = text || `${w().weekdayShort(local(n))} ${w().dayMonth(local(n))}${rd ? ' · ' + s().days(Trip.count(isoOf(pd), isoOf(rd))) : ''}`; const h = p.bub.offsetWidth / 2; p.bub.style.transform = `translate(${clamp(px(e._s), h, W - h) - h}px,${e._y - 54}px)`; };
    const pull = (p, car, v, y) => {
      const e = car ? p.car : p.dot; v = clamp(v, 12, W - 12); y = clamp(y, 8, R * 6 - 8); put(e, v, y);
      const r = Math.floor(y / R), n = p.first + r * 7 + Math.floor(v / C), was = pd + '/' + rd;
      if (car) { rd = n > pd ? n : 0; chase(p, 'z', rd ? r * W + v : p.a); } else { pd = clamp(n, now, rd - 1); chase(p, 'a', cell(p, pd).along); }
      if (was !== pd + '/' + rd) { paint(p); roof(p); out(live); }
      bubble(p, e, car ? rd || pd : pd);
    };
    const grab = (p, car) => { held = true; const e = car ? p.car : p.dot; for (const k of ['s', 'y', 'go']) if (p.runs[k]) { p.runs[k].stop(); delete p.runs[k]; } e.classList.add('held'); bubble(p, e, car ? rd || pd : pd); p.bub.classList.add('on'); };
    const drop = (p, car, v) => {
      const e = car ? p.car : p.dot, to = cell(p, car ? rd || pd : pd); held = false; e.classList.remove('held'); p.bub.classList.remove('on');
      if (p.runs.s) { p.runs.s.stop(); p.runs.y.stop(); }
      p.runs.s = Hand.spring(e._s, to.s, v.vx * (rtl() ? -1 : 1), q => put(e, q, e._y), { response: .3 }); p.runs.y = Hand.spring(e._y, to.y, v.vy, q => put(e, e._s, q), { response: .3 });
      chase(p, car ? 'z' : 'a', to.along); if (car && !rd) paint(p);
    };
    function ends(p) {
      [p.car, p.dot].forEach((e, i) => {
        const car = !i; let s0, y0, d0, moved = false;
        e.addEventListener('pointerdown', ev => { ev.stopPropagation(); if (ev.button || (!car && !rd)) return; moved = false; d0 = pd + '/' + rd; try { e.setPointerCapture(ev.pointerId); } catch { /* already up */ } grab(p, car); });
        for (const k of ['pointerup', 'pointercancel']) e.addEventListener(k, () => { if (!moved && e.classList.contains('held')) drop(p, car, { vx: 0, vy: 0 }); });
        /* On touch the finger also has to reach the drag code under this listener, so it hangs on the car itself. */
        Hand.drag(e, { axis: 'xy', can: () => car || !!rd, start() { moved = true; s0 = e._s; y0 = e._y; }, move: (dx, dy) => pull(p, car, s0 + dx * (rtl() ? -1 : 1), y0 + dy), end(dx, dy, v) { drop(p, car, v); keep('udrivePull', '1'); if (d0 !== pd + '/' + rd) { aim = ''; out(set); } } });
      });
    }
    /* A tap. First the pickup, then the return and the car drives there; with both there a tap starts again. Coming
       from the Pickup or the Return box (aim) it changes that one only. */
    const pick = n => {
      const p = mid(); if (n < now) return; halt(p);
      if (aim === 'rd' ? !pd || n <= pd : !pd || rd || n <= pd) {
        const stay = aim === 'pd' && rd > n; pd = n; if (!stay) rd = 0; aim = stay ? 'rd' : ''; rest(p); out(live);
        anim((stay ? p.dot : p.car.firstChild), stay ? [{ opacity: 0 }, {}] : [{ transform: 'translateY(-26px) scale(1.5)', opacity: 0 }, {}], { duration: 240 });
        if (!stay && !kept('udrivePull')) { bubble(p, p.car, pd, s().pullMe); p.bub.classList.add('on'); setTimeout(() => { if (!held && pd === n && !rd) p.bub.classList.remove('on'); }, 2600); }
        out((a, b) => set(a, b, stay));
        return;
      }
      p.bub.classList.remove('on'); const from = rd ? p.z : p.a, to = cell(p, n).along; rd = n; aim = ''; p.car.style.display = ''; paint(p); roof(p); out(live);
      p.runs.go = Hand.tween(clamp(260 + Math.abs(to - from) * .35, 260, 640), k => { const v = mix(from, to, k), r = clamp(Math.floor((v - .01) / W), 0, 5); p.z = v; road(p); put(p.car, v - r * W, r * R + R / 2); }, k => (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2));
      p.runs.go.done.then(() => { delete p.runs.go; }); out(set);
    };
    strip.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) pick(num(b.dataset.day)); });

    const size = () => { const v = strip.clientWidth - 28; if (v < 60) return false; W = v; C = W / 7; host.style.setProperty('--rh', R + 'px'); strip.querySelectorAll('.rc-road').forEach((e, i) => { e.style.top = (i % 6) * R + (R - 29) / 2 + 'px'; [...e.children].forEach((d, c) => { d.style.left = (c + 1) * C - 4.5 + 'px'; d.hidden = c === 6; }); }); return true; };
    const words = () => {
      chips.innerHTML = Array.from({ length: MONTHS }, (_, i) => { const k = base + i, d = new Date(Math.floor(k / 12), k % 12, 1); return `<button type="button" aria-label="${w().monthYear(d)}">${w().monthShort(d)}${i > 11 ? ` ${d.getFullYear()}` : ''}</button>`; }).join('');
      week.innerHTML = Array.from({ length: 7 }, (_, i) => `<span>${w().weekdayHead(new Date(2024, 0, 1 + i))}</span>`).join('');
    };
    const all = () => { if (!size()) return; load(mid(), m); sides(); place(0); };
    if (window.ResizeObserver) new ResizeObserver(() => { if (host.isConnected && strip.clientWidth - 28 !== W && !held) { all(); chip(true); } }).observe(strip);
    return {
      host,
      get held() { return held; },
      /* The trip as it stands now, on the month it starts in. from: 'pd' or 'rd', the box that was tapped. */
      open(a, b, from = '') { if (slide) slide.stop(); slide = null; now = today(); base = monthOf(now); pd = a ? num(a) : 0; rd = a && b ? num(b) : 0; aim = from; held = false; m = clamp(pd ? monthOf(from === 'rd' && rd ? rd : pd) - base : 0, 0, MONTHS - 1); words(); all(); chip(true); },
      aim(k) { aim = k; },
      row(h) { if (h === R) return; R = h; all(); },
      words() { if (held) return; words(); all(); chip(true); },
      turn: k => turn(clamp(m + k, 0, MONTHS - 1)),
    };
  };
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const kept = k => { try { return localStorage.getItem(k); } catch { return null; } };

  /* ── TripPrice ──
     A price whose digits roll to the new one. The markup stays what the page wrote until the first change. */
  const STEP = 1.5;      // from one digit to the next, in em: the serif figures of a car's page reach under their line
  const digits = '0123456789'.split('').map(d => `<b>${d}</b>`).join('');
  const Price = window.TripPrice = {
    /* What a card or the car's page writes: { num, unit } for this price a day. */
    of(ppd, trip = Trip.chosen()) { return trip ? { num: trip.days * ppd, unit: s().forDays(trip.days), days: trip.days } : { num: ppd, unit: s().perDay, days: 0 }; },
    roll(num, unit, to) {
      const text = String(to.num), was = num._to;
      if (num._text === text && unit.textContent === to.unit) return;
      num._text = text;
      const words = () => { if (unit.textContent !== to.unit) { const turnAbout = !was !== !to.days; unit.textContent = to.unit; if (turnAbout) anim(unit, [{ opacity: 0 }, {}], { duration: 220, easing: 'ease' }); } num._to = to.days; };
      if (still() || !num.animate) { num.textContent = text + '€'; num._cols = null; words(); return; }
      if (!num._cols || !num._cols[0] || !num.contains(num._cols[0].e)) { const old = num.textContent.replace(/\D/g, ''); num.innerHTML = '<span class="sr"></span><span class="roll" aria-hidden="true"><em>€</em></span>'; num._cols = []; [...old].forEach(d => col(num, +d)); }
      num.firstChild.textContent = text + '€';
      const box = num.lastChild, cols = num._cols, grow = text.length - cols.length, wd = box.lastChild.previousSibling ? box.lastChild.previousSibling.offsetWidth : 0, rest = [...cols.slice(Math.max(0, -grow)).map(c => c.e), box.lastChild];
      for (let i = grow; i > 0; i--) { col(num, 0, true); anim(cols[0].e, [{ opacity: 0 }, {}], { duration: 200 }); }
      for (let i = grow; i < 0; i++) cols.shift().e.remove();
      words();
      if (grow) { rest.forEach(e => anim(e, [{ transform: `translateX(${-grow * wd}px)` }, {}], { duration: 260 })); anim(unit, [{ transform: `translateX(${-grow * wd * (rtl() ? -1 : 1)}px)` }, {}], { duration: 260, composite: 'add' }); }
      cols.forEach((c, i) => { const from = getComputedStyle(c.in).transform, at = `translateY(${-text[i] * STEP}em)`; c.in.style.transform = at; if (c.v !== +text[i]) anim(c.in, [{ transform: from }, { transform: at }], { duration: 340 }); c.v = +text[i]; });
    },
    /* Every car on the page. trip: from the calendar while it is being pulled, else the one that is kept. */
    show(trip = Trip.chosen()) {
      document.querySelectorAll('[data-ppd]').forEach(e => { const num = e.querySelector('.car-price-num, .price-num'), unit = e.querySelector('.car-price-unit, .price-unit'); if (num && unit) Price.roll(num, unit, Price.of(+e.dataset.ppd, trip)); });
      Price.fit();
    },
    /* A long total on a narrow card stays on one line, a little smaller, so no card gets taller. */
    fit() { document.querySelectorAll('.car-price-block[data-ppd]').forEach(e => { e.classList.remove('snug'); }); [...document.querySelectorAll('.car-price-block[data-ppd]')].filter(e => e.scrollWidth > e.clientWidth + 1).forEach(e => e.classList.add('snug')); },
  };
  function col(num, v, front) { const e = el('', `<i>${digits}</i>`, 'span'), c = { e, in: e.firstChild, v }; c.in.style.transform = `translateY(${-v * STEP}em)`; num.lastChild.insertBefore(e, front ? num.lastChild.firstChild : num.lastChild.lastChild); num._cols[front ? 'unshift' : 'push'](c); }
  const trial = (pd, rd) => (rd ? { pd, rd, days: Trip.count(pd, rd) } : null);

  /* ── TripSheet ──
     show(anchor, { from, trip, total, live, set, closed }): on a phone it comes from the bottom and goes with the finger, on a larger screen it opens under the button. */
  let box = null, cal = null, opts = {}, isOpen = false, y = 0, run = null, anchor = null;
  const wide = () => innerWidth >= 700 && innerHeight >= 560;
  const lift = v => { y = v; box.style.transform = v ? `translateY(${v}px)` : ''; };
  const Sheet = window.TripSheet = {
    get open() { return isOpen; },
    show(from, o = {}) {
      if (!box) {
        box = el('ts', `<div class="ts-grab"></div><div class="ts-top"><span aria-live="polite"></span><button type="button" class="ts-done"></button></div><div class="ts-cal"></div>`);
        box.setAttribute('role', 'dialog'); box.tabIndex = -1; document.body.append(box);
        cal = RoadCal(box.querySelector('.ts-cal'), {
          live: (a, b) => { const t = trial(a, b); head(a, b); Price.show(t); if (opts.live) opts.live(a, b); },
          set: (a, b, more) => { Trip.choose(a, b); if (opts.set) opts.set(b && !more ? '' : 'rd'); },
        });
        box.querySelector('.ts-done').addEventListener('click', () => Sheet.hide());
        let y0 = 0; Hand.drag(box, { axis: 'y', touch: true, can: d => (d > 0 || y > 0) && !wide(), start() { if (run) run.stop(); y0 = y; }, move(dx, dy) { const v = y0 + dy; lift(v < 0 ? v * .25 : v); }, end(dx, dy, v) { if (y > 90 || y + flick(v.vy) > box.offsetHeight / 2) Sheet.hide(v.vy); else run = Hand.spring(y, 0, v.vy, lift); } });
        addEventListener('resize', () => { if (isOpen) at(); });
      }
      anchor = from; opts = o; isOpen = true; if (run) run.stop();
      const was = box.classList.contains('on'); box.classList.add('on'); box.setAttribute('aria-label', s().ask); box.querySelector('.ts-done').textContent = s().done; at();
      const t = o.trip ? o.trip() : Trip.chosen() || {}; cal.open(t.pd, t.rd, o.from); head(t.pd, t.rd);
      anchor.setAttribute('aria-expanded', 'true');
      if (box.classList.contains('wide')) { lift(0); if (!was) anim(box, [{ transform: 'scale(.92)', opacity: 0 }, {}], { duration: 260 }); }
      else { const h = box.offsetHeight; run = Hand.spring(was ? y : h, 0, 0, lift, { response: .36 }); if (!was && !still()) lift(h); glide(); }
      if (document.activeElement && document.activeElement.matches(':focus-visible')) box.focus({ preventScroll: true });
    },
    hide(v = null) {
      if (!isOpen) return; isOpen = false; if (run) run.stop(); anchor.setAttribute('aria-expanded', 'false');
      if (box.contains(document.activeElement)) anchor.focus({ preventScroll: true });
      const gone = () => { if (!isOpen) { box.classList.remove('on'); lift(0); } };
      /* Only the first day chosen: that is no trip yet. */
      Price.show(); if (opts.closed) opts.closed();
      if (box.classList.contains('wide')) { const a = anim(box, [{}, { transform: 'scale(.95)', opacity: 0 }], { duration: 140, easing: 'ease-in', fill: 'both' }); if (a) a.finished.then(() => { a.cancel(); gone(); }, gone); else gone(); return; }
      const h = box.offsetHeight + 20; run = v ? Hand.spring(y, h, Math.max(v, 600), lift) : Hand.tween(200, k => lift(mix(y, h, k * k)), k => k); run.done.then(gone);
    },
    words() { if (!isOpen) return; box.querySelector('.ts-done').textContent = s().done; cal.words(); const t = opts.trip ? opts.trip() : Trip.chosen() || {}; head(t.pd, t.rd); },
  };
  function head(a, b) {
    const top = box.querySelector('.ts-top'), t = top.firstChild, d = i => w().dayMonth(local(num(i))); top.classList.toggle('set', !!b);
    t.textContent = b ? `${d(a)} ${rtl() ? '←' : '→'} ${d(b)} · ${s().days(Trip.count(a, b))}${opts.total ? ' · \u200E' + opts.total(a, b) : ''}` : a ? s().pull : s().hintPd;
    top.classList.remove('snug'); if (t.scrollWidth > t.clientWidth + 1) top.classList.add('snug');
  }
  function at() {
    const v = wide(); box.classList.toggle('wide', v); box.style.cssText = v ? '' : box.style.cssText;
    if (!v) { for (const k of ['left', 'right', 'top']) box.style[k] = ''; return; }
    const r = anchor.getBoundingClientRect(), h = box.offsetHeight, below = r.bottom + 10 + h <= innerHeight - 8, left = clamp(rtl() ? r.right - box.offsetWidth : r.left, 12, document.documentElement.clientWidth - box.offsetWidth - 12);
    box.style.left = left + scrollX + 'px'; box.style.top = Math.max(scrollY + 12, (below || r.top < h + 20 ? r.bottom + 10 : r.top - h - 10) + scrollY) + 'px'; box.style.transformOrigin = `${r.left + r.width / 2 - left}px 0`;
  }
  /* The button goes up under the top bar, so the first cars and their prices stand above the calendar. */
  function glide() {
    const nav = document.querySelector('.nav'), fixed = nav && getComputedStyle(nav).position === 'fixed' ? nav.offsetHeight : 0, r = anchor.getBoundingClientRect(), edge = innerHeight - box.offsetHeight, card = !opts.above && document.querySelector('.car-card:not([hidden])');
    let by = opts.above ? r.bottom - edge + 14 : r.top - fixed - 12;
    if (card) by = Math.max(by, card.getBoundingClientRect().bottom - edge + 10);      // short screens: their prices count more than the button
    if (by > 0) scrollBy({ top: by, behavior: still() ? 'instant' : 'smooth' });
  }
  document.addEventListener('click', e => {
    if (!isOpen || box.contains(e.target) || anchor.contains(e.target) || (e.target.closest && e.target.closest('.trip-date'))) return;
    if (e.target.closest && e.target.closest('a.car-card') && !e.target.closest('.book-btn')) { e.preventDefault(); e.stopPropagation(); }   // a tap beside the calendar only closes it
    Sheet.hide();
  }, true);
  document.addEventListener('keydown', e => { if (isOpen && e.key === 'Escape') { e.stopImmediatePropagation(); Sheet.hide(); } });

  /* ── "When do you come?" on the home page ──
     It stands in the empty space beside the car types, so nothing on the page moves down. */
  const pill = document.getElementById('trip-pill');
  const label = () => {
    if (!pill) return;
    const t = Trip.chosen(), d = i => w().dayMonth(local(num(i))), one = t && monthOf(num(t.pd)) === monthOf(num(t.rd)), dates = t && `${one ? new Date(num(t.pd) * 864e5).getUTCDate() : d(t.pd)} - ${d(t.rd)}`;
    const say = t ? [`${dates} · ${s().days(t.days)}`, dates] : [`📅 ${s().ask}`, `📅 ${s().askShort}`], was = pill.textContent;
    pill.hidden = false; pill.classList.toggle('on', !!t); pill.setAttribute('aria-label', t ? say[0] : s().ask);
    /* On the narrowest phones the longer words would lie over the last car type. */
    const end = document.querySelector('#tabs .tab:last-child'); if (end) end.style.marginInlineEnd = '';
    for (const x of say) { pill.textContent = x; if (room()) break; }
    /* Nothing fits beside the last type (Arabic on the widest iPhones): that type goes to a line of its own, as it does on narrower ones. */
    if (end && !room()) { pill.textContent = say[0]; end.style.marginInlineEnd = pill.offsetWidth + 8 + 'px'; }
    if (was && was !== pill.textContent) anim(pill, [{ transform: 'scale(.94)', opacity: .4 }, {}], { duration: 220 });
  };
  const room = () => { if (getComputedStyle(pill).position !== 'absolute') return true; const p = pill.getBoundingClientRect(); return ![...document.querySelectorAll('#tabs .tab')].some(b => { const r = b.getBoundingClientRect(); return r.right > p.left - 6 && r.left < p.right + 6 && r.bottom > p.top && r.top < p.bottom; }); };
  if (pill) {
    pill.addEventListener('click', () => (isOpen ? Sheet.hide() : Sheet.show(pill)));
    let last = innerWidth; addEventListener('resize', () => { if (innerWidth !== last) { last = innerWidth; label(); Price.fit(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { label(); Price.fit(); });
  }
  const fresh = () => { label(); if (!isOpen || !cal.held) Price.show(); Asked.draw(); };
  document.addEventListener('trip', fresh);

  /* ── Asked ──
     The client opened WhatsApp for this car. Whether they pressed send there we can't know, so nothing here says "sent".
     Kept on their phone until the trip is over; for other dates the car is not asked for. */
  const KEY = 'udriveAsked'; let mem = {}, note = null, timer = 0, off = null;
  const read = () => { try { mem = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* only this page then */ } for (const k in mem) if (!mem[k] || !(mem[k].rd >= isoOf(today()))) delete mem[k]; return mem; };
  const stamp = pop => {
    const all = read(), t = Trip.chosen();
    document.querySelectorAll('[data-asked]').forEach(e => {
      const a = all[e.dataset.asked], yes = !!a && (!t || (a.pd === t.pd && a.rd === t.rd)), old = e.querySelector(':scope > .asked');
      if (!yes) { if (old) old.remove(); return; }
      const o = old || e.appendChild(el('asked')); o.textContent = s().asked;
      if (pop === e.dataset.asked) anim(o, [{ transform: 'rotate(-6deg) scale(2.1)', opacity: 0 }, { transform: 'rotate(8deg) scale(.94)', opacity: 1, offset: .7 }, {}], { duration: 330, easing: 'ease-out' });
    });
  };
  const Asked = window.Asked = {
    draw: () => stamp(),
    /* Opens WhatsApp, in the same tap. away() as soon as the page is out of sight, back() when they return to it. */
    open(url, id, { away = () => {} } = {}) {
      const trip = Trip.values(); Asked.hush(); window.open(url, '_blank');
      if (off) off();
      let left = false; const all = read(); all[id] = { pd: trip['m-pd'], rd: trip['m-rd'] }; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { mem = all; }
      const gone = () => { if (!left) { left = true; away(true); } };
      const back = () => { off(); if (!left) away(false); setTimeout(() => { stamp(String(id)); Asked.say(url, id); }, left ? 260 : 60); };
      const seen = () => { if (document.hidden) gone(); else if (left) back(); }, blur = () => gone(), focus = () => { if (left && !document.hidden) back(); };
      /* Nothing took the page's place (WhatsApp in its own window, or the browser held it back): then right here. */
      const t = setTimeout(() => { if (!left) back(); }, 1600);
      document.addEventListener('visibilitychange', seen); addEventListener('blur', blur); addEventListener('focus', focus);
      off = () => { clearTimeout(t); document.removeEventListener('visibilitychange', seen); removeEventListener('blur', blur); removeEventListener('focus', focus); off = null; };
    },
    /* Another car is being booked meanwhile: its pop-up must not be closed by the one before. */
    leave() { if (off) { off(); stamp(); } Asked.hush(true); },
    say(url) {
      Asked.hush(true); note = el('asked-note', `<span></span><a target="_blank" rel="noopener"></a><button type="button" class="asked-x">✕</button>`); note.setAttribute('role', 'status');
      note.children[0].textContent = s().notSent; note.children[1].textContent = s().openAgain; note.children[1].href = url; note.children[2].setAttribute('aria-label', s().close); document.body.append(note);
      const me = note; anim(me, [{ transform: 'translateY(90px)', opacity: 0 }, {}], { duration: 340 });
      note.children[2].addEventListener('click', () => Asked.hush()); note.children[1].addEventListener('click', () => { clearTimeout(timer); timer = setTimeout(() => Asked.hush(), 20000); });
      let v0 = 0; Hand.drag(me, { axis: 'y', touch: true, can: d => d > 0, move(dx, dy) { v0 = Math.max(0, dy); me.style.transform = `translateY(${v0}px)`; }, end(dx, dy, v) { if (v0 + flick(v.vy) > 24) Asked.hush(); else Hand.spring(v0, 0, v.vy, q => { me.style.transform = `translateY(${q}px)`; }); } });
      clearTimeout(timer); timer = setTimeout(() => Asked.hush(), 20000);
    },
    hush(now) { clearTimeout(timer); const e = note; note = null; if (!e) return; const a = !now && anim(e, [{}, { transform: 'translateY(60px)', opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'both' }); if (a) a.finished.then(() => e.remove(), () => e.remove()); else e.remove(); },
    /* Another language: what stands there follows. */
    words() { stamp(); if (note) { note.children[0].textContent = s().notSent; note.children[1].textContent = s().openAgain; } },
  };
  window.addEventListener('pageshow', e => { if (e.persisted) fresh(); });
  window.TripWords = () => { Sheet.words(); label(); Asked.words(); };
  label();
})();
