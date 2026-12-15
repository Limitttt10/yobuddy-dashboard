#!/usr/bin/env node
// Updates YouTube and Instagram numbers in data.json, then saves once so the page can show
// what changed since the last update. Run by .github/workflows/update-numbers.yml every 3 hours.
// Each part runs only when its secret is set (YT_API_KEY, IG_TOKEN); TikTok is left as it is.
const {readData, save, nowIso} = require('./save');
const parts = [['YouTube', require('./youtube'), 'YT_API_KEY'], ['Instagram', require('./instagram'), 'IG_TOKEN']];

(async () => {
  const old = readData();
  const at = nowIso();
  const next = {...old, savedAt: at, sources: {...old.sources}};
  delete next.previous; delete next.history;
  if (!next.metricoolAt) next.metricoolAt = old.savedAt;
  let changed = false, failed = false;
  for (const [name, run, secretName] of parts) {
    try {
      const msg = await run(old, next, at);
      if (msg == null) console.log(`::warning::The ${secretName} secret is not set, so the ${name} numbers were not updated.`);
      else { console.log(msg); changed = true; }
    } catch (e) {
      failed = true;
      console.log(`::error::${name} numbers were not updated. ${e.message}`);
    }
  }
  if (changed) save(old, next);
  else console.log('Nothing to update.');
  if (failed) process.exitCode = 1;
})();
