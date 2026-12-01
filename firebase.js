/* ============================================================
   HAVOC SQUAD — Firebase layer (server)
   Project : sopar-3c373  |  Realtime Database (asia-southeast1)
   Path    : /sopar
   ============================================================ */
window.HVCFB = (function () {
  'use strict';

  const firebaseConfig = {
    apiKey: "AIzaSyD7TQF_v-g0tDIwHZ6rYM-ponMsw56DZEg",
    authDomain: "sopar-3c373.firebaseapp.com",
    databaseURL: "https://sopar-3c373-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "sopar-3c373",
    storageBucket: "sopar-3c373.firebasestorage.app",
    messagingSenderId: "51006206047",
    appId: "1:51006206047:web:79280c8f568ddd672aabea",
    measurementId: "G-9J76BJR0WW"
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

  /* Seperti get(), tapi error jaringan/permission dilempar (bukan jadi null). */
  function getStrict(path) {
    const r = ref(path);
    if (!r) return Promise.reject(new Error('Firebase tidak aktif'));
    return r.once('value').then(s => s.val());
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

  /* Tulis/timpa nilai di path tertentu. */
  function setPath(path, data) {
    const r = ref(path);
    if (!r) return Promise.reject(new Error('Firebase tidak aktif'));
    return r.set(data);
  }

  /* Update sebagian (merge) di path tertentu. */
  function update(path, data) {
    const r = ref(path);
    if (!r) return Promise.reject(new Error('Firebase tidak aktif'));
    return r.update(data);
  }

  /* Hapus node di path tertentu. */
  function remove(path) {
    const r = ref(path);
    if (!r) return Promise.reject(new Error('Firebase tidak aktif'));
    return r.remove();
  }

  return {
    config: firebaseConfig,
    root: ROOT,
    init: init,
    get: get,
    getStrict: getStrict,
    watch: watch,
    push: push,
    set: setPath,
    update: update,
    remove: remove,
    get status() { return error ? 'error' : (ready ? 'online' : 'idle'); },
    get lastError() { return error ? error.message : null; }
  };
})();
