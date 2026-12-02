/* ============================================================
   HAVOC SQUAD — Navigasi satu halaman
   Semua konten ada di dokumen yang sama. Klik Home/Chat hanya
   menggulir ke bagian terkait, bukan berpindah halaman.
   ============================================================ */
(function () {
  'use strict';

  const TITLES = {
    home: 'HAVOC SQUAD FF & SAMP — Komunitas Free Fire & SAMP',
    chat: 'Live Chat — HAVOC SQUAD FF & SAMP'
  };
  const TARGETS = { home: 'top', chat: 'chatSection' };

  function currentRoute() {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (h === 'chat' || h === 'chet') return 'chat';
    return 'home';
  }

  function setActiveNav(route) {
    document.querySelectorAll('[data-view]').forEach((a) => {
      const on = a.getAttribute('data-view') === route;
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
      a.classList.toggle('is-active', on);
    });
  }

  function scrollToRoute(route, opts) {
    const o = opts || {};
    const el = document.getElementById(TARGETS[route] || 'top');
    document.body.setAttribute('data-route', route);
    if (TITLES[route]) document.title = TITLES[route];
    setActiveNav(route);
    if (el) el.scrollIntoView({ behavior: o.instant ? 'auto' : 'smooth', block: 'start' });
    else if (!o.keepScroll) window.scrollTo({ top: 0, behavior: o.instant ? 'auto' : 'smooth' });
  }

  function go(route) {
    const r = route === 'chat' ? 'chat' : 'home';
    if (location.hash === '#' + r) scrollToRoute(r);
    else location.hash = r;
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-view]');
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute('data-view'));
  });

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href$="chat.html"], a[href$="chat.html#"], a[href="#chet"]');
    if (!a) return;
    e.preventDefault();
    go('chat');
  });

  window.addEventListener('hashchange', () => scrollToRoute(currentRoute()));

  if ('IntersectionObserver' in window) {
    const chat = document.getElementById('chatSection');
    if (chat) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) setActiveNav('chat');
          else if (en.boundingClientRect.top > 0) setActiveNav('home');
        });
      }, { rootMargin: '-45% 0px -45% 0px' });
      io.observe(chat);
    }
  }

  scrollToRoute(currentRoute(), { instant: true, keepScroll: true });

  window.HVCRouter = { go: go, scrollToRoute: scrollToRoute, current: currentRoute };
})();
