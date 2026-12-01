/* ============================================================
   HAVOC SQUAD — Firebase layer (server)
   Project : jasaja-72470  |  Realtime Database (asia-southeast1)
   Path    : /sopar
   ============================================================ */
window.HVCFB = (function () {
  'use strict';

  const firebaseConfig = {
    apiKey: "AIzaSyC14Jj2CP10FyNYWVkEAGboKJzMcsq4Lbs",
    authDomain: "jasaja-72470.firebaseapp.com",
    databaseURL: "https://jasaja-72470-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "jasaja-72470",
    storageBucket: "jasaja-72470.firebasestorage.app",
    messagingSenderId: "1041724164054",
    appId: "1:1041724164054:web:6a7387980cec441c128677",
    measurementId: "G-9YEPZHSVBF"
  };

  const ROOT = 'sopar';
  let ready = false, db = null, error = null;

  function init() {
    if (ready || error) return ready;
    try {
      if (!window.firebase) throw new Error('SDK Firebase belum termuat');
      if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
      db = firebase.database();
      ready = true;
    } catch (e) {
      error = e;
      console.warn('[Firebase] gagal init:', e.message);
    }
    return ready;
  }

  function ref(path) {
    if (!init()) return null;
    return db.ref(ROOT + (path ? '/' + path : ''));
  }

  /* Ambil snapshot sekali. resolve(null) kalau offline/gagal. */
  function get(path) {
    const r = ref(path);
    if (!r) return Promise.resolve(null);
    return r.once('value')
      .then(s => s.val())
      .catch(err => { console.warn('[Firebase] get ' + path, err.message); return null; });
  }

  /* Stream realtime: callback(nilai) tiap perubahan. */
  function watch(path, callback) {
    const r = ref(path);
    if (!r) return function () {};
    const handler = s => callback(s.val());
    r.on('value', handler, err => console.warn('[Firebase] watch ' + path, err.message));
    return function () { r.off('value', handler); };
  }

  /* Kirim data baru (push) — dipakai form pendaftaran. */
  function push(path, data) {
    const r = ref(path);
    if (!r) return Promise.reject(new Error('Firebase tidak aktif'));
    return r.push(Object.assign({ createdAt: Date.now(), ua: navigator.userAgent.slice(0, 120) }, data));
  }

  return {
    config: firebaseConfig,
    root: ROOT,
    init: init,
    get: get,
    watch: watch,
    push: push,
    get status() { return error ? 'error' : (ready ? 'online' : 'idle'); },
    get lastError() { return error ? error.message : null; }
  };
})();
