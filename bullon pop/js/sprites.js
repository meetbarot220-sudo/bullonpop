// Smooth High-Resolution 2D Cartoon Vector Artwork Renderer
const CartoonArt = (() => {
  const OUTLINE = '#0f172a';

  const BALLOON_THEMES = {
    player: { light: '#fca5a5', mid: '#ef4444', dark: '#991b1b', glow: 'rgba(239, 68, 68, 0.32)' },
    pink:   { light: '#f9a8d4', mid: '#ec4899', dark: '#9d174d', glow: 'rgba(236, 72, 153, 0.30)' },
    green:  { light: '#86efac', mid: '#22c55e', dark: '#166534', glow: 'rgba(34, 197, 94, 0.30)' },
    orange: { light: '#fdba74', mid: '#f97316', dark: '#9a3412', glow: 'rgba(249, 115, 22, 0.30)' },
    gold:   { light: '#fef08a', mid: '#facc15', dark: '#a16207', glow: 'rgba(250, 204, 21, 0.35)' },
    cyan:   { light: '#bae6fd', mid: '#38bdf8', dark: '#0369a1', glow: 'rgba(56, 189, 248, 0.35)' },
  };

  function drawString(ctx, x1, y1, x2, y2, color = 'rgba(226, 232, 240, 0.85)') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const midX = (x1 + x2) * 0.5 + (x1 < x2 ? -2.5 : 2.5);
    const midY = (y1 + y2) * 0.5;
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBalloon(ctx, cx, cy, rx = 10, ry = 12, themeName = 'player', withGlow = false) {
    const t = BALLOON_THEMES[themeName] || BALLOON_THEMES.player;
    ctx.save();

    if (withGlow) {
      ctx.fillStyle = t.glow;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 5, ry + 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Teardrop balloon body
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.bezierCurveTo(cx + rx * 1.15, cy - ry, cx + rx * 1.15, cy + ry * 0.35, cx, cy + ry);
    ctx.bezierCurveTo(cx - rx * 1.15, cy + ry * 0.35, cx - rx * 1.15, cy - ry, cx, cy - ry);
    ctx.closePath();

    const grad = ctx.createRadialGradient(cx - rx * 0.32, cy - ry * 0.35, rx * 0.12, cx, cy, ry * 1.15);
    grad.addColorStop(0, t.light);
    grad.addColorStop(0.5, t.mid);
    grad.addColorStop(1, t.dark);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 1.8;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Soft bottom rim reflection
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy + ry * 0.15, rx * 0.65, 0.4, 1.4);
    ctx.stroke();

    // Glossy specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.36, cy - ry * 0.42, rx * 0.24, ry * 0.16, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - rx * 0.52, cy - ry * 0.15, rx * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Tied balloon knot
    ctx.fillStyle = t.dark;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 2.5, cy + ry + 3);
    ctx.lineTo(cx + 2.5, cy + ry + 3);
    ctx.lineTo(cx, cy + ry - 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawParachute(ctx, cx, cy) {
    ctx.save();
    // Rigging lines
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.3;
    [-13, -5, 5, 13].forEach((ox) => {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + 2);
      ctx.lineTo(cx + ox * 0.25, cy + 16);
      ctx.stroke();
    });

    // Canopy dome
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 16, Math.PI, 0, false);
    ctx.closePath();
    const grad = ctx.createLinearGradient(cx, cy - 14, cx, cy + 2);
    grad.addColorStop(0, '#f87171');
    grad.addColorStop(1, '#dc2626');
    ctx.fillStyle = grad;
    ctx.fill();

    // White center stripe
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 2);
    ctx.quadraticCurveTo(cx, cy - 14, cx + 5, cy + 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 16, Math.PI, 0, false);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(ctx, cx, cy, anim, facingRight, walkPhase) {
    ctx.save();
    ctx.translate(cx, cy);
    if (!facingRight) ctx.scale(-1, 1);

    const isFlap = anim === 'flap';
    const isHurt = anim === 'hurt';
    const legSwing = anim === 'walk' ? Math.sin(walkPhase) * 3.5 : 0;

    // Soft ground/air drop shadow beneath character
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 15, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trailing red scarf
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.quadraticCurveTo(-13, isFlap ? 3 : -2, -15, isFlap ? 6 : 2);
    ctx.quadraticCurveTo(-10, 6, -4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Legs & Boots
    [-3.5 + legSwing, 3.5 - legSwing].forEach((lx) => {
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(lx - 2.8, 7, 5.6, 5.5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(lx - 3, 11, 6.5, 4, 2);
      ctx.fill();
      ctx.stroke();
    });

    // Jacket Torso
    const jacketGrad = ctx.createLinearGradient(0, -2, 0, 9);
    jacketGrad.addColorStop(0, isHurt ? '#f87171' : '#ef4444');
    jacketGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = jacketGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(-7.5, -1, 15, 10, 4);
    ctx.fill();
    ctx.stroke();

    // Gold belt & zipper highlight
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-7, 6.5, 14, 2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(0.5, -1, 1.5, 7.5);

    // Flapping Arms
    const armAngle = isFlap ? -0.95 : isHurt ? -0.7 : 0.35;
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(side * 7.5, 1);
      ctx.rotate(side * armAngle);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-2.5, 0, 5, 7, 2.5);
      ctx.fill();
      ctx.stroke();

      // Glove
      ctx.fillStyle = '#ffd2a6';
      ctx.beginPath();
      ctx.arc(0, 7, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Head
    ctx.fillStyle = '#ffd2a6';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, -6.5, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy cheek
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    ctx.beginPath();
    ctx.ellipse(4.2, -4.5, 2, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(3.2, -6.5, 2.2, isHurt ? 2.6 : 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3.8, -6.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4.2, -7.1, 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Blue Aviator Cap
    const capGrad = ctx.createLinearGradient(0, -15, 0, -8);
    capGrad.addColorStop(0, '#60a5fa');
    capGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = capGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, -7.5, 8.2, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cyan Goggles on Cap
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-2, -13, 8.5, 4.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillRect(0, -12, 3, 1.2);

    ctx.restore();
  }

  function drawEnemy(ctx, cx, cy, tier, animState, facingRight) {
    ctx.save();
    ctx.translate(cx, cy);
    if (!facingRight) ctx.scale(-1, 1);

    const isUp = animState === 'up';
    const isFall = animState === 'fall';
    if (isFall) ctx.rotate(Math.sin(performance.now() * 0.02) * 0.35);

    const palettes = {
      pink:   { body: '#a855f7', dark: '#6b21a8', accent: '#38bdf8' },
      green:  { body: '#14b8a6', dark: '#115e59', accent: '#facc15' },
      orange: { body: '#f97316', dark: '#9a3412', accent: '#38bdf8' },
      gold:   { body: '#dc2626', dark: '#7f1d1d', accent: '#fde047' },
    };
    const pal = palettes[tier] || palettes.pink;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    [-3.5, 3.5].forEach((lx) => {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(lx - 2.5, 8, 5, 4.5, 2);
      ctx.fill();
      ctx.stroke();
    });

    // Flapping Arms
    const armAngle = isUp ? -0.9 : 0.4;
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(side * 7.5, 0);
      ctx.rotate(side * armAngle);
      ctx.fillStyle = pal.body;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-2.2, 0, 4.4, 6.5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Rounded Cartoon Body
    const bodyGrad = ctx.createRadialGradient(-2, -5, 2, 0, 0, 12);
    bodyGrad.addColorStop(0, pal.body);
    bodyGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(-8.5, -9, 17, 18, 8);
    ctx.fill();
    ctx.stroke();

    // Distinct Belly / Sash Accent
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.roundRect(-5.5, 1, 11, 5.5, 3);
    ctx.fill();

    // Tier-specific Headgear
    if (tier === 'pink') {
      // Cute Imp Horns
      [-5, 5].forEach((hx) => {
        ctx.fillStyle = '#f472b6';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(hx - 2.5, -8);
        ctx.lineTo(hx, -14);
        ctx.lineTo(hx + 2.5, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    } else if (tier === 'gold') {
      // Royal Crown
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(-6, -14);
      ctx.lineTo(-2, -11);
      ctx.lineTo(0, -15);
      ctx.lineTo(2, -11);
      ctx.lineTo(6, -14);
      ctx.lineTo(6, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (tier === 'orange') {
      // Bandit Mask
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(-7, -7, 14, 4.5, 2);
      ctx.fill();
    }

    // Expressive Cartoon Eyes
    [-2.5, 3.8].forEach((ex) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, -4.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex + (isFall ? 0 : 0.7), -4.5, 1.15, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  return {
    drawString,
    drawBalloon,
    drawParachute,
    drawPlayer,
    drawEnemy,
  };
})();
