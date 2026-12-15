#!/usr/bin/env node
// Updates the YouTube numbers in data.json from the YouTube Data API v3 (public numbers only).
// Run by .github/workflows/update-youtube.yml every 3 hours. Needs the repo secret YT_API_KEY.
// Usage: YT_API_KEY=... node tools/youtube.js
// Optional: YT_CHANNEL_ID to name the channel; otherwise it is found from a Short already in data.json.
// Instagram and TikTok numbers are left as they are.
const {readData, save, nowIso} = require('./save');

const key = (process.env.YT_API_KEY || '').trim();
if (!key) {
  console.log('::warning::The YT_API_KEY secret is not set, so the YouTube numbers were not updated. Add it under Settings > Secrets and variables > Actions.');
  process.exit(0);
}

const API = 'https://www.googleapis.com/youtube/v3/';
async function get(endpoint, params) {
  const url = API + endpoint + '?' + new URLSearchParams({...params, key});
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const msg = (body.error && body.error.message) || res.statusText;
    throw new Error(`YouTube API ${endpoint} said: ${msg} (${res.status})`); // never prints the key
  }
  return body;
}
const seconds = (iso) => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  return m ? ((+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0)) : null;
};

(async () => {
  const old = readData();
  const prevApi = (old.sources.yt_api && old.sources.yt_api.rows && old.sources.yt_api.rows[0]) || {};

  // 1. Which channel: the secret-free setting, the one saved last time, or the channel of a known Short.
  let channelId = (process.env.YT_CHANNEL_ID || '').trim() || prevApi.channel_id;
  if (!channelId) {
    const ids = (old.sources.yt_views.rows || []).map((r) => r.video_id).filter(Boolean).slice(0, 50);
    if (!ids.length) throw new Error('No Short in data.json to find the channel from. Set YT_CHANNEL_ID.');
    const v = await get('videos', {part: 'snippet', id: ids.join(',')});
    channelId = v.items && v.items[0] && v.items[0].snippet.channelId;
    if (!channelId) throw new Error('Could not find the channel from the Shorts in data.json. Set YT_CHANNEL_ID.');
  }

  // 2. Channel totals and its uploads list.
  const ch = await get('channels', {part: 'statistics,contentDetails', id: channelId});
  const c = ch.items && ch.items[0];
  if (!c) throw new Error('YouTube found no channel with that ID.');
  const st = c.statistics;
  const uploads = c.contentDetails.relatedPlaylists.uploads;

  // 3. Every upload (up to 500), then each one's length and views.
  const videoIds = [];
  let pageToken;
  do {
    const p = await get('playlistItems', {part: 'contentDetails', playlistId: uploads, maxResults: 50, ...(pageToken ? {pageToken} : {})});
    (p.items || []).forEach((i) => videoIds.push(i.contentDetails.videoId));
    pageToken = p.nextPageToken;
  } while (pageToken && videoIds.length < 500);

  const rows = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const v = await get('videos', {part: 'snippet,statistics,contentDetails,status', id: videoIds.slice(i, i + 50).join(',')});
    (v.items || []).forEach((it) => {
      if (it.status && it.status.privacyStatus !== 'public') return;
      const secs = seconds(it.contentDetails.duration);
      if (secs == null || secs > 180) return; // Shorts are 3 minutes or less
      rows.push({
        title: it.snippet.title,
        video_id: it.id,
        published: String(it.snippet.publishedAt).slice(0, 10),
        seconds: secs,
        views: it.statistics.viewCount == null ? null : Number(it.statistics.viewCount),
      });
    });
  }
  rows.sort((a, b) => (b.views || 0) - (a.views || 0));

  const at = nowIso();
  const next = {...old, savedAt: at, sources: {...old.sources}};
  delete next.previous; delete next.history;
  if (!next.metricoolAt) next.metricoolAt = old.savedAt;
  next.sources.yt_views = {note: 'YouTube views per Short, from the YouTube Data API.', rows};
  next.sources.yt_api = {rows: [{
    at, channel_id: channelId,
    subscribers: st.hiddenSubscriberCount ? null : Number(st.subscriberCount),
    channel_views: Number(st.viewCount),
    videos: Number(st.videoCount),
  }]};
  console.log(`YouTube: ${rows.length} Shorts, ${st.subscriberCount} subscribers, ${st.viewCount} channel views`);
  save(old, next);
})().catch((e) => { console.error('::error::' + e.message); process.exit(1); });
