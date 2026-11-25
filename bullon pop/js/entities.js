// Game Entities, Momentum Flight Physics & Balloon Combat
const GameEntities = (() => {
  const W = GameLevels.WIDTH;
  const WATER_Y = GameLevels.WATER_Y;
  const HUD_H = GameLevels.HUD_HEIGHT;

  function wrapX(x, width) {
    const cx = x + width * 0.5;
    if (cx < 0) return x + W;
    if (cx >= W) return x - W;
    return x;
  }

  function wrappedDeltaX(ax, aw, bx, bw) {
    let dx = (ax + aw * 0.5) - (bx + bw * 0.5);
    if (dx > W * 0.5) dx -= W;
    if (dx < -W * 0.5) dx += W;
    return dx;
  }

  function drawWrapped(ctx, drawFn, x, w) {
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
      this.life = 0.85;
    }

    update(dt) {
      this.y -= 28 * dt;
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

  class BonusBubble {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.w = 20;
      this.h = 20;
      this.vy = -52;
      this.phase = Math.random() * Math.PI * 2;
      this.alive = true;
    }

    update(dt) {
      this.phase += dt * 4;
      this.y += this.vy * dt;
      this.x = wrapX(this.x + Math.sin(this.phase) * 28 * dt, this.w);
      if (this.y < HUD_H - 24) {
        this.alive = false;
      }
    }

    draw(ctx) {
      const sprite = PixelSprites.getBubble();
      drawWrapped(ctx, (dx) => {
        ctx.drawImage(sprite, Math.round(dx), Math.round(this.y));
      }, this.x, this.w);
    }
  }

  class BonusBalloon {
    constructor(x, y, theme) {
      this.x = x;
      this.y = y;
      this.w = 18;
      this.h = 20;
      this.theme = theme;
      this.vy = -(62 + Math.random() * 28);
      this.phase = Math.random() * Math.PI * 2;
      this.alive = true;
    }

    update(dt) {
      this.phase += dt * 3.2;
      this.y += this.vy * dt;
      this.x = wrapX(this.x + Math.sin(this.phase) * 32 * dt, this.w);
      if (this.y < HUD_H - 22) {
        this.alive = false;
      }
    }

    draw(ctx) {
      const sprite = PixelSprites.getBalloon(this.theme);
      drawWrapped(ctx, (dx) => {
        ctx.drawImage(sprite, Math.round(dx), Math.round(this.y));
      }, this.x, this.w);
    }
  }

  function resolvePlatforms(entity, platforms, prevY, bounceFactor = 0.5) {
    entity.onGround = false;

    for (const p of platforms) {
      // Check horizontal overlap (including wrapped edges)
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

      // Landing on top of platform
      if (entity.vy >= 0 && prevBottom <= p.y + 6 && currBottom >= p.y) {
        entity.y = p.y - entity.h;
        entity.vy = 0;
        entity.onGround = true;
        return;
      }

      // Hitting underside of platform (with balloon height)
      const balloonOffset = entity.balloons > 0 ? 16 : 0;
      const prevTop = prevY - balloonOffset;
      const currTop = entity.y - balloonOffset;
      if (entity.vy < 0 && prevTop >= p.y + p.h - 6 && currTop <= p.y + p.h) {
        entity.y = p.y + p.h + balloonOffset;
        entity.vy = Math.abs(entity.vy) * bounceFactor;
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
      this.invulnTimer = 1.2;
      this.dead = false;
      this.splashed = false;
    }

    update(dt, input, platforms, spawnSplash) {
      if (this.dead) return;

      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.flapTimer > 0) this.flapTimer -= dt;
      if (this.autoFlapCooldown > 0) this.autoFlapCooldown -= dt;

      if (this.balloons <= 0) {
        // Falling into water without balloons
        this.vy += 760 * dt;
        this.y += this.vy * dt;
        this.x = wrapX(this.x + this.vx * dt, this.w);
        if (this.y + this.h >= WATER_Y && !this.splashed) {
          this.splashed = true;
          this.dead = true;
          spawnSplash(this.x + this.w * 0.5, WATER_Y);
          RetroAudio.playSplash();
        }
        return;
      }

      // Horizontal momentum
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
        this.vx = Math.max(-160, Math.min(160, this.vx));
        if (Math.abs(this.vx) > 12) {
          this.walkTimer += dt * 10;
        }
      } else {
        const airAccel = 430;
        this.vx += moveDir * airAccel * dt;
        // Gentle air drag for momentum-based flight
        this.vx *= Math.exp(-1.05 * dt);
        this.vx = Math.max(-195, Math.min(195, this.vx));
      }

      // Flapping (supports both tapping AND holding W/Space)
      const wantsFlap = input.flapJustPressed || (input.flapHeld && this.autoFlapCooldown <= 0);
      if (wantsFlap) {
        const impulse = this.balloons >= 2 ? 150 : 126;
        const maxUp = this.balloons >= 2 ? -225 : -185;
        this.vy = Math.max(maxUp, Math.min(this.vy, 65) - impulse);
        this.onGround = false;
        this.flapTimer = 0.14;
        this.autoFlapCooldown = 0.145;
        RetroAudio.playFlap();
      }

      // Gravity
      const gravity = this.balloons >= 2 ? 360 : 420;
      this.vy += gravity * dt;
      this.vy = Math.min(270, this.vy);

      const prevY = this.y;
      this.x = wrapX(this.x + this.vx * dt, this.w);
      this.y += this.vy * dt;

      // Ceiling bounce
      const topLimit = HUD_H + 18;
      if (this.y < topLimit) {
        this.y = topLimit;
        this.vy = Math.max(35, Math.abs(this.vy) * 0.45);
      }

      resolvePlatforms(this, platforms, prevY, 0.45);

      // Water hazard
      if (this.y + this.h >= WATER_Y && !this.splashed) {
        this.splashed = true;
        this.dead = true;
        spawnSplash(this.x + this.w * 0.5, WATER_Y);
        RetroAudio.playSplash();
      }
    }

    draw(ctx) {
      if (this.dead) return;
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
        return; // retro invulnerability blink
      }

      let anim = 'idle';
      if (this.flapTimer > 0) anim = 'flap';
      else if (this.onGround && Math.abs(this.vx) > 15) {
        anim = Math.floor(this.walkTimer) % 2 === 0 ? 'walk1' : 'walk2';
      }

      const sprite = PixelSprites.getPlayer(anim, this.facingRight);
      const balloonSprite = PixelSprites.getBalloon('player');

      drawWrapped(ctx, (dx) => {
        // Draw balloons above head
        if (this.balloons === 2) {
          ctx.drawImage(balloonSprite, Math.round(dx - 4), Math.round(this.y - 18));
          ctx.drawImage(balloonSprite, Math.round(dx + 10), Math.round(this.y - 18));
        } else if (this.balloons === 1) {
          ctx.drawImage(balloonSprite, Math.round(dx + 3), Math.round(this.y - 18));
        }

        PixelSprites.drawFlipped(ctx, sprite, dx, this.y, !this.facingRight);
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
      this.vx = 0;
      this.vy = 0;
      this.balloons = this.tier === 'gold' ? 2 : 1;
      this.maxBalloons = this.balloons;
      this.state = 'inflate'; // 'inflate' | 'fly' | 'parachute' | 'falling'
      this.stateTimer = cfg.startDelay || 0.8;
      this.flapCooldown = Math.random() * 0.3;
      this.flapAnim = 0;
      this.facingRight = Math.random() > 0.5;
      this.onGround = true;
      this.invulnTimer = 0;
      this.dead = false;
      this.splashed = false;
    }

    update(dt, player, platforms, spawnSplash, spawnBubble) {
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
          this.vx = (Math.random() > 0.5 ? 1 : -1) * 70 * this.speedMult;
        }
        return;
      }

      if (this.state === 'parachute') {
        this.vy = 48;
        this.vx = Math.sin(performance.now() * 0.004 + this.x * 0.05) * 32;
        const prevY = this.y;
        this.x = wrapX(this.x + this.vx * dt, this.w);
        this.y += this.vy * dt;

        resolvePlatforms(this, platforms, prevY, 0.2);
        if (this.onGround) {
          this.state = 'inflate';
          this.stateTimer = 1.6;
        }
        if (this.y + this.h >= WATER_Y && !this.splashed) {
          this.splashed = true;
          this.dead = true;
          spawnSplash(this.x + this.w * 0.5, WATER_Y);
          spawnBubble(this.x + 2, WATER_Y - 22);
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
          spawnBubble(this.x + 2, WATER_Y - 22);
          RetroAudio.playSplash();
        }
        return;
      }

      // Flying AI
      const tierBoost = this.tier === 'gold' ? 1.28 : this.tier === 'green' ? 1.14 : 1.0;
      const targetSpeed = 85 * this.speedMult * tierBoost;

      const dx = wrappedDeltaX(player.x, player.w, this.x, this.w);
      const desiredDir = dx >= 0 ? 1 : -1;
      this.vx += desiredDir * 140 * this.speedMult * dt;
      this.vx *= Math.exp(-0.9 * dt);
      this.vx = Math.max(-targetSpeed, Math.min(targetSpeed, this.vx));
      if (Math.abs(this.vx) > 8) this.facingRight = this.vx > 0;

      // Flap to stay above water and try to get above player
      this.flapCooldown -= dt;
      const targetY = Math.min(WATER_Y - 75, player.y - 26);
      const shouldFlap = this.y > targetY || this.y > WATER_Y - 95;
      if (shouldFlap && this.flapCooldown <= 0) {
        this.vy = Math.max(-175, this.vy - 135);
        this.flapCooldown = (0.28 + Math.random() * 0.18) / this.speedMult;
        this.flapAnim = 0.14;
      }

      this.vy += 290 * dt;
      this.vy = Math.min(200, this.vy);

      const prevY = this.y;
      this.x = wrapX(this.x + this.vx * dt, this.w);
      this.y += this.vy * dt;

      if (this.y < HUD_H + 18) {
        this.y = HUD_H + 18;
        this.vy = Math.max(30, Math.abs(this.vy) * 0.45);
      }

      resolvePlatforms(this, platforms, prevY, 0.55);

      if (this.y + this.h >= WATER_Y && !this.splashed) {
        this.splashed = true;
        this.dead = true;
        spawnSplash(this.x + this.w * 0.5, WATER_Y);
        spawnBubble(this.x + 2, WATER_Y - 22);
        RetroAudio.playSplash();
      }
    }

    draw(ctx) {
      if (this.dead) return;
      const sprite = PixelSprites.getEnemy(this.tier, this.flapAnim > 0);
      const balloonSprite = PixelSprites.getBalloon(this.tier);
      const parachuteSprite = PixelSprites.getParachute();

      drawWrapped(ctx, (dx) => {
        if (this.state === 'fly') {
          if (this.balloons >= 2) {
            ctx.drawImage(balloonSprite, Math.round(dx - 3), Math.round(this.y - 18));
            ctx.drawImage(balloonSprite, Math.round(dx + 9), Math.round(this.y - 18));
          } else if (this.balloons === 1) {
            ctx.drawImage(balloonSprite, Math.round(dx + 3), Math.round(this.y - 18));
          }
        } else if (this.state === 'inflate') {
          // Inflating balloon grows smoothly
          const progress = Math.max(0.25, 1 - this.stateTimer / 1.6);
          const bw = Math.round(18 * progress);
          const bh = Math.round(20 * progress);
          ctx.drawImage(
            balloonSprite,
            Math.round(dx + 12 - bw * 0.5),
            Math.round(this.y - bh + 2),
            bw,
            bh
          );
        } else if (this.state === 'parachute') {
          ctx.drawImage(parachuteSprite, Math.round(dx - 2), Math.round(this.y - 17));
        }

        PixelSprites.drawFlipped(ctx, sprite, dx, this.y, !this.facingRight);
      }, this.x, this.w);
    }
  }

  return {
    Particle,
    FloatingText,
    BonusBubble,
    BonusBalloon,
    Player,
    Enemy,
    wrappedDeltaX,
  };
})();
