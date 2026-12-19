// Instagram numbers from Meta's Instagram API. Used by tools/update.js.
// Needs the repo secret IG_TOKEN, a token made in the Meta App Dashboard. Two kinds work:
//  - Instagram Login (graph.instagram.com): "API setup with Instagram login" > Generate token,
//    with instagram_business_basic and instagram_business_manage_insights.
//  - Unified Login (graph.facebook.com): "API setup with Unified login" > Generate token.
//    The account is found with /me/assigned_instagram_accounts (or the IG_USER_ID variable).
// The job tries Instagram Login first and falls back to Unified Login.
//
// Keeping the token alive: a token lasts 60 days and can be renewed once it is a day old.
// GitHub Actions can't change a secret, so the job keeps the renewed token in the Actions
// cache, encrypted with a key made from the IG_TOKEN secret. Pull requests from forks can't
// read secrets, so they can't read it. If the secret is replaced, the old cached token is
// ignored and the new secret is used. The token is never written to the repository.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const {savePic} = require('./save');

const secret = (process.env.IG_TOKEN || '').trim();
const STORE = process.env.IG_TOKEN_STORE || path.join(os.homedir(), '.yobuddy-ig', 'token.enc');
const VERSION = process.env.IG_API_VERSION || 'v24.0';
const IG_HOST = 'https://graph.instagram.com/', FB_HOST = 'https://graph.facebook.com/';
const IG_USER_ID = (process.env.IG_USER_ID || '').trim();
const DAY = 86400000;

const keyOf = () => crypto.createHash('sha256').update('yobuddy-ig|' + secret).digest();
function readStore() {
  try {
    const buf = fs.readFileSync(STORE);
    const iv = buf.subarray(0, 12), tag = buf.subarray(12, 28), body = buf.subarray(28);
    const d = crypto.createDecipheriv('aes-256-gcm', keyOf(), iv);
    d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString('utf8'));
  } catch (e) { return null; } // missing, or made with an older secret
}
function writeStore(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyOf(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  fs.mkdirSync(path.dirname(STORE), {recursive: true});
  fs.writeFileSync(STORE, Buffer.concat([iv, c.getAuthTag(), body]), {mode: 0o600});
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'ig_token_saved=true\n');
}
const mask = (t) => { if (process.env.GITHUB_ACTIONS) console.log('::add-mask::' + t); };

async function call(url, params) {
  let res;
  try { res = await fetch(params ? url + '?' + new URLSearchParams(params) : url); }
  catch (e) { throw new Error('Could not reach Instagram.'); } // the address holds the token, so it is never printed
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = new Error(`Instagram API said: ${(body.error && body.error.message) || res.statusText} (${res.status})`); // never prints the token
    e.code = body.error && body.error.code;
    throw e;
  }
  return body;
}

// Casablanca local time as YYYYMMDDHHMMSS, the way the page's Instagram table expects it.
function stamp(iso) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false})
    .formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.year}${parts.month}${parts.day}${parts.hour === '24' ? '00' : parts.hour}${parts.minute}${parts.second}`;
}

async function reelInsights(API, id, token) {
  const sets = [
    ['views', 'reach', 'ig_reels_avg_watch_time', 'total_interactions', 'reels_skip_rate'],
    ['views', 'reach', 'ig_reels_avg_watch_time', 'total_interactions'],
    ['views', 'reach'],
  ];
  for (const metrics of sets) {
    try {
      const r = await call(API + id + '/insights', {metric: metrics.join(','), access_token: token});
      const out = {};
      (r.data || []).forEach((m) => {
        const v = m.values && m.values[0] ? m.values[0].value : (m.total_value ? m.total_value.value : null);
        out[m.name] = v == null ? null : Number(v);
      });
      return out;
    } catch (e) { if (metrics.length === 2) throw e; } // try fewer metrics before giving up
  }
}

// Which kind of token this is, and the account it reaches.
async function findAccount(token) {
  const fields = 'username,followers_count,media_count';
  let igErr;
  if (!IG_USER_ID) {
    try {
      const API = IG_HOST + VERSION + '/';
      const me = await call(API + 'me', {fields: 'user_id,' + fields, access_token: token});
      return {me, API, base: 'me'};
    } catch (e) { igErr = e; }
  }
  const API = FB_HOST + VERSION + '/';
  try {
    let id = IG_USER_ID;
    if (!id) {
      const r = await call(API + 'me/assigned_instagram_accounts', {access_token: token});
      id = r.data && r.data[0] && r.data[0].id;
      if (!id) throw new Error('Instagram API said: no Instagram account is shared with this app');
    }
    const me = await call(API + id, {fields, access_token: token});
    return {me, API, base: id};
  } catch (e) { throw e; }
}

module.exports = async function updateInstagram(old, next, at) {
  if (!secret) return null;
  mask(secret);

  // 1. Use the renewed token from the cache if there is one, else the secret.
  const stored = readStore();
  const candidates = [];
  if (stored && stored.token && stored.token !== secret) candidates.push({token: stored.token, renewedAt: stored.renewedAt});
  candidates.push({token: secret, renewedAt: stored && stored.token === secret ? stored.renewedAt : null});
  let me, use, API, base, lastErr;
  for (const c of candidates) {
    mask(c.token);
    const got = await findAccount(c.token).catch((e) => { lastErr = e; return null; });
    if (got) { ({me, API, base} = got); use = c; break; }
  }
  if (!use) throw new Error(lastErr.message + ' The Instagram token may have run out: make a new one in the Meta App Dashboard and put it in the IG_TOKEN secret.');

  // 2. Renew an Instagram Login token once a day, so it never reaches its 60 days.
  // (A Unified Login token's lifetime is set in its configuration and has no renew call here.)
  if (API.startsWith(IG_HOST) && (!use.renewedAt || Date.now() - Date.parse(use.renewedAt) > DAY)) {
    try {
      const r = await call('https://graph.instagram.com/refresh_access_token', {grant_type: 'ig_refresh_token', access_token: use.token});
      if (r.access_token) {
        mask(r.access_token);
        writeStore({token: r.access_token, renewedAt: new Date().toISOString()});
        const days = Math.round((r.expires_in || 0) / 86400);
        console.log(`Instagram token renewed, good for ${days} more days.`);
      }
    } catch (e) {
      // A brand-new token can't be renewed until it is a day old; try again next run.
      console.log('Instagram token not renewed this time: ' + e.message);
    }
  }

  // 3. Recent posts (up to 200), keeping the Reels.
  const media = [];
  let p = await call(API + base + '/media', {fields: 'id,caption,media_product_type,media_type,timestamp,thumbnail_url,permalink', limit: 50, access_token: use.token});
  media.push(...(p.data || []));
  while (p.paging && p.paging.next && media.length < 200) {
    const nextUrl = p.paging.next;
    if (!nextUrl.startsWith(API.slice(0, API.indexOf('/', 8) + 1))) break; // only follow Meta's own paging links
    p = await call(nextUrl);
    media.push(...(p.data || []));
  }
  const reels = media.filter((m) => m.media_product_type === 'REELS');

  // 4. Each Reel's views, watch time and interactions.
  const rows = [];
  let insightsErr = null;
  for (const m of reels) {
    let ins;
    try { ins = await reelInsights(API, m.id, use.token); }
    catch (e) { insightsErr = e; continue; } // e.g. the token lacks instagram_manage_insights
    let watch = ins.ig_reels_avg_watch_time;
    if (watch != null && watch > 300) watch = watch / 1000; // the API gives milliseconds
    const viewRate = ins.reels_skip_rate == null ? null : Math.round((100 - ins.reels_skip_rate) * 10) / 10;
    rows.push([stamp(m.timestamp), String(m.caption || '').split('\n')[0].replace(/\s*#\S+/g, '').trim(),
      ins.views, viewRate, watch == null ? null : Math.round(watch * 1000) / 1000, ins.total_interactions == null ? null : ins.total_interactions]);
  }

  // Without Reel numbers (no insights permission yet), keep the Reels table as it was and still save followers.
  if (rows.length || !insightsErr) next.sources.ig_reels = {args: {metrics: ['IGRE02', 'IGRE03', 'IGRE23', 'IGRE28', 'IGRE24', 'IGRE09']}, answer: {rows}};
  else console.log('::warning::Instagram Reel numbers were not read (' + insightsErr.message + '). Followers were still updated. The token may need the instagram_manage_insights permission.');
  // 5. Each Reel's cover picture and the account's picture, saved into thumbs/ because Instagram's
  // picture addresses stop working after a few days.
  const thumbs = new Map(((old.sources.ig_thumbs && old.sources.ig_thumbs.rows) || []).map((r) => [r.key, r]));
  for (const m of reels) {
    const key = stamp(m.timestamp);
    const file = await savePic(m.thumbnail_url, 'ig-' + key, true);
    if (file) thumbs.set(key, {key, file, url: /^https:\/\/www\.instagram\.com\//.test(m.permalink || '') ? m.permalink : null});
  }
  next.sources.ig_thumbs = {rows: [...thumbs.values()]};
  try {
    const pr = await call(API + base, {fields: 'username,profile_picture_url', access_token: use.token});
    const avatar = await savePic(pr.profile_picture_url, 'ig-avatar', false);
    next.sources.ig_profile = {rows: [{name: pr.username || null, avatar}]};
  } catch (e) { console.log('Instagram picture not read: ' + e.message); }

  next.sources.ig_api = {rows: [{at, followers: me.followers_count == null ? null : Number(me.followers_count), posts: me.media_count == null ? null : Number(me.media_count), reels: rows.length || reels.length}]};
  return `Instagram: ${rows.length} of ${reels.length} Reels read, ${me.followers_count} followers`;
};
