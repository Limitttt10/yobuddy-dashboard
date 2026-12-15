(function () {
  dash._render();
  fetch('data.json?v=' + Date.now(), {cache: 'no-store'})
    .then((r) => { if (!r.ok) throw new Error('data.json ' + r.status); return r.json(); })
    .then((data) => { dash._setData(data); dash._render(); window.ybCountUp(); })
    .catch((e) => { console.error(e); dash._setData(null, 'The numbers could not load.'); dash._render(); });
  let w = window.innerWidth, t;
  window.addEventListener('resize', () => {
    if (window.innerWidth === w) return;
    w = window.innerWidth; clearTimeout(t); t = setTimeout(() => dash._render(), 150);
  });
})();
