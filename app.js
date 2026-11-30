/* ============================================================
   HAVOC SQUAD — interactions
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Tahun footer ---------- */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Toast ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }

  /* ---------- Copy to clipboard ---------- */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const t = document.createElement('textarea');
      t.value = text;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      t.remove();
      return ok;
    }
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.js-copy');
    if (!btn) return;
    const value = btn.dataset.copy || '';
    const label = btn.dataset.label || 'Teks';
    const ok = await copyText(value);
    if (ok) {
      toast(label + ' tersalin: ' + value);
      btn.classList.add('done');
      setTimeout(() => btn.classList.remove('done'), 1200);
    } else {
      toast('Gagal menyalin, coba lagi');
    }
  });

  /* ---------- Count up ---------- */
  function countUp(el) {
    const target = parseFloat(el.dataset.count || '0');
    const suffix = el.dataset.suffix || '';
    const dur = 1300;
    const start = performance.now();

    const step = (now) => {
      const p = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(target * eased);
      el.textContent = val + suffix;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = target + suffix;
    };
    requestAnimationFrame(step);
  }

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$('[data-reveal]');
  const counted = new WeakSet();

  if ('IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        revealObs.unobserve(entry.target);

        const num = entry.target.querySelector?.('[data-count]') ||
                    (entry.target.matches('[data-count]') ? entry.target : null);
        if (num && !counted.has(num)) {
          counted.add(num);
          countUp(num);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach((el) => revealObs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
    $$('[data-count]').forEach(countUp);
  }

  /* ---------- Filter roster ---------- */
  const filterBtns = $$('.filter');
  const members = $$('#rosterGrid .member');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const role = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      let shown = 0;
      members.forEach((m) => {
        const match = role === 'all' || m.dataset.role === role;
        m.classList.toggle('is-hidden', !match);
        if (match) shown++;
      });
      // animasi ringan saat filter berubah
      members.forEach((m) => {
        if (m.classList.contains('is-hidden')) return;
        m.style.animation = 'none';
        void m.offsetWidth;
        m.style.animation = '';
      });
      toast(shown + ' anggota ditampilkan');
    });
  });

  /* ---------- FAQ accordion ---------- */
  $$('.faq').forEach((faq) => {
    const q = $('.faq-q', faq);
    if (!q) return;
    q.addEventListener('click', () => {
      const isOpen = faq.classList.contains('is-open');
      // tutup semua
      $$('.faq').forEach((f) => {
        f.classList.remove('is-open');
        const b = $('.faq-q', f);
        if (b) b.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        faq.classList.add('is-open');
        q.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ---------- Mobile nav ---------- */
  const navToggle = $('#navToggle');
  const navLinks = $('#navLinks');

  function closeNav() {
    if (!navLinks || !navToggle) return;
    navLinks.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Buka menu');
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    });
    navLinks.addEventListener('click', (e) => {
      if (e.target.closest('a')) closeNav();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeNav();
    });
    document.addEventListener('click', (e) => {
      if (!navLinks.contains(e.target) && !navToggle.contains(e.target)) closeNav();
    });
  }

  /* ---------- Link "Segera hadir" ---------- */
  $$('[data-soon]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      toast('Kanal ini segera dibuka. Pantau terus!');
    });
  });

  /* ---------- Shadow nav saat scroll ---------- */
  const nav = $('#siteNav');
  if (nav) {
    const onScroll = () => {
      nav.style.boxShadow = window.scrollY > 8 ? '0 5px 0 0 #0b0b0f' : 'none';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Keyboard: fokus terlihat ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') document.body.classList.add('kbd');
  });
  document.addEventListener('mousedown', () => document.body.classList.remove('kbd'));

})();
