// Main Game Loop, State Machine, HUD, Rendering & Input
(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const W = GameLevels.WIDTH;
  const H = GameLevels.HEIGHT;
  const WATER_Y = GameLevels.WATER_Y;
  const HUD_H = GameLevels.HUD_HEIGHT;

  // Starfield background
  const stars = Array.from({ length: 48 }, () => ({
    x: Math.floor(Math.random() * W),
    y: HUD_H + 8 + Math.floor(Math.random() * (WATER_Y - HUD_H - 40)),
    phase: Math.random() * Math.PI * 2,
    speed: 1.5 + Math.random() * 2.5,
    size: Math.random() > 0.8 ? 2 : 1,
  }));

  // Touch device detection (strictly hidden on desktop PC)
  const isTouchDevice =
    ('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
    window.matchMedia('(pointer: coarse)').matches;
  if (isTouchDevice) {
    document.body.classList.add('is-touch-device');
  }
  const touchControlsEl = document.getElementById('touch-controls');

  // Input state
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
      if (!input.flapHeld) input.flapJustPressed = true;
      input.flapHeld = true;

      if (state === 'TITLE') {
        startSelectedMode();
      } else if (state === 'GAME_OVER') {
        state = 'TITLE';
        RetroAudio.playMenuSelect();
      }
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      if (state === 'TITLE') {
        menuIndex = (menuIndex + 1) % 3;
        RetroAudio.playMenuMove();
      }
    } else if (code === 'Enter') {
      if (state === 'TITLE') {
        startSelectedMode();
      } else if (state === 'GAME_OVER') {
        state = 'TITLE';
        RetroAudio.playMenuSelect();
      }
    } else if (code === 'KeyP' || code === 'Escape') {
      if (state === 'PLAYING' || state === 'BONUS') {
        prevPlayState = state;
        state = 'PAUSED';
      } else if (state === 'PAUSED') {
        state = prevPlayState;
      }
    } else if (code === 'KeyM') {
      toggleSound();
    } else if (code === 'KeyF') {
      toggleFullscreen();
    }

    if (state === 'TITLE' && (code === 'ArrowUp' || code === 'KeyW')) {
      // Allow Up/W to cycle menu only when not starting via Space
      if (code === 'ArrowUp') {
        menuIndex = (menuIndex + 2) % 3;
        RetroAudio.playMenuMove();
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

  // Mobile touch bindings
  function bindTouchBtn(id, prop, isFlap = false) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const press = (e) => {
      e.preventDefault();
      RetroAudio.unlock();
      if (isFlap && !input[prop]) input.flapJustPressed = true;
      input[prop] = true;
      btn.classList.add('pressed');
    };
    const release = (e) => {
      e.preventDefault();
      input[prop] = false;
      btn.classList.remove('pressed');
    };
    btn.addEventListener('touchstart', press, { passive: false });
    btn.addEventListener('touchend', release, { passive: false });
    btn.addEventListener('touchcancel', release, { passive: false });
  }

  bindTouchBtn('touch-left', 'left');
  bindTouchBtn('touch-right', 'right');
  bindTouchBtn('touch-flap', 'flapHeld', true);

  // Canvas tap on title/gameover for mobile
  canvas.addEventListener('touchstart', (e) => {
    if (!isTouchDevice) return;
    RetroAudio.unlock();
    if (state === 'TITLE') {
      const rect = canvas.getBoundingClientRect();
      const ty = ((e.touches[0].clientY - rect.top) / rect.height) * H;
      if (ty > 220 && ty < 252) menuIndex = 0;
      else if (ty >= 252 && ty < 284) menuIndex = 1;
      else if (ty >= 284 && ty < 316) menuIndex = 2;
      startSelectedMode();
    } else if (state === 'GAME_OVER') {
      state = 'TITLE';
    }
  });

  // UI Buttons
  const btnSound = document.getElementById('btn-sound');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  function toggleSound() {
    const on = RetroAudio.toggle();
    btnSound.textContent = on ? 'SFX: ON' : 'SFX: OFF';
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  btnSound.addEventListener('click', () => {
    toggleSound();
    btnSound.blur();
  });

  btnFullscreen.addEventListener('click', () => {
    toggleFullscreen();
    btnFullscreen.blur();
  });

  // Game State
  let state = 'TITLE'; // TITLE | PLAYING | STAGE_CLEAR | BONUS_INTRO | BONUS | RESPAWN | GAME_OVER | PAUSED
  let prevPlayState = 'PLAYING';
  let mode = 'classic'; // classic | endless | bonus
  let menuIndex = 0;

  let score = 0;
  let highScore = Number(localStorage.getItem('sky_poppers_hi') || 0);
  let lives = 3;
  let stage = 1;
  let stateTimer = 0;

  let platforms = [];
  let player = null;
  let enemies = [];
  let bubbles = [];
  let bonusBalloons = [];
  let bonusPipes = [];
  let bonusSpawned = 0;
  let bonusPopped = 0;
  let bonusTotal = 20;
  let bonusSpawnTimer = 0;
  let particles = [];
  let popups = [];
  let currentSpawn = { x: 244, y: 316 };
  let endlessCooldown = 0;
  let waterPhase = 0;

  function addScore(pts, x, y, color = '#ffd54f') {
    score += pts;
    if (score > highScore) {
      highScore = score;
      localStorage.setItem('sky_poppers_hi', String(highScore));
    }
    if (x !== undefined && y !== undefined) {
      popups.push(new GameEntities.FloatingText(x, y, `+${pts}`, color));
    }
  }

  function spawnPopParticles(x, y, color = '#ff5252', count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 95;
      particles.push(
        new GameEntities.Particle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 30, color, 0.4, 3)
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

  function spawnBubble(x, y) {
    bubbles.push(new GameEntities.BonusBubble(x, y));
  }

  function startSelectedMode() {
    RetroAudio.playMenuSelect();
    score = 0;
    lives = 3;
    stage = 1;
    particles = [];
    popups = [];
    bubbles = [];

    if (menuIndex === 0) {
      mode = 'classic';
      loadClassicStage(stage);
      state = 'PLAYING';
    } else if (menuIndex === 1) {
      mode = 'endless';
      loadEndlessWave(stage);
      state = 'PLAYING';
    } else {
      mode = 'bonus';
      startBonusStage();
    }
  }

  function loadClassicStage(stageNum) {
    const data = GameLevels.getClassicStage(stageNum);
    platforms = data.platforms;
    currentSpawn = data.playerSpawn;
    player = new GameEntities.Player(currentSpawn.x, currentSpawn.y);
    enemies = data.enemies.map((cfg) => new GameEntities.Enemy(cfg));
    bubbles = [];
  }

  function loadEndlessWave(waveNum) {
    const data = GameLevels.getEndlessWave(waveNum);
    platforms = data.platforms;
    currentSpawn = data.playerSpawn;
    if (!player || player.dead) {
      player = new GameEntities.Player(currentSpawn.x, currentSpawn.y);
    } else {
      player.x = currentSpawn.x;
      player.y = currentSpawn.y;
      player.vx = 0;
      player.vy = 0;
      player.invulnTimer = 1.2;
    }
    enemies = data.enemies.map((cfg) => new GameEntities.Enemy(cfg));
    bubbles = [];
    endlessCooldown = 0;
  }

  function startBonusStage() {
    const data = GameLevels.getBonusStage();
    platforms = data.platforms;
    currentSpawn = data.playerSpawn;
    player = new GameEntities.Player(currentSpawn.x, currentSpawn.y);
    enemies = [];
    bubbles = [];
    bonusBalloons = [];
    bonusPipes = data.pipes;
    bonusSpawned = 0;
    bonusPopped = 0;
    bonusTotal = data.totalBalloons;
    bonusSpawnTimer = 0.5;
    state = 'BONUS_INTRO';
    stateTimer = 1.5;
    RetroAudio.playBonusStart();
  }

  function resolveCombat() {
    if (!player || player.dead) return;

    // Player vs Enemies
    for (const e of enemies) {
      if (e.dead || e.state === 'falling') continue;

      const dx = GameEntities.wrappedDeltaX(player.x, player.w, e.x, e.w);
      const dy = (player.y + player.h * 0.5) - (e.y + e.h * 0.5);

      const hitW = 24;
      const hitH = 34; // includes balloon height above head
      if (Math.abs(dx) < hitW && Math.abs(dy) < hitH) {
        // Touching parachuting or inflating enemy knocks them off!
        if (e.state === 'parachute' || e.state === 'inflate') {
          e.state = 'falling';
          e.vx = dx > 0 ? -75 : 75;
          e.vy = -70;
          addScore(750, e.x + 12, e.y, '#40e0ff');
          spawnPopParticles(e.x + 12, e.y + 12, '#fcfcfc', 8);
          RetroAudio.playEnemyEliminated();
          continue;
        }

        // Flying enemy: balloon-based vertical combat!
        if (dy < -8) {
          // Player is above enemy -> pop enemy's balloon!
          if (e.invulnTimer <= 0) {
            e.balloons--;
            e.invulnTimer = 0.45;
            player.vy = -175;
            RetroAudio.playPop();
            const popColor = e.tier === 'gold' ? '#ffd54f' : e.tier === 'green' ? '#43d957' : '#ff4da6';
            spawnPopParticles(e.x + 12, e.y - 8, popColor, 12);
            addScore(500, e.x + 12, e.y - 10, '#ffd54f');

            if (e.balloons <= 0) {
              e.state = 'parachute';
              e.vy = 35;
            } else {
              e.vy = 85;
            }
          }
        } else if (dy > 10) {
          // Enemy is above player -> pop player's balloon!
          if (player.invulnTimer <= 0 && player.balloons > 0) {
            player.balloons--;
            player.invulnTimer = 1.4;
            player.vy = 95;
            e.vy = -140;
            RetroAudio.playHurt();
            spawnPopParticles(player.x + 12, player.y - 8, '#ff5252', 12);
          }
        } else {
          // Side-by-side elastic bump (never instant kill)
          const pushDir = dx >= 0 ? 1 : -1;
          player.vx = pushDir * 145;
          e.vx = -pushDir * 135;
          player.vy = Math.min(player.vy, -45);
          e.vy = Math.min(e.vy, -45);
          RetroAudio.playBump();
        }
      }
    }

    // Player vs Bonus Bubbles
    for (const b of bubbles) {
      if (!b.alive) continue;
      const dx = GameEntities.wrappedDeltaX(player.x, player.w, b.x, b.w);
      const dy = (player.y + player.h * 0.5) - (b.y + b.h * 0.5);
      if (Math.abs(dx) < 22 && Math.abs(dy) < 24) {
        b.alive = false;
        addScore(500, b.x + 10, b.y, '#40e0ff');
        spawnPopParticles(b.x + 10, b.y + 10, '#40e0ff', 10);
        RetroAudio.playBubble();
      }
    }

    // Player vs Bonus Stage Balloons
    for (const bb of bonusBalloons) {
      if (!bb.alive) continue;
      const dx = GameEntities.wrappedDeltaX(player.x, player.w, bb.x, bb.w);
      const dy = (player.y + player.h * 0.5) - (bb.y + bb.h * 0.5);
      if (Math.abs(dx) < 22 && Math.abs(dy) < 24) {
        bb.alive = false;
        bonusPopped++;
        addScore(300, bb.x + 9, bb.y, '#ffd54f');
        spawnPopParticles(bb.x + 9, bb.y + 9, '#ffd54f', 10);
        RetroAudio.playPop();
      }
    }
  }

  function update(dt) {
    waterPhase += dt * 3.5;

    // Update particles & popups in all active states
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => p.life > 0);
    popups.forEach((p) => p.update(dt));
    popups = popups.filter((p) => p.life > 0);

    // Toggle mobile touch controls visibility
    if (isTouchDevice) {
      const showTouch = state === 'PLAYING' || state === 'BONUS';
      touchControlsEl.classList.toggle('active', showTouch);
    }

    if (state === 'TITLE' || state === 'GAME_OVER' || state === 'PAUSED') {
      input.flapJustPressed = false;
      return;
    }

    if (state === 'STAGE_CLEAR') {
      stateTimer -= dt;
      if (stateTimer <= 0) {
        stage++;
        if (mode === 'classic' && stage % 3 === 1 && stage > 1) {
          startBonusStage();
        } else if (mode === 'classic') {
          loadClassicStage(stage);
          state = 'PLAYING';
        } else {
          loadEndlessWave(stage);
          state = 'PLAYING';
        }
      }
      input.flapJustPressed = false;
      return;
    }

    if (state === 'BONUS_INTRO') {
      stateTimer -= dt;
      if (stateTimer <= 0) {
        state = 'BONUS';
      }
      input.flapJustPressed = false;
      return;
    }

    if (state === 'RESPAWN') {
      stateTimer -= dt;
      if (stateTimer <= 0) {
        player = new GameEntities.Player(currentSpawn.x, currentSpawn.y);
        state = 'PLAYING';
      }
      input.flapJustPressed = false;
      return;
    }

    if (state === 'BONUS') {
      player.update(dt, input, platforms, spawnSplash);
      if (player.dead) {
        // Falling into water in bonus stage ends bonus round safely
        if (mode === 'bonus') {
          state = 'GAME_OVER';
          RetroAudio.playGameOver();
        } else {
          stage++;
          loadClassicStage(stage);
          state = 'PLAYING';
        }
        input.flapJustPressed = false;
        return;
      }

      // Spawn rising balloons from pipes
      if (bonusSpawned < bonusTotal) {
        bonusSpawnTimer -= dt;
        if (bonusSpawnTimer <= 0) {
          const pipeX = bonusPipes[bonusSpawned % bonusPipes.length];
          const themes = ['player', 'cyan', 'gold', 'green', 'pink'];
          const theme = themes[bonusSpawned % themes.length];
          bonusBalloons.push(new GameEntities.BonusBalloon(pipeX - 9, WATER_Y - 34, theme));
          bonusSpawned++;
          bonusSpawnTimer = 0.42;
        }
      }

      bonusBalloons.forEach((b) => b.update(dt));
      resolveCombat();
      bonusBalloons = bonusBalloons.filter((b) => b.alive);

      if (bonusSpawned >= bonusTotal && bonusBalloons.length === 0) {
        if (bonusPopped === bonusTotal) {
          addScore(5000, W * 0.5, 160, '#43d957');
        }
        RetroAudio.playStageClear();
        if (mode === 'bonus') {
          state = 'GAME_OVER';
        } else {
          state = 'STAGE_CLEAR';
          stateTimer = 1.8;
        }
      }

      input.flapJustPressed = false;
      return;
    }

    // PLAYING (Classic or Endless)
    player.update(dt, input, platforms, spawnSplash);
    enemies.forEach((e) => e.update(dt, player, platforms, spawnSplash, spawnBubble));
    bubbles.forEach((b) => b.update(dt));

    resolveCombat();

    enemies = enemies.filter((e) => !e.dead);
    bubbles = bubbles.filter((b) => b.alive);

    // Check player death
    if (player.dead) {
      lives--;
      if (lives <= 0) {
        state = 'GAME_OVER';
        RetroAudio.playGameOver();
      } else {
        state = 'RESPAWN';
        stateTimer = 1.25;
      }
      input.flapJustPressed = false;
      return;
    }

    // Check wave / stage cleared
    if (enemies.length === 0) {
      if (mode === 'classic') {
        state = 'STAGE_CLEAR';
        stateTimer = 2.0;
        RetroAudio.playStageClear();
      } else if (mode === 'endless') {
        endlessCooldown += dt;
        if (endlessCooldown >= 1.1) {
          stage++;
          loadEndlessWave(stage);
          RetroAudio.playStageClear();
        }
      }
    }

    input.flapJustPressed = false;
  }

  // Rendering helpers
  function drawBackground() {
    ctx.fillStyle = '#060818';
    ctx.fillRect(0, 0, W, H);

    // Twinkling stars
    const t = performance.now() * 0.002;
    for (const s of stars) {
      const bright = Math.sin(t * s.speed + s.phase) > 0.2;
      ctx.fillStyle = bright ? '#cfd8dc' : '#455a64';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
  }

  function drawPlatforms() {
    for (const p of platforms) {
      // Base stone/brick
      ctx.fillStyle = p.style === 'grass' ? '#5d4037' : '#3949ab';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Top trim
      ctx.fillStyle = p.style === 'grass' ? '#43d957' : '#7986cb';
      ctx.fillRect(p.x, p.y, p.w, 4);

      // Retro brick seams
      ctx.fillStyle = '#090a14';
      ctx.strokeStyle = '#090a14';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      for (let bx = p.x + 16; bx < p.x + p.w - 4; bx += 16) {
        ctx.fillRect(bx, p.y + 4, 2, p.h - 5);
      }
    }
  }

  function drawWater() {
    // Deep water body
    ctx.fillStyle = '#0d47a1';
    ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

    // Animated pixel wave crests
    ctx.fillStyle = '#40e0ff';
    for (let x = 0; x < W; x += 8) {
      const waveOffset = Math.round(Math.sin(waterPhase + x * 0.08) * 2);
      ctx.fillRect(x, WATER_Y + waveOffset, 6, 3);
    }
    ctx.fillStyle = '#1976d2';
    for (let x = 4; x < W; x += 12) {
      const waveOffset = Math.round(Math.cos(waterPhase + x * 0.07) * 2);
      ctx.fillRect(x, WATER_Y + 8 + waveOffset, 8, 2);
    }
  }

  function drawBonusPipes() {
    for (const px of bonusPipes) {
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(px - 12, WATER_Y - 22, 24, 22);
      ctx.fillStyle = '#43d957';
      ctx.fillRect(px - 15, WATER_Y - 26, 30, 6);
      ctx.strokeStyle = '#090a14';
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 15, WATER_Y - 26, 30, 6);
    }
  }

  function drawHUD() {
    ctx.fillStyle = '#090b1a';
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = '#3949ab';
    ctx.fillRect(0, HUD_H - 2, W, 2);

    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textBaseline = 'middle';

    // Score
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd54f';
    ctx.fillText(`SCORE ${String(score).padStart(6, '0')}`, 12, 16);

    // High Score
    ctx.textAlign = 'center';
    ctx.fillStyle = '#40e0ff';
    ctx.fillText(`HI ${String(highScore).padStart(6, '0')}`, W * 0.5, 16);

    // Stage / Wave & Lives
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fcfcfc';
    const stageLabel = mode === 'bonus' ? 'BONUS' : mode === 'endless' ? `WAVE ${stage}` : `STAGE ${stage}`;
    ctx.fillText(stageLabel, W - 110, 16);

    // Mini balloon life icons
    const miniBalloon = PixelSprites.getBalloon('player', 1);
    for (let i = 0; i < Math.min(lives, 4); i++) {
      ctx.drawImage(miniBalloon, W - 98 + i * 12, 11);
    }
  }

  function drawTitleScreen() {
    drawBackground();
    drawWater();

    // Floating decorative balloons
    const t = performance.now() * 0.002;
    const themes = ['player', 'cyan', 'gold', 'green', 'pink'];
    themes.forEach((th, i) => {
      const bx = 66 + i * 92;
      const by = 110 + Math.sin(t + i * 1.3) * 10;
      ctx.drawImage(PixelSprites.getBalloon(th, 2), bx, by);
    });

    ctx.textAlign = 'center';
    ctx.font = 'bold 36px "Courier New", monospace';
    ctx.fillStyle = '#000';
    ctx.fillText('SKY POPPERS', W * 0.5 + 3, 173);
    ctx.fillStyle = '#ffd54f';
    ctx.fillText('SKY POPPERS', W * 0.5, 170);

    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.fillStyle = '#40e0ff';
    ctx.fillText('RETRO BALLOON ARCADE', W * 0.5, 198);

    const options = ['CLASSIC MODE', 'ENDLESS MODE', 'BONUS STAGE'];
    options.forEach((label, idx) => {
      const y = 240 + idx * 30;
      const selected = idx === menuIndex;
      ctx.font = 'bold 17px "Courier New", monospace';
      ctx.fillStyle = selected ? '#ffd54f' : '#b0bec5';
      const prefix = selected ? '> ' : '  ';
      const suffix = selected ? ' <' : '  ';
      ctx.fillText(`${prefix}${label}${suffix}`, W * 0.5, y);
    });

    ctx.font = '12px "Courier New", monospace';
    ctx.fillStyle = '#90a4ae';
    ctx.fillText('MOVE: A/D OR ARROWS   FLAP: W / SPACE', W * 0.5, 348);
    ctx.fillText('POP ENEMY BALLOONS FROM ABOVE!', W * 0.5, 368);

    if (Math.floor(performance.now() / 450) % 2 === 0) {
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.fillStyle = '#43d957';
      ctx.fillText(isTouchDevice ? 'TAP A MODE TO START' : 'PRESS SPACE OR ENTER TO START', W * 0.5, 395);
    }
  }

  function drawCenterBanner(title, subtitle = '', color = '#ffd54f') {
    ctx.fillStyle = 'rgba(6, 8, 24, 0.78)';
    ctx.fillRect(W * 0.5 - 150, H * 0.5 - 46, 300, 92);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(W * 0.5 - 150, H * 0.5 - 46, 300, 92);

    ctx.textAlign = 'center';
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.fillStyle = color;
    ctx.fillText(title, W * 0.5, H * 0.5 - 8);

    if (subtitle) {
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.fillStyle = '#fcfcfc';
      ctx.fillText(subtitle, W * 0.5, H * 0.5 + 22);
    }
  }

  function render() {
    if (state === 'TITLE') {
      drawTitleScreen();
      return;
    }

    drawBackground();
    drawPlatforms();

    if (state === 'BONUS' || state === 'BONUS_INTRO') {
      drawBonusPipes();
      bonusBalloons.forEach((b) => b.draw(ctx));
    }

    bubbles.forEach((b) => b.draw(ctx));
    enemies.forEach((e) => e.draw(ctx));
    if (player) player.draw(ctx);

    drawWater();

    particles.forEach((p) => p.draw(ctx));
    popups.forEach((p) => p.draw(ctx));

    drawHUD();

    if (state === 'STAGE_CLEAR') {
      drawCenterBanner(`STAGE ${stage} CLEAR!`, 'GET READY FOR NEXT STAGE', '#43d957');
    } else if (state === 'BONUS_INTRO') {
      drawCenterBanner('BONUS STAGE!', 'POP ALL RISING BALLOONS!', '#40e0ff');
    } else if (state === 'PAUSED') {
      drawCenterBanner('PAUSED', 'PRESS P OR ESC TO RESUME', '#ffd54f');
    } else if (state === 'GAME_OVER') {
      drawCenterBanner(
        'GAME OVER',
        `SCORE: ${score}  (SPACE / TAP)`,
        '#ff5252'
      );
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

  requestAnimationFrame(loop);
})();
