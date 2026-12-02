/* ============================================================
   HAVOC SQUAD — Live Chat gaya Discord
   Arsitektur:
   - Password : salt publik + hash privat (SHA-256)
   - Login    : tulis /sopar/sess/$uid yang hanya bisa ditulis
                kalau hash yg dikirim == hash tersimpan (bukti)
   - Moderasi : PUT /sopar/mod/$uid wajib menyertakan kunci
                rahasia pada slot k1/k2 yang belum terpakai
   ============================================================ */
(function () {
  'use strict';

  const FB = window.HVCFB;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));

  const gate = $('#dcGate'), shell = $('#dcShell'), adminPanel = $('#dcAdmin');
  if (!gate || !shell) return;

  const loginForm = $('#dcLoginForm'), regForm = $('#dcRegForm');
  const gateMsg = $('#dcGateMsg');
  const log = $('#dcLog'), form = $('#dcForm'), input = $('#dcInput'), sendBtn = $('#dcSend');
  const statusEl = $('#dcStatus'), lockBar = $('#dcLockBar'), lockText = $('#dcLockText');
  const liveBox = $('#dcLive'), liveText = $('#dcLiveText');
  const channelsBox = $('#dcChannels');
  const meAv = $('#dcMeAvatar'), meName = $('#dcMeName'), meRole = $('#dcMeRole');
  const chanName = $('#dcChanName'), chanDesc = $('#dcChanDesc');
  const memList = $('#dcMemberList'), memCount = $('#dcMemCount');
  const adminBtn = $('#dcAdminBtn'), adminList = $('#dcAdminList'), adminMsg = $('#dcAdminMsg');
  const adminKeyInput = $('#dcAdminKey');

  const CHANNELS = [
    { id: 'umum',       label: 'umum',       desc: 'obrolan umum anggota' },
    { id: 'pengumuman', label: 'pengumuman', desc: 'pengumuman resmi pengurus' },
    { id: 'rekrutmen',  label: 'rekrutmen',  desc: 'pendaftar baru · hanya pengurus yang bisa menulis' }
  ];
  const LS_SESSION = 'hvc.session';
  const LS_KEY = 'hvc.adminkey';
  const UID_RE = /^[a-z0-9_.-]{3,20}$/;
  const MAX = 500;

  const state = {
    me: null,          // { uid, name, role }
    mod: null,         // { active, muted, deleted }
    channel: 'umum',
    members: {},
    mods: {},          // uid -> flags
    flagWatchers: {},
    messages: {},
    adminKey: '',
    isAdmin: false,
    stopMsgs: null
  };

  /* ---------- util ---------- */
  function say(el, text, kind) {
    if (!el) return;
    el.textContent = text || '';
    if (kind) el.dataset.kind = kind; else delete el.dataset.kind;
  }
  function initials(name) { return (String(name || '?').trim().charAt(0) || '?').toUpperCase(); }
  const PALETTE = ['#ffb703','#c6ff00','#4d7cff','#9b5de5','#ff4d1c','#38b6a0','#e8b4ff','#ffd166'];
  function colorFor(uid) {
    let h = 0; const s = String(uid);
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }
  function fmtTime(ts) {
    const d = new Date(Number(ts) || Date.now());
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === now.toDateString()) return hh + ':' + mm;
    return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + hh + ':' + mm;
  }
  function toHex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  }
  async function sha256(text) {
    if (!(window.crypto && window.crypto.subtle)) throw new Error('Browser tidak mendukung hashing (butuh HTTPS).');
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return toHex(buf);
  }
  function randomSalt() {
    const a = new Uint8Array(16);
    window.crypto.getRandomValues(a);
    return toHex(a.buffer);
  }
  function ls(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val);
    } catch (e) {}
    return null;
  }
  function isMuted()  { return !!(state.mod && state.mod.muted   === true); }
  function isBlocked(){ return !!(state.mod && state.mod.active  === false); }
  function isDeleted(){ return !!(state.mod && state.mod.deleted === true); }
  function isPermErr(e) { return /permission|denied/i.test(String((e && e.message) || e || '')); }

  /* Batas waktu supaya status "Memeriksa…" tidak menggantung selamanya. */
  function withTimeout(p, ms, label) {
    return new Promise(function (resolve, reject) {
      let done = false;
      const t = setTimeout(function () {
        if (done) return; done = true;
        reject(new Error('Koneksi lambat saat memuat ' + (label || 'data') + '. Cek internet lalu coba lagi.'));
      }, ms);
      Promise.resolve(p).then(function (v) { if (done) return; done = true; clearTimeout(t); resolve(v); },
        function (e) { if (done) return; done = true; clearTimeout(t); reject(e); });
    });
  }

  /* ---------- tab ---------- */
  function switchTab(name) {
    $$('.dc-tab').forEach(t => {
      const on = t.dataset.authTab === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (loginForm) loginForm.hidden = name !== 'masuk';
    if (regForm) regForm.hidden = name !== 'daftar';
    say(gateMsg, '');
  }
  $$('.dc-tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.authTab)));

  /* ---------- login otomatis setelah daftar ---------- */
  async function establishSession(uid, hash) {
    const payload = { h: hash, sid: randomSalt(), ts: Date.now() };
    try {
      await withTimeout(FB.set('sess/' + uid, payload), 9000, 'sesi login');
    } catch (e) {
      if (isPermErr(e)) throw e;              /* password salah: jangan diulang */
      await new Promise(r => setTimeout(r, 700));
      payload.ts = Date.now();
      await withTimeout(FB.set('sess/' + uid, payload), 14000, 'sesi login');
    }
  }

  async function doLogin(uid, pw) {
    if (gateMsg) say(gateMsg, 'Menghubungkan ke server…');
    const salt = await withTimeout(FB.getStrict('auth/' + uid + '/salt'), 10000, 'data akun');
    if (!salt) throw new Error('Akun tidak ditemukan. Daftar dulu.');

    if (gateMsg) say(gateMsg, 'Memeriksa password…');
    const hash = await sha256(salt + ':' + pw);

    /* profil + status diambil bersamaan dengan penulisan sesi */
    const extra = [FB.get('members/' + uid), FB.get('mflags/' + uid)];
    try {
      await establishSession(uid, hash);
    } catch (e) {
      if (isPermErr(e)) throw new Error('Password salah.');
      throw e;
    }
    if (gateMsg) say(gateMsg, 'Membuka markas…');
    const got = await Promise.all(extra.map(function (q) { return withTimeout(q, 10000, 'profil'); }));
    const mem = got[0], flags = got[1];
    state.me = { uid: uid, name: (mem && mem.name) || uid, role: (mem && mem.role) || 'member' };
    state.mod = flags || null;
    ls(LS_SESSION, uid);
    return state.me;
  }

  /* ---------- daftar ---------- */
  if (regForm) regForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const fd = new FormData(regForm);
    const uid = String(fd.get('uid') || '').trim().toLowerCase();
    const name = String(fd.get('name') || '').trim().replace(/\s+/g, ' ');
    const pw = String(fd.get('password') || '');
    const pw2 = String(fd.get('password2') || '');

    if (!UID_RE.test(uid)) return say(gateMsg, 'Nama pengguna 3–20 karakter: huruf kecil, angka, . _ -', 'err');
    if (name.length < 2 || name.length > 24) return say(gateMsg, 'Nama tampilan 2–24 karakter.', 'err');
    if (/[<>]/.test(name)) return say(gateMsg, 'Nama tidak boleh mengandung < atau >.', 'err');
    if (pw.length < 6) return say(gateMsg, 'Password minimal 6 karakter.', 'err');
    if (pw !== pw2) return say(gateMsg, 'Password tidak sama.', 'err');

    const btn = regForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    say(gateMsg, 'Membuat akun…');

    try {
      const existing = await FB.get('auth/' + uid + '/salt');
      if (existing) throw new Error('Nama pengguna sudah dipakai.');
      const salt = randomSalt();
      const hash = await sha256(salt + ':' + pw);
      await FB.set('auth/' + uid, { salt: salt, hash: hash, createdAt: Date.now() });
      await FB.set('members/' + uid, { name: name, createdAt: Date.now() });
      await establishSession(uid, hash);

      state.me = { uid: uid, name: name, role: 'member' };
      state.mod = null;
      ls(LS_SESSION, uid);
      regForm.reset();
      say(gateMsg, '');
      openShell();
      goToChat();
    } catch (err) {
      say(gateMsg, 'Gagal daftar: ' + (err && err.message ? err.message : err), 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  /* ---------- masuk ---------- */
  if (loginForm) loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const fd = new FormData(loginForm);
    const uid = String(fd.get('uid') || '').trim().toLowerCase();
    const pw = String(fd.get('password') || '');
    if (!UID_RE.test(uid)) return say(gateMsg, 'Nama pengguna tidak valid.', 'err');
    if (!pw) return say(gateMsg, 'Password wajib diisi.', 'err');

    const btn = loginForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    say(gateMsg, 'Memeriksa…');

    try {
      if (!FB || !FB.init()) throw new Error('Firebase tidak aktif');
      await withTimeout(doLogin(uid, pw), 32000, 'login');
      const mod = state.mod;
      if (mod && mod.deleted === true) {
        ls(LS_SESSION, null);
        throw new Error('Akun ini sudah tidak aktif.');
      }
      loginForm.reset();
      say(gateMsg, '');
      openShell();
      goToChat();
    } catch (err) {
      let m = (err && err.message) ? err.message : String(err);
      if (isPermErr(err)) m = 'Password salah.';
      say(gateMsg, 'Gagal masuk: ' + m, 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  /* ---------- shell ---------- */
  function goToChat() {
    try {
      const el = document.getElementById('chat');
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else if (shell && shell.scrollIntoView) shell.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {}
  }
  function openShell() {
    gate.hidden = true;
    shell.hidden = false;
    adminBtn.hidden = false;
    renderMe();
    renderChannels();
    watchMembers();
    watchAllFlags();
    bindMessages();
    applyLock();
  }
  function closeShell() {
    gate.hidden = false;
    shell.hidden = true;
    adminPanel.hidden = true;
    if (state.stopMsgs) { state.stopMsgs(); state.stopMsgs = null; }
    Object.keys(state.flagWatchers).forEach(k => { state.flagWatchers[k](); delete state.flagWatchers[k]; });
    state.me = null; state.mod = null; state.messages = {};
    log.innerHTML = '';
  }
  function renderMe() {
    if (!state.me) return;
    meAv.textContent = initials(state.me.name);
    meAv.style.background = colorFor(state.me.uid);
    meName.textContent = state.me.name;
    meRole.textContent = state.me.role === 'admin' ? 'pengurus' : 'anggota';
    state.isAdmin = state.me.role === 'admin';
  }

  function renderChannels() {
    channelsBox.innerHTML = '';
    CHANNELS.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dc-chan' + (c.id === state.channel ? ' is-active' : '');
      b.dataset.chan = c.id;
      b.innerHTML = '<span class="dc-hash">#</span><span></span>';
      b.lastChild.textContent = c.label;
      b.addEventListener('click', () => {
        state.channel = c.id;
        renderChannels();
        renderMessages();
        applyLock();
      });
      channelsBox.appendChild(b);
    });
    const cur = CHANNELS.filter(c => c.id === state.channel)[0] || CHANNELS[0];
    chanName.textContent = cur.label;
    chanDesc.textContent = cur.desc;
    input.placeholder = 'Kirim pesan ke #' + cur.label + '…';
  }

  /* ---------- anggota + flags ---------- */
  function stopWatch(key) {
    if (state.flagWatchers[key]) { state.flagWatchers[key](); delete state.flagWatchers[key]; }
  }
  function watchMembers() {
    stopWatch('@members');
    state.flagWatchers['@members'] = FB.watch('members', data => {
      state.members = data || {};
      renderMembers();
      if (adminPanel.hidden === false) renderAdmin();
    });
  }
  // satu listener untuk seluruh mflags (lebih cepat dari N listener per anggota)
  function watchAllFlags() {
    stopWatch('@mflags');
    state.flagWatchers['@mflags'] = FB.watch('mflags', data => {
      state.mods = data || {};
      renderMembers();
      if (state.me) {
        state.mod = state.mods[state.me.uid] || null;
        if (isDeleted()) {
          closeShell();
          say(gateMsg, 'Akun ini sudah tidak aktif.', 'err');
          ls(LS_SESSION, null);
          return;
        }
        applyLock();
      }
      if (adminPanel.hidden === false) renderAdmin();
    });
  }

  function renderMembers() {
    const rows = Object.keys(state.members).map(uid => {
      const m = state.members[uid] || {};
      const f = state.mods[uid] || {};
      return {
        uid: uid,
        name: m.name || uid,
        role: m.role === 'admin' ? 'admin' : 'member',
        muted: f.muted === true,
        blocked: f.active === false,
        deleted: f.deleted === true
      };
    }).filter(r => !r.deleted);
    rows.sort((a, b) => a.role !== b.role ? (a.role === 'admin' ? -1 : 1) : a.name.localeCompare(b.name));

    memCount.textContent = rows.length;
    memList.innerHTML = '';
    rows.forEach(r => {
      const li = document.createElement('li');
      li.className = 'dc-mem' + (r.role === 'admin' ? ' is-admin' : '') + (r.blocked ? ' is-off' : '');
      const av = document.createElement('span');
      av.className = 'dc-avatar';
      av.style.background = colorFor(r.uid);
      av.textContent = initials(r.name);
      const nm = document.createElement('span');
      nm.className = 'dc-mem-name';
      nm.textContent = r.name;
      li.appendChild(av); li.appendChild(nm);
      if (r.blocked || r.muted) {
        const f = document.createElement('span');
        f.className = 'dc-mem-flag';
        f.textContent = r.blocked ? 'blokir' : 'mute';
        li.appendChild(f);
      }
      memList.appendChild(li);
    });
  }

  function applyLock() {
    if (!state.me) return;
    const blocked = isBlocked(), muted = isMuted();
    const adminOnlyChan = (state.channel === 'pengumuman' || state.channel === 'rekrutmen') && !state.isAdmin;
    if (blocked || muted || adminOnlyChan) {
      lockBar.hidden = false;
      lockText.textContent = blocked
        ? 'Akses kirim pesan kamu dibatasi. Kamu masih dapat membaca kanal.'
        : muted
          ? 'Kamu sedang dibatasi untuk mengirim pesan. Silakan baca dulu.'
          : state.channel === 'rekrutmen'
            ? 'Kanal #rekrutmen hanya untuk pengurus. Pendaftar baru otomatis masuk ke sini.'
            : 'Kanal #pengumuman hanya untuk pengumuman resmi pengurus.';
      input.disabled = true; sendBtn.disabled = true;
      input.placeholder = blocked ? 'Akses kirim dibatasi'
        : muted ? 'Sedang dibatasi'
        : state.channel === 'rekrutmen' ? 'Hanya pengurus yang dapat menulis di #rekrutmen'
        : 'Hanya pengurus yang dapat menulis di sini';
    } else {
      lockBar.hidden = true;
      input.disabled = false; sendBtn.disabled = false;
      const cur = CHANNELS.filter(c => c.id === state.channel)[0] || CHANNELS[0];
      input.placeholder = 'Kirim pesan ke #' + cur.label + '…';
    }
  }

  /* ---------- pesan ---------- */
  function bindMessages() {
    if (state.stopMsgs) state.stopMsgs();
    setLive('menghubungkan…', '');
    state.stopMsgs = FB.watch('chat/messages', data => {
      state.messages = data || {};
      renderMessages();
      setLive('online', '');
    });
  }
  function setLive(text, s) {
    if (liveText) liveText.textContent = text;
    if (liveBox) liveBox.dataset.state = s || '';
  }
  function renderMessages() {
    const all = Object.keys(state.messages).map(id => {
      const m = state.messages[id] || {};
      return { id: id, uid: m.uid || '?', name: m.name || m.uid || '?', text: m.text || '',
        ts: m.ts || 0, ch: m.ch || 'umum', deleted: m.deleted === true,
        src: m.src || '', data: m.data || null, status: m.status || '',
        byUid: m.byUid || '', statusTs: m.statusTs || 0 };
    }).filter(m => m.ch === state.channel).sort((a, b) => a.ts - b.ts).slice(-250);

    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
    log.innerHTML = '';

    if (!all.length) {
      const p = document.createElement('p');
      p.className = 'dc-empty';
      p.textContent = 'Belum ada pesan di #' + state.channel + '. Jadilah yang pertama menyapa.';
      log.appendChild(p);
      return;
    }
    const frag = document.createDocumentFragment();
    all.forEach(m => {
      const f = state.mods[m.uid] || {};
      const mem = state.members[m.uid] || {};
      const gone = f.deleted === true;
      const row = document.createElement('div');
      row.className = 'dc-row' + (state.me && m.uid === state.me.uid ? ' is-me' : '') +
        (gone || m.deleted ? ' is-gone' : '');

      const av = document.createElement('span');
      av.className = 'dc-row-av';
      av.style.background = gone ? '#b9b9c6' : colorFor(m.uid);
      av.textContent = initials(m.name);
      row.appendChild(av);

      const body = document.createElement('div');
      body.className = 'dc-row-body';

      const head = document.createElement('div');
      head.className = 'dc-row-head';
      const nm = document.createElement('b');
      nm.textContent = gone ? m.name + ' (nonaktif)' : m.name;
      head.appendChild(nm);

      if (mem.role === 'admin') {
        const tag = document.createElement('span');
        tag.className = 'dc-tag dc-tag--admin';
        tag.textContent = 'pengurus';
        head.appendChild(tag);
      }
      if (f.muted === true) {
        const tag = document.createElement('span');
        tag.className = 'dc-tag dc-tag--muted';
        tag.textContent = 'mute';
        head.appendChild(tag);
      }
      const t = document.createElement('time');
      t.textContent = fmtTime(m.ts);
      head.appendChild(t);
      body.appendChild(head);

      const txt = document.createElement('div');
      txt.className = 'dc-row-text';
      txt.textContent = m.deleted ? 'Pesan ini telah dihapus.' : m.text;
      body.appendChild(txt);

      if (m.src === 'daftar' && !m.deleted) {
        const st = m.status === 'diterima' ? 'diterima' : (m.status === 'ditolak' ? 'ditolak' : 'menunggu');
        const badge = document.createElement('span');
        badge.className = 'dc-pill dc-pill--' + st;
        badge.textContent = st === 'diterima' ? 'DITERIMA' : (st === 'ditolak' ? 'DITOLAK' : 'MENUNGGU');
        body.appendChild(badge);

        if (state.isAdmin) {
          const acts = document.createElement('div');
          acts.className = 'dc-status-acts';
          [['diterima', 'Terima', 'btn--on', 'check'],
           ['ditolak', 'Tolak', 'btn--danger', 'x'],
           ['menunggu', 'Reset', 'btn--warn', 'clock']].forEach(function (o) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn btn--sm ' + o[2];
            b.disabled = st === o[0];
            b.innerHTML = '<svg class="ic"><use href="#i-' + o[3] + '"/></svg>';
            b.appendChild(document.createTextNode(o[1]));
            b.addEventListener('click', function () { setStatus(m.id, o[0]); });
            acts.appendChild(b);
          });
          body.appendChild(acts);
        }
      }

      row.appendChild(body);
      frag.appendChild(row);
    });
    log.appendChild(frag);
    if (nearBottom) log.scrollTop = log.scrollHeight;
  }

  /* ---------- kirim ---------- */
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!state.me) return;
    const text = String(input.value || '').trim();
    if (isBlocked()) return say(statusEl, 'Akses kirim pesan kamu dibatasi.', 'err');
    if (isMuted()) return say(statusEl, 'Kamu sedang dibatasi untuk mengirim pesan.', 'err');
    if (state.channel === 'pengumuman' && !state.isAdmin) return say(statusEl, '#pengumuman hanya untuk pengumuman resmi.', 'err');
    if (!text) return say(statusEl, 'Pesan kosong.', 'err');
    if (text.length > MAX) return say(statusEl, 'Maksimal ' + MAX + ' karakter.', 'err');

    input.value = '';
    sendBtn.disabled = true;
    say(statusEl, 'Mengirim…');

    FB.push('chat/messages', {
      uid: state.me.uid, name: state.me.name, text: text, ts: Date.now(), ch: state.channel
    }).then(() => {
      say(statusEl, 'Terkirim.', 'ok');
      setTimeout(() => { if (statusEl.dataset.kind === 'ok') say(statusEl, ''); }, 1800);
    }).catch(err => {
      console.warn('[Chat] gagal kirim', err);
      const msg = (err && err.message ? err.message : 'gagal');
      say(statusEl, /permission|denied/i.test(msg)
        ? 'Ditolak server (sesi/mute/blokir?). Coba login ulang.'
        : 'Gagal kirim: ' + msg, 'err');
      input.value = text;
    }).finally(() => {
      sendBtn.disabled = isBlocked() || isMuted();
    });
  });

  /* ---------- admin ---------- */
  function askKey() {
    let k = state.adminKey || ls(LS_KEY) || '';
    if (!k) k = window.prompt('Masukkan kunci pengurus:') || '';
    if (!k) return false;
    state.adminKey = k.trim();
    ls(LS_KEY, state.adminKey);
    if (adminKeyInput) adminKeyInput.value = state.adminKey;
    return true;
  }
  function guardKey() {
    if (askKey()) return true;
    say(adminMsg, 'Kunci pengurus diperlukan.', 'err');
    return false;
  }

  async function modWrite(uid, newFlags, okText) {
    if (!guardKey()) return;
    say(adminMsg, 'Menyimpan…');
    const nonce = randomSalt();
    const flags = {
      n: nonce,
      ts: Date.now(),
      by: state.me.uid,
      active: newFlags.active !== false,
      muted: newFlags.muted === true,
      deleted: newFlags.deleted === true
    };
    try {
      // 1) daftarkan nonce di mctrl/admin (kunci harus cocok dengan secret server)
      await FB.set('mctrl/admin', { k: state.adminKey, n: nonce, ts: Date.now() });
      // 2) tulis flag anggota dengan nonce yang sama
      await FB.set('mflags/' + uid, flags);
      say(adminMsg, okText, 'ok');
      setTimeout(() => { if (adminMsg.dataset.kind === 'ok') say(adminMsg, ''); }, 2500);
    } catch (e) {
      if (isPermErr(e)) {
        state.adminKey = ''; ls(LS_KEY, null);
        if (adminKeyInput) adminKeyInput.value = '';
        say(adminMsg, 'Kunci pengurus tidak valid atau ditolak server.', 'err');
      } else {
        say(adminMsg, 'Gagal: ' + ((e && e.message) || e), 'err');
      }
    }
  }

  async function setStatus(id, status) {
    if (!state.me) return;
    if (!guardKey()) return;
    const m = state.messages[id];
    if (!m) { say(statusEl, 'Pesan tidak ditemukan.', 'err'); return; }
    const nonce = randomSalt();
    const payload = {
      uid: m.uid, name: m.name || m.uid, text: m.text, ts: m.ts, ch: m.ch || 'rekrutmen',
      src: m.src || 'daftar', status: status || 'menunggu',
      byUid: state.me.uid, statusTs: Date.now(), n: nonce
    };
    if (m.data) payload.data = m.data;
    if (m.createdAt) payload.createdAt = m.createdAt;
    say(statusEl, 'Menyimpan status…');
    try {
      await FB.set('mctrl/admin', { k: state.adminKey, n: nonce, ts: Date.now() });
      await FB.set('chat/messages/' + id, payload);
      say(statusEl, status === 'diterima' ? 'Pendaftar ditandai DITERIMA.'
        : status === 'ditolak' ? 'Pendaftar ditandai DITOLAK.'
        : 'Status dikembalikan ke MENUNGGU.', 'ok');
      setTimeout(function () { if (statusEl.dataset.kind === 'ok') say(statusEl, ''); }, 2500);
    } catch (e) {
      if (isPermErr(e)) {
        state.adminKey = ''; ls(LS_KEY, null);
        if (adminKeyInput) adminKeyInput.value = '';
        say(statusEl, 'Kunci pengurus tidak valid atau ditolak server.', 'err');
      } else {
        say(statusEl, 'Gagal menyimpan status: ' + ((e && e.message) || e), 'err');
      }
    }
  }

  adminBtn.addEventListener('click', () => {
    if (!state.isAdmin) { say(statusEl, 'Panel ini hanya dapat diakses pengurus.', 'err'); return; }
    adminPanel.hidden = !adminPanel.hidden;
    if (!adminPanel.hidden) {
      if (adminKeyInput) adminKeyInput.value = state.adminKey || ls(LS_KEY) || '';
      renderAdmin();
    }
  });
  $('#dcAdminClose').addEventListener('click', () => { adminPanel.hidden = true; });
  $('#dcAdminKeySave').addEventListener('click', () => {
    state.adminKey = String(adminKeyInput.value || '').trim();
    if (!state.adminKey) return say(adminMsg, 'Kunci belum diisi.', 'err');
    ls(LS_KEY, state.adminKey);
    say(adminMsg, 'Kunci tersimpan di perangkat ini.', 'ok');
  });

  function renderAdmin() {
    const rows = Object.keys(state.members).map(uid => {
      const m = state.members[uid] || {};
      const f = state.mods[uid] || {};
      return { uid, name: m.name || uid, role: m.role === 'admin' ? 'admin' : 'member',
        muted: f.muted === true, blocked: f.active === false, deleted: f.deleted === true };
    }).filter(r => !r.deleted);
    rows.sort((a, b) => a.name.localeCompare(b.name));

    adminList.innerHTML = '';
    if (!rows.length) {
      const li = document.createElement('li'); li.className = 'dc-adm';
      li.textContent = 'Belum ada anggota terdaftar.';
      adminList.appendChild(li);
      return;
    }
    rows.forEach(r => {
      const li = document.createElement('li');
      li.className = 'dc-adm';
      const who = document.createElement('div');
      who.className = 'dc-adm-who';
      const av = document.createElement('span');
      av.className = 'dc-avatar';
      av.style.background = colorFor(r.uid);
      av.textContent = initials(r.name);
      const info = document.createElement('div');
      const b = document.createElement('b'); b.textContent = r.name;
      const sm = document.createElement('span'); sm.className = 'mono';
      sm.textContent = '@' + r.uid + (r.role === 'admin' ? ' · pengurus' : '') +
        (r.blocked ? ' · diblokir' : '') + (r.muted ? ' · mute' : '');
      info.appendChild(b); info.appendChild(sm);
      who.appendChild(av); who.appendChild(info);
      li.appendChild(who);

      const acts = document.createElement('div');
      acts.className = 'dc-adm-acts';
      const self = r.uid === state.me.uid;

      const mk = (label, cls, icon, onClick, disabled) => {
        const bt = document.createElement('button');
        bt.type = 'button';
        bt.className = 'btn btn--sm ' + cls;
        bt.innerHTML = '<svg class="ic"><use href="#i-' + icon + '"/></svg>' + label;
        bt.disabled = !!disabled;
        bt.addEventListener('click', onClick);
        return bt;
      };

      const curF = state.mods[r.uid] || {};
      const muteFlags = Object.assign({}, curF, { muted: !r.muted, active: curF.active !== false ? true : false, deleted: false });
      const blockFlags = Object.assign({}, curF, { active: r.blocked ? true : false, muted: curF.muted === true, deleted: false });
      const delFlags = { active: false, muted: true, deleted: true };

      acts.appendChild(mk(r.muted ? 'Buka batasan' : 'Batasi kirim',
        r.muted ? 'btn--on' : 'btn--warn', 'mic',
        () => modWrite(r.uid, muteFlags, r.muted ? 'Pembatasan kirim pesan dibuka.' : 'Anggota dibatasi mengirim pesan.'), self));
      acts.appendChild(mk(r.blocked ? 'Pulihkan akses' : 'Batasi akses',
        r.blocked ? 'btn--on' : 'btn--danger', 'lock',
        () => modWrite(r.uid, blockFlags, r.blocked ? 'Akses anggota dipulihkan.' : 'Akses anggota dibatasi.'), self));
      acts.appendChild(mk('Nonaktifkan akun', 'btn--danger', 'x', () => {
        if (!window.confirm('Nonaktifkan akun @' + r.uid + '? Anggota tidak akan bisa masuk lagi.')) return;
        modWrite(r.uid, delFlags, 'Akun dinonaktifkan.');
      }, self));

      li.appendChild(acts);
      adminList.appendChild(li);
    });
  }

  /* ---------- keluar ---------- */
  $('#dcLogout').addEventListener('click', () => {
    ls(LS_SESSION, null);
    closeShell();
    say(gateMsg, 'Kamu sudah keluar.', 'ok');
  });

  /* ---------- start ---------- */
  if (!FB) { say(gateMsg, 'Firebase tidak termuat.', 'err'); return; }
  FB.init();
  /* panaskan koneksi realtime sejak awal supaya login tidak menunggu handshake */
  try { FB.get('meta').then(function () {}, function () {}); } catch (e) {}
  state.adminKey = ls(LS_KEY) || '';

  const saved = ls(LS_SESSION);
  if (saved && UID_RE.test(saved)) {
    Promise.all([FB.get('members/' + saved), FB.get('mflags/' + saved)]).then(function (r) {
      const mem = r[0], flags = r[1];
      if (!mem) { ls(LS_SESSION, null); return; }
      if (flags && flags.deleted === true) { ls(LS_SESSION, null); return; }
      state.me = { uid: saved, name: mem.name || saved, role: mem.role || 'member' };
      state.mod = flags || null;
      openShell();
    }).catch(() => {});
  }
})();
