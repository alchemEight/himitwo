/* 麻雀のBGM。場面に合わせて曲を切り替え、読み込んだデータは再生用にのみ使う。 */
(function () {
  "use strict";
  const KEY = [0x6d,0x19,0xa7,0x43,0xd2,0x8e,0x31,0xf4,0x27,0xb5,0x5a,0xc0,0x0b,0x96,0x7c,0xe1];
  const STORAGE = "himitu-mahjong-bgm-v1";
  const MASTER = 0.35;
  const TRACKS = {
    normal: { url: "bgm/mahjong/a7c3.bin", title: "山道を行く", start: 0, end: 96.5, overlap: 2.5 },
    final:  { url: "bgm/mahjong/b8d4.bin", title: "葉二〜源博雅に捧ぐ", start: 2.4, end: 96.5, overlap: 3 },
    title:  { url: "bgm/mahjong/c9e5.bin", title: "里", start: 0, end: 73.5, overlap: 3 }
  };
  const raw = new Map();
  const decoded = new Map();
  const decoding = new Map();
  const retryAt = new Map();
  let enabled = true;
  try { enabled = localStorage.getItem(STORAGE) !== "off"; } catch (e) {}

  let deps = null;
  let gestured = false;
  let hidden = document.hidden;
  let graphCtx = null, master = null, duck = null;
  let ducked = false;
  let active = null;
  let saved = null;
  let prefetched = false;
  const retiring = new Set();

  function ramp(param, c, value, duration) {
    const now = c.currentTime;
    const v = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(v, now);
    param.linearRampToValueAtTime(value, now + Math.max(0.001, duration));
  }

  function fetchTrack(id) {
    if (raw.has(id)) return raw.get(id);
    const p = fetch(TRACKS[id].url).then(r => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.arrayBuffer();
    }).then(ab => {
      const bytes = new Uint8Array(ab);
      for (let i = 0; i < bytes.length; i++) bytes[i] ^= KEY[i % KEY.length];
      return ab;
    }).catch(e => {
      raw.delete(id);
      retryAt.set(id, Date.now() + 5000);
      throw e;
    });
    raw.set(id, p);
    return p;
  }

  function decode(c, ab) {
    return new Promise((resolve, reject) => {
      try {
        const p = c.decodeAudioData(ab.slice(0), resolve, reject);
        if (p && p.then) p.then(resolve, reject);
      } catch (e) { reject(e); }
    });
  }

  function loadBuffer(id, c) {
    const have = decoded.get(id);
    if (have && have.c === c) return Promise.resolve(have.buf);
    const pending = decoding.get(id);
    if (pending && pending.c === c) return pending.p;
    const entry = { c: c, p: null };
    entry.p = fetchTrack(id).then(ab => decode(c, ab)).then(buf => {
      if (decoding.get(id) === entry) decoding.delete(id);
      if (deps && deps.context() === c) decoded.set(id, { c: c, buf: buf });
      releaseUnused();
      return buf;
    }).catch(e => {
      if (decoding.get(id) === entry) decoding.delete(id);
      retryAt.set(id, Date.now() + 5000);
      throw e;
    });
    decoding.set(id, entry);
    return entry.p;
  }

  function releaseUnused() {
    if (!deps) return;
    const wanted = deps.scene();
    for (const id of Array.from(decoded.keys())) {
      let used = id === wanted || (active && active.id === id) || (saved && saved.id === id);
      if (!used) for (const p of retiring) if (p.id === id) used = true;
      if (!used) decoded.delete(id);
    }
  }

  function ensureGraph(c) {
    if (graphCtx === c && master) return;
    graphCtx = c;
    master = c.createGain();
    master.gain.value = MASTER;
    master.connect(c.destination);
    duck = c.createGain();
    ducked = !!(deps && deps.speaking());
    duck.gain.value = ducked ? 0.35 : 1;
    duck.connect(master);
  }

  function bounds(id, buf) {
    const t = TRACKS[id];
    const end = Math.min(t.end, buf.duration);
    const start = Math.min(t.start, Math.max(0, end - 1));
    const overlap = Math.min(t.overlap, (end - start) / 4);
    return { start, end, overlap, length: end - start - overlap };
  }

  function disposePart(part) {
    try { part.src.onended = null; part.src.stop(); } catch (e) {}
    try { part.src.disconnect(); } catch (e) {}
    try { part.gain.disconnect(); } catch (e) {}
  }

  function stopPlayer(p, duration) {
    if (!p) return;
    const c = p.c;
    const finish = () => {
      p.dead = true;
      p.parts.forEach(disposePart);
      p.parts = [];
      try { p.out.disconnect(); } catch (e) {}
      retiring.delete(p);
      releaseUnused();
    };
    if (!duration || c.state !== "running") { finish(); return; }
    try {
      ramp(p.out.gain, c, 0, duration);
      retiring.add(p);
      window.setTimeout(finish, duration * 1000 + 50);
    } catch (e) { finish(); }
  }

  function position(p) {
    if (!p) return 0;
    const elapsed = Math.max(0, p.c.currentTime - p.origin);
    return (p.offset + elapsed) % p.b.length;
  }

  function startPart(p, cycleAt, partStart, initial) {
    const c = p.c, b = p.b;
    const src = c.createBufferSource();
    const gain = c.createGain();
    src.buffer = p.buf;
    src.connect(gain);
    gain.connect(p.out);
    const elapsed = Math.max(0, partStart - cycleAt);
    const fadeAt = cycleAt + b.length;
    const stopAt = cycleAt + b.length + b.overlap;

    if (elapsed <= 0 && !initial) {
      gain.gain.setValueAtTime(0, partStart);
      gain.gain.linearRampToValueAtTime(1, partStart + b.overlap);
    } else {
      gain.gain.setValueAtTime(1, partStart);
    }
    gain.gain.setValueAtTime(1, fadeAt);
    gain.gain.linearRampToValueAtTime(0, stopAt);
    src.start(partStart, b.start + elapsed, Math.max(0.01, stopAt - partStart));
    const part = { src, gain, stopAt };
    p.parts.push(part);
    src.onended = () => {
      try { src.disconnect(); gain.disconnect(); } catch (e) {}
      const i = p.parts.indexOf(part);
      if (i >= 0) p.parts.splice(i, 1);
    };
  }

  function startPlayer(id, c, buf, offset) {
    ensureGraph(c);
    const out = c.createGain();
    out.connect(duck);
    const now = c.currentTime;
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(1, now + 1);
    const b = bounds(id, buf);
    offset = offset > 0 ? offset % b.length : 0;
    const p = { id, c, buf, out, origin: now, offset, b, parts: [], dead: false };
    const cycleAt = now - offset;
    p.nextCycle = cycleAt + b.length;
    startPart(p, cycleAt, now, true);
    return p;
  }

  function schedule(p) {
    if (!p || p.dead || p.c.state !== "running") return;
    const now = p.c.currentTime;
    // 次のループの開始を、音声クロックに合わせて少し前から予約する
    let guard = 0;
    while (p.nextCycle <= now + 1.5 && guard++ < 4) {
      if (p.nextCycle < now - 0.2) {
        // タイマーが大きく遅れた場合は現在位置から再開する
        const pos = position(p);
        if (active === p) {
          active = null;
          stopPlayer(p, 0);
          saved = { id: p.id, offset: pos };
          sync();
        }
        return;
      }
      const at = Math.max(now, p.nextCycle);
      startPart(p, p.nextCycle, at, false);
      p.nextCycle += p.b.length;
    }
  }

  function pause() {
    if (active) {
      saved = { id: active.id, offset: position(active) };
      const p = active;
      active = null;
      stopPlayer(p, 0);
    }
    Array.from(retiring).forEach(p => {
      p.dead = true;
      p.parts.forEach(disposePart);
      p.parts = [];
      try { p.out.disconnect(); } catch (e) {}
      retiring.delete(p);
    });
  }

  function updateDuck() {
    if (!deps || !duck || !graphCtx) return;
    const want = !!deps.speaking();
    if (want === ducked) return;
    ducked = want;
    try { ramp(duck.gain, graphCtx, want ? 0.35 : 1, want ? 0.12 : 0.35); } catch (e) {}
  }

  function prefetchNormal() {
    if (prefetched || !enabled || hidden) return;
    prefetched = true;
    fetchTrack("normal").catch(() => { prefetched = false; });
  }

  let syncing = false;
  function sync() {
    if (!deps || syncing) return;
    syncing = true;
    try {
      if (!gestured || hidden || !enabled) return;
      const id = deps.scene();
      const c = deps.context();
      if (!c || c.state === "closed") return;

      if (active && active.c !== c) pause();
      if (active && active.id === id) { schedule(active); return; }

      if (c.state !== "running") {
        // 場面が変わったら、古い場面の曲は止める
        if (active && active.id !== id) {
          const old = active; active = null; saved = null; stopPlayer(old, 0);
        }
        return;
      }

      const have = decoded.get(id);
      if (!have || have.c !== c) {
        // 必要な曲だけを読み込む。読み込み中に前の曲を止めると自然に切り替わる
        if (active && active.id !== id) {
          const old = active; active = null; saved = null; stopPlayer(old, 1);
        }
        const pending = decoding.get(id);
        if (pending && pending.c === c) return;
        if ((retryAt.get(id) || 0) > Date.now()) return;
        loadBuffer(id, c).then(() => {
          sync();
        }).catch(() => {});
        return;
      }

      if (active) {
        const old = active; active = null; stopPlayer(old, 1);
      }
      const offset = saved && saved.id === id ? saved.offset : 0;
      saved = null;
      active = startPlayer(id, c, have.buf, offset);
      schedule(active);
      if (id === "title") prefetchNormal();
      releaseUnused();
    } catch (e) {
      // BGMが再生できなくても対局は続ける
    } finally {
      syncing = false;
    }
  }

  function setEnabled(on) {
    enabled = !!on;
    try { localStorage.setItem(STORAGE, enabled ? "on" : "off"); } catch (e) {}
    if (!enabled) {
      if (active) {
        saved = { id: active.id, offset: position(active) };
        const p = active; active = null;
        stopPlayer(p, 0.25);
      }
    } else {
      gestured = true;
      if (deps) deps.unlock();
      sync();
    }
  }

  document.addEventListener("visibilitychange", () => {
    hidden = document.hidden;
    if (hidden) pause();
    else {
      if (deps && gestured && enabled) {
        const c = deps.context();
        if (c && c.state !== "running" && c.state !== "closed") {
          try {
            const p = c.resume();
            if (p && p.then) p.then(sync).catch(() => {});
          } catch (e) {}
        }
        sync();
      }
    }
  });
  window.addEventListener("pagehide", () => { hidden = true; pause(); });
  window.addEventListener("pageshow", e => {
    if (e.persisted) {
      hidden = document.hidden;
      sync();
    } else {
      hidden = document.hidden;
    }
  });

  window.MahjongBGM = {
    isOn: () => enabled,
    setEnabled,
    init(d) {
      deps = d;
      window.setInterval(() => {
        updateDuck();
        sync();
      }, 100);
    },
    sync,
    updateDuck,
    onGesture(c) {
      if (!deps) return;
      gestured = true;
      hidden = document.hidden;
      if (c && graphCtx && graphCtx !== c && active) pause();
      sync();
    },
    beforeContextChange() {
      pause();
      decoded.clear();
      graphCtx = null; master = null; duck = null;
    },
    _debug: () => ({
      enabled, gestured, hidden,
      track: active ? active.id : null,
      title: active ? TRACKS[active.id].title : null,
      position: active ? +position(active).toFixed(2) : null,
      state: active ? active.c.state : "none",
      master: master ? master.gain.value : null,
      duck: duck ? +duck.gain.value.toFixed(3) : null,
      parts: active ? active.parts.length : 0,
      retiring: retiring.size,
      fetched: Array.from(raw.keys()),
      decoded: Array.from(decoded.keys())
    }),
    _seek(offset) {
      if (!active) return;
      const p = active;
      active = null;
      stopPlayer(p, 0);
      decoded.set(p.id, { c: p.c, buf: p.buf });
      active = startPlayer(p.id, p.c, p.buf, offset);
      schedule(active);
    }
  };
})();
