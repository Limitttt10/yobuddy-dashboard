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

// next: the new data.json object (with savedAt and sources). old: the one it replaces.
function save(old, next) {
  next.previous = {savedAt: old.savedAt, channels: channelsOf(old)};
  next.history = [...(old.history || []), {savedAt: old.savedAt, channels: next.previous.channels}].slice(-60);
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

const nowIso = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
module.exports = {readData, channelsOf, save, nowIso};
