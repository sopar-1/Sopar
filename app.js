/* ============================================================
   HAVOC SQUAD (FF & SAMP) — interactions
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

  /* ---------- Filter roster (delegated: tahan render ulang dari Firebase) ---------- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter');
    if (!btn) return;
    const role = btn.dataset.filter;
    $$('.filter').forEach((b) => b.classList.toggle('is-active', b === btn));

    const members = $$('#rosterGrid .member');
    let shown = 0;
    members.forEach((m) => {
      const match = role === 'all' || m.dataset.role === role;
      m.classList.toggle('is-hidden', !match);
      if (match) shown++;
    });

    members.forEach((m) => {
      if (m.classList.contains('is-hidden')) return;
      m.style.animation = 'none';
      void m.offsetWidth;
      m.style.animation = '';
    });

    toast(shown + ' anggota ditampilkan');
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

  /* ---------- Bottom nav: tandai menu aktif ---------- */
  const bottomNav = $('#bottomNav');
  if (bottomNav) {
    // item yang href-nya anchor di halaman ini (scrollspy)
    const anchors = $$('.bn-item', bottomNav)
      .map((a) => {
        if (a.classList.contains('bn-item--cta')) return null;
        const href = a.getAttribute('href') || '';
        if (a.getAttribute('aria-current') === 'page') return null;
        if (!href.startsWith('#')) return null;
        const target = document.getElementById(href.slice(1));
        return target ? { a, target } : null;
      })
      .filter(Boolean);

    if (anchors.length && 'IntersectionObserver' in window) {
      const setActive = (a) => {
        $$('.bn-item', bottomNav).forEach((x) => {
          if (x.getAttribute('aria-current') === 'page') return;
          if (x.classList.contains('bn-item--cta')) return;
          x.classList.toggle('is-active', x === a);
        });
      };
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (!en.isIntersecting) return;
            const found = anchors.find((x) => x.target === en.target);
            if (found) setActive(found.a);
          });
        },
        { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
      );
      anchors.forEach((x) => io.observe(x.target));
    }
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
