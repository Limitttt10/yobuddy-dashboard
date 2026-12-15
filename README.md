# YoBuddy channel dashboard

How each YoBuddy story is doing on YouTube, Instagram and TikTok, as a plain static site on GitHub Pages.

- `data.json` holds every number the page shows. The page reads it when it opens.
- `previous` in `data.json` is the set of channel totals from the refresh before, so the page can show what went up or down.
- YouTube views per Short come from a vidIQ read on 15 December 2026 until Metricool reports them; subscribers come from Metricool.

## Refreshing the numbers

1. Save the raw JSON answers of the Metricool calls listed at the top of `tools/refresh.js` into one folder (for example `raw/`, which is not committed).
2. Run `node tools/refresh.js raw/`. It rewrites `data.json` and prints what changed.
3. Commit `data.json` and push to `main`. GitHub Pages publishes it within a minute or two.

The script keeps only what the page shows from the publishing log, so no account details end up in the repository.
