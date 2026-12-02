/* ============================================================
   HAVOC SQUAD (FF & SAMP) — Firebase binding
   Hidrasi meta/roster/statistik dari RTDB + submit form daftar.
   Bergantung pada: firebase.js (window.HVCFB)
   ============================================================ */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- util ---------- */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ic');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#i-' + name);
    svg.appendChild(use);
    return svg;
  }
  function setText(id, val) {
    const n = document.getElementById(id);
    if (n && val != null && val !== '') n.textContent = val;
  }
  function setCounter(id, val, suffix) {
    const n = document.getElementById(id);
    if (!n || val == null) return;
    n.dataset.count = String(val);
    if (suffix != null) n.dataset.suffix = suffix;
    n.textContent = val + (suffix || n.dataset.suffix || '');
  }

  /* ---------- status badge ---------- */
  function setBadge(state, msg) {
    const badge = $('#fbBadge');
    const txt = $('#fbBadgeText');
    if (badge) badge.dataset.state = state;
    if (txt) txt.textContent = msg;
  }

  if (!window.HVCFB) { setBadge('error', 'offline'); return; }
  const FB = window.HVCFB;
  if (!FB.init()) { setBadge('error', 'offline'); return; }
  setBadge('live', 'Live Firebase');

  /* ---------- META ---------- */
  function applyMeta(m) {
    if (!m) return;
    setText('chipTag', m.tag);
    setText('chipTier', m.divisions || 'FF & SAMP');
    setText('gcLeader', m.leader);
    setText('gcRegion', m.region);
    setText('gcHours', m.activeHours);

    const st = m.stats || {};
    if (st.members != null) setText('chipMembers', st.members);
    if (st.winRate != null) setText('gcWin', st.winRate + '%');

    setCounter('statMembers', st.members);
    setCounter('statWin', st.winRate, '%');
    setCounter('statTrophy', st.trophies);
    setCounter('statYears', st.years);

    if (m.batch != null) {
      const k = $('#rekrutmen .kicker');
      if (k) k.innerHTML = '';
      if (k) {
        k.appendChild(icon('shield'));
        k.appendChild(document.createTextNode('Rekrutmen Batch #' + m.batch));
      }
      const jk = $('#kontak .kicker');
      if (jk && m.batch != null) {
        const ico = jk.querySelector('use');
        jk.textContent = '';
        jk.appendChild(icon('flame'));
        jk.appendChild(document.createTextNode('Batch #' + m.batch + ' · Slot Terbatas'));
        if (ico) { /* noop */ }
      }
    }
    if (m.uidGuild) {
      $$('.js-copy[data-copy]').forEach(btn => {
        if (btn.dataset.label === 'UID komunitas') {
          btn.dataset.copy = m.uidGuild;
          const sib = btn.previousElementSibling;
          if (sib && sib.classList.contains('mono')) sib.textContent = 'UID Komunitas · ' + m.uidGuild;
        }
      });
    }
  }

  /* ---------- ROSTER ---------- */
  function buildMember(m) {
    const art = el('article', 'member');
    art.dataset.role = m.role || 'all';
    art.dataset.reveal = '';
    art.classList.add('in');

    const top = el('div', 'member-top');
    const av = el('span', 'm-av m-av--' + (m.theme || 'ink'));
    av.appendChild(icon(m.ico || 'shield'));
    const tag = el('span', 'm-tag', m.tag || '');
    top.appendChild(av); top.appendChild(tag);

    const h3 = el('h3', null, m.name || '');
    const role = el('p', 'm-role', m.title || '');

    const ul = el('ul', 'm-stats');
    (m.stats || []).forEach(s => {
      const li = el('li');
      li.appendChild(icon(s.i || 'crosshair'));
      li.appendChild(document.createTextNode((s.k || '') + ' '));
      li.appendChild(el('b', null, s.v == null ? '' : String(s.v)));
      ul.appendChild(li);
    });

    art.appendChild(top); art.appendChild(h3); art.appendChild(role); art.appendChild(ul);
    return art;
  }

  function applyRoster(roster) {
    const grid = $('#rosterGrid');
    if (!grid || !roster) return;
    const list = Object.keys(roster)
      .map(k => roster[k])
      .filter(Boolean)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!list.length) return;

    grid.textContent = '';
    list.forEach(m => grid.appendChild(buildMember(m)));

    // hormati filter aktif
    const active = $('.filter.is-active');
    const role = active ? active.dataset.filter : 'all';
    if (role && role !== 'all') {
      $$('#rosterGrid .member').forEach(m => {
        m.classList.toggle('is-hidden', m.dataset.role !== role);
      });
    }

    const first = grid.firstElementChild;
    if (first) first.classList.add('in');
  }

  /* ---------- stream realtime ---------- */
  FB.watch('meta', m => { applyMeta(m); });
  FB.watch('roster', r => { applyRoster(r); });

  FB.get('meta').then(m => { if (!m) setBadge('warn', 'Data kosong'); });

  /* ---------- FORM PENDAFTARAN ---------- */
  const form = $('#joinForm');
  const statusEl = $('#formStatus');
  const submitBtn = $('#joinSubmit');
  const liveText = $('#formLiveText');

  function say(msg, kind) {
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.dataset.kind = kind || '';
    }
    if (liveText) liveText.textContent = kind === 'err' ? 'gagal' : (kind === 'ok' ? 'terkirim' : 'siap diisi');
  }

  function validate(data) {
    if (!data.ign) return 'Nama IGN wajib diisi.';
    if (data.ign.length < 3) return 'Nama IGN minimal 3 karakter.';
    const uid = (data.uid || '').replace(/\s+/g, '');
    if (uid.length < 3) return 'UID Free Fire atau nickname SAMP minimal 3 karakter.';
    if (!data.role) return 'Silakan pilih divisi atau peran.';
    if (!data.contact || data.contact.length < 4) return 'Kontak WhatsApp atau Discord wajib diisi.';
    return null;
  }

  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = {};
      fd.forEach((v, k) => { data[k] = String(v).trim(); });
      data.uid = (data.uid || '').replace(/\s+/g, '');

      const err = validate(data);
      if (err) { say(err, 'err'); return; }

      if (submitBtn) { submitBtn.disabled = true; submitBtn.dataset.busy = '1'; }
      say('Mengirim pendaftaran…', 'wait');

      const ROLE_LABEL = {
        'ff': 'Free Fire · Umum', 'ff-rusher': 'Free Fire · Rusher', 'ff-sniper': 'Free Fire · Sniper',
        'ff-support': 'Free Fire · Support', 'ff-igl': 'Free Fire · IGL',
        'samp': 'SAMP · Freeroam', 'samp-rp': 'SAMP · Roleplay'
      };
      const calonUid = 'calon-' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8);
      const baris = [
        'Nama IGN: ' + data.ign,
        'UID/Nick: ' + data.uid,
        'Peran: ' + (ROLE_LABEL[data.role] || data.role),
        'Kontak: ' + data.contact
      ];
      if (data.kd) baris.push('KD: ' + data.kd);
      if (data.hs) baris.push('HS: ' + data.hs + '%');
      if (data.note) baris.push('Catatan: ' + data.note);
      const ringkas = baris.join(' | ').slice(0, 490);

      const keChat = FB.push('chat/messages', {
        uid: calonUid,
        name: data.ign,
        text: ringkas,
        ts: Date.now(),
        ch: 'rekrutmen',
        src: 'daftar',
        status: 'menunggu',
        data: {
          ign: data.ign, uid: data.uid, role: data.role, contact: data.contact,
          kd: data.kd || '', hs: data.hs || '', note: data.note || ''
        }
      });
      const keArsip = FB.push('pendaftaran', data);

      Promise.allSettled([keChat, keArsip])
        .then(hasil => {
          if (hasil[0].status !== 'fulfilled') throw (hasil[0].reason || new Error('gagal'));
          sentCount += 1;
          refreshSentNote();
          say('Pendaftaran terkirim ke #rekrutmen. Pengurus akan meninjau dan mencentang status Anda.', 'ok');
          form.reset();
        })
        .catch(e2 => {
          say('Pendaftaran gagal dikirim. Silakan coba lagi.', 'err');
        })
        .finally(() => {
          if (submitBtn) { submitBtn.disabled = false; delete submitBtn.dataset.busy; }
          setTimeout(() => { if (liveText) liveText.textContent = 'siap diisi'; }, 4000);
        });
    });
  }

  /* ---------- jumlah kiriman sesi ini (pendaftaran tidak bisa dibaca publik) ---------- */
  let sentCount = 0;
  function refreshSentNote() { /* catatan teknis internal tidak ditampilkan ke pengunjung */ }
  refreshSentNote();

})();
