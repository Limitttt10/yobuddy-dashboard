#!/usr/bin/env node
// Updates data.json from fresh Metricool answers.
// Usage: node tools/refresh.js <folder>
// The folder holds the raw JSON answers of these Metricool calls (brand's own id, from 2026-12-01, to 2027-12-31):
//   yt_daily.json   getAnalyticsDataByMetrics  metrics YTEV01, YTEV02, YTEV05, YTEV06
//   ig_daily.json   getAnalyticsDataByMetrics  metrics IGEV01, IGEV23, IGEV22, IGEV25, IGEV06
//   tt_daily.json   getAnalyticsDataByMetrics  metrics TKEV07, TKEV01, TKEV06, TKEV09
//   ig_reels.json   getAnalyticsDataByMetrics  metrics IGRE02, IGRE03, IGRE23, IGRE28, IGRE24, IGRE09
//   tt_videos.json  getAnalyticsDataByMetrics  metrics TKPO02, TKPO05, TKPO06, TKPO07, TKPO08, TKPO09, TKPO10
//   yt_videos.json  getAnalyticsDataByMetrics  metrics YTVP02, YTVP17, YTVP06, YTVP04   (optional)
//   posts.json      getScheduledPosts          timezone Africa/Casablanca               (optional)
// The current numbers become "previous", so the page can show what changed since the last refresh.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const dir = process.argv[2];
if (!dir) { console.error('Usage: node tools/refresh.js <folder with Metricool answers>'); process.exit(1); }

const METRICS = {
  yt_daily: ['YTEV01', 'YTEV02', 'YTEV05', 'YTEV06'],
  ig_daily: ['IGEV01', 'IGEV23', 'IGEV22', 'IGEV25', 'IGEV06'],
  tt_daily: ['TKEV07', 'TKEV01', 'TKEV06', 'TKEV09'],
  ig_reels: ['IGRE02', 'IGRE03', 'IGRE23', 'IGRE28', 'IGRE24', 'IGRE09'],
  tt_videos: ['TKPO02', 'TKPO05', 'TKPO06', 'TKPO07', 'TKPO08', 'TKPO09', 'TKPO10'],
};
const read = (name) => {
  const p = path.join(dir, name);
  if (!fs.existsSync(p)) return null;
  let a = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (typeof a === 'string') a = JSON.parse(a);
  return a;
};

// Work out the channel totals the page shows, from a data.json object.
function channelsOf(data) {
  const loaders = {}, calcs = {};
  global.window = {};
  global.dash = {loader: (id, s) => { loaders[id] = s.fn; }, calc: (id, s) => { calcs[id] = s; }};
  new Function(fs.readFileSync(path.join(root, 'data.js'), 'utf8'))();
  const memo = {};
  const get = (id) => {
    if (memo[id]) return memo[id];
    if (calcs[id]) return (memo[id] = calcs[id].fn(...calcs[id].inputs.map(get)));
    const src = data.sources[id];
    return (memo[id] = loaders[id] ? loaders[id]({answer: src.answer, args: src.args || {}}).data : (src.rows || []));
  };
  return get('channels').map((c) => ({channel: c.channel, views: c.views, followers: c.followers, videos: c.videos}));
}

const file = path.join(root, 'data.json');
const old = JSON.parse(fs.readFileSync(file, 'utf8'));
const next = {savedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), sources: {}, previous: null, history: old.history || []};

for (const [id, metrics] of Object.entries(METRICS)) {
  const a = read(id + '.json');
  if (!a || !Array.isArray(a.rows)) { console.error(`Missing or bad ${id}.json, keeping the last numbers for it.`); next.sources[id] = old.sources[id]; continue; }
  if (id === 'ig_reels' || id === 'tt_videos') a.rows.forEach((r) => { r[1] = String(r[1] || '').replace(/\s*#\S+/g, '').trim(); });
  next.sources[id] = {args: {metrics}, answer: {rows: a.rows}};
}

// Publishing log: keep only what the page shows (no account details).
const posts = read('posts.json');
if (posts && Array.isArray(posts.data)) {
  next.sources.posts = {answer: {data: posts.data.map((p) => ({
    id: p.id,
    publicationDate: p.publicationDate ? {dateTime: p.publicationDate.dateTime} : null,
    text: p.youtubeData || p.tiktokData ? undefined : String(p.text || '').split('\n')[0],
    youtubeData: p.youtubeData ? {title: p.youtubeData.title} : undefined,
    tiktokData: p.tiktokData ? {title: p.tiktokData.title} : undefined,
    draft: p.draft || undefined,
    providers: (p.providers || []).map((pr) => ({network: pr.network, status: pr.status, detailedStatus: pr.detailedStatus})),
  }))}};
} else next.sources.posts = old.sources.posts;

// YouTube views per Short: use Metricool's number when it has one, else keep the last known one.
const ytOld = old.sources.yt_views;
const byId = new Map(ytOld.rows.map((r) => [r.video_id, r]));
const ytv = read('yt_videos.json');
if (ytv && Array.isArray(ytv.rows)) {
  ytv.rows.forEach(([stamp, title, views, id]) => {
    const r = byId.get(id) || {title, video_id: id, published: String(stamp).replace(/^(\d{4})(\d{2})(\d{2}).*/, '$1-$2-$3'), views: null};
    if (views != null && views !== '') r.views = Number(views);
    if (!byId.has(id) && r.views != null) byId.set(id, r);
  });
}
next.sources.yt_views = {note: ytOld.note, rows: [...byId.values()].sort((a, b) => (b.views || 0) - (a.views || 0))};

next.previous = {savedAt: old.savedAt, channels: channelsOf(old)};
const nowCh = channelsOf(next);
next.history = [...next.history, {savedAt: old.savedAt, channels: next.previous.channels}].slice(-60);
fs.writeFileSync(file, JSON.stringify(next, null, 1) + '\n');
// The page shows these numbers at once from data-embed.js, even if data.json can't be fetched.
fs.writeFileSync(path.join(root, 'data-embed.js'),
  '// Written by tools/refresh.js from data.json. Do not edit by hand.\nwindow.YB_DATA_EMBED = ' + JSON.stringify(next) + ';\n');
// New version strings on every script and style so browsers fetch the fresh files.
const ver = String(next.savedAt).replace(/\D/g, '').slice(0, 12);
const htmlFile = path.join(root, 'index.html');
fs.writeFileSync(htmlFile, fs.readFileSync(htmlFile, 'utf8')
  .replace(/((?:src|href)="[\w.-]+\.(?:js|css))(?:\?v=\w+)?"/g, `$1?v=${ver}"`));
nowCh.forEach((c) => {
  const p = next.previous.channels.find((x) => x.channel === c.channel) || {};
  console.log(`${c.channel}: ${c.views} views (${c.views - (p.views || 0) >= 0 ? '+' : ''}${c.views - (p.views || 0)}), ${c.followers} followers (${(c.followers || 0) - (p.followers || 0) >= 0 ? '+' : ''}${(c.followers || 0) - (p.followers || 0)})`);
});
