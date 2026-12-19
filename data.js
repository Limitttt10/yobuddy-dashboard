dash.loader('yt_daily', {
  description: "Turns Metricool's list of daily values into one row per day, named by metric.",
  fn: ({answer, items, args}) => {
    const NAMES = {"YTEV01": "subscribers", "YTEV02": "views", "YTEV05": "subs_gained", "YTEV06": "subs_lost"};
    let a = answer;
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 300)); } }
    if (a && a.error) throw new Error(typeof a.error === 'string' ? a.error : (a.error.message || 'Metricool returned an error'));
    if (!a || !Array.isArray(a.rows)) throw new Error('Metricool sent no rows');
    const ids = args.metrics;
    const cols = ids.map((id) => NAMES[id] || id);
    const stamp = (s) => s.length >= 14 ? `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}`
      : `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
    const TEXT = new Set(['caption', 'title', 'url']);
    const rows = a.rows.map((r) => {
      const o = {};
      cols.forEach((c, i) => {
        const v = r[i];
        if (c === 'published') o[c] = v == null ? null : stamp(String(v));
        else if (TEXT.has(c)) o[c] = v;
        else o[c] = v == null || v === '' ? null : Number(v);
      });
      if (r.length > ids.length) o.date = stamp(String(r[ids.length]));
      return o;
    });
    const key = cols.includes('published') ? 'published' : 'date';
    rows.sort((x, y) => String(x[key]).localeCompare(String(y[key])));
    return {data: rows, columns: [...cols, ...(key === 'date' ? ['date'] : [])]};
  }
});

dash.loader('ig_daily', {
  description: "Turns Metricool's list of daily values into one row per day, named by metric.",
  fn: ({answer, items, args}) => {
    const NAMES = {"IGEV01": "followers", "IGEV23": "reel_views", "IGEV22": "reels", "IGEV25": "reel_interactions", "IGEV06": "reach"};
    let a = answer;
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 300)); } }
    if (a && a.error) throw new Error(typeof a.error === 'string' ? a.error : (a.error.message || 'Metricool returned an error'));
    if (!a || !Array.isArray(a.rows)) throw new Error('Metricool sent no rows');
    const ids = args.metrics;
    const cols = ids.map((id) => NAMES[id] || id);
    const stamp = (s) => s.length >= 14 ? `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}`
      : `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
    const TEXT = new Set(['caption', 'title', 'url']);
    const rows = a.rows.map((r) => {
      const o = {};
      cols.forEach((c, i) => {
        const v = r[i];
        if (c === 'published') o[c] = v == null ? null : stamp(String(v));
        else if (TEXT.has(c)) o[c] = v;
        else o[c] = v == null || v === '' ? null : Number(v);
      });
      if (r.length > ids.length) o.date = stamp(String(r[ids.length]));
      return o;
    });
    const key = cols.includes('published') ? 'published' : 'date';
    rows.sort((x, y) => String(x[key]).localeCompare(String(y[key])));
    return {data: rows, columns: [...cols, ...(key === 'date' ? ['date'] : [])]};
  }
});

dash.loader('tt_daily', {
  description: "Turns Metricool's list of daily values into one row per day, named by metric.",
  fn: ({answer, items, args}) => {
    const NAMES = {"TKEV07": "followers", "TKEV01": "videos", "TKEV06": "interactions", "TKEV09": "profile_views"};
    let a = answer;
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 300)); } }
    if (a && a.error) throw new Error(typeof a.error === 'string' ? a.error : (a.error.message || 'Metricool returned an error'));
    if (!a || !Array.isArray(a.rows)) throw new Error('Metricool sent no rows');
    const ids = args.metrics;
    const cols = ids.map((id) => NAMES[id] || id);
    const stamp = (s) => s.length >= 14 ? `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}`
      : `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
    const TEXT = new Set(['caption', 'title', 'url']);
    const rows = a.rows.map((r) => {
      const o = {};
      cols.forEach((c, i) => {
        const v = r[i];
        if (c === 'published') o[c] = v == null ? null : stamp(String(v));
        else if (TEXT.has(c)) o[c] = v;
        else o[c] = v == null || v === '' ? null : Number(v);
      });
      if (r.length > ids.length) o.date = stamp(String(r[ids.length]));
      return o;
    });
    const key = cols.includes('published') ? 'published' : 'date';
    rows.sort((x, y) => String(x[key]).localeCompare(String(y[key])));
    return {data: rows, columns: [...cols, ...(key === 'date' ? ['date'] : [])]};
  }
});

dash.loader('ig_reels', {
  description: "Turns Metricool's list of reels into one row per reel, named by metric.",
  fn: ({answer, items, args}) => {
    const NAMES = {"IGRE02": "published", "IGRE03": "caption", "IGRE23": "views", "IGRE28": "view_rate", "IGRE24": "avg_watch_s", "IGRE09": "interactions"};
    let a = answer;
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 300)); } }
    if (a && a.error) throw new Error(typeof a.error === 'string' ? a.error : (a.error.message || 'Metricool returned an error'));
    if (!a || !Array.isArray(a.rows)) throw new Error('Metricool sent no rows');
    const ids = args.metrics;
    const cols = ids.map((id) => NAMES[id] || id);
    const stamp = (s) => s.length >= 14 ? `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}`
      : `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
    const TEXT = new Set(['caption', 'title', 'url']);
    const rows = a.rows.map((r) => {
      const o = {};
      cols.forEach((c, i) => {
        const v = r[i];
        if (c === 'published') o[c] = v == null ? null : stamp(String(v));
        else if (TEXT.has(c)) o[c] = v;
        else o[c] = v == null || v === '' ? null : Number(v);
      });
      if (r.length > ids.length) o.date = stamp(String(r[ids.length]));
      return o;
    });
    const key = cols.includes('published') ? 'published' : 'date';
    rows.sort((x, y) => String(x[key]).localeCompare(String(y[key])));
    return {data: rows, columns: [...cols, ...(key === 'date' ? ['date'] : [])]};
  }
});

dash.loader('tt_videos', {
  description: "Turns Metricool's list of videos into one row per video, named by metric.",
  fn: ({answer, items, args}) => {
    const NAMES = {"TKPO02": "published", "TKPO05": "caption", "TKPO06": "seconds", "TKPO07": "views", "TKPO08": "likes", "TKPO09": "comments", "TKPO10": "shares"};
    let a = answer;
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 300)); } }
    if (a && a.error) throw new Error(typeof a.error === 'string' ? a.error : (a.error.message || 'Metricool returned an error'));
    if (!a || !Array.isArray(a.rows)) throw new Error('Metricool sent no rows');
    const ids = args.metrics;
    const cols = ids.map((id) => NAMES[id] || id);
    const stamp = (s) => s.length >= 14 ? `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}`
      : `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
    const TEXT = new Set(['caption', 'title', 'url']);
    const rows = a.rows.map((r) => {
      const o = {};
      cols.forEach((c, i) => {
        const v = r[i];
        if (c === 'published') o[c] = v == null ? null : stamp(String(v));
        else if (TEXT.has(c)) o[c] = v;
        else o[c] = v == null || v === '' ? null : Number(v);
      });
      if (r.length > ids.length) o.date = stamp(String(r[ids.length]));
      return o;
    });
    const key = cols.includes('published') ? 'published' : 'date';
    rows.sort((x, y) => String(x[key]).localeCompare(String(y[key])));
    return {data: rows, columns: [...cols, ...(key === 'date' ? ['date'] : [])]};
  }
});
dash.loader('posts', {
  description: "Turns Metricool's planner list into one row per channel post: when it was due, the channel, a short title and whether it went out.",
  fn: ({answer}) => {
    let a = answer;
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { throw new Error(a.slice(0, 300)); } }
    if (a && a.error) throw new Error(typeof a.error === 'string' ? a.error : (a.error.message || 'Metricool returned an error'));
    if (!a || !Array.isArray(a.data)) throw new Error('Metricool sent no posts');
    const NET = {youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok'};
    const rows = [];
    a.data.forEach((p) => {
      const title = (p.youtubeData && p.youtubeData.title) || (p.tiktokData && p.tiktokData.title) || String(p.text || '').split('\n')[0];
      (p.providers || []).forEach((pr) => {
        rows.push({
          id: `${p.id}-${pr.network}`,
          time: p.publicationDate ? p.publicationDate.dateTime : null,
          network: NET[pr.network] || pr.network,
          title: String(title || '').replace(/\s+#\S+/g, '').trim().slice(0, 120),
          status: pr.status || (p.draft ? 'DRAFT' : 'PENDING'),
          detail: pr.detailedStatus || null,
        });
      });
    });
    rows.sort((x, y) => String(y.time).localeCompare(String(x.time)));
    return {data: rows, columns: ['id', 'time', 'network', 'title', 'status', 'detail']};
  }
});

dash.calc('uploads', {
  inputs: ['yt_views', 'ig_reels', 'tt_videos'],
  title: 'Every video you uploaded',
  description: 'Lists each video that went up on YouTube, Instagram and TikTok, read straight from each app, newest first, with its views now.',
  fn: (ytViews, igReels, ttVideos) => {
    const clean = (t) => String(t || '').split('\n')[0].replace(/\s*#\S+/g, '').trim().slice(0, 120) || 'Untitled';
    const rows = [];
    (ytViews || []).forEach((v) => rows.push({id: 'yt-' + v.video_id, time: v.published_at ? String(v.published_at).replace(/Z$/, '').slice(0, 19) : v.published, network: 'YouTube', title: clean(v.title), views: v.views == null ? null : Number(v.views), url: v.video_id ? 'https://www.youtube.com/shorts/' + encodeURIComponent(v.video_id) : null}));
    (igReels || []).forEach((v) => rows.push({id: 'ig-' + v.published, time: v.published, network: 'Instagram', title: clean(v.caption), views: v.views, url: null}));
    (ttVideos || []).forEach((v) => rows.push({id: 'tt-' + v.published, time: v.published, network: 'TikTok', title: clean(v.caption), views: v.views, url: null}));
    rows.sort((x, y) => String(y.time).localeCompare(String(x.time)));
    return rows;
  }
});

dash.calc('stories', {
  inputs: ['yt_views', 'ig_reels', 'tt_videos'],
  title: 'Views per story on each channel',
  description: 'Each story is matched across the three channels by a word in its title or caption, then its views are put side by side and added up.',
  fn: (ytViews, igReels, ttVideos) => {
    const STORIES = [
      ['The singing cistern', /cistern/i],
      ['The lighthouse that counts', /lighthouse|413/i],
      ['The extra kid in the class photo', /class photo/i],
      ['The truth bread', /bread/i],
      ['The rope in the sky', /rope/i],
      ['The lost and found', /lost and found/i],
      ['The city called Patryk', /cabbage|patryk/i],
      ['Everyone has a star', /\bstar\b|jar/i],
      ['The goose, part 2', /yesterday|part 2/i],
      ['The goose who dresses for tomorrow', /goose|tomorrow/i],
      ['The cat who steals one sock', /sock|never a pair/i],
      ['The owl who counts the lights', /\bowl\b|112 windows|counts the lights/i],
      ['The reindeer who is never chosen', /reindeer|never chosen/i],
      ['The baker and the extra loaf', /baker|loaf/i],
    ];
    const nameOf = (text) => {
      for (const [name, re] of STORIES) if (re.test(text || '')) return name;
      return String(text || 'Untitled').split(/[#\n]/)[0].trim().slice(0, 60);
    };
    const byStory = new Map();
    const row = (name, when) => {
      if (!byStory.has(name)) byStory.set(name, {story: name, first: when || null, last: when || null, youtube: null, instagram: null, tiktok: null, ig_view_rate: null, ig_avg_watch: null, tt_likes: null, yt_id: null, yt_title: null, ig_key: null, tt_key: null});
      const r = byStory.get(name);
      if (when && (!r.first || when < r.first)) r.first = when;
      if (when && (!r.last || when > r.last)) r.last = when;
      return r;
    };
    // The video each card shows: the most watched one on each channel.
    const keyOf = (t) => String(t || '').replace(/\D/g, '').slice(0, 14);
    const best = {};
    const pick = (r, ch, views, fn) => { const k = r.story + ch; if (best[k] == null || views > best[k]) { best[k] = views; fn(); } };
    ytViews.forEach((v) => { const r = row(nameOf(v.title), v.published_at ? String(v.published_at).replace(/Z$/, '').slice(0, 19) : v.published); const n = Number(v.views || 0); r.youtube = (r.youtube || 0) + n; pick(r, 'yt', n, () => { r.yt_id = v.video_id || null; r.yt_title = v.title || null; }); });
    igReels.forEach((v) => { const r = row(nameOf(v.caption), v.published); const n = Number(v.views || 0); r.instagram = (r.instagram || 0) + n; r.ig_view_rate = v.view_rate; r.ig_avg_watch = v.avg_watch_s == null ? null : Math.round(v.avg_watch_s * 10) / 10; pick(r, 'ig', n, () => { r.ig_key = keyOf(v.published); }); });
    ttVideos.forEach((v) => { const r = row(nameOf(v.caption), v.published); const n = Number(v.views || 0); r.tiktok = (r.tiktok || 0) + n; r.tt_likes = (r.tt_likes || 0) + Number(v.likes || 0); pick(r, 'tt', n, () => { r.tt_key = keyOf(v.published); }); });
    return [...byStory.values()]
      .map((r) => ({...r, total: (r.youtube || 0) + (r.instagram || 0) + (r.tiktok || 0)}))
      .sort((a, b) => b.total - a.total);
  }
});

dash.calc('channels', {
  inputs: ['stories', 'yt_daily', 'ig_daily', 'tt_daily', 'yt_api', 'ig_api', 'tt_api'],
  title: 'Totals for each channel',
  description: 'Adds up each channel\'s views over all stories, counts its posts, and takes its latest follower count from the daily numbers. Sorted by views.',
  fn: (stories, ytDaily, igDaily, ttDaily, ytApi, igApi, ttApi) => {
    const latest = (rows, col) => { for (let i = rows.length - 1; i >= 0; i--) if (rows[i][col] != null) return rows[i][col]; return null; };
    const one = (channel, col, followers) => {
      const posted = stories.filter((s) => s[col] != null);
      const views = posted.reduce((t, s) => t + s[col], 0);
      const best = posted.slice().sort((a, b) => b[col] - a[col])[0];
      return {
        channel, views, followers, videos: posted.length,
        avg_views: posted.length ? Math.round(views / posted.length) : null,
        best_story: best ? best.story : null, best_views: best ? best[col] : null,
      };
    };
    return [
      // Subscribers from the YouTube Data API when the GitHub job has them, else from Metricool.
      one('YouTube', 'youtube', ytApi && ytApi.length && ytApi[0].subscribers != null ? ytApi[0].subscribers : latest(ytDaily, 'subscribers')),
      one('Instagram', 'instagram', igApi && igApi.length && igApi[0].followers != null ? igApi[0].followers : latest(igDaily, 'followers')),
      one('TikTok', 'tiktok', ttApi && ttApi.length && ttApi[0].followers != null ? ttApi[0].followers : latest(ttDaily, 'followers')),
    ].sort((a, b) => b.views - a.views);
  }
});

dash.calc('failed', {
  inputs: ['posts'],
  title: 'Posts that did not go out',
  description: 'Counts the posts that Metricool marked as failed.',
  fn: (posts) => posts.filter((p) => p.status === 'ERROR').length
});

dash.calc('videocards', {
  inputs: ['stories', 'ig_thumbs', 'tt_thumbs'],
  title: 'One card per video',
  description: 'Each story with a thumbnail (YouTube first, then Instagram, then TikTok) and its views on each channel, newest first.',
  fn: (stories, igThumbs, ttThumbs) => {
    const ig = new Map((igThumbs || []).map((t) => [String(t.key), t]));
    const tt = new Map((ttThumbs || []).map((t) => [String(t.key), t]));
    return stories.map((s) => {
      const i = s.ig_key && ig.get(s.ig_key), t = s.tt_key && tt.get(s.tt_key);
      const thumb = s.yt_id ? 'https://i.ytimg.com/vi/' + encodeURIComponent(s.yt_id) + '/hqdefault.jpg' : (i && i.file) || (t && t.file) || null;
      const url = s.yt_id ? 'https://www.youtube.com/shorts/' + encodeURIComponent(s.yt_id) : (i && i.url) || (t && t.url) || null;
      return {story: s.story, title: s.yt_title || s.story, when: s.first, newest: s.last, thumb, url,
        youtube: s.youtube, instagram: s.instagram, tiktok: s.tiktok, total: s.total};
    }).sort((a, b) => String(b.newest).localeCompare(String(a.newest)));
  }
});
