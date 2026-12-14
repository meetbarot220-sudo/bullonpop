// Adaptive Continuous Survival Arena & Safe Bot Spawner
const GameLevels = (() => {
  let WIDTH = 640;
  let HEIGHT = 360;
  let WATER_Y = 330;
  const HUD_HEIGHT = 34;
  const INITIAL_BOTS = 4;

  function computeDimensionsForViewport(vw, vh) {
    const safeW = Math.max(320, vw || 640);
    const safeH = Math.max(320, vh || 360);
    const aspect = safeW / safeH;

    if (aspect >= 1.0) {
      // Desktop / Landscape: keep crisp ~360px height and match width to screen aspect
      HEIGHT = 360;
      WIDTH = Math.max(480, Math.min(800, Math.round(HEIGHT * aspect)));
    } else {
      // Mobile Portrait: keep crisp 360px width and match height to screen aspect
      WIDTH = 360;
      HEIGHT = Math.max(480, Math.min(760, Math.round(WIDTH / aspect)));
    }
    WATER_Y = HEIGHT - 32;
    return { width: WIDTH, height: HEIGHT, waterY: WATER_Y, hudHeight: HUD_HEIGHT };
  }

  function buildPlatforms() {
    const playH = WATER_Y - HUD_HEIGHT;
    const isPortrait = WIDTH < HEIGHT;

    if (isPortrait) {
      return [
        { x: Math.round(WIDTH * 0.30), y: HUD_HEIGHT + Math.round(playH * 0.78), w: Math.round(WIDTH * 0.40), h: 14, style: 'grass' },
        { x: Math.round(WIDTH * 0.05), y: HUD_HEIGHT + Math.round(playH * 0.60), w: Math.round(WIDTH * 0.30), h: 14, style: 'brick' },
        { x: Math.round(WIDTH * 0.65), y: HUD_HEIGHT + Math.round(playH * 0.60), w: Math.round(WIDTH * 0.30), h: 14, style: 'brick' },
        { x: Math.round(WIDTH * 0.28), y: HUD_HEIGHT + Math.round(playH * 0.40), w: Math.round(WIDTH * 0.44), h: 14, style: 'grass' },
        { x: Math.round(WIDTH * 0.06), y: HUD_HEIGHT + Math.round(playH * 0.21), w: Math.round(WIDTH * 0.26), h: 14, style: 'brick' },
        { x: Math.round(WIDTH * 0.68), y: HUD_HEIGHT + Math.round(playH * 0.21), w: Math.round(WIDTH * 0.26), h: 14, style: 'brick' },
      ];
    }

    return [
      { x: Math.round(WIDTH * 0.39), y: HUD_HEIGHT + Math.round(playH * 0.81), w: Math.round(WIDTH * 0.22), h: 14, style: 'grass' },
      { x: Math.round(WIDTH * 0.08), y: HUD_HEIGHT + Math.round(playH * 0.61), w: Math.round(WIDTH * 0.20), h: 14, style: 'brick' },
      { x: Math.round(WIDTH * 0.72), y: HUD_HEIGHT + Math.round(playH * 0.61), w: Math.round(WIDTH * 0.20), h: 14, style: 'brick' },
      { x: Math.round(WIDTH * 0.375), y: HUD_HEIGHT + Math.round(playH * 0.38), w: Math.round(WIDTH * 0.25), h: 14, style: 'grass' },
      { x: Math.round(WIDTH * 0.05), y: HUD_HEIGHT + Math.round(playH * 0.22), w: Math.round(WIDTH * 0.15), h: 14, style: 'brick' },
      { x: Math.round(WIDTH * 0.80), y: HUD_HEIGHT + Math.round(playH * 0.22), w: Math.round(WIDTH * 0.15), h: 14, style: 'brick' },
    ];
  }

  function getArena() {
    const platforms = buildPlatforms();
    const spawnPad = platforms[0];
    const playerSpawn = {
      x: Math.round(spawnPad.x + spawnPad.w * 0.5 - 12),
      y: spawnPad.y - 28,
    };

    const spawnPlatforms = platforms.slice(1);
    const tiers = ['pink', 'green', 'orange', 'gold'];

    const enemies = [];
    for (let i = 0; i < INITIAL_BOTS; i++) {
      const plat = spawnPlatforms[i % spawnPlatforms.length];
      const frac = i % 2 === 0 ? 0.25 : 0.72;
      enemies.push({
        x: Math.max(8, Math.min(WIDTH - 32, Math.round(plat.x + plat.w * frac - 12))),
        y: plat.y - 24,
        tier: tiers[i % tiers.length],
        speedMult: 1.0,
      });
    }

    return {
      platforms,
      playerSpawn,
      enemies,
    };
  }

  function createSafeBotSpawn(playerX, playerY, elapsedSeconds = 0) {
    const platforms = buildPlatforms();
    const candidates = platforms.map((p) => ({
      x: Math.max(12, Math.min(WIDTH - 36, Math.round(p.x + p.w * (0.2 + Math.random() * 0.6) - 12))),
      y: p.y - 26,
    })).filter((pt) => Math.hypot(pt.x - playerX, pt.y - playerY) > 100);

    const chosen = candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : { x: playerX < WIDTH * 0.5 ? WIDTH - 56 : 32, y: HUD_HEIGHT + 44 };

    const tiers = ['pink', 'green', 'orange', 'gold'];
    const tier = tiers[Math.floor(Math.random() * tiers.length)];
    const speedMult = 1.0 + Math.min(0.45, elapsedSeconds / 180);

    return {
      x: chosen.x,
      y: chosen.y,
      tier,
      speedMult,
    };
  }

  return {
    get WIDTH() { return WIDTH; },
    get HEIGHT() { return HEIGHT; },
    get WATER_Y() { return WATER_Y; },
    get HUD_HEIGHT() { return HUD_HEIGHT; },
    computeDimensionsForViewport,
    buildPlatforms,
    getArena,
    createSafeBotSpawn,
  };
})();
