// UI router, bilingual updates, input handling (keyboard + swipe + D-pad), and ending cutscene
(function () {
  const LS = window.LS;
  const t = (path) => LS.t(LS.storage.get().lang, path);

  const screens = {
    menu: document.getElementById('screen-menu'),
    levels: document.getElementById('screen-levels'),
    instructions: document.getElementById('screen-instructions'),
    credits: document.getElementById('screen-credits'),
    game: document.getElementById('screen-game'),
    ending: document.getElementById('screen-ending'),
  };

  let activeScreen = 'menu';
  let endingRaf = null;
  let endingTimer = 0;
  let endingScrollY = 260;
  let endingFriends = [];
  let endingDone = false;

  const gameCanvas = document.getElementById('game-canvas');
  const engine = new LS.GameEngine(gameCanvas, {
    onLevelComplete(levelId) {
      if (levelId === 50) {
        showScreen('ending');
      } else if (levelId === 51) {
        showScreen('levels');
      } else {
        engine.loadLevel(levelId + 1);
      }
    },
  });

  // Periodically sync drunk badge and Undo button state during gameplay
  setInterval(() => {
    const badge = document.getElementById('drunk-badge');
    const undoBtn = document.getElementById('btn-hud-undo');
    if (activeScreen === 'game' && engine.state) {
      if (engine.state.drunk) {
        badge.textContent = t('hud.drunkActive');
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
      undoBtn.disabled = !engine.state.canUndo || engine.state.won;
    } else {
      badge.classList.add('hidden');
    }
  }, 120);

  function syncDpadVisibility() {
    const show = activeScreen === 'game' && LS.storage.get().showDpad;
    document.getElementById('touch-dpad').classList.toggle('hidden', !show);
    document.getElementById('app').classList.toggle('dpad-side-active', show);
  }

  function showScreen(name) {
    if (activeScreen === 'game' && name !== 'game') {
      engine.stop();
    }
    if (activeScreen === 'ending' && name !== 'ending') {
      stopEnding();
    }
    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle('active', key === name);
    });
    activeScreen = name;
    applyTranslations();

    if (name === 'levels') {
      renderLevelGrid();
    } else if (name === 'credits') {
      const sc = document.getElementById('credits-scroll');
      sc.style.animation = 'none';
      void sc.offsetHeight;
      sc.style.animation = '';
    } else if (name === 'ending') {
      startEnding();
    } else if (name === 'game') {
      engine.start();
    }
    syncDpadVisibility();
  }

  function applyTranslations() {
    const save = LS.storage.get();
    document.documentElement.lang = save.lang;

    // Language toggle pills
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.textContent = t('langToggle');
    });

    // Menu
    document.getElementById('btn-play').textContent = t('menu.playNow');
    document.getElementById('btn-level-select').textContent = t('menu.levelSelect');
    document.getElementById('btn-instructions').textContent = t('menu.instructions');
    document.getElementById('btn-credits').textContent = t('menu.credits');
    document.getElementById('btn-music').textContent = t('menu.music');
    document.getElementById('music-modal-title').textContent = t('menu.musicAlertTitle');
    document.getElementById('music-modal-body').textContent = t('menu.musicAlertBody');
    document.getElementById('btn-music-close').textContent = t('menu.close');
    document.getElementById('btn-sound').textContent = save.sound ? t('menu.soundOn') : t('menu.soundOff');
    document.getElementById('btn-dpad-toggle').textContent = save.showDpad ? t('menu.dpadOn') : t('menu.dpadOff');
    document.getElementById('btn-install').textContent = t('menu.install');
    document.getElementById('rotate-title').textContent = t('menu.rotateTitle');
    document.getElementById('rotate-body').textContent = t('menu.rotateBody');
    document.getElementById('btn-game-sound').textContent = save.sound ? '🔊' : '🔇';
    syncDpadVisibility();

    // Level select
    document.getElementById('levels-title').textContent = t('levels.title');
    document.getElementById('levels-bubble').textContent = t('levels.bubble');
    document.getElementById('btn-level-50').textContent = t('levels.vivaAmerika');
    document.getElementById('btn-level-51').textContent = t('levels.bonusUsa');
    document.getElementById('btn-levels-back').textContent = t('levels.back');
    document.getElementById('btn-unlock-all').textContent = t('levels.unlockAll');
    document.getElementById('btn-reset-progress').textContent = t('levels.resetProgress');

    // Instructions
    document.getElementById('instr-title').textContent = t('instructions.title');
    document.getElementById('btn-instr-back').textContent = t('instructions.back');
    document.getElementById('instr-goal').textContent = t('instructions.goal');
    document.getElementById('instr-drunk').textContent = t('instructions.drunkNote');
    document.getElementById('instr-invisible').textContent = t('instructions.invisibleNote');
    document.getElementById('instr-shortcuts').textContent = t('instructions.shortcuts');
    const itemsEl = document.getElementById('instr-items');
    itemsEl.innerHTML = '';
    for (const item of t('instructions.items')) {
      const card = document.createElement('div');
      card.className = 'instr-item';
      const img = document.createElement('img');
      img.src = item.img;
      img.alt = item.label;
      const text = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = item.label;
      const span = document.createElement('span');
      span.textContent = item.desc;
      text.appendChild(strong);
      text.appendChild(span);
      card.appendChild(img);
      card.appendChild(text);
      itemsEl.appendChild(card);
    }

    // Credits
    document.getElementById('credits-title').textContent = t('credits.title');
    document.getElementById('btn-credits-back').textContent = t('credits.back');
    const crEl = document.getElementById('credits-scroll');
    crEl.innerHTML = t('credits.lines')
      .map((line) => (line ? `<div>${line}</div>` : '<div style="height:18px"></div>'))
      .join('');

    // Game HUD buttons & hint
    document.getElementById('btn-hud-undo').textContent = t('hud.undo');
    document.getElementById('btn-hud-retry').textContent = t('hud.retry');
    document.getElementById('btn-hud-exit').textContent = t('hud.exit');
    document.getElementById('controls-hint').textContent = t('hud.controlsHint');

    // Ending
    document.getElementById('btn-ending-skip').textContent = endingDone ? t('ending.back') : t('ending.skip');
    document.getElementById('btn-ending-bonus').textContent = t('ending.replayBonus');

    if (activeScreen === 'game' && engine.state) {
      engine.render();
    }
    if (activeScreen === 'levels') {
      renderLevelGrid();
    }
  }

  function renderLevelGrid() {
    const grid = document.getElementById('levels-grid');
    const save = LS.storage.get();
    grid.innerHTML = '';

    for (let i = 0; i < 50; i++) {
      const unlocked = Boolean(save.unlocked[i]);
      const completed = Boolean(save.completed[i]);
      const best = save.bestTimes[i];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-tile' + (completed ? ' completed' : '');
      btn.disabled = !unlocked;
      btn.dataset.level = String(i);

      const label = document.createElement('span');
      label.textContent = String(i);
      btn.appendChild(label);

      if (completed) {
        const dot = document.createElement('span');
        dot.className = 'done-dot';
        dot.textContent = '✓';
        btn.appendChild(dot);
      }
      if (best != null) {
        const bt = document.createElement('span');
        bt.className = 'best-time';
        bt.textContent = `${best}s`;
        btn.appendChild(bt);
      }
      if (!unlocked) {
        const lock = document.createElement('img');
        lock.className = 'lock-icon';
        lock.src = 'assets/images/lock.png';
        lock.alt = 'Locked';
        btn.appendChild(lock);
      } else {
        btn.addEventListener('click', () => startLevel(i));
      }
      grid.appendChild(btn);
    }

    const b50 = document.getElementById('btn-level-50');
    b50.disabled = !save.unlocked[50];
    const b51 = document.getElementById('btn-level-51');
    const showBonus = Boolean(save.unlocked[51]);
    b51.classList.toggle('hidden', !showBonus);
    b51.disabled = !showBonus;
  }

  function startLevel(id) {
    engine.loadLevel(id);
    showScreen('game');
  }

  // Toggle language / sound / dpad
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cur = LS.storage.get().lang;
      LS.storage.set({ lang: cur === 'de' ? 'en' : 'de' });
      applyTranslations();
    });
  });

  function toggleSound() {
    LS.storage.set({ sound: !LS.storage.get().sound });
    applyTranslations();
  }
  function toggleDpad() {
    LS.storage.set({ showDpad: !LS.storage.get().showDpad });
    applyTranslations();
  }

  document.getElementById('btn-sound').addEventListener('click', toggleSound);
  document.getElementById('btn-game-sound').addEventListener('click', toggleSound);
  document.getElementById('btn-dpad-toggle').addEventListener('click', toggleDpad);
  document.getElementById('btn-game-dpad').addEventListener('click', toggleDpad);

  // Menu navigation
  document.getElementById('btn-play').addEventListener('click', () => {
    const save = LS.storage.get();
    // Resume first uncompleted unlocked level, or level 0
    let target = 0;
    for (let i = 0; i <= 50; i++) {
      if (save.unlocked[i] && !save.completed[i]) {
        target = i;
        break;
      }
    }
    startLevel(target);
  });
  document.getElementById('btn-level-select').addEventListener('click', () => showScreen('levels'));
  document.getElementById('btn-instructions').addEventListener('click', () => {
    showScreen('instructions');
  });
  document.getElementById('btn-credits').addEventListener('click', () => showScreen('credits'));
  document.getElementById('btn-music').addEventListener('click', () => {
    document.getElementById('music-modal').classList.remove('hidden');
  });
  document.getElementById('btn-music-close').addEventListener('click', () => {
    document.getElementById('music-modal').classList.add('hidden');
  });

  // Level select buttons
  document.getElementById('btn-levels-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-level-50').addEventListener('click', () => startLevel(50));
  document.getElementById('btn-level-51').addEventListener('click', () => startLevel(51));
  document.getElementById('btn-unlock-all').addEventListener('click', () => {
    LS.storage.unlockAll();
    renderLevelGrid();
  });
  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    if (confirm(t('levels.confirmReset'))) {
      LS.storage.resetProgress();
      renderLevelGrid();
    }
  });

  // Instructions / Credits
  document.getElementById('btn-instr-back').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-credits-back').addEventListener('click', () => showScreen('menu'));

  // Game HUD buttons
  document.getElementById('btn-hud-undo').addEventListener('click', () => engine.undo());
  document.getElementById('btn-hud-retry').addEventListener('click', () => engine.retry());
  document.getElementById('btn-hud-exit').addEventListener('click', () => showScreen('levels'));

  // Ending buttons
  document.getElementById('btn-ending-skip').addEventListener('click', () => showScreen('menu'));
  document.getElementById('btn-ending-bonus').addEventListener('click', () => startLevel(51));

  // Pause game automatically when full-screen portrait rotate blocker is active
  const portraitMq = window.matchMedia('(orientation: portrait) and (max-width: 680px)');
  function updatePortraitPause() {
    engine.setPaused(portraitMq.matches);
  }
  if (portraitMq.addEventListener) {
    portraitMq.addEventListener('change', updatePortraitPause);
  }
  window.addEventListener('resize', updatePortraitPause);
  window.addEventListener('orientationchange', updatePortraitPause);
  updatePortraitPause();

  // PWA install prompt (Android / Chromium)
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('btn-install');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove('hidden');
  });
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try { await deferredInstallPrompt.userChoice; } catch (_) {}
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  });

  // Register offline Service Worker (only over http/https, skips cleanly on file://)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    });
  }

  // Keyboard controls
  const KEY_TO_DIR = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (activeScreen !== 'game') return;
    const dir = KEY_TO_DIR[e.code];
    if (dir) {
      e.preventDefault();
      engine.setDirectionHeld(dir, true);
      return;
    }
    if (e.code === 'KeyZ' || e.code === 'Backspace') {
      e.preventDefault();
      engine.undo();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      engine.retry();
    } else if (e.code === 'Escape') {
      e.preventDefault();
      showScreen('levels');
    }
  });

  window.addEventListener('keyup', (e) => {
    const dir = KEY_TO_DIR[e.code];
    if (dir) {
      engine.setDirectionHeld(dir, false);
    }
  });

  window.addEventListener('blur', () => {
    engine.resetKeyState();
  });

  // Touch D-Pad controls (prevent long-press selection / context menu on iOS Safari)
  document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const dir = btn.dataset.dir;
    const down = (e) => {
      e.preventDefault();
      btn.classList.add('active');
      engine.setDirectionHeld(dir, true);
    };
    const up = (e) => {
      if (e) e.preventDefault();
      btn.classList.remove('active');
      engine.setDirectionHeld(dir, false);
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // Swipe controls directly on game canvas (mobile & tablet)
  let swipeStart = null;
  let swipeHeldDir = null;
  const SWIPE_THRESHOLD = 22;

  gameCanvas.addEventListener('pointerdown', (e) => {
    if (activeScreen !== 'game') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipeStart = { x: e.clientX, y: e.clientY };
    swipeHeldDir = null;
    try { gameCanvas.setPointerCapture(e.pointerId); } catch (_) {}
  });

  gameCanvas.addEventListener('pointermove', (e) => {
    if (!swipeStart || activeScreen !== 'game') return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    if (Math.hypot(dx, dy) < SWIPE_THRESHOLD) return;
    const dir = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'right' : 'left')
      : (dy > 0 ? 'down' : 'up');
    if (dir !== swipeHeldDir) {
      if (swipeHeldDir) engine.setDirectionHeld(swipeHeldDir, false);
      swipeHeldDir = dir;
      engine.queueTapDirection(dir);
      engine.setDirectionHeld(dir, true);
      swipeStart = { x: e.clientX, y: e.clientY };
    }
  });

  function endSwipe() {
    if (swipeHeldDir) {
      engine.setDirectionHeld(swipeHeldDir, false);
      swipeHeldDir = null;
    }
    swipeStart = null;
  }
  gameCanvas.addEventListener('pointerup', endSwipe);
  gameCanvas.addEventListener('pointercancel', endSwipe);

  // Ending Cutscene (recreating Ende.class)
  function startEnding() {
    const canvas = document.getElementById('ending-canvas');
    const ctx = canvas.getContext('2d');
    const imgs = LS.images;
    endingTimer = 0;
    endingScrollY = 250;
    endingDone = false;
    endingFriends = [];
    for (let i = 0; i < 9; i++) {
      endingFriends.push({
        x: 1080 + i * 74,
        y: 520 + (i % 3) * 32,
      });
    }
    document.getElementById('btn-ending-bonus').classList.add('hidden');
    document.getElementById('btn-ending-skip').textContent = t('ending.skip');

    let last = performance.now();
    const step = (now) => {
      if (activeScreen !== 'ending') return;
      const dt = Math.min(now - last, 60);
      last = now;
      endingTimer += dt;

      if (endingScrollY > -360) {
        endingScrollY -= dt * 0.04;
      }

      ctx.clearRect(0, 0, 1024, 768);
      if (endingScrollY > -300) {
        // Phase 1: Scrolling speech bubble on Ending.png
        ctx.drawImage(imgs.endingBg, 0, 0, 1024, 768);
        ctx.drawImage(imgs.speechBubbleCenter, 244, 93);
        ctx.save();
        ctx.beginPath();
        ctx.rect(255, 110, 514, 340);
        ctx.clip();
        ctx.fillStyle = '#111';
        ctx.font = 'bold 20px Arial, sans-serif';
        ctx.textAlign = 'left';
        const lines = t('ending.lines');
        lines.forEach((line, idx) => {
          ctx.fillText(line, 290, 260 + endingScrollY + idx * 28);
        });
        ctx.restore();
        ctx.drawImage(imgs.speechBubbleBorder, 244, 93);
      } else {
        // Phase 2: Friends marching across the border into America!
        if (!endingDone) {
          endingDone = true;
          document.getElementById('btn-ending-bonus').classList.remove('hidden');
          document.getElementById('btn-ending-skip').textContent = t('ending.back');
        }
        ctx.drawImage(imgs.endingFinaleBg, 0, 0, 1024, 768);
        const frameSeq = [1, 2, 3, 4, 5, 4, 3, 2, 1];
        const fi = frameSeq[Math.floor(endingTimer / 90) % frameSeq.length];
        endingFriends.forEach((f, idx) => {
          f.x -= dt * 0.09;
          if (f.x < -80) f.x = 1080;
          const img = idx === 0 ? imgs.playerUsa : imgs['player' + fi];
          ctx.drawImage(img, f.x, f.y, 44, 44);
        });
        ctx.fillStyle = '#ffe047';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 5;
        ctx.font = 'bold 54px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('Fiesta Time!', 512, 120);
        ctx.fillText('Fiesta Time!', 512, 120);
      }
      endingRaf = requestAnimationFrame(step);
    };
    endingRaf = requestAnimationFrame(step);
  }

  function stopEnding() {
    if (endingRaf != null) {
      cancelAnimationFrame(endingRaf);
      endingRaf = null;
    }
  }

  // Boot!
  LS.loadAssets().then(() => {
    applyTranslations();
  });
  applyTranslations();
})();
