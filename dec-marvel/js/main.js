import { METHODS, METRICS, RESULTS } from './results.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clock = s => { s = isFinite(s) && s > 0 ? s : 0; return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

/* ───────── Transport: one play button and one scrub bar that drive one or more videos as a single clock ───────── */
class Transport {
  constructor(bar, videos, onFrame = null) {
    this.videos = videos; this.onFrame = onFrame;
    this.btn = $('.vplay', bar); this.scrub = $('.scrub', bar); this.timeEl = $('.vtime', bar);
    this.playLabel = this.btn.getAttribute('aria-label') || 'Play';
    this.playing = false;       // what the reader, or autoplay, asked for
    this.userPaused = false;    // the reader pressed pause: autoplay must not undo it
    this.dragging = false; this.raf = 0;

    this.btn.addEventListener('click', () => {
      if (this.playing) { this.userPaused = true; this.pause(); } else { this.userPaused = false; this.play(); }
    });
    this.scrub.addEventListener('pointerdown', () => { this.dragging = true; this.hold(); });
    this.scrub.addEventListener('input', () => this.seek(this.scrub.value / 1000 * this.duration()));
    const release = () => { if (!this.dragging) return; this.dragging = false; if (this.playing) this.resume(); };
    this.scrub.addEventListener('change', release);
    addEventListener('pointerup', release);
    for (const v of videos) for (const e of ['loadedmetadata', 'loadeddata', 'durationchange', 'seeked', 'error']) v.addEventListener(e, () => this.refresh());
    this.refresh();
  }

  usable() { return this.videos.filter(v => !v.error && !v.dataset.missing); }
  /* the longest loaded video is the clock; shorter ones hold their last frame */
  master() { let m = null; for (const v of this.usable()) if (v.readyState >= 1 && isFinite(v.duration) && (!m || v.duration > m.duration)) m = v; return m; }
  duration() { const m = this.master(); return m ? m.duration : 0; }
  now() { const m = this.master(); return m ? m.currentTime : 0; }

  play() { if (!this.usable().length) return; this.playing = true; this.resume(); this.refresh(); }
  pause() { this.playing = false; this.hold(); this.refresh(); }
  hold() { for (const v of this.usable()) v.pause(); }
  resume() {
    const m = this.master();
    if (m && (m.ended || m.currentTime >= m.duration - 0.04)) this.seek(0);
    for (const v of this.usable()) {
      if (v !== m && v.readyState >= 1 && v.currentTime >= v.duration - 0.04) continue;      // a shorter video that has finished
      const p = v.play();
      if (p) p.catch(err => { if (err && err.name === 'NotAllowedError') { this.playing = false; this.refresh(); } });
    }
    if (!this.raf) this.raf = requestAnimationFrame(() => this.tick());
  }
  seek(t) {
    for (const v of this.usable()) {
      if (v.readyState < 1) continue;
      try { v.currentTime = Math.max(0, Math.min(t, v.duration - 0.001)); } catch { /* not seekable yet */ }
    }
    this.refresh(t);
  }

  tick() {
    this.raf = 0;
    const m = this.master();
    if (m && this.playing && !this.dragging) {
      if (m.ended) { this.seek(0); this.resume(); }                                           // loop all of them together
      else {
        const t = m.currentTime;
        for (const v of this.usable()) {
          if (v.readyState < 1) continue;
          const done = v !== m && t >= v.duration - 0.04;                                      // a shorter video holds its last frame
          if (v !== m && !v.seeking && Math.abs(v.currentTime - Math.min(t, v.duration)) > 0.2) v.currentTime = Math.min(t, v.duration - 0.001);   // pull a drifting video back
          if (!done && v.paused && !v.ended) { const p = v.play(); if (p) p.catch(() => { }); }   // a (re)load pauses a video: start it again
        }
      }
    }
    this.refresh();
    if (this.playing && !this.raf) this.raf = requestAnimationFrame(() => this.tick());
  }

  refresh(at) {
    const d = this.duration(), t = at ?? this.now(), any = this.usable().length > 0;
    this.btn.disabled = !any; this.scrub.disabled = !any || !d;
    this.btn.dataset.s = this.playing ? 'pause' : 'play';
    this.btn.setAttribute('aria-label', this.playing ? 'Pause' : this.playLabel);
    if (!this.dragging) this.scrub.value = d ? Math.round(t / d * 1000) : 0;
    this.scrub.style.setProperty('--p', (d ? Math.min(100, t / d * 100) : 0) + '%');
    if (this.timeEl) this.timeEl.textContent = clock(t) + ' / ' + clock(d);
    if (this.onFrame) this.onFrame();
  }
}

/* Start loading when the block comes close; play while it is on screen, pause when it leaves. */
function watch(target, transport, { near, autoplay = true } = {}) {
  if (near) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); near(); } }, { rootMargin: '700px 0px' });
    io.observe(target);
  }
  new IntersectionObserver(es => {
    for (const e of es) {
      if (e.intersectionRatio >= 0.35) { if (autoplay && !REDUCED && !transport.userPaused && !transport.playing) transport.play(); }
      else if (e.intersectionRatio < 0.1 && transport.playing) transport.pause();
    }
  }, { threshold: [0, 0.1, 0.35, 0.6] }).observe(target);
}

/* ───────── One clip, optional tabs that swap it ───────── */
function clipPlayer(root) {
  const video = $('video', root), cap = $('.cap', root), tabs = $$('.tab', root);
  const t = new Transport($('.vbar', root), [video]);
  for (const tab of tabs) tab.addEventListener('click', () => {
    if (tab.classList.contains('on')) return;
    for (const o of tabs) { o.classList.toggle('on', o === tab); o.setAttribute('aria-pressed', String(o === tab)); }
    t.hold();
    video.poster = tab.dataset.poster; video.src = tab.dataset.src; video.load();
    if (tab.dataset.label) video.setAttribute('aria-label', tab.dataset.label);
    if (cap && tab.dataset.cap) cap.textContent = tab.dataset.cap;
    t.userPaused = false; t.play();
  });
  watch($('.pane', root), t, { near: () => { if (video.preload === 'none') video.preload = 'metadata'; } });
}

/* ───────── Who maps where: several videos of the same run drawn on top of each other ─────────
   Each <video class="stack-src"> is one layer. They share one clock (Transport) and are composited on a canvas,
   so the blending looks the same in every browser. See the comment above #layers in index.html for the options. */
function layerStack(root) {
  const stage = $('.stack-stage', root), canvas = $('.stack-canvas', root), empty = $('.stack-empty', root);
  const chipsEl = $('.chips', root), hint = $('.stack-hint', root);
  const ctx = canvas.getContext('2d');
  const scratch = document.createElement('canvas'), sctx = scratch.getContext('2d');
  const blend = root.dataset.blend || 'auto', tint = root.dataset.tint === 'on';
  const layers = $$('.stack-src', root).map((video, i) => ({
    video, name: video.dataset.name || 'Layer ' + (i + 1), color: video.dataset.color || '#9aa6b2',
    on: true, state: 'wait' /* wait | ok | missing */, chip: null,
  }));
  let mode = blend === 'darken' || blend === 'multiply' ? 'light' : 'dark';
  let solo = null, sized = false, sampled = 0;
  root.dataset.mode = mode;

  const op = () => blend === 'auto' ? (mode === 'light' ? 'darken' : 'lighten') : blend === 'normal' ? 'source-over' : blend;

  function draw() {
    const W = canvas.width, H = canvas.height;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = mode === 'light' ? '#fff' : '#000';
    ctx.fillRect(0, 0, W, H);
    for (const l of layers) {
      if (!l.on || l.state !== 'ok' || l.video.readyState < 2) continue;
      ctx.globalAlpha = solo && solo !== l ? 0.1 : 1;
      ctx.globalCompositeOperation = op();
      if (tint) {                                    // colour a grayscale layer with its own colour first
        sctx.globalCompositeOperation = 'source-over'; sctx.drawImage(l.video, 0, 0, W, H);
        sctx.globalCompositeOperation = mode === 'light' ? 'screen' : 'multiply';
        sctx.fillStyle = l.color; sctx.fillRect(0, 0, W, H);
        ctx.drawImage(scratch, 0, 0);
      } else ctx.drawImage(l.video, 0, 0, W, H);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (blend === 'auto' && sampled === 1 && t.now() > 1) sample(t.master());     // look again once the run is under way
  }

  /* data-blend="auto": is the background of these videos dark or light? */
  function sample(video) {
    if (blend !== 'auto' || !video || video.readyState < 2) return;
    sampled++;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(video, 0, 0, 16, 16);
      const d = x.getImageData(0, 0, 16, 16).data;
      let sum = 0;
      const corners = [[0, 0], [15, 0], [0, 15], [15, 15], [1, 1], [14, 1], [1, 14], [14, 14]];
      for (const [px, py] of corners) { const k = (py * 16 + px) * 4; sum += 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; }
      mode = sum / corners.length < 140 ? 'dark' : 'light';
    } catch { /* pixels not readable (page opened from a file): keep the current mode */ }
    root.dataset.mode = mode;
  }

  const t = new Transport($('.vbar', root), layers.map(l => l.video), draw);

  /* chips */
  const all = el('button', 'chip chip-all', 'Show all'); all.type = 'button'; all.hidden = true;
  const sync = () => {
    for (const l of layers) {
      l.chip.setAttribute('aria-pressed', String(l.on && l.state !== 'missing'));
      l.chip.disabled = l.state === 'missing';
      l.chip.title = l.state === 'missing' ? 'No video for this layer yet' : '';
    }
    all.hidden = !layers.some(l => l.state === 'ok' && !l.on);
    draw();
  };
  for (const l of layers) {
    const chip = el('button', 'chip'); chip.type = 'button'; chip.style.setProperty('--c', l.color);
    chip.append(el('i'), document.createTextNode(l.name));
    chip.addEventListener('click', () => { l.on = !l.on; if (!l.on && solo === l) solo = null; sync(); });
    const enter = () => { if (l.on && l.state === 'ok') { solo = l; draw(); } };
    const leave = () => { if (solo === l) { solo = null; draw(); } };
    chip.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') enter(); });
    chip.addEventListener('pointerleave', leave);
    chip.addEventListener('focus', () => { if (chip.matches(':focus-visible')) enter(); });
    chip.addEventListener('blur', leave);
    l.chip = chip; chipsEl.append(chip);
  }
  all.addEventListener('click', () => { for (const l of layers) l.on = true; sync(); });
  chipsEl.append(all);

  const settle = () => {
    const ok = layers.filter(l => l.state === 'ok').length, waiting = layers.some(l => l.state === 'wait');
    const none = !waiting && ok === 0;
    empty.hidden = !none; canvas.hidden = none;
    if (none && t.playing) t.pause();
    hint.textContent = ok === 0 ? '' : matchMedia('(hover: hover)').matches ? 'Click a robot to hide it. Hover to see it alone.' : 'Tap a robot to hide it.';
    sync(); t.refresh();
  };
  for (const l of layers) {
    const v = l.video;
    v.addEventListener('loadedmetadata', () => {
      l.state = 'ok';
      if (!sized && v.videoWidth) {                  // the first layer sets the frame
        sized = true;
        const k = Math.min(1, 1920 / v.videoWidth);
        canvas.width = scratch.width = Math.round(v.videoWidth * k);
        canvas.height = scratch.height = Math.round(v.videoHeight * k);
        root.style.setProperty('--arn', String(v.videoWidth / v.videoHeight));
      }
      settle();
    });
    v.addEventListener('loadeddata', () => { if (!sampled) sample(v); draw(); });
    v.addEventListener('error', () => { l.state = 'missing'; v.dataset.missing = '1'; settle(); });
  }
  sync();

  watch(stage, t, {
    near: () => {
      for (const l of layers) l.video.preload = 'auto';                    // most browsers start fetching here
      setTimeout(() => {                                                   // the ones that do not get an explicit load()
        for (const l of layers) if (l.state === 'wait' && l.video.readyState === 0 && l.video.networkState !== 2) l.video.load();
      }, 500);
    },
  });
}

/* ───────── Chart: success rate by team size, one budget at a time, with a table twin ───────── */
function chart() {
  const facets = $('#facets'), tabs = $$('#budget-tabs .tab'), tableBox = $('#table-scroll');
  if (!facets) return;
  const TEAMS = ['2', '4', '8'];
  let budget = (tabs.find(b => b.classList.contains('on')) || tabs[0]).dataset.budget;
  const rows = [];
  const tip = el('div', 'tip'); tip.setAttribute('role', 'tooltip'); document.body.append(tip);

  const pm = (c, digits) => c.sd == null ? c.v.toFixed(digits) : c.v.toFixed(digits) + ' ± ' + c.sd.toFixed(digits);
  const fillTip = (n, mi) => {
    const r = RESULTS[budget][n], m = METHODS[mi];
    tip.replaceChildren();
    const h = el('h5', '', m.name + (m.adapted ? ' (adapted)' : ''));
    h.append(el('small', '', `${n} robots, ${budget} m budget`));
    const dl = el('dl');
    const add = (k, v) => dl.append(el('dt', '', k), el('dd', '', v));
    add('Success rate', r.succ[mi].v.toFixed(0) + '%');
    add('Exploration rate', r.exp[mi].v.toFixed(3));
    add('Distance to 99%', pm(r.dist[mi], 1) + ' m');
    add('Overlap ratio', pm(r.overlap[mi], 3));
    tip.append(h, dl);
  };
  const place = (x, y) => {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + 'px';
    tip.style.top = Math.max(8, y + 16 + h > innerHeight ? y - h - 12 : y + 16) + 'px';
  };

  for (const n of TEAMS) {
    const f = el('div', 'facet'); f.append(el('h4', '', n + ' robots'));
    METHODS.forEach((m, mi) => {
      const row = el('div', 'bar-row' + (m.ours ? ' ours' : '')); row.tabIndex = 0; row.setAttribute('role', 'img');
      const name = el('span', 'bar-name', m.name); if (m.adapted) name.append(el('sup', '', '†'));
      const track = el('span', 'bar-track'), bar = el('span', 'bar'), val = el('span', 'bar-val');
      track.append(bar, val); row.append(name, track); f.append(row);
      rows.push({ row, bar, val, n, mi });
      row.addEventListener('pointerenter', e => { fillTip(n, mi); tip.classList.add('on'); place(e.clientX, e.clientY); });
      row.addEventListener('pointermove', e => place(e.clientX, e.clientY));
      row.addEventListener('pointerleave', () => tip.classList.remove('on'));
      row.addEventListener('focus', () => { fillTip(n, mi); tip.classList.add('on'); const b = row.getBoundingClientRect(); place(b.left + 110, b.bottom - 14); });
      row.addEventListener('blur', () => tip.classList.remove('on'));
    });
    facets.append(f);
  }

  function table() {
    const tb = el('table', 'table');
    tb.append(el('caption', '', `${budget} m budget, 100 held-out trials per team size.`));
    const cg = el('colgroup'); for (let i = 0; i < 2 + METHODS.length; i++) cg.append(el('col', i === 1 + METHODS.length ? 'ours' : ''));
    const thead = el('thead'), hr = el('tr');
    hr.append(el('th', '', 'Team'), el('th', '', 'Metric'));
    for (const m of METHODS) { const th = el('th', '', m.name); if (m.adapted) th.append(el('sup', '', '†')); th.scope = 'col'; hr.append(th); }
    thead.append(hr);
    const tbody = el('tbody');
    for (const n of TEAMS) METRICS.forEach((mt, k) => {
      const tr = el('tr', k === METRICS.length - 1 ? 'grp-end' : '');
      if (k === 0) { const th = el('th', 'grp', n + ' robots'); th.rowSpan = METRICS.length; th.scope = 'rowgroup'; tr.append(th); }
      const th = el('th', '', mt.label + (mt.better === 'up' ? ' ↑' : ' ↓')); th.scope = 'row'; tr.append(th);
      for (const c of RESULTS[budget][n][mt.key]) {
        const td = el('td', c.best ? 'best' : '', c.v.toFixed(mt.digits));
        if (c.sd != null) td.append(el('small', '', ' ± ' + c.sd.toFixed(mt.digits)));
        tr.append(td);
      }
      tbody.append(tr);
    });
    tb.append(cg, thead, tbody);
    tableBox.replaceChildren(tb);
  }

  function render() {
    for (const { row, bar, val, n, mi } of rows) {
      const v = RESULTS[budget][n].succ[mi].v;
      bar.style.width = `calc((100% - 52px) * ${v / 100})`;
      val.textContent = v.toFixed(0) + '%';
      row.setAttribute('aria-label', `${METHODS[mi].name}, ${n} robots, ${budget} m budget: ${v.toFixed(0)}% success`);
    }
    table();
  }
  for (const b of tabs) b.addEventListener('click', () => {
    budget = b.dataset.budget;
    for (const o of tabs) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', String(o === b)); }
    render();
  });
  render();
}

/* ───────── Page chrome ───────── */
function chrome() {
  const nav = $('#nav'), hero = $('#top'), heroVideo = $('.hero-video');
  const solid = () => nav.classList.toggle('solid', scrollY > hero.offsetHeight - nav.offsetHeight - 1);
  addEventListener('scroll', solid, { passive: true }); addEventListener('resize', solid); solid();

  if (heroVideo) {
    if (REDUCED) { heroVideo.removeAttribute('autoplay'); heroVideo.pause(); }
    else new IntersectionObserver(([e]) => { if (e.isIntersecting) { const p = heroVideo.play(); if (p) p.catch(() => { }); } else heroVideo.pause(); }).observe(hero);
  }

  const links = $$('.nav-links a[href^="#"]');
  const spy = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) for (const a of links) a.classList.toggle('here', a.getAttribute('href') === '#' + e.target.id);
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const s of $$('main > section[id]')) spy.observe(s);

  const copy = $('#bib-copy'), bib = $('#bib');
  if (copy && bib) copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(bib.textContent); }
    catch {                                               // older browsers, or no clipboard permission
      const r = document.createRange(); r.selectNodeContents(bib);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      try { document.execCommand('copy'); } catch { /* the text stays selected for a manual copy */ }
    }
    copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1600);
  });
}

chrome();
for (const p of $$('[data-player]')) clipPlayer(p);
const stack = $('#stack'); if (stack) layerStack(stack);
chart();
