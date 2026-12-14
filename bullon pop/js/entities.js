// Game Entities, Momentum Flight Physics, Balloon Collection & Combat
const GameEntities = (() => {
  const MAX_BALLOONS = 3;

  function wrapX(x, width) {
    const W = GameLevels.WIDTH;
    const cx = x + width * 0.5;
    if (cx < 0) return x + W;
    if (cx >= W) return x - W;
    return x;
  }

  function wrappedDeltaX(ax, aw, bx, bw) {
    const W = GameLevels.WIDTH;
    let dx = (ax + aw * 0.5) - (bx + bw * 0.5);
    if (dx > W * 0.5) dx -= W;
    if (dx < -W * 0.5) dx += W;
    return dx;
  }

  function drawWrapped(ctx, drawFn, x, w) {
    const W = GameLevels.WIDTH;
    drawFn(x);
    if (x < 0) drawFn(x + W);
    if (x + w > W) drawFn(x - W);
  }

  class Particle {
    constructor(x, y, vx, vy, color, life = 0.45, size = 3) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.color = color;
      this.life = life;
      this.maxLife = life;
      this.size = size;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vy += 260 * dt;
      this.life -= dt;
    }

    draw(ctx) {
      if (this.life <= 0) return;
      ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
      ctx.fillStyle = this.color;
      ctx.fillRect(Math.round(this.x), Math.round(this.y), this.size, this.size);
      ctx.globalAlpha = 1;
    }
  }

  class FloatingText {
    constructor(x, y, text, color = '#ffd54f') {
      this.x = x;
      this.y = y;
      this.text = text;
      this.color = color;
      this.life = 0.9;
    }

    update(dt) {
      this.y -= 30 * dt;
      this.life -= dt;
    }

    draw(ctx) {
      if (this.life <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.life * 1.5);
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(this.text, Math.round(this.x) + 1, Math.round(this.y) + 1);
      ctx.fillStyle = this.color;
      ctx.fillText(this.text, Math.round(this.x), Math.round(this.y));
      ctx.restore();
    }
  }

  class CollectibleBalloon {
    constructor(x, y, theme = 'cyan') {
      this.x = x;
      this.y = y;
      this.w = 18;
      this.h = 20;
      this.theme = theme;
      this.vy = -(48 + Math.random() * 20);
      this.phase = Math.random() * Math.PI * 2;
      this.alive = true;
    }

    update(dt) {
      this.phase += dt * 3.5;
      this.y += this.vy * dt;
      this.x = wrapX(this.x + Math.sin(this.phase) * 26 * dt, this.w);
      if (this.y < GameLevels.HUD_HEIGHT - 24) {
        this.alive = false;
      }
    }

    draw(ctx) {
      const sprite = PixelSprites.getBalloon(this.theme);
      const bobY = Math.round(this.y + Math.sin(this.phase * 1.4) * 2);
      drawWrapped(ctx, (dx) => {
        const rx = Math.round(dx);
        // Subtle retro glow halo around collectible balloon
        ctx.fillStyle = 'rgba(64, 224, 255, 0.16)';
        ctx.fillRect(rx - 2, bobY - 2, this.w + 4, this.h + 2);

        if (Math.floor(this.phase * 2) % 2 === 0) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
          ctx.lineWidth = 1;
          ctx.strokeRect(rx - 1, bobY - 1, this.w + 2, this.h - 2);
        }
        ctx.drawImage(sprite, rx, bobY);
        // Visible hanging string
        ctx.fillStyle = '#cfd8dc';
        ctx.fillRect(rx + 8, bobY + 18, 2, 6);
      }, this.x, this.w);
    }
  }

  function resolvePlatforms(entity, platforms, prevY, bounceFactor = 0.5) {
    const W = GameLevels.WIDTH;
    entity.onGround = false;

    for (const p of platforms) {
      let overlapX = false;
      for (const offset of [0, -W, W]) {
        const ex = entity.x + offset;
        if (ex + entity.w > p.x + 2 && ex < p.x + p.w - 2) {
          overlapX = true;
          break;
        }
      }
      if (!overlapX) continue;

      const prevBottom = prevY + entity.h;
      const currBottom = entity.y + entity.h;

      if (entity.vy >= 0 && prevBottom <= p.y + 8 && currBottom >= p.y) {
        entity.y = p.y - entity.h;
        entity.vy = 0;
        entity.onGround = true;
        return;
      }

      const balloonOffset = entity.balloons > 0 ? 16 : 0;
      const prevTop = prevY - balloonOffset;
      const currTop = entity.y - balloonOffset;
      if (entity.vy < 0 && prevTop >= p.y + p.h - 8 && currTop <= p.y + p.h) {
        entity.y = p.y + p.h + balloonOffset;
        entity.vy = Math.abs(entity.vy) * bounceFactor;
        return;
      }

      if (entity.y + entity.h > p.y + 2 && entity.y < p.y + p.h - 2) {
        const distTop = Math.abs((entity.y + entity.h) - p.y);
        const distBot = Math.abs((p.y + p.h) - entity.y);
        if (distTop <= distBot) {
          entity.y = p.y - entity.h;
          entity.vy = Math.min(0, entity.vy);
          entity.onGround = true;
        } else {
          entity.y = p.y + p.h + 2;
          entity.vy = Math.max(20, Math.abs(entity.vy) * 0.4);
        }
        return;
      }
    }
  }

  class Player {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 24;
      this.h = 28;
      this.vx = 0;
      this.vy = 0;
      this.balloons = 2;
      this.facingRight = true;
      this.onGround = false;
      this.flapTimer = 0;
      this.autoFlapCooldown = 0;
      this.walkTimer = 0;
      this.invulnTimer = 0;
      this.dead = false;
    }

    update(dt, input, platforms, spawnSplash) {
      const WATER_Y = GameLevels.WATER_Y;
      const HUD_H = GameLevels.HUD_HEIGHT;

      if (this.dead) return;
      if (this.balloons <= 0) {
        this.dead = true;
        return;
      }

      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.flapTimer > 0) this.flapTimer -= dt;
      if (this.autoFlapCooldown > 0) this.autoFlapCooldown -= dt;

      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (moveDir !== 0) {
        this.facingRight = moveDir > 0;
      }

      if (this.onGround) {
        const groundAccel = 780;
        this.vx += moveDir * groundAccel * dt;
        if (moveDir === 0) {
          this.vx *= Math.exp(-10 * dt);
        }
        this.vx = Math.max(-165, Math.min(165, this.vx));
        if (Math.abs(this.vx) > 12) {
          this.walkTimer += dt * 10;
        }
      } else {
        const airAccel = 440;
        this.vx += moveDir * airAccel * dt;
        this.vx *= Math.exp(-1.05 * dt);
        this.vx = Math.max(-200, Math.min(200, this.vx));
      }

      const wantsFlap = input.flapJustPressed || (input.flapHeld && this.autoFlapCooldown <= 0);
      if (wantsFlap) {
        const impulse = this.balloons >= 2 ? 152 : 128;
        const maxUp = this.balloons >= 2 ? -225 : -190;
        this.vy = Math.max(maxUp, Math.min(this.vy, 65) - impulse);
        this.onGround = false;
        this.flapTimer = 0.14;
        this.autoFlapCooldown = 0.145;
        RetroAudio.playFlap();
      }

      const gravity = this.balloons >= 2 ? 355 : 415;
      this.vy += gravity * dt;
      this.vy = Math.min(270, this.vy);

      const prevY = this.y;
      this.x = wrapX(this.x + this.vx * dt, this.w);
      this.y += this.vy * dt;

      const topLimit = HUD_H + 18;
      if (this.y < topLimit) {
        this.y = topLimit;
        this.vy = Math.max(35, Math.abs(this.vy) * 0.45);
      }

      resolvePlatforms(this, platforms, prevY, 0.45);

      if (this.y + this.h >= WATER_Y) {
        this.balloons = 0;
        this.dead = true;
        spawnSplash(this.x + this.w * 0.5, WATER_Y);
        RetroAudio.playSplash();
      }
    }

    draw(ctx) {
      if (this.dead) return;
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
        return;
      }

      let anim = 'idle';
      if (this.flapTimer > 0) anim = 'flap';
      else if (this.onGround && Math.abs(this.vx) > 15) {
        anim = Math.floor(this.walkTimer) % 2 === 0 ? 'walk1' : 'walk2';
      }

      const sprite = PixelSprites.getPlayer(anim, this.facingRight);
      const balloonSprite = PixelSprites.getBalloon('player');

      drawWrapped(ctx, (dx) => {
        const rx = Math.round(dx);
        const ry = Math.round(this.y);
        const headX = rx + 11;
        const headY = ry + 3;

        // Visible balloon strings connecting to player helmet
        ctx.fillStyle = '#e0e0e0';
        if (this.balloons === 1) {
          ctx.fillRect(rx + 11, ry - 1, 2, 5);
          ctx.drawImage(balloonSprite, rx + 3, ry - 20);
        } else if (this.balloons === 2) {
          ctx.fillRect(rx + 5, ry - 1, 2, 4);
          ctx.fillRect(rx + 17, ry - 1, 2, 4);
          ctx.fillRect(rx + 7, ry + 1, 10, 2);
          ctx.drawImage(balloonSprite, rx - 4, ry - 20);
          ctx.drawImage(balloonSprite, rx + 10, ry - 20);
        } else if (this.balloons >= 3) {
          ctx.fillRect(rx + 2, ry, 2, 4);
          ctx.fillRect(headX, ry - 4, 2, 7);
          ctx.fillRect(rx + 20, ry, 2, 4);
          ctx.drawImage(balloonSprite, rx - 7, ry - 19);
          ctx.drawImage(balloonSprite, rx + 3, ry - 24);
          ctx.drawImage(balloonSprite, rx + 13, ry - 19);
        }

        PixelSprites.drawFlipped(ctx, sprite, rx, ry, !this.facingRight);
      }, this.x, this.w);
    }
  }

  class Enemy {
    constructor(cfg) {
      this.x = cfg.x;
      this.y = cfg.y;
      this.w = 24;
      this.h = 24;
      this.tier = cfg.tier || 'pink';
      this.speedMult = cfg.speedMult || 1;
      this.vx = (Math.random() > 0.5 ? 1 : -1) * (65 + Math.random() * 30) * this.speedMult;
      this.vy = -105 - Math.random() * 45;
      this.balloons = this.tier === 'gold' ? 2 : 1;
      this.maxBalloons = this.balloons;
      this.state = 'fly';
      this.stateTimer = 0;
      this.flapCooldown = 0.1 + Math.random() * 0.25;
      this.flapAnim = 0;
      this.facingRight = this.vx > 0;
      this.onGround = false;
      this.invulnTimer = 0.25;
      this.dead = false;
      this.splashed = false;
    }

    update(dt, player, platforms, spawnSplash, spawnCollectible) {
      const WATER_Y = GameLevels.WATER_Y;
      const HUD_H = GameLevels.HUD_HEIGHT;

      if (this.dead) return;
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.flapAnim > 0) this.flapAnim -= dt;

      if (this.state === 'inflate') {
        this.stateTimer -= dt;
        this.vx = 0;
        this.vy = 0;
        if (this.stateTimer <= 0) {
          this.state = 'fly';
          this.balloons = this.maxBalloons;
          this.vy = -120;
          this.vx = (Math.random() > 0.5 ? 1 : -1) * 75 * this.speedMult;
        }
        return;
      }

      if (this.state === 'parachute') {
        this.vy = 48;
        this.vx = Math.sin(performance.now() * 0.004 + this.x * 0.05) * 34;
        const prevY = this.y;
        this.x = wrapX(this.x + this.vx * dt, this.w);
        this.y += this.vy * dt;

        resolvePlatforms(this, platforms, prevY, 0.2);
        if (this.onGround) {
          this.state = 'inflate';
          this.stateTimer = 1.4;
        }
        if (this.y + this.h >= WATER_Y && !this.splashed) {
          this.splashed = true;
          this.dead = true;
          spawnSplash(this.x + this.w * 0.5, WATER_Y);
          spawnCollectible(this.x + 3, WATER_Y - 24);
          RetroAudio.playSplash();
        }
        return;
      }

      if (this.state === 'falling') {
        this.vy += 700 * dt;
        this.y += this.vy * dt;
        this.x = wrapX(this.x + this.vx * dt, this.w);
        if (this.y + this.h >= WATER_Y && !this.splashed) {
          this.splashed = true;
          this.dead = true;
          spawnSplash(this.x + this.w * 0.5, WATER_Y);
          spawnCollectible(this.x + 3, WATER_Y - 24);
          RetroAudio.playSplash();
        }
        return;
      }

      const tierBoost = this.tier === 'gold' ? 1.26 : this.tier === 'green' ? 1.14 : 1.0;
      const targetSpeed = 90 * this.speedMult * tierBoost;

      const dx = wrappedDeltaX(player.x, player.w, this.x, this.w);
      const desiredDir = dx >= 0 ? 1 : -1;
      this.vx += desiredDir * 148 * this.speedMult * dt;
      this.vx *= Math.exp(-0.9 * dt);
      this.vx = Math.max(-targetSpeed, Math.min(targetSpeed, this.vx));
      if (Math.abs(this.vx) > 8) this.facingRight = this.vx > 0;

      this.flapCooldown -= dt;
      const targetY = Math.min(WATER_Y - 82, player.y - 28);
      const shouldFlap = this.y > targetY || this.y > WATER_Y - 100;
      if (shouldFlap && this.flapCooldown <= 0) {
        this.vy = Math.max(-180, this.vy - 138);
        this.flapCooldown = (0.26 + Math.random() * 0.16) / this.speedMult;
        this.flapAnim = 0.14;
      }

      this.vy += 290 * dt;
      this.vy = Math.min(200, this.vy);

      const prevY = this.y;
      this.x = wrapX(this.x + this.vx * dt, this.w);
      this.y += this.vy * dt;

      if (this.y < HUD_H + 18) {
        this.y = HUD_H + 18;
        this.vy = Math.max(35, Math.abs(this.vy) * 0.45);
      }

      resolvePlatforms(this, platforms, prevY, 0.55);

      if (this.y + this.h >= WATER_Y && !this.splashed) {
        this.splashed = true;
        this.dead = true;
        spawnSplash(this.x + this.w * 0.5, WATER_Y);
        spawnCollectible(this.x + 3, WATER_Y - 24);
        RetroAudio.playSplash();
      }
    }

    draw(ctx) {
      if (this.dead) return;
      const sprite = PixelSprites.getEnemy(this.tier, this.flapAnim > 0);
      const balloonSprite = PixelSprites.getBalloon(this.tier);
      const parachuteSprite = PixelSprites.getParachute();

      drawWrapped(ctx, (dx) => {
        const rx = Math.round(dx);
        const ry = Math.round(this.y);
        if (this.state === 'fly') {
          ctx.fillStyle = '#cfd8dc';
          if (this.balloons >= 2) {
            ctx.fillRect(rx + 6, ry - 1, 2, 4);
            ctx.fillRect(rx + 16, ry - 1, 2, 4);
            ctx.drawImage(balloonSprite, rx - 3, ry - 20);
            ctx.drawImage(balloonSprite, rx + 9, ry - 20);
          } else if (this.balloons === 1) {
            ctx.fillRect(rx + 11, ry - 1, 2, 4);
            ctx.drawImage(balloonSprite, rx + 3, ry - 20);
          }
        } else if (this.state === 'inflate') {
          const progress = Math.max(0.25, 1 - this.stateTimer / 1.4);
          const bw = Math.round(18 * progress);
          const bh = Math.round(20 * progress);
          ctx.drawImage(
            balloonSprite,
            Math.round(rx + 12 - bw * 0.5),
            Math.round(ry - bh + 2),
            bw,
            bh
          );
        } else if (this.state === 'parachute') {
          ctx.drawImage(parachuteSprite, rx - 2, ry - 17);
        }

        PixelSprites.drawFlipped(ctx, sprite, rx, ry, !this.facingRight);
      }, this.x, this.w);
    }
  }

  return {
    MAX_BALLOONS,
    Particle,
    FloatingText,
    CollectibleBalloon,
    Player,
    Enemy,
    wrappedDeltaX,
  };
})();
