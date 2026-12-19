# YoBuddy channel dashboard

How each YoBuddy story is doing on YouTube, Instagram and TikTok, as a plain static site on GitHub Pages.

## YouTube, Instagram and TikTok: update themselves every 3 hours

The GitHub Actions workflow **Update channel numbers** (`.github/workflows/update-numbers.yml`) runs every 3 hours and can be run by hand from the Actions tab (Run workflow). It runs `tools/update.js`, which updates each channel whose secret is set and commits the new `data.json`, `data-embed.js` and `index.html`. A channel with no secret is left as it is.

- **YouTube**, secret **`YT_API_KEY`**: a YouTube Data API v3 key. Reads subscribers and views for each Short (public numbers). The channel is found from a Short already in `data.json`; a repository variable `YT_CHANNEL_ID` can name it.
- **Instagram**, secret **`IG_TOKEN`**: a token from the Meta App Dashboard for a Creator or Business account. Either kind works: Instagram Login (API setup with Instagram login > Generate token, with `instagram_business_basic` and `instagram_business_manage_insights`, read from graph.instagram.com) or Unified Login (API setup with Unified login > Generate token, read from graph.facebook.com; the account is found with `/me/assigned_instagram_accounts`, or a repository variable `IG_USER_ID` can name it). Reads followers and, for each Reel, views, average watch time, interactions and (when Meta provides it) the share of viewers who didn't skip.

- **TikTok**, secrets **`TT_CLIENT_KEY`** and **`TT_CLIENT_SECRET`**: from an app on developers.tiktok.com with Login Kit and the Display API (scopes `user.info.basic`, `user.info.stats`, `video.list`; sandbox mode with your account as a target user is enough). Its redirect URI is `https://limitttt10.github.io/yobuddy-dashboard/tiktok.html`. To connect once, open `tiktok.html`, log in with TikTok, then run the workflow with the code it shows in the **TikTok code** box. The job swaps the code for a refresh token (good for 365 days, renewed on every run) and keeps it in the Actions cache, encrypted with a key made from `TT_CLIENT_SECRET`. Reads followers and each video's views, likes, comments and shares.

Instagram Login tokens last 60 days. The job renews such a token once a day and keeps the renewed one in the Actions cache, encrypted with a key made from the `IG_TOKEN` secret, so it doesn't run out while the job keeps running. If it ever does (for example the job was off for weeks), make a new token and replace the `IG_TOKEN` secret. A Unified Login token's lifetime is set in its configuration in the App Dashboard; the job doesn't renew it. No key or token is written to the repository.

TikTok numbers stay as Metricool last gave them, and the page shows their date.

## Refreshing TikTok (and anything else) from Metricool

1. Save the raw JSON answers of the Metricool calls listed at the top of `tools/refresh.js` into one folder (for example `raw/`, which is not committed).
2. Run `node tools/refresh.js raw/`. It rewrites `data.json` and `data-embed.js` (through `tools/save.js`, which the GitHub job uses too). Numbers from the YouTube and Instagram APIs are kept as they are, bumps the version strings in `index.html` so browsers don't keep old files, and prints what changed.
3. Commit `data.json`, `data-embed.js` and `index.html` and push to `main`. GitHub Pages publishes it within a minute or two.

The script keeps only what the page shows from the publishing log, so no account details end up in the repository.

## Android app

`android/` is a small Android app (YoBuddy) that opens this dashboard on the phone, with pull down to refresh and a saved copy for when the phone is offline. The workflow "Build the YoBuddy Android app" builds `YoBuddy.apk` whenever something in `android/` changes (or from the Run workflow button) and puts it on the Releases page. The newest one is always at https://github.com/Limitttt10/yobuddy-dashboard/releases/latest/download/YoBuddy.apk. The numbers come live from the site, so a new app build is only needed when the app itself changes.
