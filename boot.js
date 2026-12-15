// Shows the numbers saved in data-embed.js straight away, so the page never sits empty.
// Then checks data.json in case a newer refresh landed after the page was built.
(function () {
  const embedded = window.YB_DATA_EMBED || null;
  if (embedded) dash._setData(embedded);
  dash._render();
  if (embedded) window.ybCountUp();
  fetch('data.json?v=' + Date.now(), {cache: 'no-store'})
    .then((r) => { if (!r.ok) throw new Error('data.json ' + r.status); return r.json(); })
    .then((data) => {
      const newer = !embedded || new Date(data.savedAt) > new Date(embedded.savedAt);
      if (!newer) return;
      dash._setData(data); dash._render(); window.ybCountUp();
    })
    .catch((e) => {
      console.error(e);
      if (!embedded) { dash._setData(null, 'The numbers could not load.'); dash._render(); }
    });
  let w = window.innerWidth, t;
  window.addEventListener('resize', () => {
    if (window.innerWidth === w) return;
    w = window.innerWidth; clearTimeout(t); t = setTimeout(() => dash._render(), 150);
  });
})();
