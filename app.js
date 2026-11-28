/* ================= Soparlys ================= */
(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);

  const TRACKS = [
    { t: "Liquid Session",   a: "Aria Kanso",      d: 214, c: ["#8b5cff", "#22d3ee"] },
    { t: "Glass Horizon",    a: "Nara Vela",       d: 198, c: ["#4f7cff", "#5ef2e0"] },
    { t: "Neon Drizzle",     a: "Soparlys",        d: 231, c: ["#ff5cae", "#8b5cff"] },
    { t: "Midnight Drive",   a: "Kaiso",           d: 245, c: ["#ff5cae", "#ffb86b"] },
    { t: "Blurred Lights",   a: "Aria Kanso",      d: 187, c: ["#22d3ee", "#4f7cff"] },
    { t: "Slow Mercury",     a: "Velvet Pent",     d: 262, c: ["#5ef2e0", "#4f7cff"] },
    { t: "Focus Flow",       a: "Soparlys",        d: 306, c: ["#5ef2e0", "#4f7cff"] },
    { t: "Prism Rain",       a: "Halo Nineteen",   d: 223, c: ["#8b5cff", "#ff5cae"] },
    { t: "Soft Static",      a: "Nara Vela",       d: 176, c: ["#4f7cff", "#8b5cff"] },
    { t: "Sunset Rewind",    a: "Kaiso",           d: 208, c: ["#ffb86b", "#ff5cae"] },
    { t: "Paper Tides",      a: "Velvet Pent",     d: 254, c: ["#5ef2e0", "#ffb86b"] },
    { t: "Afterglow",        a: "Halo Nineteen",   d: 229, c: ["#b794ff", "#5ef2e0"] },
  ];

  const state = {
    i: -1,
    playing: false,
    cur: 0,
    vol: 0.8,
    muted: false,
    shuffle: false,
    repeat: 0,                 // 0 off · 1 all · 2 one
    liked: new Set(),
  };

  let tick = null;
  let last = 0;

  /* ---------- util ---------- */
  const fmt = (s) => {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  const letterOf = (str) => (str.match(/[A-Za-z0-9]/) || ["♪"])[0].toUpperCase();

  /* ---------- kartu ---------- */
  function makeCard(track, idx) {
    const card = document.createElement("button");
    card.className = "card";
    card.type = "button";
    card.dataset.idx = idx;
    card.setAttribute("aria-label", `Putar ${track.t} — ${track.a}`);

    const cover = document.createElement("div");
    cover.className = "cover";
    cover.style.setProperty("--a", track.c[0]);
    cover.style.setProperty("--b", track.c[1]);
    const mark = document.createElement("span");
    mark.textContent = letterOf(track.t);
    cover.appendChild(mark);

    const title = document.createElement("p");
    title.className = "card-title";
    title.textContent = track.t;

    const sub = document.createElement("p");
    sub.className = "card-sub";
    sub.textContent = `${track.a} · ${fmt(track.d)}`;

    const play = document.createElement("span");
    play.className = "card-play";
    play.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';

    card.append(cover, title, sub, play);
    card.addEventListener("click", () => {
      if (state.i === idx) togglePlay();
      else load(idx, true);
    });
    return card;
  }

  function renderGrids(list) {
    const trending = $("#gridTrending");
    const albums = $("#gridAlbums");
    trending.innerHTML = "";
    albums.innerHTML = "";
    $("#empty").hidden = list.length > 0;

    list.forEach(({ track, idx }) => {
      const c1 = makeCard(track, idx);
      const c2 = makeCard(track, idx);
      trending.appendChild(c1);
      albums.appendChild(c2);
    });
    syncCards();
  }

  const ALL = TRACKS.map((track, idx) => ({ track, idx }));

  /* ---------- pencarian ---------- */
  function filter(q) {
    q = q.trim().toLowerCase();
    if (!q) return ALL;
    return ALL.filter(
      ({ track }) =>
        track.t.toLowerCase().includes(q) || track.a.toLowerCase().includes(q)
    );
  }

  /* ---------- pemutaran ---------- */
  function load(idx, autoplay) {
    state.i = idx;
    state.cur = 0;
    const t = TRACKS[idx];

    $("#npTitle").textContent = t.t;
    $("#npArtist").textContent = t.a;
    $("#npLetter").textContent = letterOf(t.t);
    const np = $("#npCover");
    np.style.background = `linear-gradient(140deg,${t.c[0]},${t.c[1]})`;
    $("#tDur").textContent = fmt(t.d);

    const like = $("#likeBtn");
    like.classList.toggle("is-on", state.liked.has(idx));
    like.setAttribute("aria-pressed", String(state.liked.has(idx)));

    stopTick();
    if (autoplay) {
      state.playing = true;
      startTick();
    } else {
      state.playing = false;
    }
    syncAll();
  }

  function togglePlay() {
    if (state.i === -1) return load(0, true);
    if (state.playing) {
      state.playing = false;
      stopTick();
    } else {
      state.playing = true;
      startTick();
    }
    syncAll();
  }

  function nextIdx(dir) {
    if (state.shuffle && TRACKS.length > 1) {
      let n;
      do { n = Math.floor(Math.random() * TRACKS.length); } while (n === state.i);
      return n;
    }
    return (state.i + dir + TRACKS.length) % TRACKS.length;
  }

  function next(auto) {
    if (state.i === -1) return load(0, true);
    if (auto && state.repeat === 2) { state.cur = 0; startTick(); syncAll(); return; }
    load(nextIdx(1), true);
  }

  function prev() {
    if (state.i === -1) return;
    if (state.cur > 3) { state.cur = 0; syncProgress(); return; }
    load(nextIdx(-1), true);
  }

  /* ---------- timer ---------- */
  function startTick() {
    stopTick();
    last = performance.now();
    tick = setInterval(() => {
      const now = performance.now();
      state.cur += (now - last) / 1000;
      last = now;
      if (state.cur >= TRACKS[state.i].d) {
        if (state.repeat === 2) { state.cur = 0; }
        else if (state.repeat === 0 && state.i === TRACKS.length - 1 && !state.shuffle) {
          state.cur = TRACKS[state.i].d;
          state.playing = false;
          stopTick();
          syncAll();
          return;
        } else {
          next(true);
          return;
        }
      }
      syncProgress();
    }, 200);
  }
  function stopTick() {
    if (tick) clearInterval(tick);
    tick = null;
  }

  /* ---------- sinkron UI ---------- */
  function syncProgress() {
    const t = TRACKS[state.i];
    if (!t) return;
    const pct = Math.min(100, (state.cur / t.d) * 100);
    $("#tCur").textContent = fmt(state.cur);
    const seek = $("#seek");
    seek.value = String(Math.round(pct * 10));
    seek.style.backgroundSize = pct + "% 100%";
  }

  function syncAll() {
    const icon = $("#playIcon");
    icon.innerHTML = state.playing
      ? '<rect x="7" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2"/>'
      : '<path d="M8.5 5.2v13.6L19 12z"/>';

    $("#playBtn").setAttribute("aria-label", state.playing ? "Jeda" : "Putar");
    $("#shuffleBtn").classList.toggle("is-on", state.shuffle);
    $("#shuffleBtn").setAttribute("aria-pressed", String(state.shuffle));

    const rep = $("#repeatBtn");
    rep.classList.toggle("is-on", state.repeat > 0);
    rep.setAttribute("aria-pressed", String(state.repeat > 0));
    rep.setAttribute("aria-label", ["Ulangi mati", "Ulangi semua", "Ulangi satu"][state.repeat]);

    const mute = $("#muteBtn");
    mute.classList.toggle("is-on", state.muted || state.vol === 0);

    syncCards();
    syncProgress();
  }

  function syncCards() {
    document.querySelectorAll(".card").forEach((c) => {
      const idx = Number(c.dataset.idx);
      c.classList.toggle("is-playing", idx === state.i);
    });
  }

  /* ---------- event ---------- */
  function bind() {
    $("#playBtn").addEventListener("click", togglePlay);
    $("#nextBtn").addEventListener("click", () => next(false));
    $("#prevBtn").addEventListener("click", prev);

    $("#hero-play").addEventListener("click", () => load(0, true));

    $("#hero-follow").addEventListener("click", (e) => {
      const b = e.currentTarget;
      const on = b.classList.toggle("is-on");
      b.textContent = on ? "Diikuti" : "Ikuti";
    });

    $("#shuffleBtn").addEventListener("click", () => {
      state.shuffle = !state.shuffle;
      syncAll();
    });

    $("#repeatBtn").addEventListener("click", () => {
      state.repeat = (state.repeat + 1) % 3;
      syncAll();
    });

    $("#likeBtn").addEventListener("click", () => {
      if (state.i === -1) return;
      if (state.liked.has(state.i)) state.liked.delete(state.i);
      else state.liked.add(state.i);
      syncAll();
    });

    const seek = $("#seek");
    seek.addEventListener("input", () => {
      if (state.i === -1) return;
      state.cur = (Number(seek.value) / 1000) * TRACKS[state.i].d;
      syncProgress();
    });

    const vol = $("#vol");
    vol.addEventListener("input", () => {
      state.vol = Number(vol.value) / 100;
      state.muted = state.vol === 0;
      syncAll();
    });

    $("#muteBtn").addEventListener("click", () => {
      state.muted = !state.muted;
      vol.value = state.muted ? "0" : String(Math.round(state.vol * 100 || 80));
      syncAll();
    });

    const search = $("#search");
    search.addEventListener("input", () => renderGrids(filter(search.value)));

    document.querySelectorAll(".nav-item").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll(".nav-item").forEach((x) => x.classList.remove("is-active"));
        b.classList.add("is-active");
        const view = b.dataset.view;
        const content = $("#content");
        if (view === "search") { search.focus(); content.scrollTo({ top: 0, behavior: "smooth" }); }
        else if (view === "library") {
          document.querySelector(".block:nth-of-type(3)")?.scrollIntoView({ behavior: "smooth" });
        } else content.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    document.querySelectorAll(".pl-item").forEach((b) => {
      b.addEventListener("click", () => load(Number(b.dataset.i), true));
    });

    document.addEventListener("keydown", (e) => {
      if (e.target.matches("input, textarea")) return;
      if (e.code === "Space") { e.preventDefault(); togglePlay(); }
      if (e.code === "ArrowRight") next(false);
      if (e.code === "ArrowLeft") prev();
    });
  }

  /* ---------- boot ---------- */
  renderGrids(ALL);
  load(0, false);
  bind();
})();
