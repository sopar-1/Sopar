/* ============================================================
   HAVOC SQUAD — Router tampilan tunggal (single page)
   Home & Chat ada di satu halaman; hash hanya memindah view.
   ============================================================ */
(function () {
  'use strict';

  const VIEWS = { home: 'viewHome', chat: 'viewChat' };
  const TITLES = {
    home: 'HAVOC SQUAD FF & SAMP — Komunitas Free Fire & SAMP',
    chat: 'Live Chat — HAVOC SQUAD FF & SAMP'
  };

  const els = {};
  Object.keys(VIEWS).forEach((k) => { els[k] = document.getElementById(VIEWS[k]); });

  function currentRoute() {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (h === 'chat' || h === 'chet') return 'chat';
    return 'home';
  }

  function setActiveNav(route) {
    document.querySelectorAll('[data-view]').forEach((a) => {
      const isOn = a.getAttribute('data-view') === route;
      if (isOn) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
      a.classList.toggle('is-active', isOn);
    });
    // navigasi lama yang tidak punya data-view
    document.querySelectorAll('.nav-links a, .bn-item').forEach((a) => {
      if (!a.hasAttribute('data-view')) a.removeAttribute('aria-current');
    });
  }

  function render(route, opts) {
    const o = opts || {};
    Object.keys(els).forEach((k) => {
      const el = els[k];
      if (!el) return;
      if (k === route) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });
    document.body.setAttribute('data-route', route);
    if (TITLES[route]) document.title = TITLES[route];
    setActiveNav(route);

    if (o.hash && route === 'home') {
      const target = document.getElementById(o.hash);
      if (target) {
        target.scrollIntoView({ behavior: o.instant ? 'auto' : 'smooth', block: 'start' });
        return;
      }
    }
    if (!o.keepScroll) window.scrollTo({ top: 0, behavior: o.instant ? 'auto' : 'smooth' });
  }

  function go(route) {
    if (location.hash === '#' + route) {
      render(route, { keepScroll: false });
    } else {
      location.hash = route;
    }
  }

  // klik pada tautan navigasi view
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-view]');
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute('data-view'));
  });

  // tautan lama ke halaman chat -> pindah view chat
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href$="chat.html"], a[href$="chat.html#"], a[href="#chet"]');
    if (!a) return;
    e.preventDefault();
    go('chat');
  });

  window.addEventListener('hashchange', () => {
    const route = currentRoute();
    const raw = (location.hash || '').replace(/^#/, '');
    const el = raw && document.getElementById(raw);
    render(route, { hash: el && els.home && els.home.contains(el) ? raw : null });
  });

  // render pertama
  const initial = currentRoute();
  const raw = (location.hash || '').replace(/^#/, '');
  const target = raw && document.getElementById(raw);
  render(initial, {
    instant: true,
    keepScroll: true,
    hash: target && els.home && els.home.contains(target) ? raw : null
  });

  window.HVCRouter = { go: go, render: render, current: currentRoute };
})();
