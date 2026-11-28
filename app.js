const $ = (sel, root = document) => root.querySelector(sel);

/* ---------- Copy UID ---------- */
const uidEl = $('#uid');
const copyBtn = $('#copyUid');
if (uidEl && copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const val = uidEl.textContent.trim();
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      const t = document.createElement('textarea');
      t.value = val;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    copyBtn.textContent = 'Tersalin ✓';
    copyBtn.classList.add('done');
    setTimeout(() => {
      copyBtn.textContent = 'Salin';
      copyBtn.classList.remove('done');
    }, 1600);
  });
}

/* ---------- Count up ---------- */
function countUp(el) {
  const target = parseFloat(el.dataset.target || '0');
  const dec = parseInt(el.dataset.dec || '0', 10);
  const suffix = el.dataset.suffix || '';
  const dur = 1300;
  const start = performance.now();

  const step = (now) => {
    const p = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (target * eased).toFixed(dec) + suffix;
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = target.toFixed(dec) + suffix;
  };
  requestAnimationFrame(step);
}

/* ---------- Reveal on scroll ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    el.classList.add('in');
    el.querySelectorAll('.count').forEach(countUp);
    el.querySelectorAll('.bar-fill').forEach((bar) => {
      bar.style.width = (bar.dataset.val || '0') + '%';
    });
    io.unobserve(el);
  });
}, { threshold: 0.18 });

document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

/* ---------- Footer year ---------- */
const yearEl = $('#year');
if (yearEl) yearEl.textContent = new Date().getFullYear();
