// Shared by tools/refresh.js (Metricool) and tools/youtube.js (YouTube Data API).
// Works out the channel totals, keeps the last ones as "previous", and writes
// data.json, data-embed.js and the version strings in index.html.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const dataFile = path.join(root, 'data.json');

function readData() { return JSON.parse(fs.readFileSync(dataFile, 'utf8')); }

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
    const src = data.sources[id] || {rows: []};
    return (memo[id] = loaders[id] ? loaders[id]({answer: src.answer, args: src.args || {}}).data : (src.rows || []));
  };
  return get('channels').map((c) => ({channel: c.channel, views: c.views, followers: c.followers, videos: c.videos}));
}

// Each video's views at one reading, for the Graphs tab: YouTube by video id, Instagram and TikTok
// by the time the video was posted (Metricool-style stamp). Small on purpose, it is kept for every update.
function videosOf(data) {
  const rows = (id) => { const s = data.sources[id] || {}; return (s.answer && s.answer.rows) || s.rows || []; };
  const yt = {}, ig = {}, tt = {};
  rows('yt_views').forEach((r) => { if (r.video_id) yt[r.video_id] = Number(r.views) || 0; });
  rows('ig_reels').forEach((r) => { if (r[0]) ig[String(r[0])] = Number(r[2]) || 0; });
  rows('tt_videos').forEach((r) => { if (r[0]) tt[String(r[0])] = Number(r[3]) || 0; });
  return {yt, ig, tt};
}
// When each channel's own numbers were last read, so a repeated old number is not drawn as a new reading.
function readAt(data) {
  const at = (id) => { const s = data.sources[id]; return s && s.rows && s.rows[0] && s.rows[0].at || null; };
  return {yt: at('yt_api'), ig: at('ig_api'), tt: at('tt_api')};
}

// next: the new data.json object (with savedAt and sources). old: the one it replaces.
function save(old, next) {
  next.previous = {savedAt: old.savedAt, channels: channelsOf(old)};
  // About 50 days of readings at one every 3 hours.
  next.history = [...(old.history || []), {savedAt: old.savedAt, channels: next.previous.channels, at: readAt(old), v: videosOf(old)}].slice(-400);
  const nowCh = channelsOf(next);
  fs.writeFileSync(dataFile, JSON.stringify(next, null, 1) + '\n');
  // The page shows these numbers at once from data-embed.js, even if data.json can't be fetched.
  fs.writeFileSync(path.join(root, 'data-embed.js'),
    '// Written by tools/save.js from data.json. Do not edit by hand.\nwindow.YB_DATA_EMBED = ' + JSON.stringify(next) + ';\n');
  // New version strings on every script and style so browsers fetch the fresh files.
  const ver = String(next.savedAt).replace(/\D/g, '').slice(0, 12);
  const htmlFile = path.join(root, 'index.html');
  fs.writeFileSync(htmlFile, fs.readFileSync(htmlFile, 'utf8')
    .replace(/((?:src|href)="[\w.-]+\.(?:js|css))(?:\?v=\w+)?"/g, `$1?v=${ver}"`));
  const sign = (n) => (n >= 0 ? '+' : '') + n;
  nowCh.forEach((c) => {
    const p = next.previous.channels.find((x) => x.channel === c.channel) || {};
    console.log(`${c.channel}: ${c.views} views (${sign(c.views - (p.views || 0))}), ${c.followers} followers (${sign((c.followers || 0) - (p.followers || 0))})`);
  });
  return nowCh;
}

// Saves a picture (a channel picture or a video thumbnail) into thumbs/, because the addresses
// Instagram and TikTok give for them stop working after a while. Returns the file's path on the site,
// or null when it could not be saved. keep=true leaves a file that is already there alone.
async function savePic(url, name, keep) {
  if (!url || !/^https:\/\//.test(String(url))) return null;
  const rel = 'thumbs/' + name.replace(/[^\w.-]/g, '_') + '.jpg';
  const file = path.join(root, rel);
  if (keep && fs.existsSync(file)) return rel;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
    const res = await fetch(url, {signal: ctl.signal}); clearTimeout(t);
    if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '')) return fs.existsSync(file) ? rel : null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > 3 * 1024 * 1024) return fs.existsSync(file) ? rel : null;
    fs.mkdirSync(path.dirname(file), {recursive: true});
    if (!fs.existsSync(file) || !buf.equals(fs.readFileSync(file))) fs.writeFileSync(file, buf);
    return rel;
  } catch (e) { return fs.existsSync(file) ? rel : null; }
}

const nowIso = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
module.exports = {readData, channelsOf, videosOf, readAt, save, nowIso, savePic};
