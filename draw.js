(function () {
  // Channel colors follow the channel everywhere on the page.
  const root = document.querySelector('.yb');
  if (root) {
    root.style.setProperty('--yb-yt', dash.colors[0]);
    root.style.setProperty('--yb-ig', dash.colors[1]);
    root.style.setProperty('--yb-tt', dash.colors[2]);
  }
  window.yb = {
    CH: [
      {key: 'youtube', name: 'YouTube', css: 'var(--yb-yt)'},
      {key: 'instagram', name: 'Instagram', css: 'var(--yb-ig)'},
      {key: 'tiktok', name: 'TikTok', css: 'var(--yb-tt)'},
    ],
    num: d3.format(','),
    big: (v) => v >= 100000 ? d3.format('.3~s')(v).replace('G', 'B') : d3.format(',')(v),
  };
})();

// Show the alert only when at least one post failed.
dash.onData(() => {
  const f = dash.data('failed');
  document.querySelectorAll('#alert').forEach((el) => { el.hidden = !(f.status === 'ok' && f.data > 0); });
});

function ybText(el, src, pick) {
  const d = dash.data(src);
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  const v = d.status === 'ok' ? pick(d.data) : null;
  el.textContent = v == null || v === '' ? '—' : v;
}

dash.draw('topstory', (el) => ybText(el, 'stories', (rows) => rows[0] && rows[0].story));
dash.draw('topstory-total', (el) => ybText(el, 'stories', (rows) => rows[0] && yb.num(rows[0].total)));
dash.draw('leader', (el) => ybText(el, 'channels', (rows) => rows[0] && rows[0].channel));
dash.draw('failcount', (el) => ybText(el, 'failed', (n) => n));

function ybChannel(field, fmt) {
  return (el) => ybText(el, 'channels', (rows) => {
    const r = rows.find((x) => x.channel === el.dataset.ch);
    return r && r[field] != null ? fmt(r[field]) : null;
  });
}
dash.draw('ch-views', ybChannel('views', (v) => yb.big(v)));
dash.draw('ch-followers', ybChannel('followers', (v) => yb.num(v)));
dash.draw('ch-videos', ybChannel('videos', (v) => yb.num(v)));
dash.draw('ch-avg', ybChannel('avg_views', (v) => yb.num(v)));
dash.draw('ch-best', ybChannel('best_story', (v) => v));

dash.draw('storychart', {
  mount(el) { return {first: true}; },
  update(el, state) {
    const d = dash.data('stories');
    el.classList.toggle('dash-skeleton', d.status === 'loading');
    el.replaceChildren();
    if (d.status === 'error') { el.append(Object.assign(document.createElement('p'), {className: 'yb-empty', textContent: 'The story chart could not load.'})); return; }
    if (d.status !== 'ok') { el.textContent = ''; return; }
    const rows = d.data;
    if (!rows.length) { el.append(Object.assign(document.createElement('p'), {className: 'yb-empty', textContent: 'No stories have been posted yet.'})); return; }

    const W = Math.max(280, el.clientWidth);
    const barH = 8, gap = 2, labelH = 22, blockGap = 18, axisH = 26;
    const blockH = labelH + yb.CH.length * barH + (yb.CH.length - 1) * gap;
    const H = rows.length * (blockH + blockGap) - blockGap + axisH;
    const max = d3.max(rows, (r) => d3.max(yb.CH, (c) => r[c.key] || 0)) || 1;
    const x = d3.scaleLinear().domain([0, max]).nice().range([0, W]);
    const ticks = W < 420 ? 3 : 5;

    const svg = d3.select(el).append('svg')
      .attr('width', W).attr('height', H)
      .attr('role', 'img')
      .attr('aria-label', 'Bar chart of views for each story on YouTube, Instagram and TikTok. The table below lists every value.');

    svg.append('g').attr('class', 'yb-grid')
      .selectAll('line').data(x.ticks(ticks).slice(1)).join('line')
      .attr('x1', (t) => x(t)).attr('x2', (t) => x(t)).attr('y1', 0).attr('y2', H - axisH + 4);

    const ax = svg.append('g').attr('class', 'yb-axis').attr('transform', `translate(0,${H - axisH + 6})`)
      .call(d3.axisBottom(x).ticks(ticks).tickFormat(d3.format('~s')).tickSize(0).tickPadding(6));
    ax.select('.domain').remove();
    ax.selectAll('.tick text').attr('text-anchor', (t, i, n) => i === 0 ? 'start' : (i === n.length - 1 && x(t) > W - 20 ? 'end' : 'middle'));

    const tip = document.createElement('div');
    tip.className = 'yb-tip'; tip.hidden = true;
    el.append(tip);

    const bar = (w) => {
      const r = Math.min(4, w / 2, barH / 2);
      return `M0,0H${w - r}A${r},${r} 0 0 1 ${w},${r}V${barH - r}A${r},${r} 0 0 1 ${w - r},${barH}H0Z`;
    };
    const reduce = !window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    const animate = state.first && !reduce;
    state.first = false;

    const g = svg.append('g').selectAll('g').data(rows).join('g')
      .attr('class', 'yb-row')
      .attr('transform', (r, i) => `translate(0,${i * (blockH + blockGap)})`);

    g.append('rect').attr('class', 'yb-hit').attr('x', -6).attr('y', -4).attr('width', W + 12).attr('height', blockH + 8).attr('rx', 6);
    g.append('text').attr('class', 'yb-story-name').attr('y', 14).text((r) => r.story);
    g.append('text').attr('class', 'yb-story-total').attr('x', W).attr('y', 14).attr('text-anchor', 'end').text((r) => `${yb.num(r.total)} total`);

    // Keep a long story name clear of its total.
    g.each(function () {
      const name = this.querySelector('.yb-story-name'), total = this.querySelector('.yb-story-total');
      const room = W - total.getComputedTextLength() - 12;
      let t = name.textContent;
      while (name.getComputedTextLength() > room && t.length > 4) { t = t.slice(0, -2); name.textContent = t + '…'; }
    });

    yb.CH.forEach((c, j) => {
      g.append('path')
        .attr('transform', `translate(0,${labelH + j * (barH + gap)})`)
        .style('fill', c.css)
        .attr('d', (r) => {
          const v = r[c.key];
          if (!v) return null;
          return bar(animate ? 0.01 : Math.max(2, x(v)));
        })
        .call((p) => {
          if (!animate) return;
          p.transition().duration(700).delay((r, i) => i * 40).ease(d3.easeCubicOut)
            .attrTween('d', (r) => { const v = r[c.key]; if (!v) return () => null; const end = Math.max(2, x(v)); return (t) => bar(Math.max(0.01, end * t)); });
        });
    });

    const show = (event, r) => {
      tip.replaceChildren();
      const h = document.createElement('p'); h.className = 'yb-tip-title'; h.textContent = r.story; tip.append(h);
      yb.CH.forEach((c) => {
        const row = document.createElement('div'); row.className = 'yb-tip-row';
        const sw = document.createElement('span'); sw.className = 'yb-sw'; sw.style.background = c.css;
        const b = document.createElement('b'); b.textContent = r[c.key] == null ? 'not posted' : yb.num(r[c.key]);
        row.append(sw, document.createTextNode(c.name), b);
        tip.append(row);
      });
      tip.hidden = false;
      const box = el.getBoundingClientRect();
      const [mx, my] = [event.clientX - box.left, event.clientY - box.top];
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let left = mx + 14; if (left + tw > box.width) left = Math.max(0, mx - tw - 14);
      let top = my - th - 10; if (top < 0) top = my + 16;
      tip.style.left = `${left}px`; tip.style.top = `${top}px`;
    };
    g.on('pointerenter pointermove', function (event, r) { this.classList.add('is-on'); show(event, r); })
     .on('pointerleave', function () { this.classList.remove('is-on'); tip.hidden = true; });
  }
});

dash.draw('storytable', (tbody) => {
  const d = dash.data('stories');
  tbody.replaceChildren();
  const msg = (t) => { const tr = tbody.insertRow(); const td = tr.insertCell(); td.colSpan = 8; td.className = 'yb-empty'; td.textContent = t; };
  if (d.status === 'error') return msg('The story numbers could not load.');
  if (d.status !== 'ok') return msg('Loading…');
  if (!d.data.length) return msg('No stories have been posted yet.');
  const cell = (tr, v, cls) => { const td = tr.insertCell(); td.textContent = v; if (cls) td.className = cls; return td; };
  const n = (v) => v == null ? '—' : yb.num(v);
  d.data.forEach((r) => {
    const tr = tbody.insertRow();
    cell(tr, r.story);
    cell(tr, n(r.youtube), 'num' + (r.youtube != null && r.youtube < 50 ? ' yb-low' : ''));
    cell(tr, n(r.instagram), 'num');
    cell(tr, r.ig_view_rate == null ? '—' : `${d3.format('.1f')(r.ig_view_rate)}%`, 'num');
    cell(tr, r.ig_avg_watch == null ? '—' : `${d3.format('.1f')(r.ig_avg_watch)} s`, 'num');
    cell(tr, n(r.tiktok), 'num');
    cell(tr, n(r.tt_likes), 'num');
    cell(tr, n(r.total), 'num yb-strong');
  });
});

dash.draw('logtable', (tbody) => {
  const d = dash.data('posts');
  tbody.replaceChildren();
  const msg = (t) => { const tr = tbody.insertRow(); const td = tr.insertCell(); td.colSpan = 4; td.className = 'yb-empty'; td.textContent = t; };
  if (d.status === 'error') return msg('The publishing log could not load.');
  if (d.status !== 'ok') return msg('Loading…');
  if (!d.data.length) return msg('Nothing has been scheduled yet.');
  const parse = d3.timeParse('%Y-%m-%dT%H:%M:%S');
  const fmt = d3.timeFormat('%a %-d %b, %H:%M');
  const sw = {YouTube: 'yt', Instagram: 'ig', TikTok: 'tt'};
  d.data.forEach((r) => {
    const tr = tbody.insertRow();
    tr.dataset.key = encodeURIComponent(r.id);
    const t = r.time ? parse(r.time) : null;
    tr.insertCell().textContent = t ? fmt(t) : '—';
    const net = tr.insertCell();
    const ns = document.createElement('span'); ns.className = 'yb-net';
    const dot = document.createElement('span'); dot.className = 'yb-sw'; if (sw[r.network]) dot.dataset.ch = sw[r.network];
    ns.append(dot, document.createTextNode(r.network)); net.append(ns);
    tr.insertCell().textContent = r.title || '—';
    const st = tr.insertCell();
    const s = document.createElement('span');
    const i = document.createElement('i'); i.setAttribute('aria-hidden', 'true');
    let label;
    if (r.status === 'PUBLISHED') { s.className = 'yb-status ok'; i.textContent = '✓'; label = 'Published'; }
    else if (r.status === 'ERROR') { s.className = 'yb-status bad'; i.textContent = '!'; label = 'Failed'; }
    else { s.className = 'yb-status wait'; i.textContent = '…'; label = r.status === 'DRAFT' ? 'Draft' : 'Waiting'; }
    s.append(i, document.createTextNode(label));
    st.append(s);
    if (r.status === 'ERROR' && r.detail) { const why = document.createElement('span'); why.className = 'yb-reason'; why.textContent = r.detail; st.append(why); }
  });
});
