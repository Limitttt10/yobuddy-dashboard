// Parts that only the website has: when the numbers were saved, what changed since the last refresh,
// and numbers that count up when the page opens.
(function () {
  const TZ = 'Africa/Casablanca';
  const when = (iso) => new Intl.DateTimeFormat('en-GB', {timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date(iso));
  const whenShort = (iso) => new Intl.DateTimeFormat('en-GB', {timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date(iso));

  dash.draw('updated', (el) => {
    const d = window.YB_DATA;
    el.textContent = d && d.savedAt ? `Last updated ${when(d.savedAt)} (Casablanca time)` : 'Loading…';
  });

  const UNIT = {YouTube: 'subscribers', Instagram: 'followers', TikTok: 'followers'};
  dash.draw('ch-change', (el) => {
    el.replaceChildren();
    const d = window.YB_DATA, ch = dash.data('channels');
    if (!d || ch.status !== 'ok') return;
    const now = ch.data.find((r) => r.channel === el.dataset.ch);
    const prev = d.previous && (d.previous.channels || []).find((r) => r.channel === el.dataset.ch);
    if (!now) return;
    if (!prev) { el.textContent = 'Changes show here after the next update.'; el.className = 'yb-change'; return; }
    const part = (diff, label) => {
      const s = document.createElement('span');
      const n = Math.abs(diff || 0);
      s.className = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
      s.textContent = `${diff > 0 ? '▲' : diff < 0 ? '▼' : '•'} ${yb.num(n)} ${label}`;
      return s;
    };
    el.className = 'yb-change';
    el.append(part((now.views || 0) - (prev.views || 0), 'views'), document.createTextNode('  '),
      part((now.followers || 0) - (prev.followers || 0), UNIT[now.channel]),
      Object.assign(document.createElement('small'), {textContent: ` since ${whenShort(d.previous.savedAt)}`}));
  });

  // Where each card's numbers come from, and from when.
  dash.draw('ch-source', (el) => {
    const d = window.YB_DATA;
    if (!d) { el.textContent = ''; return; }
    const api = d.sources.yt_api && d.sources.yt_api.rows && d.sources.yt_api.rows[0];
    const ig = d.sources.ig_api && d.sources.ig_api.rows && d.sources.ig_api.rows[0];
    const tt = d.sources.tt_api && d.sources.tt_api.rows && d.sources.tt_api.rows[0];
    const mAt = d.metricoolAt || d.savedAt;
    if (el.dataset.ch === 'YouTube') {
      el.textContent = api && api.at
        ? `From YouTube, updated ${whenShort(api.at)}. Updates every 3 hours.`
        : `From Metricool on ${whenShort(mAt)}, with views per Short from a vidIQ read on 15 Dec. YouTube's own numbers start with the first automatic update.`;
    } else if (el.dataset.ch === 'Instagram' && ig && ig.at) {
      el.textContent = `From Instagram, updated ${whenShort(ig.at)}. Updates every 3 hours.`;
    } else if (el.dataset.ch === 'TikTok' && tt && tt.at) {
      el.textContent = `From TikTok, updated ${whenShort(tt.at)}. Updates every 3 hours.`;
    } else {
      el.textContent = `From Metricool on ${whenShort(mAt)}. These numbers wait for the next Metricool update.`;
    }
  });

  // Count numbers up from zero, once, when the page opens.
  window.ybCountUp = function () {
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const els = document.querySelectorAll('[data-draw="ch-views"], [data-draw="ch-followers"], [data-draw="ch-avg"], [data-draw="ch-videos"], [data-draw="topstory-total"]');
    els.forEach((el) => {
      const text = el.textContent.trim();
      if (!/^[\d,]+$/.test(text)) return;
      const end = Number(text.replace(/,/g, ''));
      const start = performance.now(), dur = 1100;
      const step = (t) => {
        const p = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = yb.num(Math.round(end * e));
        if (p < 1) requestAnimationFrame(step); else el.textContent = text;
      };
      requestAnimationFrame(step);
    });
  };
})();
