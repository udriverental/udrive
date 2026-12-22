// ─────────────────────────────────────────────────────────────
//  THE PHOTO IN YOUR HAND, full screen on a car's page (car.html, client links too)
//
//  A tapped photo comes out of its place on the page. Two fingers make the photo
//  itself bigger (never the page), a double tap goes straight to one spot and
//  back, one finger walks around in it, sideways is the next photo, and pulled
//  down it goes back into its place. Mouse: hold and move, double click, wheel.
//  car.html keeps the back button and the keyboard; looks in photo-hold.css.
//
//  A photo starts from the copy the page already has and the finest one takes its
//  place; the page gets that finest one back, so it never turns less sharp.
//  "Reduce motion": the same, without the flying.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  const MAX = 4, TWICE = 2.6, GAP = 16, EDGE = 24;   // the strip at the left edge is the iPhone's own "back" swipe
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const rub = (o, d) => (o * d * .55) / (d + .55 * Math.abs(o));   // past an edge it follows less and less
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let o = null, el = null, track, lid, dark, count, imgs = [];
  let W = 0, H = 0, i = 0, dir = 1, box = null;
  let st = [0, 0, 1], tx = 0, out = 0, d = 0;     // where the photo is and how big; its neighbours' shift; 0 = in its place on the page, 1 = whole; how dark
  let run = null, mode = '', closing = false, a, s0, t0, last = [0, 0], ratio = [], laid = [];

  /* ── sizes ── (k = 1: the whole photo fits the screen) */
  const fit = j => { const w = Math.min(W, H * ratio[j]); return [w, w / ratio[j]]; };
  const rest = j => { const [w, h] = fit(j); return [(W - w) / 2, (H - h) / 2, 1]; };
  const range = k => fit(i).map((v, n) => { const free = [W, H][n] - v * k; return free >= 0 ? [free / 2, free / 2] : [free, 0]; });
  /* Back within its limits; what lies under the point m stays there as well as it can. */
  const inside = (s, m = [W / 2, H / 2]) => { const k = clamp(s[2], 1, MAX), q = k / s[2], r = range(k); return [clamp(m[0] - (m[0] - s[0]) * q, ...r[0]), clamp(m[1] - (m[1] - s[1]) * q, ...r[1]), k]; };
  /* Its place on the page: the same photo there, how much of it can be seen. */
  function place() {
    const pic = o.img(i), frame = pic && pic.closest('.gal-main');
    if (!frame) return null;
    const c = getComputedStyle(frame), f = frame.getBoundingClientRect(), bw = parseFloat(c.borderLeftWidth) || 0, bt = parseFloat(c.borderTopWidth) || 0;
    const r = { x: f.left + bw, y: f.top + bt, w: f.width - 2 * bw, h: f.height - 2 * bt }, [w, h] = fit(i), whole = getComputedStyle(pic).objectFit === 'contain';
    const k = Math[whole ? 'min' : 'max'](r.w / w, r.h / h), s = [r.x + (r.w - w * k) / 2, r.y + (r.h - h * k) / 2, k];
    const nav = document.querySelector('.nav'), under = nav && /sticky|fixed/.test(getComputedStyle(nav).position) ? nav.getBoundingClientRect().bottom : 0;
    const top = Math.max(r.y, under, 0), end = Math.min(r.y + r.h, H);
    if (end - top < 40) return null;                // scrolled away: it fades
    return { s, r, frame, cut: [top - s[1], s[0] + w * k - r.x - r.w, s[1] + h * k - end, r.x - s[0]].map((v, n) => Math.max(0, v) / (n % 2 ? w * k : h * k)), round: whole ? 0 : (parseFloat(c.borderTopLeftRadius) || 0) / k };
  }

  function draw() {
    const n = imgs.length, wide = 100 * (1 - out);
    imgs.forEach((m, j) => {
      const at = (j - i) * dir, near = j === i || Math.abs(j - i) === 1 && tx * at < 0, s = j === i ? st : rest(j);
      m.style.display = near ? 'block' : '';
      if (!near) return;
      m.style.transform = `translate(${s[0] + tx + at * (W + GAP)}px, ${s[1]}px) scale(${s[2] * fit(j)[0] / laid[j]})`;
      m.style.clipPath = j === i && box && out < .999 ? `inset(${box.cut.map(c => `${c * wide}%`).join(' ')} round ${box.round * (1 - out) * laid[j] / fit(j)[0]}px)` : '';
    });
    el.style.setProperty('--d', d.toFixed(3));
    if (lid) lid.style.opacity = clamp(1 - out * 2.5, 0, 1);
    el.classList.toggle('is-near', st[2] > 1.05 || mode === 'down' || closing);
    el.classList.toggle('is-single', n < 2);
  }

  /* ── one spring for everything that moves by itself: starts at the finger's speed, can be caught at any moment ── */
  const stop = () => { if (run) run.live = false; run = null; };
  function go(to, { v = [0, 0], vx = 0, x = 0, open = 1, black = 1, time = .34, done } = {}) {
    stop();
    const from = [out, d], goal = [...to.slice(0, 2), to[2] * W, x], p = [st[0], st[1], st[2] * W, tx], vel = [v[0], v[1], 0, vx], me = run = { live: true }, w = 2 * Math.PI / time, t1 = performance.now();
    const end = () => { run = null; st = [...to]; tx = x; out = open; d = black; draw(); if (done) done(); };
    if (still()) return end();
    let was = t1, spare = 0;
    const step = now => {
      if (!me.live) return;
      spare += Math.min((now - was) / 1000, .05); was = now;
      for (; spare >= 1 / 240; spare -= 1 / 240) p.forEach((q, n) => { vel[n] += (-w * w * (q - goal[n]) - 2 * w * vel[n]) / 240; p[n] += vel[n] / 240; });
      const q = clamp((now - t1) / 270, 0, 1), e = q * q * (3 - 2 * q);
      if (q === 1 && p.every((z, n) => Math.abs(z - goal[n]) < .4 && Math.abs(vel[n]) < 5)) return end();
      st = [p[0], p[1], p[2] / W]; tx = p[3]; out = mix(from[0], open, e); d = mix(from[1], black, e);
      draw(); requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ── the photos ── */
  /* The finest copy takes over once it is ready to show. The next one is fetched
     ahead, unless the phone saves data. */
  function fine(j, then) {
    const m = imgs[j], url = o.full(j), mine = o;
    if (!m.getAttribute('src')) m.src = o.now(j);
    if (m.dataset.full) { if (then) then(); return; }
    m.dataset.full = '1';
    const big = new Image();
    big.onload = async () => { try { await big.decode(); } catch { /* it still shows */ } if (o !== mine) return; m.src = url; m.dataset.fine = '1'; if (then) then(); };
    big.onerror = () => { delete m.dataset.full; };   // lost on the way: asked again when they come back to it
    big.src = url;
  }
  const turnWay = { v: 1 };
  function show(j) {
    if (j !== i) turnWay.v = j > i ? 1 : -1;
    i = j;
    const n = imgs.length, beside = [(j + 1) % n, (j - 1 + n) % n];
    beside.forEach(k => { if (!imgs[k].getAttribute('src')) imgs[k].src = o.now(k); });
    fine(j, () => { if (!o.less && i === j && n > 1) fine((j + turnWay.v + n) % n); });
    count.textContent = `${j + 1} / ${n}`;
  }
  /* A photo's shape: from the page at once, or from its first copy that comes in. */
  const shape = (j, w, h) => { const r = w / h; if (!w || !h || Math.abs(r / ratio[j] - 1) < .012) return; ratio[j] = r; size(j); if (j === i && !run && !mode) { st = rest(i); } if (el) draw(); };
  /* Laid out big and scaled down, so it stays sharp while it grows. */
  const size = j => { const [w, h] = fit(j), k = clamp(2400 / w, 1, MAX); laid[j] = w * k; imgs[j].style.width = w * k + 'px'; imgs[j].style.height = h * k + 'px'; };
  /* The page behind goes to the photo being looked at, and gets its finest copy. */
  const bring = () => { const m = imgs[i]; o.turn(i, m.dataset.fine ? m.src : ''); };
  function hole(on) { document.querySelectorAll('.gal-main.is-out').forEach(e => e.classList.remove('is-out')); if (on && box) box.frame.classList.add('is-out'); }
  function cover() {
    if (lid) lid.remove();
    lid = null;
    if (!box) return;
    lid = box.frame.cloneNode(false); [...box.frame.children].forEach(e => { if (!e.matches('.ph-row')) lid.append(e.cloneNode(true)); }); lid.removeAttribute('id'); lid.classList.remove('is-out', 'portrait'); lid.classList.add('lb-lid'); lid.setAttribute('aria-hidden', 'true'); lid.inert = true;
    lid.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    const f = box.frame.getBoundingClientRect(), hid = Math.max(0, box.s[1] + box.cut[0] * fit(i)[1] * box.s[2] - f.top);
    lid.style.cssText = `left:${f.left}px;top:${f.top}px;width:${f.width}px;height:${f.height}px;${hid > 2 ? `clip-path:inset(${hid}px 0 0)` : ''}`;
    track.after(lid);
  }

  function build(opts) {
    if (el) gone();
    o = opts; i = o.i; dir = o.rtl ? -1 : 1; closing = false; mode = ''; tx = 0; turnWay.v = 1;
    el = document.createElement('div'); el.className = 'lb'; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.words.photos);
    el.innerHTML = `<div class="lb-dark"></div><div class="lb-track"></div>
      <button type="button" class="gal-btn lb-close">&#10005;</button><button type="button" class="gal-btn gal-prev">&#8249;</button><button type="button" class="gal-btn gal-next">&#8250;</button><div class="gal-counter lb-counter"></div>`;
    track = el.querySelector('.lb-track'); count = el.querySelector('.lb-counter');
    [['.lb-close', 'close', () => close()], ['.gal-prev', 'prev', () => step(-1)], ['.gal-next', 'next', () => step(1)]].forEach(([q, w, f]) => { const b = el.querySelector(q); b.setAttribute('aria-label', o.words[w]); b.addEventListener('click', f); });
    const wide = innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden'; if (wide > 0) document.body.style.paddingRight = wide + 'px';   // the page must not jump sideways when its scroll bar goes
    document.body.append(el); W = el.clientWidth; H = el.clientHeight;
    imgs = Array.from({ length: o.n }, (_, j) => { const m = document.createElement('img'); m.className = 'lb-img'; m.alt = o.alt(j); m.draggable = false; m.onload = () => shape(j, m.naturalWidth, m.naturalHeight); track.append(m); return m; });
    ratio = imgs.map((_, j) => { const p = o.img(j); return p && p.naturalWidth ? p.naturalWidth / p.naturalHeight : 4 / 3; });
    imgs.forEach((_, j) => size(j));
    box = still() ? null : place(); st = box ? box.s : rest(i); out = box ? 0 : 1; d = 0;
    show(i); cover(); draw(); hands(el, el); window.addEventListener('resize', turned);
    o.opened();
  }
  /* Its place empties once the copy above it is really painted. */
  const ready = f => { const m = imgs[i], me = el; let once = false; const g = () => { if (once || el !== me) return; once = true; f(); }; (m.decode ? m.decode() : Promise.resolve()).then(g, g); setTimeout(g, 80); };
  function open(opts) { build(opts); el.focus({ preventScroll: true }); ready(() => { if (mode || closing) return; hole(true); if (!box && still()) { d = 1; return draw(); } go(rest(i), { time: .32 }); }); }

  function gone() {
    stop(); window.removeEventListener('resize', turned); hole(false);
    document.body.style.overflow = ''; document.body.style.paddingRight = '';
    const old = el, was = o; el = o = lid = null; imgs = []; box = null; closing = false;
    if (old) requestAnimationFrame(() => old.remove());     // one frame later, when the page has painted its own
    if (was) was.closed();
  }
  function close(v = [0, 0], now = false) {
    if (!el || closing) return;
    bring(); closing = true;
    if (now || still()) return gone();
    box = place(); hole(true); cover();
    if (box) return go(box.s, { v, time: .29, open: 0, black: 0, done: gone });
    const s = st[2] > 1.05 ? st : [st[0], st[1] + (v[1] > 0 ? 160 : 0), st[2]];   // no place on the screen: it only fades
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' });
    go(s, { v, open: out, black: d, done: gone });
  }

  /* ── which photo ── */
  const settle = () => go(inside(st, last));
  function next(n, vx = 0) {                    // n: 1 = the one after
    const j = i + n;
    if (n && j >= 0 && j < imgs.length) { show(j); st = rest(j); tx += n * dir * (W + GAP); }
    go(rest(i), { vx });
  }
  /* Arrows and keys go round, behind a short fade at the end, as on the page. */
  function step(n) {
    if (!el || closing || imgs.length < 2) return;
    const j = i + n, t = (j + imgs.length) % imgs.length;
    if (j === t) return next(n);
    const jump = () => { if (!el) return; stop(); show(t); st = rest(t); tx = 0; draw(); };
    if (still()) return jump();
    const me = el; track.animate([{ opacity: 1 }, { opacity: 0 }], 130).onfinish = () => { if (el !== me || closing) return; jump(); track.animate([{ opacity: 0 }, { opacity: 1 }], 200); };
  }
  const near = (x, y, k) => go(inside([x - (x - st[0]) * k / st[2], y - (y - st[1]) * k / st[2], k], [x, y]), { time: .36 });
  const twice = (x, y) => st[2] > 1.05 ? go(rest(i), { time: .36 }) : near(x, y, TWICE);
  /* The phone was turned, or the window changed: the same spot stays in the middle. */
  function turned() {
    const [w, h] = fit(i), k = st[2], cx = (W / 2 - st[0]) / (w * k), cy = (H / 2 - st[1]) / (h * k), was = closing;
    if (!el) return;
    stop(); mode = ''; tx = 0; W = el.clientWidth; H = el.clientHeight; imgs.forEach((_, j) => size(j));
    if (was) return gone();
    const f = fit(i); st = k > 1.05 ? inside([W / 2 - cx * f[0] * k, H / 2 - cy * f[1] * k, k]) : rest(i); out = d = 1; box = still() ? null : place(); if (lid) lid.remove(); lid = null; hole(true); draw();
  }

  const awake = () => { closing = false; el.getAnimations().forEach(x => x.cancel()); };

  /* ── hands ── fingers or the mouse, always as a list of points ── */
  const mid = p => p.length > 1 ? [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] : p[0], wide = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
  function grab(p, dx = 0, dy = 0) {
    const was = mode; stop(); awake(); a = p; last = mid(p);
    mode = p.length > 1 ? 'pinch' : out < .98 ? 'down' : was === 'pinch' || st[2] > 1.02 ? 'walk' : Math.abs(dx) > Math.abs(dy) ? 'side' : 'down';
    if (mode !== 'side') tx = 0;
    if (mode === 'down') { bring(); hole(true); }
    s0 = [...st]; t0 = tx; track.style.willChange = 'transform';
    if (out < 1 || d < 1) {                       // caught on its way: it opens up in the hand
      const from = [out, d], t1 = performance.now(), me = run = { live: true }, f = now => { if (!me.live) return; const q = clamp((now - t1) / 180, 0, 1); out = mix(from[0], 1, q); if (mode !== 'down' || q < 1) d = Math.max(d, mix(from[1], 1, q)); draw(); if (q < 1) requestAnimationFrame(f); else run = null; };
      requestAnimationFrame(f);
    }
  }
  function move(p) {
    const m = mid(p), b = mid(a), dx = m[0] - b[0], dy = m[1] - b[1]; last = m;
    if (mode === 'pinch') { if (p.length < 2) return; let k = s0[2] * wide(p) / wide(a); if (k < 1) k = 1 - rub(1 - k, 1); if (k > MAX) k = MAX + rub(k - MAX, 2); const q = k / s0[2]; st = [m[0] - (b[0] - s0[0]) * q, m[1] - (b[1] - s0[1]) * q, k]; }
    else if (mode === 'walk') { const r = range(st[2]), f = (v, [lo, hi], z) => v < lo ? lo - rub(lo - v, z) : v > hi ? hi + rub(v - hi, z) : v; st = [f(s0[0] + dx, r[0], W), f(s0[1] + dy, r[1], H), s0[2]]; }
    else if (mode === 'side') { const v = t0 + dx, n = -Math.sign(v) * dir, end = i + n < 0 || i + n >= imgs.length; tx = end ? rub(v, W) : v; }
    else { const y = dy < 0 ? rub(dy, 200) : dy, q = 1 - Math.min(.3, Math.max(0, dy) / 1200); st = [b[0] + dx - (b[0] - s0[0]) * q, b[1] + y - (b[1] - s0[1]) * q, s0[2] * q]; d = clamp(1 - Math.max(0, dy) / 420, .15, 1); }
    draw();
  }
  function drop(v) {
    const was = mode; mode = ''; track.style.willChange = '';
    if (was !== 'down' && st[2] < .84) return close();                     // pinched small: also back to its place
    if (was === 'walk' && st[2] > 1.02) return go(inside([st[0] + v[0] * .16, st[1] + v[1] * .16, st[2]], last), { v, time: .42 });
    if (was === 'side') { const x = tx + v[0] * .499, quick = Math.abs(v[0]) > 300 && Math.abs(tx) > 30 && v[0] * tx > 0; return next(quick || Math.abs(x) > W / 2 ? -Math.sign(x) * dir : 0, v[0]); }
    if (was === 'down') return last[1] - mid(a)[1] + v[1] * .2 > 110 ? close(v) : go(rest(i), { v });
    settle();
  }
  let tapped = null;
  function tap(x, y) {
    if (!el) return;
    const [w, h] = fit(i), now = performance.now(), on = x >= st[0] && x <= st[0] + w * st[2] && y >= st[1] && y <= st[1] + h * st[2], t = tapped;
    tapped = null;
    if (closing) { if (on) { awake(); go(rest(i)); } return; }            // on its way home: it comes back
    if (!on) return st[2] > 1.05 ? go(rest(i)) : close();                  // beside the photo closes it, as always
    if (t && now - t[0] < 330 && Math.hypot(x - t[1], y - t[2]) < 34) return twice(x, y);
    tapped = [now, x, y];
    if (!run) settle();
  }

  function hands(at, root) {
    let from = null, on = false, off = false, moved = false, smp = [], wheel = 0, far = 1;
    const pts = e => [...e.touches].slice(0, 2).map(t => [t.clientX, t.clientY]);
    const go1 = (p, t) => { move(p); smp.push([t, ...p[0]]); if (smp.length > 30) smp.shift(); };
    const speed = t => { const z = smp[smp.length - 1], q = z && smp.find(s => z[0] - s[0] <= 100); if (!z || t - z[0] > 80 || z[0] <= q[0]) return [0, 0]; const s = (z[0] - q[0]) / 1000; return [(z[1] - q[1]) / s, (z[2] - q[2]) / s]; };
    const first = p => { const dx = p[0] - from[0], dy = p[1] - from[1]; if (Math.hypot(dx, dy) < 5) return; moved = true; if (from[0] < EDGE && st[2] <= 1.02 && Math.abs(dx) > Math.abs(dy)) { off = true; return; } on = true; smp = []; grab([p], dx, dy); };
    const over = v => { on = false; from = null; drop(v); };
    const h = {
      start(e) { const p = pts(e); if (p.length > 1) { e.preventDefault(); off = false; on = moved = true; smp = []; return grab(p); } from = p[0]; on = off = moved = false; if (!closing && run && out > .98) stop(); },
      move(e) { if (e.cancelable) e.preventDefault(); if (off || !el || !from && !on) return; const p = pts(e); if (!on) return first(p[0]); go1(p, e.timeStamp); },
      end(e) {
        if (!el) return;
        if (e.touches.length) { if (on) { smp = []; grab(pts(e)); } return; }
        if (on) { if (e.cancelable) e.preventDefault(); return over(e.type === 'touchcancel' ? [0, 0] : speed(e.timeStamp)); }
        if (from && !moved && e.type === 'touchend') { if (!e.target.closest('button')) { e.preventDefault(); tap(...from); } } else if (from && !closing && !run) settle();
        from = null; off = false;
      },
    };
    at.addEventListener('touchstart', h.start, { passive: false }); at.addEventListener('touchmove', h.move, { passive: false }); at.addEventListener('touchend', h.end); at.addEventListener('touchcancel', h.end);
    if (!root) return h;
    root.addEventListener('gesturestart', e => e.preventDefault());        // iPhone: the page itself never grows from here
    root.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button || e.target.closest('button')) return; from = [e.clientX, e.clientY]; on = off = moved = false; if (!closing && run && out > .98) stop(); root.setPointerCapture(e.pointerId); });
    root.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !from) return; const p = [e.clientX, e.clientY]; if (!on) return first(p); go1([p], e.timeStamp); });
    root.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse' || !from) return; const p = from; if (on) return over(speed(e.timeStamp)); from = null; if (!moved) tap(...p); });
    root.addEventListener('pointercancel', e => { if (e.pointerType === 'mouse' && from) over([0, 0]); });
    /* The trackpad's pinch arrives as ctrl + wheel. The plain wheel walks around in a bigger photo. */
    root.addEventListener('wheel', e => {
      e.preventDefault(); if (closing || from) return;
      if (!e.ctrlKey) { if (st[2] > 1.02 && !wheel) { stop(); const u = e.deltaMode ? 16 : 1, r = range(st[2]); st = [clamp(st[0] - e.deltaX * u, ...r[0]), clamp(st[1] - e.deltaY * u, ...r[1]), st[2]]; draw(); } return; }
      const two = () => [[e.clientX - 50 * far, e.clientY], [e.clientX + 50 * far, e.clientY]];
      if (!wheel) { far = 1; grab(two()); }
      clearTimeout(wheel); far *= Math.exp(-clamp(e.deltaY, -40, 40) / 120); move(two()); wheel = setTimeout(() => { wheel = 0; if (el) drop([0, 0]); }, 160);
    }, { passive: false });
    return h;
  }

  /* Two fingers on the photo in the page: it comes along in the hand at once.
     `opts()` is what open() gets. The fingers belong to the page's photo until they
     are lifted, so they are listened to there. */
  function pinch(at, opts) {
    let h = null;
    at.addEventListener('touchstart', e => {
      if (e.touches.length !== 2 || el && !h) return;
      e.preventDefault(); if (h) return;
      const p = [...e.touches].map(t => [t.clientX, t.clientY]);
      build(opts()); ready(() => hole(true));
      const sig = new AbortController(), g = { signal: sig.signal }; h = { sig };
      let on = true; grab(p);
      at.addEventListener('touchmove', m => { if (m.cancelable) m.preventDefault(); if (on && el && m.touches.length > 1) move([...m.touches].slice(0, 2).map(t => [t.clientX, t.clientY])); }, { ...g, passive: false });
      const up = u => { if (on && u.touches.length < 2) { on = false; if (el) drop([0, 0]); } if (!u.touches.length) { if (u.cancelable) u.preventDefault(); sig.abort(); h = null; } };
      at.addEventListener('touchend', up, g); at.addEventListener('touchcancel', up, g);
    }, { passive: false });
  }

  window.PhotoHold = { open, close, step, pinch, zoom: k => { if (el && !closing) near(W / 2, H / 2, clamp(st[2] * k, 1, MAX)); }, get on() { return !!el && !closing; }, get at() { return i; }, get s() { return st; } };
})();
