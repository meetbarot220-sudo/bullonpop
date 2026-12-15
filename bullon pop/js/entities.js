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
      const alpha = Math.max(0, this.life / this.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  class PopRing {
    constructor(x, y, color = '#ffd54f') {
      this.x = x;
      this.y = y;
      this.color = color;
      this.life = 0.28;
      this.maxLife = 0.28;
    }

    update(dt) {
      this.life -= dt;
    }

    draw(ctx) {
      if (this.life <= 0) return;
      const t = 1 - this.life / this.maxLife;
      const r = 6 + t * 20;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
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
      ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeText(this.text, this.x, this.y);
      ctx.fillStyle = this.color;
      ctx.fillText(this.text, this.x, this.y);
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
      const bobY = this.y + Math.sin(this.phase * 1.4) * 2.5;
      drawWrapped(ctx, (dx) => {
        const cx = dx + this.w * 0.5;
        const cy = bobY + this.h * 0.4;
        CartoonArt.drawString(ctx, cx, cy + 12, cx + Math.sin(this.phase) * 3, cy + 24);
        CartoonArt.drawBalloon(ctx, cx, cy, 10, 12, this.theme, true);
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
      if (this.invulnTimer > 0.95) anim = 'hurt';
      else if (this.flapTimer > 0) anim = 'flap';
      else if (this.onGround && Math.abs(this.vx) > 15) anim = 'walk';

      drawWrapped(ctx, (dx) => {
        const cx = dx + this.w * 0.5;
        const cy = this.y + this.h * 0.5;
        const headY = cy - 11;

        // Curved strings + 3D shaded cartoon balloons
        if (this.balloons === 1) {
          CartoonArt.drawString(ctx, cx, headY, cx, cy - 20);
          CartoonArt.drawBalloon(ctx, cx, cy - 30, 10, 12, 'player');
        } else if (this.balloons === 2) {
          CartoonArt.drawString(ctx, cx - 2, headY, cx - 8, cy - 20);
          CartoonArt.drawString(ctx, cx + 2, headY, cx + 8, cy - 20);
          CartoonArt.drawBalloon(ctx, cx - 8, cy - 30, 9.5, 11.5, 'player');
          CartoonArt.drawBalloon(ctx, cx + 8, cy - 30, 9.5, 11.5, 'player');
        } else if (this.balloons >= 3) {
          CartoonArt.drawString(ctx, cx - 3, headY, cx - 10, cy - 19);
          CartoonArt.drawString(ctx, cx, headY - 1, cx, cy - 25);
          CartoonArt.drawString(ctx, cx + 3, headY, cx + 10, cy - 19);
          CartoonArt.drawBalloon(ctx, cx - 10, cy - 29, 9, 11, 'player');
          CartoonArt.drawBalloon(ctx, cx, cy - 35, 9, 11, 'player');
          CartoonArt.drawBalloon(ctx, cx + 10, cy - 29, 9, 11, 'player');
        }

        CartoonArt.drawPlayer(ctx, cx, cy, anim, this.facingRight, this.walkTimer);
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
      const animState = this.state === 'falling' ? 'fall' : this.flapAnim > 0 ? 'up' : 'down';

      drawWrapped(ctx, (dx) => {
        const cx = dx + this.w * 0.5;
        const cy = this.y + this.h * 0.5;
        const headY = cy - 9;

        if (this.state === 'fly') {
          if (this.balloons >= 2) {
            CartoonArt.drawString(ctx, cx - 2, headY, cx - 7, cy - 19);
            CartoonArt.drawString(ctx, cx + 2, headY, cx + 7, cy - 19);
            CartoonArt.drawBalloon(ctx, cx - 7, cy - 29, 9.5, 11.5, this.tier);
            CartoonArt.drawBalloon(ctx, cx + 7, cy - 29, 9.5, 11.5, this.tier);
          } else if (this.balloons === 1) {
            CartoonArt.drawString(ctx, cx, headY, cx, cy - 19);
            CartoonArt.drawBalloon(ctx, cx, cy - 29, 9.5, 11.5, this.tier);
          }
        } else if (this.state === 'inflate') {
          const progress = Math.max(0.25, 1 - this.stateTimer / 1.4);
          CartoonArt.drawBalloon(ctx, cx, cy - 12 - 14 * progress, 9.5 * progress, 11.5 * progress, this.tier);
        } else if (this.state === 'parachute') {
          CartoonArt.drawParachute(ctx, cx, cy - 25);
        }

        CartoonArt.drawEnemy(ctx, cx, cy, this.tier, animState, this.facingRight);
      }, this.x, this.w);
    }
  }

  return {
    MAX_BALLOONS,
    Particle,
    PopRing,
    FloatingText,
    CollectibleBalloon,
    Player,
    Enemy,
    wrappedDeltaX,
  };
})();
