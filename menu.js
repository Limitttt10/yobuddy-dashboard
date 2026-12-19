// The ☰ menu: opens a panel from the left with the pages of the dashboard.
// It switches pages through the Overview and Graphs tab buttons, which stay in the page but hidden.
(function () {
  const btn = document.querySelector('.yb-burger'), menu = document.getElementById('yb-menu');
  if (!btn || !menu) return;
  const root = document.documentElement;
  const pageName = document.querySelector('[data-menu-page]');
  const NAMES = {overview: 'Overview', videos: 'Your videos', graphs: 'Graphs'};

  function open(on) {
    root.classList.toggle('yb-menu-open', on);
    btn.setAttribute('aria-expanded', String(on));
    menu.setAttribute('aria-hidden', String(!on));
    menu.inert = !on;
    if (on) { const first = menu.querySelector('[aria-current="page"]') || menu.querySelector('a, button'); first.focus({preventScroll: true}); }
    else btn.focus({preventScroll: true});
  }
  function mark(page) {
    menu.querySelectorAll('[data-go]').forEach((a) => {
      if (a.dataset.go === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (pageName) pageName.textContent = NAMES[page] || '';
  }
  function tab(t) {
    const b = document.querySelector(`.yb-tabs [data-tab="${t}"]`);
    if (b && b.getAttribute('aria-selected') !== 'true') { b.click(); return true; }
    return false;
  }
  const smooth = window.matchMedia('(prefers-reduced-motion: no-preference)').matches ? 'smooth' : 'auto';

  btn.addEventListener('click', () => open(!root.classList.contains('yb-menu-open')));
  document.querySelectorAll('[data-menu-close]').forEach((x) => x.addEventListener('click', () => open(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('yb-menu-open')) open(false); });

  menu.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const go = a.dataset.go;
    if (go === 'refresh') { location.reload(); return; }
    open(false);
    if (go === 'graphs') { tab('graphs'); window.scrollTo({top: 0, behavior: smooth}); }
    else if (go === 'overview') { tab('overview'); window.scrollTo({top: 0, behavior: smooth}); }
    else if (go === 'videos') {
      const switched = tab('overview');
      // Wait for the Overview to come back before scrolling to the videos.
      setTimeout(() => { const v = document.getElementById('videos'); if (v) v.scrollIntoView({behavior: smooth, block: 'start'}); }, switched ? 450 : 0);
    }
    mark(go);
  }));

  // Keep the menu and the page name in step with the page shown.
  const sync = () => mark(location.hash === '#graphs' ? 'graphs' : 'overview');
  window.addEventListener('hashchange', sync);
  sync();
})();
