// Persistent storage via localStorage for Lucky Sanchez Mobile
window.LS = window.LS || {};

(function () {
  const KEY = 'lucky_sanchez_mobile_v1';

  function defaultState() {
    return {
      lang: 'en',
      sound: true,
      showDpad: false, // Swipe-only by default; toggle D-Pad ON anytime
      unlocked: { 0: true }, // Sequential progression from Level 0
      completed: {},
      bestTimes: {},
    };
  }

  let cache = null;

  function load() {
    if (cache) return cache;
    const fallback = defaultState();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) {
        const navLang = (navigator.language || '').toLowerCase();
        if (navLang.startsWith('de')) fallback.lang = 'de';
        cache = fallback;
        return cache;
      }
      const parsed = JSON.parse(raw);
      cache = {
        ...fallback,
        ...parsed,
        unlocked: { 0: true, ...(parsed.unlocked || {}) },
        completed: { ...(parsed.completed || {}) },
        bestTimes: { ...(parsed.bestTimes || {}) },
      };
    } catch (_) {
      cache = fallback;
    }
    return cache;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(load()));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function markCompleted(levelId, seconds) {
    const s = load();
    s.completed[levelId] = true;
    if (levelId < 51) {
      s.unlocked[levelId + 1] = true;
    }
    if (s.bestTimes[levelId] == null || seconds < s.bestTimes[levelId]) {
      s.bestTimes[levelId] = seconds;
    }
    save();
  }

  function unlockAll() {
    const s = load();
    for (let i = 0; i <= 51; i++) s.unlocked[i] = true;
    save();
  }

  function resetProgress() {
    const s = load();
    s.unlocked = { 0: true };
    s.completed = {};
    s.bestTimes = {};
    save();
  }

  window.LS.storage = {
    get: load,
    set(patch) {
      Object.assign(load(), patch);
      save();
    },
    markCompleted,
    unlockAll,
    resetProgress,
  };
})();
