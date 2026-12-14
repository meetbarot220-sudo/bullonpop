// Main Game Loop, Adaptive Canvas, 3-2-1-GO Countdown, 90s Survival & Frozen End Screen
(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const SURVIVAL_DURATION = 90;
  const BOT_SPAWN_INTERVAL = 5.0;
  const MAX_ACTIVE_BOTS = 8;

  let stars = [];
  function rebuildStars() {
    const W = GameLevels.WIDTH;
    const WATER_Y = GameLevels.WATER_Y;
    const HUD_H = GameLevels.HUD_HEIGHT;
    stars = Array.from({ length: 56 }, () => ({
      x: Math.floor(Math.random() * W),
      y: HUD_H + 8 + Math.floor(Math.random() * Math.max(40, WATER_Y - HUD_H - 32)),
      phase: Math.random() * Math.PI * 2,
      speed: 1.5 + Math.random() * 2.5,
      size: Math.random() > 0.8 ? 2 : 1,
    }));
  }

  const touchControlsEl = document.getElementById('touch-controls');
  let touchDetected = false;

  function shouldShowTouchControls() {
    const hasTouch =
      touchDetected ||
      ('ontouchstart' in window) ||
      (navigator.maxTouchPoints > 0) ||
      (navigator.msMaxTouchPoints > 0);
    const isCoarseOrNoHover =
      window.matchMedia('(any-pointer: coarse)').matches ||
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none)').matches;
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isMobileViewport = window.innerWidth <= 820 && window.innerHeight <= 1000;

    return hasTouch || isCoarseOrNoHover || isMobileUA || isMobileViewport;
  }

  function updateTouchControlsVisibility() {
    const allowed = shouldShowTouchControls();
    document.body.classList.toggle('show-touch-controls', allowed);
    const activeState = state === 'COUNTDOWN' || state === 'PLAYING';
    touchControlsEl.classList.toggle('active', allowed && activeState);
  }

  window.addEventListener('touchstart', () => {
    touchDetected = true;
    updateTouchControlsVisibility();
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      touchDetected = true;
      updateTouchControlsVisibility();
    }
  }, { passive: true });

  document.addEventListener('fullscreenchange', updateTouchControlsVisibility);

  // Shared input state for keyboard and mobile controls
  const input = {
    left: false,
    right: false,
    flapHeld: false,
    flapJustPressed: false,
  };

  function handleKeyDown(e) {
    RetroAudio.unlock();
    const code = e.code;

    if (code === 'ArrowLeft' || code === 'KeyA') {
      input.left = true;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      input.right = true;
    } else if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      e.preventDefault();
      if (state === 'PLAYING') {
        if (!input.flapHeld) input.flapJustPressed = true;
        input.flapHeld = true;
      }
    } else if (code === 'KeyP' || code === 'Escape') {
      if (state === 'PLAYING') {
        state = 'PAUSED';
      } else if (state === 'PAUSED') {
        state = 'PLAYING';
      }
    }
  }

  function handleKeyUp(e) {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') input.left = false;
    else if (code === 'ArrowRight' || code === 'KeyD') input.right = false;
    else if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') input.flapHeld = false;
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);

  // Pointer-based continuous hold controls (supports touch and mouse without duplicate events)
  function bindPointerControl(id, prop, isFlap = false) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const activePointers = new Set();

    const startHold = (e) => {
      e.preventDefault();
      e.stopPropagation();
      RetroAudio.unlock();
      if (e.pointerType === 'touch') touchDetected = true;

      activePointers.add(e.pointerId);
      if (btn.setPointerCapture) {
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      }

      if (isFlap && !input[prop]) {
        input.flapJustPressed = true;
      }
      input[prop] = true;
      btn.classList.add('pressed');
    };

    const endHold = (e) => {
      e.preventDefault();
      e.stopPropagation();
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        input[prop] = false;
        btn.classList.remove('pressed');
      }
    };

    btn.addEventListener('pointerdown', startHold, { passive: false });
    btn.addEventListener('pointerup', endHold, { passive: false });
    btn.addEventListener('pointercancel', endHold, { passive: false });
    btn.addEventListener('pointerleave', (e) => {
      if (activePointers.has(e.pointerId)) {
        endHold(e);
      }
    }, { passive: false });

    // Prevent browser scrolling/zooming on touch
    btn.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    btn.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  bindPointerControl('touch-left', 'left');
  bindPointerControl('touch-right', 'right');
  bindPointerControl('touch-flap', 'flapHeld', true);

  // Game State
  let state = 'COUNTDOWN';
  let countdownElapsed = 0;
  let lastCountdownLabel = '';

  let score = 0;
  let timeLeft = SURVIVAL_DURATION;
  let survivalElapsed = 0;
  let survivalScoreTimer = 0;
  let botSpawnTimer = BOT_SPAWN_INTERVAL;
  let enemiesPopped = 0;
  let collectibleSpawnTimer = 5.0;

  let platforms = [];
  let player = null;
  let enemies = [];
  let collectibles = [];
  let particles = [];
  let popups = [];
  let waterPhase = 0;
  let shakeTimer = 0;
  let flashTimer = 0;

  function syncCanvasSize() {
    const dims = GameLevels.computeDimensionsForViewport(window.innerWidth, window.innerHeight);
    if (canvas.width !== dims.width || canvas.height !== dims.height) {
      canvas.width = dims.width;
      canvas.height = dims.height;
      ctx.imageSmoothingEnabled = false;
      rebuildStars();

      platforms = GameLevels.buildPlatforms();
      if (player) {
        player.x = Math.max(0, Math.min(dims.width - player.w, player.x));
        player.y = Math.min(dims.waterY - player.h - 4, player.y);
      }
      for (const e of enemies) {
        e.x = Math.max(0, Math.min(dims.width - e.w, e.x));
        e.y = Math.min(dims.waterY - e.h - 4, e.y);
      }
    } else if (stars.length === 0) {
      rebuildStars();
    }
    updateTouchControlsVisibility();
  }

  window.addEventListener('resize', syncCanvasSize);

  function addScore(pts, x, y, textOverride = null, color = '#ffd54f') {
    score += pts;
    if (x !== undefined && y !== undefined) {
      popups.push(new GameEntities.FloatingText(x, y, textOverride || `+${pts}`, color));
    }
  }

  function spawnPopParticles(x, y, color = '#ff5252', count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 50 + Math.random() * 95;
      particles.push(
        new GameEntities.Particle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 30, color, 0.42, 3)
      );
    }
  }

  function spawnSplash(x, y) {
    for (let i = 0; i < 16; i++) {
      const vx = (Math.random() - 0.5) * 180;
      const vy = -80 - Math.random() * 140;
      particles.push(new GameEntities.Particle(x, y - 4, vx, vy, '#40e0ff', 0.55, 3));
    }
  }

  function spawnCollectible(x, y) {
    const themes = ['cyan', 'gold', 'green', 'player'];
    const theme = themes[Math.floor(Math.random() * themes.length)];
    collectibles.push(new GameEntities.CollectibleBalloon(x, y, theme));
  }

  function startCountdownRun() {
    syncCanvasSize();
    score = 0;
    timeLeft = SURVIVAL_DURATION;
    survivalElapsed = 0;
    survivalScoreTimer = 0;
    botSpawnTimer = BOT_SPAWN_INTERVAL;
    enemiesPopped = 0;
    collectibleSpawnTimer = 5.0;

    collectibles = [];
    particles = [];
    popups = [];
    input.left = false;
    input.right = false;
    input.flapHeld = false;
    input.flapJustPressed = false;

    const data = GameLevels.getArena();
    platforms = data.platforms;
    player = new GameEntities.Player(data.playerSpawn.x, data.playerSpawn.y);
    enemies = data.enemies.map((cfg) => new GameEntities.Enemy(cfg));

    countdownElapsed = 0;
    lastCountdownLabel = '';
    state = 'COUNTDOWN';
    updateTouchControlsVisibility();
  }

  function clearInputs() {
    input.left = false;
    input.right = false;
    input.flapHeld = false;
    input.flapJustPressed = false;
    document.querySelectorAll('.touch-btn').forEach((b) => b.classList.remove('pressed'));
  }

  function triggerGameOver() {
    state = 'GAME_OVER';
    clearInputs();
    updateTouchControlsVisibility();
    RetroAudio.playGameOver();
  }

  function triggerSurvived() {
    state = 'VICTORY';
    clearInputs();
    updateTouchControlsVisibility();
    RetroAudio.playStageClear();
  }

  function resolveCombat() {
    if (!player || player.dead) return;

    for (const e of enemies) {
      if (e.dead || e.state === 'falling') continue;

      const dx = GameEntities.wrappedDeltaX(player.x, player.w, e.x, e.w);
      const dy = (player.y + player.h * 0.5) - (e.y + e.h * 0.5);

      if (Math.abs(dx) < 24 && Math.abs(dy) < 34) {
        if (e.state === 'parachute' || e.state === 'inflate') {
          e.state = 'falling';
          e.vx = dx > 0 ? -80 : 80;
          e.vy = -75;
          enemiesPopped++;
          shakeTimer = 0.14;
          addScore(500, e.x + 12, e.y, '+500 POP!', '#40e0ff');
          spawnPopParticles(e.x + 12, e.y + 12, '#fcfcfc', 12);
          RetroAudio.playEnemyEliminated();
          continue;
        }

        if (dy < -7) {
          if (e.invulnTimer <= 0) {
            e.balloons--;
            e.invulnTimer = 0.45;
            player.vy = -175;
            enemiesPopped++;
            shakeTimer = 0.14;
            RetroAudio.playPop();
            const popColor = e.tier === 'gold' ? '#ffd54f' : e.tier === 'green' ? '#43d957' : e.tier === 'orange' ? '#ff9800' : '#ff4da6';
            spawnPopParticles(e.x + 12, e.y - 8, popColor, 14);
            addScore(250, e.x + 12, e.y - 10, '+250 POP!', '#ffd54f');

            if (e.balloons <= 0) {
              e.state = 'parachute';
              e.vy = 35;
            } else {
              e.vy = 85;
            }
          }
        } else if (dy > 9) {
          if (player.invulnTimer <= 0 && player.balloons > 0) {
            player.balloons--;
            player.invulnTimer = 1.25;
            player.vy = 90;
            e.vy = -145;
            flashTimer = 0.15;
            RetroAudio.playHurt();
            spawnPopParticles(player.x + 12, player.y - 8, '#ff5252', 14);

            if (player.balloons <= 0) {
              player.dead = true;
              triggerGameOver();
              return;
            }
          }
        } else {
          const pushDir = dx >= 0 ? 1 : -1;
          player.vx = pushDir * 145;
          e.vx = -pushDir * 135;
          player.vy = Math.min(player.vy, -45);
          e.vy = Math.min(e.vy, -45);
          RetroAudio.playBump();
        }
      }
    }

    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.dead || a.state !== 'fly') continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.dead || b.state !== 'fly') continue;

        const dx = GameEntities.wrappedDeltaX(a.x, a.w, b.x, b.w);
        const dy = (a.y + a.h * 0.5) - (b.y + b.h * 0.5);
        if (Math.abs(dx) < 22 && Math.abs(dy) < 30) {
          if (dy < -8 && b.invulnTimer <= 0) {
            b.balloons--;
            b.invulnTimer = 0.5;
            a.vy = -135;
            spawnPopParticles(b.x + 12, b.y - 8, '#ff4da6', 8);
            RetroAudio.playPop();
            if (b.balloons <= 0) {
              b.state = 'parachute';
              b.vy = 35;
            }
          } else if (dy > 8 && a.invulnTimer <= 0) {
            a.balloons--;
            a.invulnTimer = 0.5;
            b.vy = -135;
            spawnPopParticles(a.x + 12, a.y - 8, '#ff4da6', 8);
            RetroAudio.playPop();
            if (a.balloons <= 0) {
              a.state = 'parachute';
              a.vy = 35;
            }
          } else {
            const push = dx >= 0 ? 1 : -1;
            a.vx = push * 110;
            b.vx = -push * 110;
          }
        }
      }
    }

    for (const c of collectibles) {
      if (!c.alive) continue;
      const dx = GameEntities.wrappedDeltaX(player.x, player.w, c.x, c.w);
      const dy = (player.y + player.h * 0.5) - (c.y + c.h * 0.5);
      if (Math.abs(dx) < 24 && Math.abs(dy) < 26) {
        c.alive = false;
        if (player.balloons < GameEntities.MAX_BALLOONS) {
          player.balloons++;
          addScore(200, c.x + 9, c.y, '+1 BALLOON!', '#43d957');
        } else {
          addScore(200, c.x + 9, c.y, '+200 MAX!', '#40e0ff');
        }
        spawnPopParticles(c.x + 9, c.y + 9, '#40e0ff', 10);
        RetroAudio.playBubble();
      }
    }
  }

  function getCountdownInfo() {
    if (countdownElapsed < 1.0) return { label: '3', progress: countdownElapsed };
    if (countdownElapsed < 2.0) return { label: '2', progress: countdownElapsed - 1.0 };
    if (countdownElapsed < 3.0) return { label: '1', progress: countdownElapsed - 2.0 };
    return { label: 'GO!', progress: (countdownElapsed - 3.0) / 0.7 };
  }

  function update(dt) {
    const W = GameLevels.WIDTH;
    const WATER_Y = GameLevels.WATER_Y;
    waterPhase += dt * 3.5;
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);

    updateTouchControlsVisibility();

    const isEnded = state === 'GAME_OVER' || state === 'VICTORY';
    if (isEnded || state === 'PAUSED') {
      input.flapJustPressed = false;
      return;
    }

    if (state === 'COUNTDOWN') {
      countdownElapsed += dt;
      const info = getCountdownInfo();
      if (info.label !== lastCountdownLabel) {
        lastCountdownLabel = info.label;
        if (info.label === 'GO!') RetroAudio.playMenuSelect();
        else RetroAudio.playMenuMove();
      }
      if (countdownElapsed >= 3.7) {
        state = 'PLAYING';
      }
      input.flapJustPressed = false;
      return;
    }

    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => p.life > 0);
    popups.forEach((p) => p.update(dt));
    popups = popups.filter((p) => p.life > 0);

    timeLeft = Math.max(0, timeLeft - dt);
    survivalElapsed = SURVIVAL_DURATION - timeLeft;
    survivalScoreTimer += dt;
    if (survivalScoreTimer >= 1.0) {
      survivalScoreTimer -= 1.0;
      addScore(10);
    }

    if (timeLeft <= 0) {
      survivalElapsed = SURVIVAL_DURATION;
      addScore(1000);
      triggerSurvived();
      return;
    }

    botSpawnTimer -= dt;
    if (botSpawnTimer <= 0) {
      botSpawnTimer += BOT_SPAWN_INTERVAL;
      if (enemies.length < MAX_ACTIVE_BOTS) {
        const cfg = GameLevels.createSafeBotSpawn(player.x, player.y, survivalElapsed);
        enemies.push(new GameEntities.Enemy(cfg));
        spawnPopParticles(cfg.x + 12, cfg.y + 12, '#ffd54f', 8);
      }
    }

    collectibleSpawnTimer -= dt;
    if (collectibleSpawnTimer <= 0) {
      const rx = 32 + Math.random() * Math.max(40, W - 64);
      spawnCollectible(rx, WATER_Y - 26);
      collectibleSpawnTimer = 6.0;
    }

    player.update(dt, input, platforms, spawnSplash);
    if (player.dead || player.balloons <= 0) {
      triggerGameOver();
      return;
    }

    enemies.forEach((e) => e.update(dt, player, platforms, spawnSplash, (x, y) => {
      addScore(300, x + 10, y - 10, '+300', '#ffd54f');
      spawnCollectible(x, y);
    }));
    collectibles.forEach((c) => c.update(dt));

    resolveCombat();
    if (state !== 'PLAYING') return;

    enemies = enemies.filter((e) => !e.dead);
    collectibles = collectibles.filter((c) => c.alive);
    input.flapJustPressed = false;
  }

  function drawBackground() {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const WATER_Y = GameLevels.WATER_Y;

    // Retro banded night-sky depth gradient
    ctx.fillStyle = '#040614';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#070b22';
    ctx.fillRect(0, Math.round(H * 0.35), W, Math.round(H * 0.35));
    ctx.fillStyle = '#0b1230';
    ctx.fillRect(0, Math.round(WATER_Y - 60), W, 60);

    const t = performance.now() * 0.002;
    for (const s of stars) {
      const pulse = Math.sin(t * s.speed + s.phase);
      const bright = pulse > 0.25;
      if (bright && s.size === 2) {
        // Subtle pixel star glow
        ctx.fillStyle = 'rgba(207, 216, 220, 0.25)';
        ctx.fillRect(s.x - 1, s.y, 4, 2);
        ctx.fillRect(s.x, s.y - 1, 2, 4);
      }
      ctx.fillStyle = bright ? '#e3f2fd' : '#37474f';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
  }

  function drawPlatforms() {
    for (const p of platforms) {
      // Subtle drop shadow underneath platform
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(p.x + 2, p.y + p.h, p.w - 2, 3);

      // Base texture
      ctx.fillStyle = p.style === 'grass' ? '#5d4037' : '#303f9f';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Top edge & highlight
      if (p.style === 'grass') {
        ctx.fillStyle = '#43d957';
        ctx.fillRect(p.x, p.y, p.w, 4);
        ctx.fillStyle = '#a5f59c';
        ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 1);
        // Little grass overhang pixels
        ctx.fillStyle = '#2e7d32';
        for (let gx = p.x + 6; gx < p.x + p.w - 6; gx += 12) {
          ctx.fillRect(gx, p.y + 4, 3, 2);
        }
      } else {
        ctx.fillStyle = '#5c6bc0';
        ctx.fillRect(p.x, p.y, p.w, 4);
        ctx.fillStyle = '#9fa8da';
        ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 1);
      }

      ctx.strokeStyle = '#090a14';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.fillStyle = '#090a14';
      for (let bx = p.x + 16; bx < p.x + p.w - 4; bx += 16) {
        ctx.fillRect(bx, p.y + 4, 2, p.h - 5);
      }
    }
  }

  function drawWater() {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const WATER_Y = GameLevels.WATER_Y;

    ctx.fillStyle = '#0a3880';
    ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

    // Animated pixel wave crests & foam highlights
    for (let x = 0; x < W; x += 8) {
      const waveOffset = Math.round(Math.sin(waterPhase + x * 0.08) * 2);
      ctx.fillStyle = '#40e0ff';
      ctx.fillRect(x, WATER_Y + waveOffset, 6, 3);
      ctx.fillStyle = '#b2ebf2';
      ctx.fillRect(x + 1, WATER_Y + waveOffset, 3, 1);
    }

    // Secondary wave & starlight water reflections
    for (let x = 4; x < W; x += 14) {
      const waveOffset = Math.round(Math.cos(waterPhase + x * 0.07) * 2);
      ctx.fillStyle = '#1976d2';
      ctx.fillRect(x, WATER_Y + 9 + waveOffset, 9, 2);
      if ((x + Math.floor(waterPhase * 3)) % 28 < 6) {
        ctx.fillStyle = 'rgba(178, 235, 242, 0.45)';
        ctx.fillRect(x + 2, WATER_Y + 17 + waveOffset, 4, 2);
      }
    }
  }

  function drawHUD() {
    const W = GameLevels.WIDTH;
    const HUD_H = GameLevels.HUD_HEIGHT;

    ctx.fillStyle = '#090b1a';
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = '#3949ab';
    ctx.fillRect(0, HUD_H - 3, W, 2);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, HUD_H - 1, W, 1);

    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textBaseline = 'middle';

    const drawHudText = (text, x, y, color, align) => {
      ctx.textAlign = align;
      ctx.fillStyle = '#000';
      ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };

    drawHudText(`SCORE ${String(score).padStart(6, '0')}`, 12, 16, '#ffd54f', 'left');

    const secs = Math.ceil(timeLeft);
    const urgent = state === 'PLAYING' && secs <= 15 && Math.floor(performance.now() / 250) % 2 === 0;
    drawHudText(`TIME ${String(secs).padStart(2, '0')}s`, W * 0.52, 16, urgent ? '#ff5252' : '#40e0ff', 'center');

    const count = player ? Math.max(0, player.balloons) : 0;
    const miniBalloon = PixelSprites.getBalloon('player', 1);
    const startX = W - 76;
    for (let i = 0; i < count; i++) {
      ctx.drawImage(miniBalloon, startX + i * 11, 11);
    }
    drawHudText(`x${count}`, W - 12, 16, '#ff8a80', 'right');
  }

  function drawCountdown() {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const { label, progress } = getCountdownInfo();
    const scale = 1 + 0.35 * Math.max(0, 1 - progress * 1.8);
    const color = label === 'GO!' ? '#43d957' : '#ffd54f';

    ctx.save();
    ctx.translate(W * 0.5, H * 0.5 - 6);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px "Courier New", monospace';
    ctx.fillStyle = '#000';
    ctx.fillText(label, 4, 4);
    ctx.fillStyle = '#1a237e';
    ctx.fillText(label, 2, 2);
    ctx.fillStyle = color;
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  function drawEndScreen(title, color) {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const boxW = Math.min(W - 24, 344);
    const boxH = 196;
    const boxX = Math.round(W * 0.5 - boxW * 0.5);
    const boxY = Math.round(H * 0.5 - boxH * 0.5);

    // Polished retro pixel-art panel with double border & corner rivets
    ctx.fillStyle = 'rgba(6, 8, 24, 0.94)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 5, boxY + 5, boxW - 10, boxH - 10);

    // Corner rivets
    ctx.fillStyle = color;
    ctx.fillRect(boxX + 7, boxY + 7, 3, 3);
    ctx.fillRect(boxX + boxW - 10, boxY + 7, 3, 3);
    ctx.fillRect(boxX + 7, boxY + boxH - 10, 3, 3);
    ctx.fillRect(boxX + boxW - 10, boxY + boxH - 10, 3, 3);

    ctx.textAlign = 'center';
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.fillStyle = '#000';
    ctx.fillText(title, W * 0.5 + 2, boxY + 48);
    ctx.fillStyle = color;
    ctx.fillText(title, W * 0.5, boxY + 46);

    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.fillStyle = '#ffd54f';
    ctx.fillText(`SCORE: ${score}`, W * 0.5, boxY + 94);

    const survivedStr = state === 'VICTORY' ? '90s' : `${Math.floor(survivalElapsed)}s`;
    ctx.fillStyle = '#40e0ff';
    ctx.fillText(`TIME SURVIVED: ${survivedStr}`, W * 0.5, boxY + 126);

    ctx.fillStyle = '#43d957';
    ctx.fillText(`ENEMIES POPPED: ${enemiesPopped}`, W * 0.5, boxY + 158);
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const mag = Math.ceil((shakeTimer / 0.14) * 3);
      ctx.translate(
        Math.round((Math.random() - 0.5) * 2 * mag),
        Math.round((Math.random() - 0.5) * 2 * mag)
      );
    }

    drawBackground();
    drawPlatforms();

    collectibles.forEach((c) => c.draw(ctx));
    enemies.forEach((e) => e.draw(ctx));
    if (player) player.draw(ctx);

    drawWater();

    particles.forEach((p) => p.draw(ctx));
    popups.forEach((p) => p.draw(ctx));
    ctx.restore();

    if (flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 82, 82, ${(flashTimer / 0.15) * 0.32})`;
      ctx.fillRect(0, 0, GameLevels.WIDTH, GameLevels.HEIGHT);
    }

    drawHUD();

    if (state === 'COUNTDOWN') {
      drawCountdown();
    } else if (state === 'PAUSED') {
      drawEndScreen('PAUSED', '#ffd54f');
    } else if (state === 'GAME_OVER') {
      drawEndScreen('GAME OVER', '#ff5252');
    } else if (state === 'VICTORY') {
      drawEndScreen('SURVIVED!', '#43d957');
    }
  }

  // Fixed-timestep 60Hz game loop
  const FIXED_DT = 1 / 60;
  let lastTime = performance.now();
  let accumulator = 0;

  function loop(now) {
    const frameDt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += frameDt;

    while (accumulator >= FIXED_DT) {
      update(FIXED_DT);
      accumulator -= FIXED_DT;
    }

    render();
    requestAnimationFrame(loop);
  }

  startCountdownRun();
  requestAnimationFrame(loop);
})();
