// Stage layouts, difficulty progression, and Bonus Stage definitions
const GameLevels = (() => {
  const WIDTH = 512;
  const HEIGHT = 448;
  const WATER_Y = 412;
  const HUD_HEIGHT = 34;

  // Classic platform layouts (each platform: { x, y, w, h, style })
  const LAYOUTS = [
    // Layout 0: Classic balanced start
    [
      { x: 186, y: 344, w: 140, h: 14, style: 'grass' }, // center spawn pad
      { x: 46,  y: 258, w: 120, h: 14, style: 'brick' },
      { x: 346, y: 258, w: 120, h: 14, style: 'brick' },
      { x: 176, y: 168, w: 160, h: 14, style: 'grass' },
      { x: 24,  y: 118, w: 84,  h: 14, style: 'brick' },
      { x: 404, y: 118, w: 84,  h: 14, style: 'brick' },
    ],
    // Layout 1: Twin towers & mid bridge
    [
      { x: 64,  y: 344, w: 112, h: 14, style: 'grass' },
      { x: 336, y: 344, w: 112, h: 14, style: 'grass' },
      { x: 186, y: 274, w: 140, h: 14, style: 'brick' },
      { x: 44,  y: 196, w: 100, h: 14, style: 'brick' },
      { x: 368, y: 196, w: 100, h: 14, style: 'brick' },
      { x: 196, y: 124, w: 120, h: 14, style: 'grass' },
    ],
    // Layout 2: Staggered sky islands
    [
      { x: 196, y: 352, w: 120, h: 14, style: 'grass' },
      { x: 42,  y: 292, w: 104, h: 14, style: 'brick' },
      { x: 366, y: 292, w: 104, h: 14, style: 'brick' },
      { x: 136, y: 214, w: 96,  h: 14, style: 'brick' },
      { x: 280, y: 214, w: 96,  h: 14, style: 'brick' },
      { x: 206, y: 134, w: 100, h: 14, style: 'grass' },
    ],
    // Layout 3: High perch & low side docks
    [
      { x: 26,  y: 348, w: 110, h: 14, style: 'grass' },
      { x: 376, y: 348, w: 110, h: 14, style: 'grass' },
      { x: 206, y: 312, w: 100, h: 14, style: 'brick' },
      { x: 106, y: 222, w: 120, h: 14, style: 'brick' },
      { x: 286, y: 222, w: 120, h: 14, style: 'brick' },
      { x: 196, y: 132, w: 120, h: 14, style: 'grass' },
    ],
  ];

  // Player spawn point per layout (safe platform spot)
  const PLAYER_SPAWNS = [
    { x: 244, y: 316 },
    { x: 108, y: 316 },
    { x: 244, y: 324 },
    { x: 70,  y: 320 },
  ];

  function getClassicStage(stageNum) {
    const layoutIdx = (stageNum - 1) % LAYOUTS.length;
    const platforms = LAYOUTS[layoutIdx].map((p) => ({ ...p }));
    const playerSpawn = { ...PLAYER_SPAWNS[layoutIdx] };

    // Enemy count scales from 3 up to 8
    const enemyCount = Math.min(8, 2 + Math.ceil(stageNum * 0.85));
    const speedMult = 1 + Math.min(0.9, (stageNum - 1) * 0.08);

    // Choose enemy spawn platforms (prefer upper/other platforms away from player)
    const spawnPlatforms = platforms.filter(
      (p) => Math.abs(p.x + p.w / 2 - playerSpawn.x) > 60 || p.y < playerSpawn.y - 40
    );

    const enemies = [];
    for (let i = 0; i < enemyCount; i++) {
      const plat = spawnPlatforms[i % spawnPlatforms.length] || platforms[0];
      const offsetFrac = ((i * 0.37) % 0.6) + 0.2;
      const sx = plat.x + plat.w * offsetFrac - 12;
      const sy = plat.y - 24;

      // Tier progression
      let tier = 'pink';
      if (stageNum >= 4 && i % 3 === 1) tier = 'green';
      if (stageNum >= 6 && i % 4 === 2) tier = 'gold';
      if (stageNum >= 2 && i === enemyCount - 1) tier = 'green';
      if (stageNum >= 5 && i === 0) tier = 'gold';

      enemies.push({
        x: sx,
        y: sy,
        tier,
        speedMult,
        startDelay: 0.4 + i * 0.25,
      });
    }

    return {
      platforms,
      playerSpawn,
      enemies,
    };
  }

  function getEndlessWave(waveNum) {
    const layoutIdx = (waveNum - 1) % LAYOUTS.length;
    const platforms = LAYOUTS[layoutIdx].map((p) => ({ ...p }));
    const playerSpawn = { ...PLAYER_SPAWNS[layoutIdx] };
    const enemyCount = Math.min(9, 3 + Math.floor(waveNum * 0.75));
    const speedMult = 1.05 + Math.min(1.3, (waveNum - 1) * 0.1);

    const spawnPlatforms = platforms.filter(
      (p) => Math.abs(p.x + p.w / 2 - playerSpawn.x) > 50 || p.y < playerSpawn.y - 40
    );

    const enemies = [];
    for (let i = 0; i < enemyCount; i++) {
      const plat = spawnPlatforms[i % spawnPlatforms.length] || platforms[0];
      const offsetFrac = ((i * 0.41) % 0.65) + 0.18;
      let tier = 'pink';
      if (waveNum >= 2 && i % 2 === 1) tier = 'green';
      if (waveNum >= 3 && i % 3 === 0) tier = 'gold';

      enemies.push({
        x: plat.x + plat.w * offsetFrac - 12,
        y: plat.y - 24,
        tier,
        speedMult,
        startDelay: 0.3 + i * 0.22,
      });
    }

    return {
      platforms,
      playerSpawn,
      enemies,
    };
  }

  function getBonusStage() {
    return {
      platforms: [
        { x: 40,  y: 356, w: 120, h: 14, style: 'grass' },
        { x: 196, y: 356, w: 120, h: 14, style: 'grass' },
        { x: 352, y: 356, w: 120, h: 14, style: 'grass' },
      ],
      playerSpawn: { x: 244, y: 328 },
      pipes: [86, 196, 306, 416],
      totalBalloons: 20,
    };
  }

  return {
    WIDTH,
    HEIGHT,
    WATER_Y,
    HUD_HEIGHT,
    getClassicStage,
    getEndlessWave,
    getBonusStage,
  };
})();
