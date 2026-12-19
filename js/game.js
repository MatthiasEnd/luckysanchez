// Faithful HTML5 Canvas 2D port of Lucky Sanchez's Spielfeld.class (20 ms fixed tick)
window.LS = window.LS || {};

(function () {
  const TILE = 32;
  const GRID_W = 32;
  const GRID_H = 22;
  const PLAY_W = GRID_W * TILE; // 1024
  const PLAY_H = GRID_H * TILE; // 704
  const HUD_H = 64;             // 704..768
  const CANVAS_W = PLAY_W;
  const CANVAS_H = PLAY_H + HUD_H; // 768
  const TICK_MS = 20;           // Original javax.swing.Timer(20, ...)

  function rectsIntersect(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  class GameEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.callbacks = callbacks || {};
      this.rafId = null;
      this.lastTime = 0;
      this.accumulator = 0;
      this.running = false;
      this.paused = false;
      this.levelId = 0;
      this.rawHeld = { up: false, down: false, left: false, right: false };
      this.tapQueue = [];
      this.state = null;
      this.resetKeyState();
    }

    resetKeyState() {
      this.rawHeld = { up: false, down: false, left: false, right: false };
      this.tapQueue = [];
    }

    setDirectionHeld(dir, isDown) {
      if (dir in this.rawHeld) {
        this.rawHeld[dir] = isDown;
        if (isDown) this.tryStartMove();
      }
    }

    queueTapDirection(dir) {
      if (dir in this.rawHeld) {
        this.tapQueue.push(dir);
        if (this.tapQueue.length > 2) this.tapQueue.shift();
        this.tryStartMove();
      }
    }

    mapDirection(dir) {
      if (!this.state || !this.state.drunk) return dir;
      // Exact 90° CCW rotation from original Tastegedrückt / Tastereleased:
      // Up -> Left, Down -> Right, Right -> Down, Left -> Up
      if (dir === 'up') return 'left';
      if (dir === 'down') return 'right';
      if (dir === 'right') return 'down';
      if (dir === 'left') return 'up';
      return dir;
    }

    getEffectiveHeld() {
      const eff = { up: false, down: false, left: false, right: false };
      for (const dir of ['up', 'down', 'left', 'right']) {
        if (this.rawHeld[dir]) {
          eff[this.mapDirection(dir)] = true;
        }
      }
      return eff;
    }

    loadLevel(levelId) {
      const level = window.LS_LEVELS[levelId];
      if (!level) return;
      this.levelId = levelId;
      this.tapQueue = [];

      const mapW = level.width * TILE;
      const mapH = level.height * TILE;
      const offsetX = Math.floor((PLAY_W - mapW) / 2);

      const s = {
        levelId,
        width: level.width,
        height: level.height,
        mapW,
        mapH,
        offsetX,
        player: { x: 0, y: 0, w: TILE, h: TILE, deg: 0 },
        lastPlayer: { x: 0, y: 0 },
        lastStones: [],
        obstacles: [],
        stones: [],
        invisibleStones: [],
        switchesRed: [],
        switchesBlue: [],
        fakeSwitches: [],
        pickups: [],
        lasers: [],
        key: { x: 0, y: 0, w: 18, h: TILE, present: false },
        goal: { x: 0, y: 0, w: TILE * 3, h: TILE * 2, open: false },
        hasGoal: false,
        direction: 'free',
        playerSteps: 0,
        stoneIndex: -1,
        stoneSteps: 0,
        stoneDir: 'none',
        points: 0,
        rausch: 0,
        drunk: false,
        animTimer: 0,
        animFrame: 0,
        playerAnimTimer: 0,
        playerAnimFrame: 0,
        laserTimer: 0,
        dead: false,
        won: false,
        endTimer: 0,
        startTimeMs: performance.now(),
        elapsedSec: 0,
        canUndo: false,
        stepSoundCounter: 0,
        keyFlashTimer: 0,
        undoStack: [],
      };

      for (let y = 0; y < level.height; y++) {
        const row = level.rows[y];
        for (let x = 0; x < level.width; x++) {
          const ch = row[x];
          const px = x * TILE;
          const py = y * TILE;
          switch (ch) {
            case 'O':
              s.player = { x: px, y: py, w: TILE, h: TILE, deg: 0 };
              s.lastPlayer = { x: px, y: py };
              break;
            case 'X':
              s.obstacles.push({ kind: 'wall', x: px, y: py, w: TILE, h: TILE, open: false, type: 0, img: 'wall' });
              break;
            case 'x':
              s.obstacles.push({ kind: 'wall', x: px, y: py, w: TILE, h: TILE, open: false, type: 0, img: 'wallAlt' });
              break;
            case 'P':
              s.obstacles.push({ kind: 'palm', x: px + 4, y: py + 4, w: TILE - 8, h: TILE - 8, open: false, type: 0, img: 'palm' });
              break;
            case 'T':
              s.obstacles.push({ kind: 'door', x: px, y: py + 10, w: TILE, h: 12, open: false, type: 2, imgClosed: 'doorBlueH', imgOpen: 'doorBlueHOpen' });
              break;
            case 't':
              s.obstacles.push({ kind: 'door', x: px + 10, y: py, w: 12, h: TILE, open: false, type: 2, imgClosed: 'doorBlueV', imgOpen: 'doorBlueVOpen' });
              break;
            case 'L':
              s.obstacles.push({ kind: 'door', x: px, y: py + 10, w: TILE, h: 12, open: false, type: 1, imgClosed: 'doorRedH', imgOpen: 'doorRedHOpen' });
              break;
            case 'l':
              s.obstacles.push({ kind: 'door', x: px + 10, y: py, w: 12, h: TILE, open: false, type: 1, imgClosed: 'doorRedV', imgOpen: 'doorRedVOpen' });
              break;
            case '#':
              s.stones.push({ x: px, y: py, w: TILE, h: TILE, onRed: false, onBlue: false });
              break;
            case '<':
              s.invisibleStones.push({ x: px, y: py, w: TILE, h: TILE });
              break;
            case 'I':
              s.switchesRed.push({ x: px, y: py, w: TILE, h: TILE, type: 1, playerOn: false, stoneOn: false, pressed: false });
              break;
            case 'R':
              s.switchesBlue.push({ x: px, y: py, w: TILE, h: TILE, type: 2, playerOn: false, stoneOn: false, pressed: false });
              break;
            case 'F':
              s.fakeSwitches.push({ x: px, y: py, w: TILE, h: TILE });
              break;
            case '*':
              s.pickups.push({ kind: 'nachos', x: px + 2, y: py + 2, w: TILE - 4, h: TILE - 4, baseX: px + 2, baseY: py + 2, baseW: TILE - 4, baseH: TILE - 4 });
              break;
            case '+':
              s.pickups.push({ kind: 'tequila', x: px + 5, y: py + 2, w: TILE - 10, h: TILE - 4, baseX: px + 5, baseY: py + 2, baseW: TILE - 10, baseH: TILE - 4 });
              break;
            case 'Z':
              if (!s.hasGoal) {
                s.goal = { x: px, y: py, w: TILE * 3, h: TILE * 2, open: false };
                s.hasGoal = true;
              }
              break;
            case 'S':
              s.key = { x: px + 7, y: py, w: 18, h: TILE, present: true };
              break;
            case 'a':
              s.lasers.push({ x: px, y: py + 10, w: TILE, h: 12, on: false });
              break;
            case 'b':
              s.lasers.push({ x: px + 10, y: py, w: 12, h: TILE, on: false });
              break;
            default:
              break;
          }
        }
      }

      s.lastStones = s.stones.map((st) => ({ x: st.x, y: st.y, onRed: false, onBlue: false }));
      s.undoStack = [];
      this.state = s;
      this.updateSwitches(true);
      this.updateDoors(true);
      this.render();
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.accumulator = 0;
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(now - this.lastTime, 100);
        this.lastTime = now;
        if (!this.paused) {
          this.accumulator += dt;
          while (this.accumulator >= TICK_MS) {
            this.tick();
            this.accumulator -= TICK_MS;
          }
        }
        this.render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId != null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.resetKeyState();
    }

    setPaused(val) {
      this.paused = Boolean(val);
      if (this.paused) {
        this.resetKeyState();
      } else {
        this.lastTime = performance.now();
        this.accumulator = 0;
      }
    }

    pushUndoSnapshot() {
      const s = this.state;
      if (!s) return;
      s.undoStack.push({
        player: { x: s.player.x, y: s.player.y, w: s.player.w, h: s.player.h, deg: s.player.deg },
        stones: s.stones.map((st) => ({ x: st.x, y: st.y, w: st.w, h: st.h, onRed: st.onRed, onBlue: st.onBlue })),
        invisibleStones: s.invisibleStones.map((inv) => ({ x: inv.x, y: inv.y, w: inv.w, h: inv.h })),
        pickups: s.pickups.map((p) => ({
          kind: p.kind,
          x: p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          baseX: p.baseX,
          baseY: p.baseY,
          baseW: p.baseW,
          baseH: p.baseH,
        })),
        key: { x: s.key.x, y: s.key.y, w: s.key.w, h: s.key.h, present: s.key.present },
        goalOpen: s.goal.open,
        points: s.points,
        rausch: s.rausch,
        drunk: s.drunk,
      });
      if (s.undoStack.length > 300) {
        s.undoStack.shift();
      }
      s.canUndo = true;
    }

    undo() {
      const s = this.state;
      if (!s || s.undoStack.length === 0 || s.won) return;
      const snap = s.undoStack.pop();
      s.player = { ...snap.player };
      s.stones = snap.stones.map((st) => ({ ...st }));
      s.invisibleStones = snap.invisibleStones.map((inv) => ({ ...inv }));
      s.pickups = snap.pickups.map((p) => ({ ...p }));
      s.key = { ...snap.key };
      s.goal.open = snap.goalOpen;
      s.points = snap.points;
      s.rausch = snap.rausch;
      s.drunk = snap.drunk;
      s.dead = false;
      s.endTimer = 0;
      s.direction = 'free';
      s.playerSteps = 0;
      s.stoneIndex = -1;
      s.stoneSteps = 0;
      s.stoneDir = 'none';
      s.canUndo = s.undoStack.length > 0;
      s.keyFlashTimer = 0;
      this.tapQueue = [];
      window.LS.playSound('undo');
      this.updateSwitches(true);
      this.updateDoors(true);
      this.render();
    }

    retry() {
      this.loadLevel(this.levelId);
    }

    tick() {
      const s = this.state;
      if (!s) return;

      if (!s.dead && !s.won) {
        s.elapsedSec = Math.floor((performance.now() - s.startTimeMs) / 1000);
        if (s.keyFlashTimer > 0) s.keyFlashTimer--;
        this.updateAnimation();
        this.movePlayer();
        this.checkInvisibleStones();
        this.moveStone();
        this.updateSwitches();
        this.updatePickups();
        this.updateDoors();
        this.updateKey();
        this.updateDrunkState();
        this.updateLasers();
        this.checkGoal();
        this.tryStartMove();
      } else if (s.dead) {
        s.endTimer++;
        if (s.endTimer >= 100) {
          this.retry();
        }
      } else if (s.won) {
        s.endTimer++;
        if (s.endTimer <= 32) {
          s.player.deg = 90;
          s.player.w = Math.max(0, s.player.w - 1);
          s.player.h = Math.max(0, s.player.h - 1);
          s.player.x = s.goal.x + 40;
          s.player.y = s.goal.y + 30;
        }
        if (s.endTimer >= 100) {
          const completedId = s.levelId;
          const seconds = s.elapsedSec;
          window.LS.storage.markCompleted(completedId, seconds);
          if (this.callbacks.onLevelComplete) {
            this.callbacks.onLevelComplete(completedId, seconds);
          }
        }
      }
    }

    updateAnimation() {
      const s = this.state;
      s.animTimer++;
      if (s.animTimer >= 3) {
        s.animFrame++;
        if (s.animFrame >= 9) s.animFrame = 0;
        s.animTimer = 0;
      }
      if (s.direction !== 'free') {
        s.playerAnimTimer++;
        if (s.playerAnimTimer >= 3) {
          s.playerAnimFrame++;
          if (s.playerAnimFrame >= 9) s.playerAnimFrame = 0;
          s.playerAnimTimer = 0;
        }
      }
      if (s.direction === 'left') s.player.deg = 0;
      else if (s.direction === 'right') s.player.deg = 180;
      else if (s.direction === 'up') s.player.deg = 90;
      else if (s.direction === 'down') s.player.deg = 270;
    }

    tryStartMove() {
      const s = this.state;
      if (!s || s.dead || s.won || s.direction !== 'free') return;

      // First check any queued touch swipe / tap
      while (this.tapQueue.length > 0) {
        const rawDir = this.tapQueue.shift();
        const dir = this.mapDirection(rawDir);
        if (this.canMoveIn(dir)) {
          s.direction = dir;
          return;
        }
      }

      // Otherwise check held directional keys (order matches original: right, left, up, down)
      const held = this.getEffectiveHeld();
      for (const dir of ['right', 'left', 'up', 'down']) {
        if (held[dir] && this.canMoveIn(dir)) {
          s.direction = dir;
          return;
        }
      }
    }

    canMoveIn(dir) {
      const s = this.state;
      let nx = s.player.x;
      let ny = s.player.y;
      if (dir === 'right') {
        if (nx >= s.mapW - TILE) return false;
        nx += TILE;
      } else if (dir === 'left') {
        if (nx <= 0) return false;
        nx -= TILE;
      } else if (dir === 'up') {
        if (ny <= 0) return false;
        ny -= TILE;
      } else if (dir === 'down') {
        if (ny >= s.mapH - TILE) return false;
        ny += TILE;
      }
      const probe = { x: nx, y: ny, w: s.player.w, h: s.player.h };

      // Check closed obstacles
      for (let i = 0; i < s.obstacles.length; i++) {
        const o = s.obstacles[i];
        if (!o.open && rectsIntersect(o, probe)) return false;
      }
      // Check stones
      for (let i = 0; i < s.stones.length; i++) {
        if (rectsIntersect(s.stones[i], probe)) {
          return this.canPushStone(dir, i);
        }
      }
      return true;
    }

    canPushStone(dir, idx) {
      const s = this.state;
      const st = s.stones[idx];
      let nx = st.x;
      let ny = st.y;
      if (dir === 'right') {
        if (st.x >= s.mapW - TILE) return false;
        nx += TILE;
      } else if (dir === 'left') {
        if (st.x <= 0) return false;
        nx -= TILE;
      } else if (dir === 'up') {
        if (st.y <= 0) return false;
        ny -= TILE;
      } else if (dir === 'down') {
        if (st.y >= s.mapH - TILE) return false;
        ny += TILE;
      }
      const probe = { x: nx, y: ny, w: TILE, h: TILE };

      for (let i = 0; i < s.obstacles.length; i++) {
        const o = s.obstacles[i];
        if (!o.open && rectsIntersect(o, probe)) return false;
      }
      for (let i = 0; i < s.stones.length; i++) {
        if (i !== idx && rectsIntersect(s.stones[i], probe)) return false;
      }
      s.stoneIndex = idx;
      s.stoneDir = dir;
      return true;
    }

    movePlayer() {
      const s = this.state;
      if (s.direction === 'free') return;

      if (s.playerSteps === 0) {
        this.pushUndoSnapshot();
        s.lastPlayer = { x: s.player.x, y: s.player.y };
        s.lastStones = s.stones.map((st) => ({ x: st.x, y: st.y }));
        window.LS.playSound(s.stoneDir !== 'none' ? 'push' : 'step');
        if (s.stoneDir !== 'none' && window.LS.vibrate) window.LS.vibrate(10);
      }

      if (s.direction === 'right') s.player.x += 4;
      else if (s.direction === 'left') s.player.x -= 4;
      else if (s.direction === 'up') s.player.y -= 4;
      else if (s.direction === 'down') s.player.y += 4;
      s.playerSteps += 4;

      if (s.playerSteps >= TILE) {
        s.playerSteps = 0;
        s.direction = 'free';
      }
    }

    moveStone() {
      const s = this.state;
      if (s.stoneDir === 'none' || s.stoneIndex < 0 || s.stoneIndex >= s.stones.length) return;
      const st = s.stones[s.stoneIndex];
      if (s.stoneDir === 'right') st.x += 4;
      else if (s.stoneDir === 'left') st.x -= 4;
      else if (s.stoneDir === 'up') st.y -= 4;
      else if (s.stoneDir === 'down') st.y += 4;
      s.stoneSteps += 4;

      if (s.stoneSteps >= TILE) {
        s.stoneSteps = 0;
        s.stoneIndex = -1;
        s.stoneDir = 'none';
      }
    }

    checkInvisibleStones() {
      const s = this.state;
      for (let i = s.invisibleStones.length - 1; i >= 0; i--) {
        const inv = s.invisibleStones[i];
        if (inv.x === s.player.x && inv.y === s.player.y) {
          s.stones.push({ x: inv.x, y: inv.y, w: inv.w, h: inv.h, onRed: false, onBlue: false });
          s.lastStones.push({ x: inv.x, y: inv.y });
          s.invisibleStones.splice(i, 1);
          window.LS.playSound('reveal');
        }
      }
    }

    updateSwitches(silent) {
      const s = this.state;
      let turnedOn = false;
      let turnedOff = false;
      for (const sw of s.switchesRed) {
        const prev = sw.pressed;
        sw.playerOn = rectsIntersect(s.player, sw);
        sw.stoneOn = s.stones.some((st) => rectsIntersect(st, sw));
        sw.pressed = sw.playerOn || sw.stoneOn;
        if (sw.pressed && !prev) turnedOn = true;
        else if (!sw.pressed && prev) turnedOff = true;
      }
      for (const sw of s.switchesBlue) {
        const prev = sw.pressed;
        sw.playerOn = rectsIntersect(s.player, sw);
        sw.stoneOn = s.stones.some((st) => rectsIntersect(st, sw));
        sw.pressed = sw.playerOn || sw.stoneOn;
        if (sw.pressed && !prev) turnedOn = true;
        else if (!sw.pressed && prev) turnedOff = true;
      }
      if (!silent) {
        if (turnedOn) window.LS.playSound('switchOn');
        else if (turnedOff) window.LS.playSound('switchOff');
      }
      for (const st of s.stones) {
        st.onRed = s.switchesRed.some((sw) => rectsIntersect(st, sw));
        st.onBlue = s.switchesBlue.some((sw) => rectsIntersect(st, sw));
      }
    }

    updateDoors(silent) {
      const s = this.state;
      const allRedOpen = s.switchesRed.length > 0 && s.switchesRed.every((sw) => sw.pressed);
      const allBlueOpen = s.switchesBlue.length > 0 && s.switchesBlue.every((sw) => sw.pressed);
      let opened = false;
      let closed = false;
      for (const o of s.obstacles) {
        if (o.kind === 'door') {
          const prev = o.open;
          if (o.type === 1 && s.switchesRed.length > 0) o.open = allRedOpen;
          if (o.type === 2 && s.switchesBlue.length > 0) o.open = allBlueOpen;
          if (o.open && !prev) opened = true;
          else if (!o.open && prev) closed = true;
        }
      }
      if (!silent) {
        if (opened) window.LS.playSound('doorOpen');
        else if (closed) window.LS.playSound('doorClose');
      }
    }

    updatePickups() {
      const s = this.state;
      // Gentle pulse matching original Punkteani()
      const shrink = (s.animFrame === 0 || s.animFrame === 1) ? 2 : 0;
      const pulsePhase = s.animFrame <= 1 ? -1 : s.animFrame >= 5 && s.animFrame <= 6 ? 1 : 0;
      void shrink;
      for (let i = s.pickups.length - 1; i >= 0; i--) {
        const p = s.pickups[i];
        // Smooth deterministic pulse based on animFrame (matches original feel without drift)
        const offset = Math.round(Math.sin((s.animFrame / 9) * Math.PI * 2) * 2);
        p.x = p.baseX + offset;
        p.y = p.baseY + offset;
        p.w = Math.max(8, p.baseW - offset * 2);
        p.h = Math.max(8, p.baseH - offset * 2);
        void pulsePhase;

        if (rectsIntersect(s.player, p)) {
          if (p.kind === 'nachos') {
            s.points++;
            if (s.rausch > 0) s.rausch--;
            window.LS.playSound('nachos');
            if (window.LS.vibrate) window.LS.vibrate(10);
          } else if (p.kind === 'tequila') {
            if (s.rausch < 4) s.rausch++;
            window.LS.playSound('tequila');
            if (window.LS.vibrate) window.LS.vibrate(18);
          }
          s.pickups.splice(i, 1);
        }
      }
    }

    updateKey() {
      const s = this.state;
      if (s.key.present && rectsIntersect(s.player, s.key)) {
        s.key.present = false;
        s.goal.open = true;
        s.keyFlashTimer = 60;
        window.LS.playSound('key');
        if (window.LS.vibrate) window.LS.vibrate([16, 24, 24]);
      }
    }

    updateDrunkState() {
      const s = this.state;
      if (s.direction !== 'free') return;
      if (s.rausch >= 4) s.drunk = true;
      else if (s.rausch <= 1) s.drunk = false;
    }

    updateLasers() {
      const s = this.state;
      s.laserTimer++;
      for (let i = 0; i < s.lasers.length; i++) {
        const lz = s.lasers[i];
        if (s.laserTimer <= 1) lz.on = false;
        if (s.laserTimer >= 50) lz.on = true;
        if (lz.on) {
          if (rectsIntersect(lz, s.player)) {
            s.dead = true;
            s.endTimer = 0;
            window.LS.playSound('gameover');
            if (window.LS.vibrate) window.LS.vibrate([45, 30, 65]);
            return;
          }
          for (let j = s.stones.length - 1; j >= 0; j--) {
            if (rectsIntersect(lz, s.stones[j])) {
              s.stoneDir = 'none';
              s.stoneSteps = 0;
              s.stoneIndex = -1;
              s.stones.splice(j, 1);
              window.LS.playSound('stoneZap');
            }
          }
        }
      }
      if (s.laserTimer >= 100) s.laserTimer = 0;
    }

    checkGoal() {
      const s = this.state;
      if (!s.hasGoal || s.key.present) return;
      const p = s.player;
      const g = s.goal;
      if (p.x >= g.x && p.x + TILE <= g.x + g.w && p.y >= g.y && p.y + TILE <= g.y + g.h) {
        s.won = true;
        s.endTimer = 0;
        window.LS.playSound('win');
        if (window.LS.vibrate) window.LS.vibrate([20, 30, 20, 30, 45]);
      }
    }

    getPlayerImage() {
      const s = this.state;
      const imgs = window.LS.images;
      if (s.levelId > 50 && imgs.playerUsa) return imgs.playerUsa;
      if (s.direction === 'free') return imgs.player1;
      const seq = [1, 2, 3, 4, 5, 4, 3, 2, 1];
      const n = seq[s.playerAnimFrame % seq.length];
      return imgs['player' + n] || imgs.player1;
    }

    render() {
      const ctx = this.ctx;
      const s = this.state;
      const imgs = window.LS.images;
      const lang = window.LS.storage.get().lang;

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      // Warm desert backdrop for narrower levels
      ctx.fillStyle = '#c89e64';
      ctx.fillRect(0, 0, PLAY_W, PLAY_H);

      if (!s) return;

      const ox = s.offsetX;

      ctx.save();
      ctx.translate(ox, 0);

      // 1. Floor tiles
      for (let y = 0; y < s.height; y++) {
        for (let x = 0; x < s.width; x++) {
          ctx.drawImage(imgs.floor, x * TILE, y * TILE, TILE, TILE);
        }
      }

      // 2. Fake switches
      for (const fs of s.fakeSwitches) {
        ctx.drawImage(imgs.switchRedOff, fs.x, fs.y, fs.w, fs.h);
      }

      // 3. Goal
      if (s.hasGoal) {
        ctx.drawImage(s.goal.open ? imgs.goalOpen : imgs.goalClosed, s.goal.x, s.goal.y, s.goal.w, s.goal.h);
      }

      // 4. Walls & Doors (palms drawn over player later)
      for (const o of s.obstacles) {
        if (o.kind === 'palm') continue;
        if (o.kind === 'wall') {
          ctx.drawImage(imgs[o.img], o.x, o.y, o.w, o.h);
        } else if (o.kind === 'door') {
          ctx.drawImage(imgs[o.open ? o.imgOpen : o.imgClosed], o.x, o.y, o.w, o.h);
        }
      }

      // 5. Real Switches
      for (const sw of s.switchesRed) {
        ctx.drawImage(sw.pressed ? imgs.switchOn : imgs.switchRedOff, sw.x, sw.y, TILE, TILE);
      }
      for (const sw of s.switchesBlue) {
        ctx.drawImage(sw.pressed ? imgs.switchOn : imgs.switchBlueOff, sw.x, sw.y, TILE, TILE);
      }

      // 6. Stones (+ red/blue switch indicator overlay)
      for (const st of s.stones) {
        ctx.drawImage(imgs.stone, st.x, st.y, TILE, TILE);
        if (st.onRed) ctx.drawImage(imgs.stoneOnRed, st.x, st.y, TILE, TILE);
        if (st.onBlue) ctx.drawImage(imgs.stoneOnBlue, st.x, st.y, TILE, TILE);
      }

      // 7. Pickups (Nachos & Tequila)
      for (const p of s.pickups) {
        ctx.drawImage(p.kind === 'nachos' ? imgs.nachos : imgs.tequila, p.x, p.y, p.w, p.h);
      }

      // 8. Active Lasers
      for (const lz of s.lasers) {
        if (lz.on) {
          ctx.drawImage(imgs.laser, lz.x, lz.y, lz.w, lz.h);
        }
      }

      // 9. Key
      if (s.key.present) {
        ctx.drawImage(imgs.key, s.key.x, s.key.y, s.key.w, s.key.h);
      }

      // 10. Player (rotated around center)
      const p = s.player;
      if (p.w > 0 && p.h > 0) {
        ctx.save();
        ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
        ctx.rotate((p.deg * Math.PI) / 180);
        ctx.drawImage(this.getPlayerImage(), -p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      // 11. Palms drawn over player (exact overhang: -19, -19, +38, +38)
      for (const o of s.obstacles) {
        if (o.kind === 'palm') {
          ctx.drawImage(imgs.palm, o.x - 19, o.y - 19, o.w + 38, o.h + 38);
        }
      }

      ctx.restore();

      // Subtle drunk visual tint when betrunken (doesn't distort gameplay!)
      if (s.drunk) {
        const pulse = 0.08 + Math.sin(performance.now() / 180) * 0.04;
        ctx.fillStyle = `rgba(255, 80, 30, ${pulse})`;
        ctx.fillRect(0, 0, PLAY_W, PLAY_H);
      }

      // Key collected toast
      if (s.keyFlashTimer > 0 && !s.won && !s.dead) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, s.keyFlashTimer / 25);
        ctx.font = 'bold 34px system-ui, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#000';
        const txt = window.LS.t(lang, 'hud.keyCollected');
        ctx.strokeText(txt, PLAY_W / 2, 54);
        ctx.fillStyle = '#ffe047';
        ctx.fillText(txt, PLAY_W / 2, 54);
        ctx.restore();
      }

      // Game Over / Win overlays (matching original bold red / green banners)
      if (s.dead) {
        ctx.save();
        ctx.font = 'bold 92px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#000';
        const msg = window.LS.t(lang, 'hud.gameOver');
        ctx.strokeText(msg, PLAY_W / 2, 390);
        ctx.fillStyle = '#ff2222';
        ctx.fillText(msg, PLAY_W / 2, 390);
        ctx.restore();
      } else if (s.won) {
        ctx.save();
        ctx.font = 'bold 96px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#000';
        const msg = window.LS.t(lang, 'hud.win');
        ctx.strokeText(msg, PLAY_W / 2, 390);
        ctx.fillStyle = '#22dd33';
        ctx.fillText(msg, PLAY_W / 2, 390);
        ctx.restore();
      }

      // 12. Bottom HUD bar (original hud_bar.png at y=704)
      ctx.drawImage(imgs.hudBar, 0, PLAY_H, PLAY_W, HUD_H);

      // Stats text
      ctx.font = 'bold 18px system-ui, Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#111';
      ctx.fillText(`${window.LS.t(lang, 'hud.points')}: ${s.points}`, 28, 742);
      ctx.fillText(`${window.LS.t(lang, 'hud.level')}: ${s.levelId}`, 152, 742);
      ctx.fillText(`${window.LS.t(lang, 'hud.time')}: ${s.elapsedSec}`, 262, 742);

      // Drunk / Rausch meter (exact original rect x=400, y=721, w=rausch*50, h=39)
      ctx.fillStyle = s.drunk ? '#ff1111' : '#e02424';
      ctx.fillRect(390, 718, s.rausch * 50, 36);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.strokeRect(389, 717, 202, 38);

      ctx.fillStyle = '#111';
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px system-ui, Arial, sans-serif';
      const drunkOf = window.LS.t(lang, 'hud.drunkOf').replace('{n}', s.rausch);
      ctx.fillText(drunkOf, 490, 742);

      ctx.textAlign = 'left';
      ctx.font = 'bold 17px system-ui, Arial, sans-serif';
      ctx.fillStyle = s.drunk ? '#b91c1c' : '#111';
      ctx.fillText(s.drunk ? '↻ ' + window.LS.t(lang, 'hud.drunk') : window.LS.t(lang, 'hud.drunk'), 602, 742);
    }
  }

  window.LS.CANVAS_W = CANVAS_W;
  window.LS.CANVAS_H = CANVAS_H;
  window.LS.GameEngine = GameEngine;
})();
