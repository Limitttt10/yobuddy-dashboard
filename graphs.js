// The Graphs tab: how views, followers and each video move over time, built from the readings
// that the update job keeps in data.json (history) plus the numbers saved now.
(function () {
  const TZ = 'Africa/Casablanca';
  const CH = [
    {name: 'YouTube', key: 'yt', css: 'var(--yb-yt)', unit: 'subscribers', vid: 'Short', vids: 'Shorts'},
    {name: 'Instagram', key: 'ig', css: 'var(--yb-ig)', unit: 'followers', vid: 'reel', vids: 'reels'},
    {name: 'TikTok', key: 'tt', css: 'var(--yb-tt)', unit: 'followers', vid: 'video', vids: 'videos'},
  ];
  // Before these times the Instagram and TikTok numbers were copies of one Metricool reading from 15 Dec,
  // so only that first reading counts.
  const LIVE_FROM = {ig: '2026-12-16T17:35:00Z', tt: '2026-12-16T18:00:00Z'};
  const num = d3.format(',');
  const short = (v) => Math.abs(v) >= 10000 ? d3.format('.3~s')(v) : num(v);
  const plus = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v));
  const fmt = (opts) => { const f = new Intl.DateTimeFormat('en-GB', {timeZone: TZ, ...opts}); return (d) => f.format(d); };
  const whenShort = fmt({day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false});
  const dayKey = fmt({year: 'numeric', month: '2-digit', day: '2-digit'}); // dd/mm/yyyy
  const dayName = fmt({weekday: 'short', day: 'numeric', month: 'short'});
  const reduce = !window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  let pick = 'yt'; // channel picked for the video charts

  // ---------- data ----------

  function snapshotNow(d) {
    const rows = (id) => { const s = d.sources[id] || {}; return (s.answer && s.answer.rows) || s.rows || []; };
    const yt = {}, ig = {}, tt = {};
    rows('yt_views').forEach((r) => { if (r.video_id) yt[r.video_id] = Number(r.views) || 0; });
    rows('ig_reels').forEach((r) => { if (r[0]) ig[String(r[0])] = Number(r[2]) || 0; });
    rows('tt_videos').forEach((r) => { if (r[0]) tt[String(r[0])] = Number(r[3]) || 0; });
    const at = (id) => { const s = d.sources[id]; return s && s.rows && s.rows[0] && s.rows[0].at || null; };
    return {v: {yt, ig, tt}, at: {yt: at('yt_api'), ig: at('ig_api'), tt: at('tt_api')}};
  }

  // Every reading, oldest first, each channel's points kept only when they were a fresh reading.
  function readings() {
    const d = window.YB_DATA, ch = dash.data('channels');
    if (!d || ch.status !== 'ok') return null;
    const now = {savedAt: d.savedAt, channels: ch.data, ...snapshotNow(d)};
    const all = [...(d.history || []), now]
      .filter((r, i, a) => r.savedAt && a.findIndex((x) => x.savedAt === r.savedAt) === i)
      .sort((a, b) => a.savedAt.localeCompare(b.savedAt));
    const out = {};
    CH.forEach((c) => {
      const pts = [];
      let lastAt = null;
      all.forEach((r, i) => {
        const row = (r.channels || []).find((x) => x.channel === c.name);
        if (!row) return;
        const at = r.at && r.at[c.key];
        if (at) { if (at === lastAt) return; lastAt = at; }
        else if (LIVE_FROM[c.key] && i > 0 && r.savedAt < LIVE_FROM[c.key]) return;
        pts.push({t: new Date(r.savedAt), views: row.views || 0, followers: row.followers || 0, videos: row.videos || 0, v: r.v && r.v[c.key]});
      });
      out[c.key] = pts;
    });
    return out;
  }

  // The reading closest to `ms` ago, at or before it, or the first one when none is that old.
  function ago(pts, ms) {
    const last = pts[pts.length - 1];
    const goal = last.t - ms;
    let best = pts[0];
    pts.forEach((p) => { if (p.t <= goal) best = p; });
    return best;
  }

  // Each video of a channel now, with a short name, its age and views a day.
  function videos(key) {
    const d = window.YB_DATA;
    if (!d) return [];
    const rows = (id) => { const s = d.sources[id] || {}; return (s.answer && s.answer.rows) || s.rows || []; };
    const stamp = (s) => { s = String(s); return new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10) || '12'}:${s.slice(10, 12) || '00'}:00Z`); };
    const name = (t) => {
      let s = String(t || 'Untitled').replace(/#\S+/g, '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
      const cut = s.search(/[.!?](\s|$)/);
      if (cut > 18) s = s.slice(0, cut);
      return s.length > 56 ? s.slice(0, 54).trim() + '…' : s;
    };
    const now = new Date(d.savedAt);
    const age = (t) => Math.max(0.25, (now - t) / 864e5);
    let list = [];
    if (key === 'yt') list = rows('yt_views').map((r) => ({id: r.video_id, name: name(r.title), posted: new Date(r.published + 'T12:00:00Z'), views: Number(r.views) || 0, extra: [['Length', `${r.seconds} s`]]}));
    if (key === 'ig') list = rows('ig_reels').map((r) => ({id: String(r[0]), name: name(r[1]), posted: stamp(r[0]), views: Number(r[2]) || 0,
      extra: [['Watched past the start', r[3] == null ? '—' : `${d3.format('.1f')(r[3])}%`], ['Average watch', r[4] == null ? '—' : `${d3.format('.1f')(r[4])} s`], ['Likes, comments and saves', r[5] == null ? '—' : num(r[5])]]}));
    if (key === 'tt') list = rows('tt_videos').map((r) => {
      const views = Number(r[3]) || 0, likes = Number(r[4]) || 0, com = Number(r[5]) || 0, sh = Number(r[6]) || 0;
      return {id: String(r[0]), name: name(r[1]), posted: stamp(r[0]), views,
        extra: [['Likes', num(likes)], ['Comments', num(com)], ['Shares', num(sh)], ['Likes per 100 views', views ? d3.format('.1f')(likes / views * 100) : '—']]};
    });
    return list.map((v) => ({...v, perDay: Math.round(v.views / age(v.posted))})).sort((a, b) => b.views - a.views);
  }

  // ---------- small helpers ----------

  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const empty = (el, text) => el.append(make('p', 'yb-empty', text));

  function tooltip(el) {
    const tip = make('div', 'yb-tip'); tip.hidden = true; el.append(tip);
    return {
      show(event, title, rows) {
        tip.replaceChildren(make('p', 'yb-tip-title', title));
        rows.forEach(([css, label, value]) => {
          const row = make('div', 'yb-tip-row');
          if (css) { const sw = make('span', 'yb-sw'); sw.style.background = css; row.append(sw); }
          row.append(document.createTextNode(label), make('b', null, value));
          tip.append(row);
        });
        tip.hidden = false;
        const box = el.getBoundingClientRect();
        const mx = event.clientX - box.left, my = event.clientY - box.top;
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        let left = mx + 14; if (left + tw > box.width) left = Math.max(0, mx - tw - 14);
        let top = my - th - 10; if (top < 0) top = my + 16;
        tip.style.left = `${left}px`; tip.style.top = `${top}px`;
      },
      hide() { tip.hidden = true; },
    };
  }

  // Lines over time on one axis. series: [{name, css, pts:[{t, y}], label}]
  function lineChart(el, series, o) {
    const W = Math.max(280, el.clientWidth);
    const H = o.height || 280;
    const m = {t: 12, r: o.right == null ? 120 : o.right, b: 28, l: 48};
    const all = series.flatMap((s) => s.pts);
    if (!all.length) return empty(el, o.empty || 'Nothing to show yet.');
    let [t0, t1] = d3.extent(all, (p) => p.t);
    if (+t0 === +t1) { t0 = new Date(+t0 - 36e5 * 3); t1 = new Date(+t1 + 36e5 * 3); }
    const x = d3.scaleTime().domain([t0, t1]).range([m.l, W - m.r]);
    const yMax = d3.max(all, (p) => p.y) || 1;
    const yMin = o.zero ? 0 : d3.min(all, (p) => p.y);
    const y = d3.scaleLinear().domain([yMin === yMax ? 0 : yMin, yMax]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const yt = y.ticks(5).filter((v) => Number.isInteger(v));
    svg.append('g').attr('class', 'yb-grid').selectAll('line').data(yt).join('line')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', (v) => y(v)).attr('y2', (v) => y(v));
    const ay = svg.append('g').attr('class', 'yb-axis').attr('transform', `translate(${m.l - 8},0)`)
      .call(d3.axisLeft(y).tickValues(yt).tickFormat(short).tickSize(0));
    ay.select('.domain').remove();
    const days = d3.timeDay.every(1).range(d3.timeDay.floor(t0), d3.timeDay.offset(t1, 1)).filter((d) => d >= t0 && d <= t1);
    const xt = days.length >= 2 ? days.filter((d, i, a) => i % Math.ceil(a.length / Math.max(2, Math.floor((W - m.l - m.r) / 90))) === 0) : x.ticks(Math.max(2, Math.floor((W - m.l - m.r) / 110)));
    const ax = svg.append('g').attr('class', 'yb-axis').attr('transform', `translate(0,${H - m.b + 8})`)
      .call(d3.axisBottom(x).tickValues(xt).tickFormat((d) => days.length >= 2 ? dayName(d) : whenShort(d)).tickSize(0));
    ax.select('.domain').remove();
    svg.append('line').attr('class', 'yb-base').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b);

    const line = (o.step ? d3.line().curve(d3.curveStepAfter) : d3.line()).x((p) => x(p.t)).y((p) => y(p.y));
    series.forEach((s) => {
      const g = svg.append('g').attr('class', 'yb-series').attr('opacity', s.faint ? 0.55 : 1);
      if (s.pts.length > 1) {
        const path = g.append('path').attr('d', line(s.pts)).attr('fill', 'none').style('stroke', s.css)
          .attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');
        if (!reduce) { const len = path.node().getTotalLength(); path.attr('stroke-dasharray', `${len} ${len}`).attr('stroke-dashoffset', len).transition().duration(800).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0); }
      }
      if (s.pts.length < 40) g.selectAll('circle').data(s.pts).join('circle').attr('cx', (p) => x(p.t)).attr('cy', (p) => y(p.y)).attr('r', s.pts.length === 1 ? 4 : 3)
        .style('fill', s.css).attr('class', 'yb-pt');
    });
    // Names at the end of each line, pushed apart so they never sit on each other.
    if (m.r > 0) {
      const labels = series.filter((s) => s.pts.length && s.label !== false).map((s) => { const p = s.pts[s.pts.length - 1]; return {s, x: x(p.t), y: y(p.y), text: s.label || `${s.name} ${short(p.y)}`}; })
        .sort((a, b) => a.y - b.y);
      for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 16) labels[i].y = labels[i - 1].y + 16;
      const over = labels.length ? labels[labels.length - 1].y - (H - m.b) : 0;
      if (over > 0) labels.forEach((l) => { l.y -= over; });
      svg.append('g').selectAll('text').data(labels).join('text').attr('class', 'yb-end')
        .attr('x', W - m.r + 8).attr('y', (l) => l.y).attr('dy', '0.35em').text((l) => l.text)
        .each(function (l) { let t = l.text; while (this.getComputedTextLength() > m.r - 10 && t.length > 4) { t = t.slice(0, -2); this.textContent = t + '…'; } });
    }
    // Hover: a line across all series at the closest reading.
    const tip = tooltip(el);
    const cross = svg.append('line').attr('class', 'yb-cross').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
    const times = [...new Set(all.map((p) => +p.t))].sort((a, b) => a - b);
    svg.append('rect').attr('x', m.l).attr('y', 0).attr('width', Math.max(0, W - m.r - m.l)).attr('height', H).attr('fill', 'transparent')
      .on('pointermove', (event) => {
        const [mx] = d3.pointer(event);
        const t = x.invert(mx);
        const i = d3.bisectCenter(times, +t);
        const at = times[i];
        cross.attr('x1', x(at)).attr('x2', x(at)).style('display', null);
        const rows = series.map((s) => { const p = s.pts.find((q) => +q.t === at) || s.pts.filter((q) => +q.t <= at).pop(); return p ? [s.css, s.name, (o.fmt || num)(p.y), p.y] : null; })
          .filter(Boolean).sort((a, b) => b[3] - a[3]).slice(0, o.tipMax || 12);
        tip.show(event, whenShort(new Date(at)), rows);
      })
      .on('pointerleave', () => { cross.style('display', 'none'); tip.hide(); });
  }

  // ---------- the charts ----------

  // Last 24 hours, one tile per channel.
  dash.draw('g-tiles', (el) => {
    el.replaceChildren();
    const R = readings();
    if (!R) return;
    CH.forEach((c) => {
      const pts = R[c.key];
      const tile = make('article', 'yb-tile'); tile.dataset.ch = c.key;
      const head = make('h3', 'yb-ch-name'); head.append(make('span', 'yb-dot'), document.createTextNode(c.name));
      tile.append(head);
      if (pts.length < 2) {
        tile.append(make('p', 'yb-tile-big', '—'), make('p', 'yb-tile-label', `Growth shows here after the next update.`));
        el.append(tile); return;
      }
      const last = pts[pts.length - 1], base = ago(pts, 864e5);
      const hours = Math.round((last.t - base.t) / 36e5);
      const first = pts[0];
      const days = Math.max(1 / 8, (last.t - first.t) / 864e5);
      const perDay = Math.round((last.views - first.views) / days);
      tile.append(make('p', 'yb-tile-big', plus(last.views - base.views)),
        make('p', 'yb-tile-label', hours >= 23 ? 'views in the last 24 hours' : `views in the last ${hours} hours`));
      const dl = make('dl', 'yb-facts');
      [[c.unit[0].toUpperCase() + c.unit.slice(1), plus(last.followers - base.followers)],
       ['Views a day', num(Math.max(0, perDay))],
       [`Avg per ${c.vid}`, last.videos ? num(Math.round(last.views / last.videos)) : '—']].forEach(([k, v]) => {
        const div = make('div'); div.append(make('dt', null, k), make('dd', null, v)); dl.append(div);
      });
      tile.append(dl, make('p', 'yb-note', `Since ${whenShort(base.t)}. Views a day is the average since ${whenShort(first.t)}.`));
      el.append(tile);
    });
  });

  dash.draw('g-views', (el) => {
    el.replaceChildren();
    const R = readings(); if (!R) return;
    lineChart(el, CH.map((c) => ({name: c.name, css: c.css, pts: R[c.key].map((p) => ({t: p.t, y: p.views}))})),
      {zero: true, aria: 'Line chart of total views on each channel at every update. The table at the bottom lists every value.', empty: 'Views show here after the first update.'});
  });

  dash.draw('g-followers', (el) => {
    el.replaceChildren();
    const R = readings(); if (!R) return;
    lineChart(el, CH.map((c) => ({name: c.name, css: c.css, pts: R[c.key].map((p) => ({t: p.t, y: p.followers}))})),
      {zero: true, step: true, height: 220, aria: 'Line chart of subscribers and followers on each channel at every update.', empty: 'Followers show here after the first update.'});
  });

  // New views each day: the last reading of a day minus the last reading of the day before.
  dash.draw('g-daily', (el) => {
    el.replaceChildren();
    const R = readings(); if (!R) return;
    const byDay = {};
    CH.forEach((c) => {
      const last = new Map();
      R[c.key].forEach((p) => last.set(dayKey(p.t), p));
      const keys = [...last.keys()];
      keys.forEach((k, i) => {
        if (i === 0) return;
        const now = last.get(k), before = last.get(keys[i - 1]);
        (byDay[k] = byDay[k] || {day: now.t})[c.key] = {gain: now.views - before.views, from: before.t, to: now.t};
      });
    });
    const days = Object.values(byDay).sort((a, b) => a.day - b.day).slice(-14);
    if (!days.length) return empty(el, 'New views per day show here once there are readings from two different days.');
    const W = Math.max(280, el.clientWidth), H = 240, m = {t: 18, r: 8, b: 28, l: 48};
    const x0 = d3.scaleBand().domain(days.map((d, i) => i)).range([m.l, Math.min(W - m.r, m.l + days.length * 170)]).paddingInner(0.3).paddingOuter(0.15);
    const x1 = d3.scaleBand().domain(CH.map((c) => c.key)).range([0, x0.bandwidth()]).paddingInner(0.08);
    const max = d3.max(days, (d) => d3.max(CH, (c) => d[c.key] ? d[c.key].gain : 0)) || 1;
    const y = d3.scaleLinear().domain([0, max]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Bar chart of new views each day on each channel.');
    svg.append('g').attr('class', 'yb-grid').selectAll('line').data(y.ticks(4).slice(1)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (v) => y(v)).attr('y2', (v) => y(v));
    svg.append('g').attr('class', 'yb-axis').attr('transform', `translate(${m.l - 8},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(short).tickSize(0)).select('.domain').remove();
    svg.append('g').attr('class', 'yb-axis').attr('transform', `translate(0,${H - m.b + 8})`)
      .call(d3.axisBottom(x0).tickFormat((i) => dayName(days[i].day)).tickSize(0)).select('.domain').remove();
    const bw = Math.min(28, x1.bandwidth());
    const bar = (h) => { const r = Math.min(4, bw / 2, h); return `M0,${h}V${r}A${r},${r} 0 0 1 ${r},0H${bw - r}A${r},${r} 0 0 1 ${bw},${r}V${h}Z`; };
    const tip = tooltip(el);
    const g = svg.append('g').selectAll('g').data(days).join('g').attr('transform', (d, i) => `translate(${x0(i)},0)`);
    g.append('rect').attr('class', 'yb-hitbar').attr('x', -4).attr('y', m.t).attr('width', x0.bandwidth() + 8).attr('height', H - m.b - m.t).attr('rx', 6);
    CH.forEach((c) => {
      g.filter((d) => d[c.key] && d[c.key].gain > 0).append('path')
        .attr('transform', (d) => `translate(${x1(c.key) + (x1.bandwidth() - bw) / 2},${y(d[c.key].gain)})`)
        .attr('d', (d) => bar(Math.max(1, H - m.b - y(d[c.key].gain)))).style('fill', c.css);
    });
    // With only a few days, write each bar's number above it.
    if (days.length <= 5) CH.forEach((c) => {
      g.filter((d) => d[c.key]).append('text').attr('class', 'yb-barval').attr('text-anchor', 'middle')
        .attr('x', x1(c.key) + x1.bandwidth() / 2).attr('y', (d) => y(Math.max(0, d[c.key].gain)) - 6).text((d) => plus(d[c.key].gain));
    });
    svg.append('line').attr('class', 'yb-base').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b);
    g.on('pointerenter pointermove', function (event, d) {
      this.classList.add('is-on');
      tip.show(event, dayName(d.day), CH.map((c) => [c.css, c.name, d[c.key] ? plus(d[c.key].gain) : 'no reading']));
    }).on('pointerleave', function () { this.classList.remove('is-on'); tip.hide(); });
  });

  // Channel buttons for the two video charts.
  dash.draw('g-pick', (el) => {
    if (!el.childElementCount) {
      CH.forEach((c) => {
        const b = make('button', 'yb-pick'); b.type = 'button'; b.dataset.ch = c.key;
        b.append(make('span', 'yb-dot'), document.createTextNode(c.name));
        b.addEventListener('click', () => { pick = c.key; document.querySelectorAll('[data-draw="g-pick"]').forEach(paintPick); redrawVideos(); });
        el.append(b);
      });
    }
    paintPick(el);
  });
  function paintPick(el) { el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ch === pick))); }
  function redrawVideos() { ['g-videos', 'g-videotable', 'g-videotime'].forEach((n) => document.querySelectorAll(`[data-draw="${n}"]`).forEach((el) => drawers[n](el))); }

  const drawers = {};
  drawers['g-videos'] = (el) => {
    el.replaceChildren();
    const c = CH.find((x) => x.key === pick);
    const list = videos(pick);
    if (!list.length) return empty(el, `No ${c.vids} yet.`);
    const W = Math.max(280, el.clientWidth), barH = 10, labelH = 20, rowGap = 14, axisH = 24;
    const rowH = labelH + barH;
    const H = list.length * (rowH + rowGap) - rowGap + axisH;
    const x = d3.scaleLinear().domain([0, d3.max(list, (v) => v.views) || 1]).nice().range([0, W]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', `Bar chart of views for each ${c.name} ${c.vid}. The table below lists every value.`);
    svg.append('g').attr('class', 'yb-grid').selectAll('line').data(x.ticks(4).slice(1)).join('line').attr('x1', (t) => x(t)).attr('x2', (t) => x(t)).attr('y1', 0).attr('y2', H - axisH + 4);
    const ax = svg.append('g').attr('class', 'yb-axis').attr('transform', `translate(0,${H - axisH + 8})`).call(d3.axisBottom(x).ticks(4).tickFormat(short).tickSize(0));
    ax.select('.domain').remove();
    ax.selectAll('.tick text').attr('text-anchor', (t, i, n) => i === 0 ? 'start' : (i === n.length - 1 ? 'end' : 'middle'));
    const bar = (w) => { const r = Math.min(4, w / 2, barH / 2); return `M0,0H${w - r}A${r},${r} 0 0 1 ${w},${r}V${barH - r}A${r},${r} 0 0 1 ${w - r},${barH}H0Z`; };
    const tip = tooltip(el);
    const g = svg.append('g').selectAll('g').data(list).join('g').attr('class', 'yb-row').attr('transform', (v, i) => `translate(0,${i * (rowH + rowGap)})`);
    g.append('rect').attr('class', 'yb-hit').attr('x', -6).attr('y', -4).attr('width', W + 12).attr('height', rowH + 8).attr('rx', 6);
    g.append('text').attr('class', 'yb-story-name').attr('y', 13).text((v) => v.name);
    g.append('text').attr('class', 'yb-story-total').attr('x', W).attr('y', 13).attr('text-anchor', 'end').text((v) => `${num(v.views)} · ${num(v.perDay)} a day`);
    g.each(function () {
      const n = this.querySelector('.yb-story-name'), t = this.querySelector('.yb-story-total');
      const room = W - t.getComputedTextLength() - 12; let s = n.textContent;
      while (n.getComputedTextLength() > room && s.length > 4) { s = s.slice(0, -2); n.textContent = s + '…'; }
    });
    g.append('path').attr('transform', `translate(0,${labelH})`).style('fill', c.css).attr('d', (v) => bar(Math.max(2, x(v.views))));
    g.on('pointerenter pointermove', function (event, v) {
      this.classList.add('is-on');
      tip.show(event, v.name, [[c.css, 'Views', num(v.views)], [null, 'Posted', whenShort(v.posted)], [null, 'Views a day since', num(v.perDay)], ...v.extra.map(([k, val]) => [null, k, val])]);
    }).on('pointerleave', function () { this.classList.remove('is-on'); tip.hide(); });
  };

  drawers['g-videotable'] = (el) => {
    el.replaceChildren();
    const c = CH.find((x) => x.key === pick);
    const list = videos(pick);
    if (!list.length) return;
    const table = make('table', 'yb-table');
    const head = table.createTHead().insertRow();
    const cols = [c.vid[0].toUpperCase() + c.vid.slice(1), 'Posted', 'Views', 'Views a day', ...list[0].extra.map((e) => e[0])];
    cols.forEach((t, i) => { const th = make('th', i > 1 ? 'num' : null, t); th.scope = 'col'; head.append(th); });
    const body = table.createTBody();
    list.forEach((v) => {
      const tr = body.insertRow();
      [[v.name], [whenShort(v.posted)], [num(v.views), 'num yb-strong'], [num(v.perDay), 'num'], ...v.extra.map((e) => [e[1], 'num'])]
        .forEach(([t, cls]) => { const td = tr.insertCell(); td.textContent = t; if (cls) td.className = cls; });
    });
    el.append(table);
  };

  // Each video's views at every update, from the readings kept since 16 Dec.
  drawers['g-videotime'] = (el) => {
    el.replaceChildren();
    const R = readings(); if (!R) return;
    const c = CH.find((x) => x.key === pick);
    const names = new Map(videos(pick).map((v) => [v.id, v.name]));
    const pts = R[pick].filter((p) => p.v);
    const ids = [...new Set(pts.flatMap((p) => Object.keys(p.v)))];
    const series = ids.map((id) => ({name: names.get(id) || 'Older video', css: c.css, faint: true, label: false,
      pts: pts.filter((p) => p.v[id] != null).map((p) => ({t: p.t, y: p.v[id]}))}));
    if (pts.length < 2) return empty(el, `Each ${c.vid}'s line starts here once two updates have read it. The first reading for ${c.name} was ${pts.length ? whenShort(pts[0].t) : 'not taken yet'}, and a new one comes every 3 hours.`);
    // Name only the three biggest at the line ends.
    const top = series.slice().sort((a, b) => (b.pts.at(-1) || {y: 0}).y - (a.pts.at(-1) || {y: 0}).y).slice(0, 3);
    top.forEach((s) => { s.faint = false; s.label = undefined; });
    lineChart(el, series, {zero: true, right: 170, tipMax: 6, aria: `Line chart of views on each ${c.name} ${c.vid} at every update.`});
  };

  Object.entries(drawers).forEach(([n, fn]) => dash.draw(n, fn));

  // Every reading as a table, for anyone who wants the exact numbers.
  dash.draw('g-history', (tbody) => {
    tbody.replaceChildren();
    const R = readings(); if (!R) return;
    const times = [...new Set(CH.flatMap((c) => R[c.key].map((p) => +p.t)))].sort((a, b) => b - a);
    times.forEach((t) => {
      const tr = tbody.insertRow();
      tr.insertCell().textContent = whenShort(new Date(t));
      CH.forEach((c) => {
        const p = R[c.key].find((q) => +q.t === t);
        const a = tr.insertCell(); a.className = 'num'; a.textContent = p ? num(p.views) : '—';
        const b = tr.insertCell(); b.className = 'num'; b.textContent = p ? num(p.followers) : '—';
      });
    });
  });

  // ---------- tabs ----------
  // The highlight slides to the picked tab, the old page fades out and the new one glides in from
  // the side it sits on, its parts one after another. Skipped for people who ask for less motion.
  const tabs = document.querySelector('.yb-tabs');
  const pill = tabs ? Object.assign(document.createElement('span'), {className: 'yb-tabs-pill'}) : null;
  if (pill) { pill.setAttribute('aria-hidden', 'true'); tabs.prepend(pill); }
  const ORDER = ['overview', 'graphs'];
  let current = location.hash === '#graphs' ? 'graphs' : 'overview';
  let busy = null;

  function placePill(animate) {
    const on = tabs && tabs.querySelector('[aria-selected="true"]');
    if (!pill || !on) return;
    if (!animate) pill.style.transition = 'none';
    pill.style.width = `${on.offsetWidth}px`;
    pill.style.transform = `translateX(${on.offsetLeft - 4}px)`;
    if (!animate) { pill.offsetWidth; pill.style.transition = ''; }
  }

  function setSelected(tab) {
    document.querySelectorAll('[data-tab]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
      b.tabIndex = b.dataset.tab === tab ? 0 : -1;
    });
  }

  function show(tab) {
    if (tab === current) return;
    const from = current; current = tab;
    setSelected(tab); placePill(true);
    const oldP = document.querySelector(`[data-panel="${from}"]`), newP = document.querySelector(`[data-panel="${tab}"]`);
    const dir = ORDER.indexOf(tab) > ORDER.indexOf(from) ? 1 : -1;
    clearTimeout(busy);
    document.querySelectorAll('[data-panel]').forEach((p) => p.classList.remove('is-leaving', 'is-entering'));
    const swap = () => {
      document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p !== newP; });
      dash._render();
      if (tab === 'overview' && window.ybCountUp) window.ybCountUp();
      if (reduce) return;
      newP.style.setProperty('--yb-dir', dir);
      [...newP.children].forEach((c, i) => c.style.setProperty('--yb-i', Math.min(i, 6)));
      newP.classList.add('is-entering');
      busy = setTimeout(() => newP.classList.remove('is-entering'), 900);
    };
    if (reduce || !oldP) return swap();
    oldP.style.setProperty('--yb-dir', dir);
    oldP.classList.add('is-leaving');
    busy = setTimeout(() => { oldP.classList.remove('is-leaving'); swap(); }, 180);
  }

  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      history.replaceState(null, '', b.dataset.tab === 'graphs' ? '#graphs' : location.pathname + location.search);
      show(b.dataset.tab);
    });
    // Left and right arrows move between the tabs, as tabs usually do.
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = ORDER[(ORDER.indexOf(b.dataset.tab) + (e.key === 'ArrowRight' ? 1 : -1) + ORDER.length) % ORDER.length];
      const nb = document.querySelector(`[data-tab="${next}"]`);
      nb.focus(); nb.click();
    });
  });
  window.addEventListener('hashchange', () => show(location.hash === '#graphs' ? 'graphs' : 'overview'));
  document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== current; });
  setSelected(current);
  placePill(false);
  window.addEventListener('resize', () => placePill(false));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placePill(false));
})();
