// A small stand-in for the dashboard runtime, so the page runs as a plain static site.
// It reads the numbers in data.json, which a scheduled refresh updates from Metricool.
(function () {
  const loaders = {}, calcs = {}, draws = [], listeners = [];
  let cache = {}, state = 'loading', loadError = null;
  const ok = (data, columns) => ({status: 'ok', data, columns, message: null, refreshing: false, truncated: false, meta: null});
  const fail = (message) => ({status: 'error', data: [], message, refreshing: false, truncated: false, meta: null});
  const wait = () => ({status: 'loading', data: [], message: null, refreshing: false, truncated: false, meta: null});

  function load(id) {
    if (state === 'loading') return wait();
    if (state === 'error') return fail(loadError);
    if (cache[id]) return cache[id];
    let out;
    try {
      if (calcs[id]) {
        const c = calcs[id];
        const inputs = c.inputs.map((i) => load(i));
        const bad = inputs.find((r) => r.status !== 'ok');
        out = bad ? fail(bad.message) : ok(c.fn(...inputs.map((r) => r.data)));
      } else {
        const src = (window.YB_DATA && window.YB_DATA.sources[id]) || null;
        if (!src) out = {status: 'missing', data: [], message: 'No saved data for ' + id};
        else if (loaders[id]) { const r = loaders[id]({answer: src.answer, items: null, args: src.args || {}}); out = ok(r.data, r.columns); }
        else out = ok(src.rows || []);
      }
    } catch (e) { console.error(id, e); out = fail(String(e && e.message || e)); }
    cache[id] = out;
    return out;
  }

  window.dash = {
    colors: ['#e5484d', '#8e4ec6', '#12a594'],
    loader(id, spec) { loaders[id] = spec.fn; },
    calc(id, spec) { calcs[id] = spec; },
    data: load,
    onData(fn) { listeners.push(fn); },
    draw(name, spec) { draws.push([name, spec]); },
    params() { return {}; },
    setParams() {}, resetParams() {}, refresh() {},
    _setData(data, err) { cache = {}; if (err) { state = 'error'; loadError = err; } else { window.YB_DATA = data; state = 'ok'; } },
    _render() {
      draws.forEach(([name, spec]) => {
        document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => {
          try {
            if (typeof spec === 'function') spec(el);
            else { if (!el._ybState) el._ybState = spec.mount ? spec.mount(el) || {} : {}; spec.update(el, el._ybState); }
          } catch (e) { console.error(name, e); }
        });
      });
      listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    },
  };
})();
