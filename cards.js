// The channel picture at the top and one card per video, each with its thumbnail and its
// views on YouTube, Instagram and TikTok.
(function () {
  const rows = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; };
  const first = (id) => rows(id)[0] || null;
  const LOGO = {youtube: 'yt', instagram: 'ig', tiktok: 'tt'};
  const short = (v) => v >= 1000 ? d3.format('.2~s')(v).replace('k', 'K').replace('M', 'M') : String(v);

  const logo = (key) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'yb-logo'); svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#logo-' + key);
    svg.append(use);
    return svg;
  };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // Only pictures from the site itself or from YouTube's own picture servers.
  const safePic = (u) => typeof u === 'string' && (/^thumbs\/[\w.-]+$/.test(u) || /^https:\/\/(i\.ytimg\.com|yt3\.ggpht\.com|yt3\.googleusercontent\.com)\//.test(u)) ? u : null;
  const safeLink = (u) => typeof u === 'string' && /^https:\/\/(www\.youtube\.com|www\.instagram\.com|www\.tiktok\.com)\//.test(u) ? u : null;

  dash.draw('avatar', (box) => {
    const pic = [first('yt_profile'), first('ig_profile'), first('tt_profile')].map((p) => p && safePic(p.avatar)).find(Boolean);
    if (!pic) return;
    let img = box.querySelector('img');
    if (img && img.getAttribute('src') === pic) return;
    img = el('img');
    img.alt = 'YoBuddy channel picture';
    img.onerror = () => img.remove();
    img.src = pic;
    box.replaceChildren(img);
  });

  dash.draw('profile-name', (h) => {
    const p = first('yt_profile') || first('tt_profile');
    h.textContent = (p && p.name) || 'YoBuddy';
  });

  dash.draw('profile-handle', (p) => {
    const yt = first('yt_profile');
    p.textContent = yt && yt.handle ? `${yt.handle} · animated story shorts` : 'Animated story shorts';
  });

  const UNIT = {YouTube: ['subscriber', 'subscribers'], Instagram: ['follower', 'followers'], TikTok: ['follower', 'followers']};
  dash.draw('profile-follows', (ul) => {
    const ch = rows('channels');
    ul.replaceChildren();
    ['YouTube', 'Instagram', 'TikTok'].forEach((name) => {
      const c = ch.find((r) => r.channel === name);
      if (!c) return;
      const li = el('li');
      const n = c.followers;
      li.append(logo(LOGO[name.toLowerCase()]), el('b', null, n == null ? '—' : yb.num(n)), document.createTextNode(' ' + UNIT[name][n === 1 ? 0 : 1]));
      ul.append(li);
    });
  });

  const day = (s) => {
    const t = s && new Date(String(s).length > 10 ? s : s + 'T12:00:00');
    return t && !isNaN(t) ? new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short'}).format(t) : '';
  };

  // The story with the most views on all three apps, as one card under the channel picture.
  dash.draw('topcard', (box) => {
    const d = dash.data('videocards');
    box.replaceChildren();
    if (d.status !== 'ok' || !d.data.length) { box.hidden = true; return; }
    const v = d.data.slice().sort((a, b) => (b.total || 0) - (a.total || 0))[0];
    box.hidden = false;
    const url = safeLink(v.url);
    if (url) { box.href = url; box.target = '_blank'; box.rel = 'noopener'; } else box.removeAttribute('href');
    const pic = el('div', 'yb-top-pic');
    const src = safePic(v.thumb);
    if (src) { const img = el('img'); img.alt = ''; img.onerror = () => img.remove(); img.src = src; pic.append(img); }
    const text = el('div', 'yb-top-text');
    text.append(el('p', 'yb-top-label', 'Top story'), el('p', 'yb-top-title', v.title),
      el('p', 'yb-top-views', `${yb.num(v.total || 0)} views on YouTube, Instagram and TikTok`));
    const nums = el('ul', 'yb-vnums yb-top-nums');
    yb.CH.forEach((c) => {
      const val = v[c.key];
      const li = el('li', val == null ? 'is-none' : null);
      li.append(logo(LOGO[c.key]), el('span', null, val == null ? '—' : short(val)));
      nums.append(li);
    });
    text.append(nums);
    box.append(pic, text);
  });

  dash.draw('videogrid', (grid) => {
    const d = dash.data('videocards');
    grid.classList.toggle('dash-skeleton', d.status === 'loading');
    grid.replaceChildren();
    if (d.status === 'error') { grid.append(el('p', 'yb-empty', 'The videos could not load.')); return; }
    if (d.status !== 'ok') return;
    if (!d.data.length) { grid.append(el('p', 'yb-empty', 'No videos yet.')); return; }
    d.data.forEach((v) => {
      const url = safeLink(v.url);
      const card = el(url ? 'a' : 'div', 'yb-vcard');
      if (url) { card.href = url; card.target = '_blank'; card.rel = 'noopener'; }

      const thumb = el('div', 'yb-vthumb');
      const ph = el('span', 'yb-vph', String(v.story || '?').replace(/^the\s+/i, '').charAt(0).toUpperCase());
      ph.setAttribute('aria-hidden', 'true');
      thumb.append(ph);
      const pic = safePic(v.thumb);
      if (pic) {
        const img = el('img');
        img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        img.onerror = () => img.remove();
        img.src = pic;
        thumb.append(img);
      }
      thumb.append(el('span', 'yb-vtotal', `${short(v.total || 0)} views`));
      card.append(thumb, el('p', 'yb-vtitle', v.title), el('p', 'yb-vdate', day(v.when)));

      const nums = el('ul', 'yb-vnums');
      yb.CH.forEach((c) => {
        const val = v[c.key];
        const li = el('li', val == null ? 'is-none' : null);
        li.title = val == null ? `Not on ${c.name}` : `${yb.num(val)} views on ${c.name}`;
        li.append(logo(LOGO[c.key]), el('span', null, val == null ? '—' : short(val)));
        nums.append(li);
      });
      card.append(nums);
      grid.append(card);
    });
  });
})();
