// Asset loader (images) + tight Web Audio API sound effects
// (Original 16kHz 2.8s WAVs remain archived in assets/sounds/, unused at runtime.)
window.LS = window.LS || {};

(function () {
  const IMAGE_NAMES = {
    player1: 'assets/images/player_1.png',
    player2: 'assets/images/player_2.png',
    player3: 'assets/images/player_3.png',
    player4: 'assets/images/player_4.png',
    player5: 'assets/images/player_5.png',
    playerUsa: 'assets/images/player_usa.png',
    floor: 'assets/images/floor.png',
    wall: 'assets/images/wall.png',
    wallAlt: 'assets/images/wall_alt.png',
    stone: 'assets/images/stone_pushable.png',
    palm: 'assets/images/palm.png',
    doorRedH: 'assets/images/door_red_h.png',
    doorRedHOpen: 'assets/images/door_red_h_open.png',
    doorRedV: 'assets/images/door_red_v.png',
    doorRedVOpen: 'assets/images/door_red_v_open.png',
    doorBlueH: 'assets/images/door_blue_h.png',
    doorBlueHOpen: 'assets/images/door_blue_h_open.png',
    doorBlueV: 'assets/images/door_blue_v.png',
    doorBlueVOpen: 'assets/images/door_blue_v_open.png',
    switchRedOff: 'assets/images/switch_red_off.png',
    switchBlueOff: 'assets/images/switch_blue_off.png',
    switchOn: 'assets/images/switch_on.png',
    stoneOnRed: 'assets/images/stone_on_red_switch.png',
    stoneOnBlue: 'assets/images/stone_on_blue_switch.png',
    nachos: 'assets/images/nachos.png',
    tequila: 'assets/images/tequila.png',
    key: 'assets/images/key.png',
    goalClosed: 'assets/images/goal_closed.png',
    goalOpen: 'assets/images/goal_open.png',
    laser: 'assets/images/laser.png',
    lock: 'assets/images/lock.png',
    hudBar: 'assets/images/hud_bar.png',
    button: 'assets/images/button.png',
    buttonHover: 'assets/images/button_hover.png',
    loadingBg: 'assets/images/loading_bg.png',
    speechBubbleBorder: 'assets/images/speech_bubble_border.png',
    speechBubbleCenter: 'assets/images/speech_bubble_center.png',
    endingBg: 'assets/images/ending_bg.png',
    endingFinaleBg: 'assets/images/ending_finale_bg.png',
  };

  const images = {};
  let readyPromise = null;
  let audioCtx = null;
  let masterNode = null;
  let noiseBuffer = null;
  let stepToggle = false;
  let audioUnlocked = false;
  let resumePending = false;

  // Allow Web Audio to play even when iPhone Silent Switch is on (iOS 17+)
  function setPlaybackSession() {
    try {
      if (navigator.audioSession && 'type' in navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch (_) {}
  }
  setPlaybackSession();

  function loadAll() {
    if (readyPromise) return readyPromise;
    const tasks = [];
    for (const [key, src] of Object.entries(IMAGE_NAMES)) {
      tasks.push(
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => {
            console.warn('Failed to load image:', src);
            resolve();
          };
          img.src = src;
          images[key] = img;
        })
      );
    }
    readyPromise = Promise.all(tasks);
    return readyPromise;
  }

  function ensureNoiseBuffer(ctx) {
    if (!noiseBuffer && ctx) {
      const len = Math.floor(ctx.sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
  }

  function getAudioCtx() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (audioCtx && audioCtx.state === 'closed') {
      audioCtx = null;
      masterNode = null;
      noiseBuffer = null;
      audioUnlocked = false;
    }
    if (!audioCtx) {
      audioCtx = new AudioContextClass({ latencyHint: 'interactive' });
      // Master gain + soft compressor prevents iPhone speaker clipping & audio dropouts
      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;
      masterNode = audioCtx.createGain();
      masterNode.gain.value = 0.85;
      masterNode.connect(comp);
      comp.connect(audioCtx.destination);
    }
    setPlaybackSession();
    ensureNoiseBuffer(audioCtx);
    return audioCtx;
  }

  function safeResume(ctx) {
    if (!ctx || ctx.state === 'running' || resumePending) return;
    resumePending = true;
    ctx.resume()
      .catch(() => {})
      .finally(() => {
        resumePending = false;
      });
  }

  // Robust iOS Safari unlock: keep listening whenever context is not running
  function unlockAudio() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    safeResume(ctx);
    if (!audioUnlocked && ctx.state === 'running') {
      try {
        const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        audioUnlocked = true;
      } catch (_) {}
    }
  }

  function playTone(ctx, type, f0, f1, start, dur, gainPeak) {
    const out = masterNode || ctx.destination;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + dur);
    }
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(out);
    osc.onended = () => {
      try { osc.disconnect(); g.disconnect(); } catch (_) {}
    };
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function playNoise(ctx, filterType, freq, q, start, dur, gainPeak) {
    if (!noiseBuffer) return;
    const out = masterNode || ctx.destination;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, start);
    filter.Q.setValueAtTime(q, start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainPeak, start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.onended = () => {
      try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch (_) {}
    };
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  function playSound(name) {
    if (!window.LS.storage.get().sound) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      // Resume without queueing stale sounds that burst later on iOS
      safeResume(ctx);
      return;
    }
    const t = ctx.currentTime + 0.005; // Tiny lookahead avoids iOS attack clicks

    switch (name) {
      case 'step': {
        // Tight sandy footstep (~55ms), alternates slightly left/right, stops immediately
        stepToggle = !stepToggle;
        const baseFreq = stepToggle ? 950 : 1120;
        const thudFreq = stepToggle ? 125 : 140;
        playNoise(ctx, 'bandpass', baseFreq, 1.4, t, 0.048, 0.09);
        playTone(ctx, 'triangle', thudFreq, 65, t, 0.045, 0.07);
        break;
      }
      case 'push': {
        // Short earthy stone scrape + thump
        playNoise(ctx, 'lowpass', 480, 1.2, t, 0.11, 0.14);
        playTone(ctx, 'triangle', 110, 52, t, 0.1, 0.12);
        break;
      }
      case 'nachos': {
        // Bright crisp pickup ding
        playNoise(ctx, 'highpass', 2400, 1.0, t, 0.035, 0.05);
        playTone(ctx, 'triangle', 587, 587, t, 0.07, 0.12);
        playTone(ctx, 'triangle', 880, 880, t + 0.055, 0.11, 0.11);
        break;
      }
      case 'tequila': {
        // Playful bubbly gulp
        playTone(ctx, 'sine', 240, 520, t, 0.07, 0.13);
        playTone(ctx, 'sine', 290, 610, t + 0.075, 0.08, 0.11);
        break;
      }
      case 'key': {
        // Golden chime arpeggio
        playTone(ctx, 'triangle', 523.25, 523.25, t, 0.12, 0.13);
        playTone(ctx, 'triangle', 659.25, 659.25, t + 0.07, 0.12, 0.13);
        playTone(ctx, 'triangle', 783.99, 783.99, t + 0.14, 0.14, 0.13);
        playTone(ctx, 'triangle', 1046.5, 1046.5, t + 0.21, 0.26, 0.14);
        break;
      }
      case 'switchOn': {
        playTone(ctx, 'square', 340, 520, t, 0.045, 0.06);
        break;
      }
      case 'switchOff': {
        playTone(ctx, 'square', 360, 210, t, 0.045, 0.05);
        break;
      }
      case 'doorOpen': {
        playTone(ctx, 'sawtooth', 180, 320, t, 0.09, 0.05);
        playNoise(ctx, 'bandpass', 650, 1.5, t, 0.09, 0.05);
        break;
      }
      case 'doorClose': {
        playTone(ctx, 'sawtooth', 260, 130, t, 0.09, 0.05);
        playNoise(ctx, 'bandpass', 420, 1.5, t, 0.08, 0.05);
        break;
      }
      case 'reveal': {
        playTone(ctx, 'sine', 220, 110, t, 0.09, 0.11);
        break;
      }
      case 'stoneZap': {
        playNoise(ctx, 'bandpass', 1500, 2.2, t, 0.13, 0.11);
        playTone(ctx, 'sawtooth', 260, 90, t, 0.13, 0.07);
        break;
      }
      case 'undo': {
        playTone(ctx, 'triangle', 460, 310, t, 0.075, 0.08);
        break;
      }
      case 'gameover': {
        // Short laser zap + crisp descending sting (~0.55s)
        playNoise(ctx, 'bandpass', 1800, 2.0, t, 0.12, 0.12);
        playTone(ctx, 'sawtooth', 330, 310, t + 0.02, 0.14, 0.09);
        playTone(ctx, 'sawtooth', 277, 260, t + 0.16, 0.14, 0.09);
        playTone(ctx, 'sawtooth', 220, 130, t + 0.30, 0.28, 0.1);
        break;
      }
      case 'win': {
        // Upbeat short brassy fanfare (~0.65s)
        playTone(ctx, 'triangle', 523.25, 523.25, t, 0.1, 0.13);
        playTone(ctx, 'triangle', 659.25, 659.25, t + 0.1, 0.1, 0.13);
        playTone(ctx, 'triangle', 783.99, 783.99, t + 0.2, 0.12, 0.14);
        playTone(ctx, 'triangle', 659.25, 659.25, t + 0.32, 0.09, 0.11);
        playTone(ctx, 'triangle', 1046.5, 1046.5, t + 0.41, 0.32, 0.15);
        break;
      }
      default:
        break;
    }
  }

  // Keep unlocking on user gestures & foreground return (handles iOS 'interrupted' state)
  ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown'].forEach((evt) => {
    window.addEventListener(evt, unlockAudio, { passive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') unlockAudio();
  });

  function vibrate(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {
      // Ignore on unsupported browsers (e.g. iOS Safari)
    }
  }

  window.LS.images = images;
  window.LS.loadAssets = loadAll;
  window.LS.playSound = playSound;
  window.LS.vibrate = vibrate;
})();
