// TikTok numbers from TikTok's Display API. Used by tools/update.js.
// Needs two repo secrets from the app made on developers.tiktok.com (Login Kit + Display API,
// scopes user.info.basic, user.info.stats, video.list): TT_CLIENT_KEY and TT_CLIENT_SECRET.
//
// Connecting once: open tiktok.html on the site, log in with TikTok, copy the code it shows,
// then on the Actions tab run "Update channel numbers" with that code in the "TikTok code" box.
// The job swaps the code for a refresh token that lasts 365 days and is renewed on every run.
// GitHub Actions can't change a secret, so the job keeps the refresh token in the Actions
// cache, encrypted with a key made from the TT_CLIENT_SECRET secret. Nothing secret is written
// to the repository.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const {savePic} = require('./save');

const KEY = (process.env.TT_CLIENT_KEY || '').trim();
const SECRET = (process.env.TT_CLIENT_SECRET || '').trim();
const CODE = (process.env.TT_CODE || '').trim();
const REDIRECT = process.env.TT_REDIRECT_URI || 'https://limitttt10.github.io/yobuddy-dashboard/tiktok.html';
const STORE = process.env.TT_TOKEN_STORE || path.join(os.homedir(), '.yobuddy-tt', 'token.enc');
const API = process.env.TT_API || 'https://open.tiktokapis.com/v2/';

const keyOf = () => crypto.createHash('sha256').update('yobuddy-tt|' + SECRET).digest();
function readStore() {
  try {
    const buf = fs.readFileSync(STORE);
    const d = crypto.createDecipheriv('aes-256-gcm', keyOf(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8'));
  } catch (e) { return null; }
}
function writeStore(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyOf(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  fs.mkdirSync(path.dirname(STORE), {recursive: true});
  fs.writeFileSync(STORE, Buffer.concat([iv, c.getAuthTag(), body]), {mode: 0o600});
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'tt_token_saved=true\n');
}
const mask = (t) => { if (t && process.env.GITHUB_ACTIONS) console.log('::add-mask::' + t); };

async function call(url, opts) {
  let res;
  try { res = await fetch(url, opts); } catch (e) { throw new Error('Could not reach TikTok.'); }
  const body = await res.json().catch(() => ({}));
  const err = body.error && typeof body.error === 'object' ? body.error : null;
  if (!res.ok || (err && err.code && err.code !== 'ok') || (typeof body.error === 'string')) {
    const why = (err && (err.message || err.code)) || body.error_description || body.error || res.statusText;
    throw new Error(`TikTok said: ${why} (${res.status})`); // never prints a token
  }
  return body;
}

async function token(params) {
  return call(API + 'oauth/token/', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache'},
    body: new URLSearchParams({client_key: KEY, client_secret: SECRET, ...params}),
  });
}

// Casablanca local time as YYYYMMDDHHMMSS, the way the page's TikTok table expects it.
function stamp(sec) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false})
    .formatToParts(new Date(sec * 1000)).map((x) => [x.type, x.value]));
  return `${p.year}${p.month}${p.day}${p.hour === '24' ? '00' : p.hour}${p.minute}${p.second}`;
}

module.exports = async function updateTikTok(old, next, at) {
  if (!KEY || !SECRET) return null;
  mask(SECRET); mask(CODE);

  // 1. A new code from tiktok.html, else the saved refresh token.
  let t;
  if (CODE) {
    let code = CODE; try { code = decodeURIComponent(CODE); } catch (e) { /* already plain */ }
    try { t = await token({code, grant_type: 'authorization_code', redirect_uri: REDIRECT}); }
    catch (e) { throw new Error(e.message + ' The TikTok code may have run out or been used already: open tiktok.html again for a fresh one and run the job straight away.'); }
  } else {
    const stored = readStore();
    if (!stored || !stored.refresh) {
      console.log('::warning::TikTok is not connected yet: open tiktok.html on the site, log in with TikTok, then run this job with the code it shows.');
      return false;
    }
    mask(stored.refresh);
    try { t = await token({grant_type: 'refresh_token', refresh_token: stored.refresh}); }
    catch (e) { throw new Error(e.message + ' Connect TikTok again from tiktok.html.'); }
  }
  if (!t.access_token || !t.refresh_token) throw new Error('TikTok sent no token.');
  mask(t.access_token); mask(t.refresh_token);
  writeStore({refresh: t.refresh_token, savedAt: new Date().toISOString()});
  if (t.scope && !/video\.list/.test(t.scope)) console.log('::warning::The TikTok login did not allow video.list, so video views can\'t be read.');
  const auth = {Authorization: 'Bearer ' + t.access_token};

  // 2. Followers, likes and video count.
  const u = await call(API + 'user/info/?fields=open_id,display_name,avatar_url,follower_count,likes_count,video_count', {headers: auth});
  const me = (u.data && u.data.user) || {};

  // 3. Videos with views (newest first, up to 200).
  const fields = 'id,title,video_description,create_time,duration,cover_image_url,share_url,view_count,like_count,comment_count,share_count';
  const vids = [];
  let cursor = null, more = true;
  while (more && vids.length < 200) {
    const r = await call(API + 'video/list/?fields=' + fields, {
      method: 'POST', headers: {...auth, 'Content-Type': 'application/json'},
      body: JSON.stringify(cursor ? {max_count: 20, cursor} : {max_count: 20}),
    });
    const d = r.data || {};
    vids.push(...(d.videos || []));
    more = !!d.has_more && d.cursor != null && d.cursor !== cursor;
    cursor = d.cursor;
  }

  const rows = vids.map((v) => [stamp(Number(v.create_time)), String(v.title || v.video_description || '').split('\n')[0].replace(/\s*#\S+/g, '').trim(),
    v.duration == null ? null : String(v.duration), String(v.view_count ?? ''), String(v.like_count ?? ''), String(v.comment_count ?? ''), String(v.share_count ?? '')]);
  next.sources.tt_videos = {args: {metrics: ['TKPO02', 'TKPO05', 'TKPO06', 'TKPO07', 'TKPO08', 'TKPO09', 'TKPO10']}, answer: {rows}};
  // Each video's cover and the account's picture, saved into thumbs/ because TikTok's
  // picture addresses stop working after a while.
  const thumbs = new Map(((old.sources.tt_thumbs && old.sources.tt_thumbs.rows) || []).map((r) => [r.key, r]));
  for (const v of vids) {
    const key = stamp(Number(v.create_time));
    const file = await savePic(v.cover_image_url, 'tt-' + key, true);
    if (file) thumbs.set(key, {key, file, url: /^https:\/\/www\.tiktok\.com\//.test(v.share_url || '') ? v.share_url : null});
  }
  next.sources.tt_thumbs = {rows: [...thumbs.values()]};
  const avatar = await savePic(me.avatar_url, 'tt-avatar', false);
  next.sources.tt_profile = {rows: [{name: me.display_name || null, avatar}]};
  const num = (x) => (x == null ? null : Number(x));
  next.sources.tt_api = {rows: [{at, followers: num(me.follower_count), likes: num(me.likes_count), videos: num(me.video_count)}]};
  return `TikTok: ${rows.length} videos read, ${me.follower_count} followers${CODE ? ' (connected with a new code)' : ''}`;
};
