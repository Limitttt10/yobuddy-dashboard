# YoBuddy channel dashboard

How each YoBuddy story is doing on YouTube, Instagram and TikTok, as a plain static site on GitHub Pages.

## YouTube: updates itself every 3 hours

The GitHub Actions workflow **Update YouTube numbers** (`.github/workflows/update-youtube.yml`) runs every 3 hours and can be run by hand from the Actions tab. It reads the channel's public numbers (subscribers, and views for each Short) from the YouTube Data API v3 and commits the new `data.json`, `data-embed.js` and `index.html`.

It needs one repository secret, **`YT_API_KEY`**: a YouTube Data API v3 key from Google Cloud, added under Settings > Secrets and variables > Actions. Without it the workflow does nothing and says so. The key is never written to the repository. The channel is found from a Short already in `data.json`; to name it yourself, add a repository variable `YT_CHANNEL_ID`.

Instagram and TikTok numbers stay as Metricool last gave them, and the page shows their date.

- `data.json` holds every number the page shows. `data-embed.js` is a copy of it that the page shows straight away, so the numbers appear even if `data.json` can't be fetched; the page then swaps in `data.json` if it is newer.
- `previous` in `data.json` is the set of channel totals from the refresh before, so the page can show what went up or down.
- YouTube views per Short come from a vidIQ read on 15 December 2026 until Metricool reports them; subscribers come from Metricool.

## Refreshing Instagram and TikTok from Metricool

1. Save the raw JSON answers of the Metricool calls listed at the top of `tools/refresh.js` into one folder (for example `raw/`, which is not committed).
2. Run `node tools/refresh.js raw/`. It rewrites `data.json` and `data-embed.js` (through `tools/save.js`, which the YouTube job uses too), bumps the version strings in `index.html` so browsers don't keep old files, and prints what changed.
3. Commit `data.json`, `data-embed.js` and `index.html` and push to `main`. GitHub Pages publishes it within a minute or two.

The script keeps only what the page shows from the publishing log, so no account details end up in the repository.
