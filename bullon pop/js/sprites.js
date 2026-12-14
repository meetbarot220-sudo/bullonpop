// Enhanced Original 8-bit Pixel Art Sprites & Palette (2x2 pixel scale)
const PixelSprites = (() => {
  const cache = new Map();

  // NES-inspired 8-bit color palette with shading tones
  const PALETTE = {
    '.': null,
    'K': '#080912', // crisp dark outline
    'W': '#fcfcfc', // pure white highlight
    'S': '#ffcc99', // skin peach
    's': '#e09f70', // skin shadow
    'R': '#e52521', // retro red
    'r': '#9c1010', // dark red shade
    'B': '#2979ff', // bright blue
    'b': '#15429e', // dark blue shade
    'C': '#40e0ff', // cyan highlight
    'c': '#0091ea', // mid cyan
    'Y': '#ffd54f', // gold yellow
    'y': '#f57f17', // dark amber
    'G': '#43d957', // retro green
    'g': '#1b7a2b', // dark green
    'P': '#ff4da6', // hot pink
    'p': '#a81462', // dark pink
    'O': '#ff7043', // orange
    'o': '#bf360c', // dark orange
    'V': '#ab47bc', // violet
    'v': '#6a1b9a', // dark violet
  };

  function buildSprite(key, grid, scale = 2, customMap = null) {
    const cacheKey = `${key}_${scale}`;
    if (cache.has(cacheKey)) return cache.get(cacheKey);

    const rows = grid.length;
    const cols = grid[0].length;
    const canvas = document.createElement('canvas');
    canvas.width = cols * scale;
    canvas.height = rows * scale;
    const ctx = canvas.getContext('2d');

    for (let y = 0; y < rows; y++) {
      const row = grid[y];
      for (let x = 0; x < cols; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        const color = (customMap && customMap[ch]) || PALETTE[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }

    cache.set(cacheKey, canvas);
    return canvas;
  }

  // Player frames (12x14 logical -> 24x28 at scale 2) with goggles, shading & boots
  const PLAYER_IDLE = [
    '....KKKK....',
    '...KBBBBK...',
    '..KBWCCWBK..',
    '..KBKKKKbK..',
    '...KSSSSK...',
    '...KSKKsK...',
    '..KRRRRrRK..',
    '.KSRRRRrsSK.',
    '.KKBBBBbbKK.',
    '...KBBbbK...',
    '...KB..bK...',
    '..KKK..KKK..',
  ];

  const PLAYER_FLAP_UP = [
    '.KK.KKKK.KK.',
    'KSKKBBBBKKSK',
    '.KKBWCCWBKK.',
    '..KBKKKKbK..',
    '...KSSSSK...',
    '...KSKKsK...',
    '..KRRRRrRK..',
    '...KRRRrsK..',
    '...KBBBbbK..',
    '...KBBbbK...',
    '...KB..bK...',
    '..KKK..KKK..',
  ];

  const PLAYER_WALK_1 = [
    '....KKKK....',
    '...KBBBBK...',
    '..KBWCCWBK..',
    '..KBKKKKbK..',
    '...KSSSSK...',
    '...KSKKsK...',
    '..KRRRRrRK..',
    '..KRRRRrsK..',
    '...KBBBbbK..',
    '...KBBbbK...',
    '..KKB..bKK..',
    '..KK....KK..',
  ];

  const PLAYER_WALK_2 = [
    '....KKKK....',
    '...KBBBBK...',
    '..KBWCCWBK..',
    '..KBKKKKbK..',
    '...KSSSSK...',
    '...KSKKsK...',
    '..KRRRRrRK..',
    '..KRRRRrsK..',
    '...KBBBbbK..',
    '...KBBbbK...',
    '....KBBK....',
    '...KK..KK...',
  ];

  // Enemy frames (12x12 logical -> 24x24 at scale 2) with shaded visor & suit
  const ENEMY_FLAP_DOWN = [
    '....KKKK....',
    '...KPPPPK...',
    '..KPWKKWPK..',
    '..KPWKWWpK..',
    '...KPPPpK...',
    '..KOOOOooK..',
    '.KPOOOOoopK.',
    '.KKPPPPppKK.',
    '...KPPPpK...',
    '...KP..pK...',
    '..KKK..KKK..',
    '............',
  ];

  const ENEMY_FLAP_UP = [
    '.KK.KKKK.KK.',
    'KPKKPPPPKKPK',
    '.KKPWKKWPKK.',
    '..KPWKWWpK..',
    '...KPPPpK...',
    '..KOOOOooK..',
    '...KOOOooK..',
    '...KPPPpK...',
    '...KPPPpK...',
    '...KP..pK...',
    '..KKK..KKK..',
    '............',
  ];

  // Balloon sprite (9x10 logical -> 18x20 at scale 2) with crisp highlight & shading
  const BALLOON_GRID = [
    '..KKKKK..',
    '.KCHWWCK.',
    'KCWWCCCCK',
    'KCHCCCCcK',
    'KCCCCCCcK',
    'KCCCCCccK',
    '.KCCCCcK.',
    '..KcccK..',
    '...KcK...',
    '....K....',
  ];

  const PARACHUTE_GRID = [
    '....KKKKKK....',
    '..KKRRRRRRKK..',
    '.KRRWWWRRWWWK.',
    'KRWWWWWRRWWWWK',
    'KKKKKKKKKKKKKK',
    '.K..........K.',
    '..K........K..',
    '...K......K...',
    '....K....K....',
  ];

  const BUBBLE_GRID = [
    '..KKKKKK..',
    '.KCCCCCCK.',
    'KCWWCCCCcK',
    'KCWCCYYCcK',
    'KCCCYYYYcK',
    'KCCCYYYYcK',
    'KCCCCYYccK',
    'KCccccccK.',
    '.KccccccK.',
    '..KKKKKK..',
  ];

  const BALLOON_THEMES = {
    player: { C: '#ff5252', c: '#b71c1c', H: '#ff8a80', W: '#ffffff' },
    pink:   { C: '#ff4da6', c: '#ad1457', H: '#ff80ab', W: '#ffffff' },
    green:  { C: '#43d957', c: '#1b5e20', H: '#a5d6a7', W: '#ffffff' },
    orange: { C: '#ff9800', c: '#bf360c', H: '#ffcc80', W: '#ffffff' },
    gold:   { C: '#ffd54f', c: '#e65100', H: '#fff59d', W: '#ffffff' },
    cyan:   { C: '#40e0ff', c: '#006064', H: '#b2ebf2', W: '#ffffff' },
  };

  // Distinct color palettes for all 4 bots
  const ENEMY_THEMES = {
    pink:   { P: '#ab47bc', p: '#6a1b9a', O: '#4dd0e1', o: '#00838f' },
    green:  { P: '#26a69a', p: '#00695c', O: '#ffd54f', o: '#f57f17' },
    orange: { P: '#ff7043', p: '#bf360c', O: '#40c4ff', o: '#0277bd' },
    gold:   { P: '#e53935', p: '#8e0000', O: '#fff176', o: '#fbc02d' },
  };

  return {
    getPlayer(animState, facingRight) {
      let grid = PLAYER_IDLE;
      if (animState === 'flap') grid = PLAYER_FLAP_UP;
      else if (animState === 'walk1') grid = PLAYER_WALK_1;
      else if (animState === 'walk2') grid = PLAYER_WALK_2;
      return buildSprite(`player_${animState}_${facingRight ? 'r' : 'l'}`, grid, 2);
    },

    getEnemy(tier, flapUp) {
      const grid = flapUp ? ENEMY_FLAP_UP : ENEMY_FLAP_DOWN;
      const theme = ENEMY_THEMES[tier] || ENEMY_THEMES.pink;
      return buildSprite(`enemy_${tier}_${flapUp ? 'u' : 'd'}`, grid, 2, theme);
    },

    getBalloon(themeName = 'player', scale = 2) {
      const theme = BALLOON_THEMES[themeName] || BALLOON_THEMES.player;
      return buildSprite(`balloon_${themeName}`, BALLOON_GRID, scale, theme);
    },

    getParachute() {
      return buildSprite('parachute', PARACHUTE_GRID, 2);
    },

    getBubble() {
      return buildSprite('bubble', BUBBLE_GRID, 2);
    },

    drawFlipped(ctx, sprite, x, y, flipX) {
      if (!flipX) {
        ctx.drawImage(sprite, Math.round(x), Math.round(y));
        return;
      }
      ctx.save();
      ctx.translate(Math.round(x + sprite.width), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, 0, 0);
      ctx.restore();
    },
  };
})();
