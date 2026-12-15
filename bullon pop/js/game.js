// Main Game Loop, Adaptive Canvas, 3-2-1-GO Countdown, 90s Survival & Frozen End Screen
(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const SURVIVAL_DURATION = 90;
  const BOT_SPAWN_INTERVAL = 5.0;
  const MAX_ACTIVE_BOTS = 8;

  let stars = [];
  let clouds = [];
  let waterBubbles = [];
  let bgCanvas = null;
  let currentDpr = Math.min(2.5, window.devicePixelRatio || 1);

  function rebuildStars() {
    const W = GameLevels.WIDTH;
    const WATER_Y = GameLevels.WATER_Y;
    const HUD_H = GameLevels.HUD_HEIGHT;
    stars = Array.from({ length: 72 }, (_, i) => ({
      x: Math.random() * W,
      y: HUD_H + 8 + Math.random() * Math.max(40, WATER_Y - HUD_H - 48),
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.5,
      layer: i % 5 === 0 ? 2 : i % 2 === 0 ? 1 : 0,
    }));

    clouds = Array.from({ length: 4 }, (_, i) => ({
      x: (W / 4) * i + Math.random() * 40,
      y: HUD_H + 30 + (i % 2) * 36,
      w: 62 + (i % 3) * 20,
      speed: 5 + (i % 2) * 3,
    }));

    waterBubbles = Array.from({ length: 12 }, () => ({
      x: Math.random() * W,
      y: WATER_Y + 8 + Math.random() * 20,
      r: 1.2 + Math.random() * 1.6,
      speed: 8 + Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
    }));

    rebuildBackdrop();
  }

  function rebuildBackdrop() {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const WATER_Y = GameLevels.WATER_Y;
    const dpr = currentDpr;

    bgCanvas = document.createElement('canvas');
    bgCanvas.width = Math.round(W * dpr);
    bgCanvas.height = Math.round(H * dpr);
    const bctx = bgCanvas.getContext('2d');
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Smooth atmospheric twilight-to-midnight sky gradient
    const skyGrad = bctx.createLinearGradient(0, 0, 0, WATER_Y);
    skyGrad.addColorStop(0, '#070b24');
    skyGrad.addColorStop(0.5, '#0f1b4c');
    skyGrad.addColorStop(1, '#1e3a8a');
    bctx.fillStyle = skyGrad;
    bctx.fillRect(0, 0, W, H);

    // Soft glowing crescent moon
    const moonX = W * 0.82;
    const moonY = GameLevels.HUD_HEIGHT + 38;
    const moonGlow = bctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 38);
    moonGlow.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
    moonGlow.addColorStop(0.5, 'rgba(254, 240, 138, 0.10)');
    moonGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    bctx.fillStyle = moonGlow;
    bctx.beginPath();
    bctx.arc(moonX, moonY, 38, 0, Math.PI * 2);
    bctx.fill();

    // Smooth crescent moon body (drawn onto temp layer to cut clean crescent)
    bctx.save();
    bctx.fillStyle = '#fef08a';
    bctx.beginPath();
    bctx.arc(moonX, moonY, 13, 0, Math.PI * 2);
    bctx.fill();
    bctx.fillStyle = '#0a1236';
    bctx.beginPath();
    bctx.arc(moonX + 5.5, moonY - 3, 11, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();

    // Smooth distant mountain range 1 (far atmospheric peaks)
    bctx.fillStyle = 'rgba(15, 23, 62, 0.78)';
    bctx.beginPath();
    bctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 12) {
      const h = 34 + Math.sin(x * 0.016) * 20 + Math.cos(x * 0.038) * 10;
      bctx.lineTo(x, WATER_Y - h);
    }
    bctx.lineTo(W, WATER_Y);
    bctx.closePath();
    bctx.fill();

    // Smooth closer mountain range 2 with soft moonlight rim
    const mGrad = bctx.createLinearGradient(0, WATER_Y - 40, 0, WATER_Y);
    mGrad.addColorStop(0, '#1e295b');
    mGrad.addColorStop(1, '#11183c');
    bctx.fillStyle = mGrad;
    bctx.beginPath();
    bctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 10) {
      const h = 18 + Math.sin(x * 0.025 + 1.4) * 13 + Math.cos(x * 0.052) * 6;
      bctx.lineTo(x, WATER_Y - h);
    }
    bctx.lineTo(W, WATER_Y);
    bctx.closePath();
    bctx.fill();

    bctx.strokeStyle = 'rgba(147, 197, 253, 0.22)';
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const h = 18 + Math.sin(x * 0.025 + 1.4) * 13 + Math.cos(x * 0.052) * 6;
      if (x === 0) bctx.moveTo(x, WATER_Y - h);
      else bctx.lineTo(x, WATER_Y - h);
    }
    bctx.stroke();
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
    currentDpr = Math.min(2.5, window.devicePixelRatio || 1);
    const targetW = Math.round(dims.width * currentDpr);
    const targetH = Math.round(dims.height * currentDpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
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
    particles.push(new GameEntities.PopRing(x, y, color));
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 50 + Math.random() * 95;
      particles.push(
        new GameEntities.Particle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 30, color, 0.45, 3)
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

    // Subtle drifting clouds & underwater bubbles
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > W + 20) c.x = -c.w - 20;
    }
    for (const wb of waterBubbles) {
      wb.y -= wb.speed * dt;
      if (wb.y < WATER_Y + 3) {
        wb.y = GameLevels.HEIGHT - 2;
        wb.x = Math.floor(Math.random() * W);
      }
    }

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
    if (bgCanvas) {
      ctx.drawImage(bgCanvas, 0, 0, W, H);
    }

    // Soft glowing stars
    const t = performance.now() * 0.002;
    for (const s of stars) {
      const pulse = Math.sin(t * s.speed + s.phase);
      if (s.layer === 2 && pulse > 0.1) {
        const glow = ctx.createRadialGradient(s.x, s.y, 0.5, s.x, s.y, 5);
        glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        glow.addColorStop(0.4, 'rgba(186, 230, 253, 0.4)');
        glow.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = s.layer === 1
          ? `rgba(226, 232, 240, ${0.45 + 0.45 * Math.max(0, pulse)})`
          : `rgba(148, 163, 184, ${0.25 + 0.35 * Math.max(0, pulse)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.layer === 1 ? 1.2 : 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft fluffy drifting clouds
    for (const c of clouds) {
      ctx.save();
      ctx.fillStyle = 'rgba(203, 213, 225, 0.12)';
      ctx.beginPath();
      ctx.arc(c.x + c.w * 0.25, c.y + 8, 9, 0, Math.PI * 2);
      ctx.arc(c.x + c.w * 0.5, c.y + 4, 12, 0, Math.PI * 2);
      ctx.arc(c.x + c.w * 0.75, c.y + 8, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlatforms() {
    for (const p of platforms) {
      ctx.save();
      // Soft drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.roundRect(p.x + 2, p.y + 4, p.w, p.h, 6);
      ctx.fill();

      if (p.style === 'grass') {
        // Smooth rounded earth base
        const earthGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        earthGrad.addColorStop(0, '#8d6e63');
        earthGrad.addColorStop(1, '#4e342e');
        ctx.fillStyle = earthGrad;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();

        // Lush rounded grass top cap
        const grassGrad = ctx.createLinearGradient(0, p.y, 0, p.y + 7);
        grassGrad.addColorStop(0, '#86efac');
        grassGrad.addColorStop(0.45, '#22c55e');
        grassGrad.addColorStop(1, '#15803d');
        ctx.fillStyle = grassGrad;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, 7, [6, 6, 3, 3]);
        ctx.fill();

        // Soft glossy highlight along top edge
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x + 6, p.y + 1.5);
        ctx.lineTo(p.x + p.w - 6, p.y + 1.5);
        ctx.stroke();
      } else {
        // Smooth polished sky-stone platform
        const stoneGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        stoneGrad.addColorStop(0, '#818cf8');
        stoneGrad.addColorStop(0.28, '#4f46e5');
        stoneGrad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = stoneGrad;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();

        // Subtle stone tile dividers
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 1.2;
        for (let bx = p.x + 18; bx < p.x + p.w - 8; bx += 18) {
          ctx.beginPath();
          ctx.moveTo(bx, p.y + 3);
          ctx.lineTo(bx, p.y + p.h - 2);
          ctx.stroke();
        }

        // Top rim light
        ctx.strokeStyle = 'rgba(224, 231, 255, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x + 6, p.y + 1.5);
        ctx.lineTo(p.x + p.w - 6, p.y + 1.5);
        ctx.stroke();
      }

      // Clean outline
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 6);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWater() {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const WATER_Y = GameLevels.WATER_Y;

    ctx.save();
    // Smooth flowing wave path
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 8) {
      const waveY = WATER_Y + Math.sin(waterPhase + x * 0.045) * 2.5;
      ctx.lineTo(x, waveY);
    }
    ctx.lineTo(W, H);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, WATER_Y - 2, 0, H);
    waterGrad.addColorStop(0, 'rgba(56, 189, 248, 0.88)');
    waterGrad.addColorStop(0.35, 'rgba(2, 132, 199, 0.92)');
    waterGrad.addColorStop(1, 'rgba(12, 74, 110, 0.98)');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Glossy wave crest highlight
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const waveY = WATER_Y + Math.sin(waterPhase + x * 0.045) * 2.5;
      if (x === 0) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();

    // Soft underwater ripples & reflections
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.lineWidth = 1.5;
    for (let x = 12; x < W; x += 36) {
      const ry = WATER_Y + 11 + Math.cos(waterPhase + x * 0.05) * 2;
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x + 14, ry);
      ctx.stroke();
    }

    // Smooth rising bubbles
    for (const wb of waterBubbles) {
      const bx = wb.x + Math.sin(waterPhase + wb.phase) * 2.5;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.6)';
      ctx.beginPath();
      ctx.arc(bx, wb.y, wb.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHUD() {
    const W = GameLevels.WIDTH;
    const HUD_H = GameLevels.HUD_HEIGHT;

    const hudGrad = ctx.createLinearGradient(0, 0, 0, HUD_H);
    hudGrad.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
    hudGrad.addColorStop(1, 'rgba(15, 23, 42, 0.78)');
    ctx.fillStyle = hudGrad;
    ctx.fillRect(0, 0, W, HUD_H);

    ctx.strokeStyle = 'rgba(99, 102, 241, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, HUD_H - 1);
    ctx.lineTo(W, HUD_H - 1);
    ctx.stroke();

    ctx.font = '800 14px "Trebuchet MS", system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    const drawHudText = (text, x, y, color, align) => {
      ctx.textAlign = align;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };

    drawHudText(`SCORE ${String(score).padStart(6, '0')}`, 14, 17, '#fde047', 'left');

    const secs = Math.ceil(timeLeft);
    const urgent = state === 'PLAYING' && secs <= 15 && Math.floor(performance.now() / 250) % 2 === 0;
    drawHudText(`TIME ${String(secs).padStart(2, '0')}s`, W * 0.52, 17, urgent ? '#f87171' : '#38bdf8', 'center');

    const count = player ? Math.max(0, player.balloons) : 0;
    const startX = W - 66;
    for (let i = 0; i < count; i++) {
      CartoonArt.drawBalloon(ctx, startX + i * 11, 15, 4.5, 5.5, 'player');
    }
    drawHudText(`x${count}`, W - 12, 17, '#fca5a5', 'right');
  }

  function drawCountdown() {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const { label, progress } = getCountdownInfo();
    const scale = 1 + 0.35 * Math.max(0, 1 - progress * 1.8);
    const color = label === 'GO!' ? '#4ade80' : '#fde047';

    ctx.save();
    ctx.translate(W * 0.5, H * 0.5 - 6);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 66px "Trebuchet MS", system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  function drawEndScreen(title, color) {
    const W = GameLevels.WIDTH;
    const H = GameLevels.HEIGHT;
    const boxW = Math.min(W - 24, 344);
    const boxH = 196;
    const boxX = W * 0.5 - boxW * 0.5;
    const boxY = H * 0.5 - boxH * 0.5;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 40, 0.92)';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 16);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 16);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(boxX + 6, boxY + 6, boxW - 12, boxH - 12, 12);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 30px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillText(title, W * 0.5 + 1.5, boxY + 48);
    ctx.fillStyle = color;
    ctx.fillText(title, W * 0.5, boxY + 46);

    ctx.font = '700 16px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`SCORE: ${score}`, W * 0.5, boxY + 94);

    const survivedStr = state === 'VICTORY' ? '90s' : `${Math.floor(survivalElapsed)}s`;
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`TIME SURVIVED: ${survivedStr}`, W * 0.5, boxY + 126);

    ctx.fillStyle = '#4ade80';
    ctx.fillText(`ENEMIES POPPED: ${enemiesPopped}`, W * 0.5, boxY + 158);
    ctx.restore();
  }

  function render() {
    ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.save();
    if (shakeTimer > 0) {
      const mag = (shakeTimer / 0.14) * 3;
      ctx.translate(
        (Math.random() - 0.5) * 2 * mag,
        (Math.random() - 0.5) * 2 * mag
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
      ctx.fillStyle = `rgba(239, 68, 68, ${(flashTimer / 0.15) * 0.28})`;
      ctx.fillRect(0, 0, GameLevels.WIDTH, GameLevels.HEIGHT);
    }

    drawHUD();

    if (state === 'COUNTDOWN') {
      drawCountdown();
    } else if (state === 'PAUSED') {
      drawEndScreen('PAUSED', '#fde047');
    } else if (state === 'GAME_OVER') {
      drawEndScreen('GAME OVER', '#f87171');
    } else if (state === 'VICTORY') {
      drawEndScreen('SURVIVED!', '#4ade80');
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
