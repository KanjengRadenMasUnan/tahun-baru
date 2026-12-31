


export const ATLAS_SIZE = 1024;
const ATLAS_PAD = 4;

export const GLOW_PALETTE = {
  white: [255, 255, 255],
  gold: [255, 198, 102],
  magenta: [232, 62, 214],
  coral: [255, 138, 108],
  crimson: [255, 92, 126],
  violet: [164, 128, 255],
  ice: [182, 208, 255],
};

export const GLOW_KEYS = ['white', 'gold', 'magenta', 'coral', 'crimson', 'violet', 'ice'];
export const GLOW_INDEX = Object.fromEntries(GLOW_KEYS.map((k, i) => [k, i]));

export const FLASH_KEYS = ['gold', 'magenta', 'coral', 'crimson', 'violet', 'ice'];
export const FLASH_INDEX = Object.fromEntries(FLASH_KEYS.map((k, i) => [k, i]));

export const SMOKE_PALETTE = {
  violet: [112, 74, 224],
  rose: [208, 82, 142],
  amber: [220, 148, 78],
};

export const SMOKE_KEYS = ['violet', 'rose', 'amber'];
export const SMOKE_INDEX = Object.fromEntries(SMOKE_KEYS.map((k, i) => [k, i]));

export const CONFETTI_COLORS = [
  '#e83ed6',
  '#a78bfa',
  '#7c3aed',
  '#ffb85c',
  '#f06292',
  '#fde68a',
  '#f8fafc',
  '#c4b5fd',
];

function hexToNormRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const CONFETTI_RGB_NORM = CONFETTI_COLORS.map(hexToNormRgb);

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function rgbaCss(rgb, a) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp01(a).toFixed(3)})`;
}

function rgbCss(rgb) {
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

function normRgb(rgb) {
  return [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
}

export const ARCHETYPES = {
  magentaRibbon: {
    idx: 0,
    name: 'magentaRibbon',
    tint: 'violet',
    head: [255, 224, 253],
    mid: [232, 62, 214],
    tail: [109, 40, 217],
    smoke: 'violet',
    glowKey: 'magenta',
    strobeSet: 0,
  },
  coralRibbon: {
    idx: 1,
    name: 'coralRibbon',
    tint: 'coral',
    head: [255, 240, 204],
    mid: [255, 148, 86],
    tail: [188, 52, 128],
    smoke: 'rose',
    glowKey: 'coral',
    strobeSet: 0,
  },
  chrysanthemumShift: {
    idx: 2,
    name: 'chrysanthemumShift',
    tint: 'gold',
    head: [255, 248, 220],
    mid: [255, 190, 92],
    tail: [186, 104, 28],
    strobeColors: [
      { rgb: [188, 208, 255], glowKey: 'ice', glowIdx: GLOW_INDEX.ice },
      { rgb: [167, 139, 250], glowKey: 'violet', glowIdx: GLOW_INDEX.violet },
      { rgb: [235, 230, 255], glowKey: 'white', glowIdx: GLOW_INDEX.white },
    ],
    smoke: 'violet',
    glowKey: 'gold',
    strobeSet: 1,
  },
  goldBrocade: {
    idx: 3,
    name: 'goldBrocade',
    tint: 'gold',
    head: [255, 249, 228],
    mid: [245, 180, 84],
    tail: [168, 88, 18],
    smoke: 'amber',
    glowKey: 'gold',
    strobeSet: 0,
  },
  fanBouquet: {
    idx: 4,
    name: 'fanBouquet',
    tint: 'gold',
    head: [255, 255, 245],
    mid: [255, 210, 125],
    tail: [217, 122, 34],
    smoke: 'amber',
    glowKey: 'gold',
    strobeSet: 0,
  },
  crimsonMine: {
    idx: 5,
    name: 'crimsonMine',
    tint: 'coral',
    head: [255, 228, 220],
    mid: [255, 92, 118],
    tail: [204, 48, 156],
    smoke: 'rose',
    glowKey: 'crimson',
    strobeSet: 0,
  },
  violetHalo: {
    idx: 6,
    name: 'violetHalo',
    tint: 'violet',
    head: [236, 224, 255],
    mid: [158, 122, 252],
    tail: [92, 48, 188],
    strobeColors: [
      { rgb: [196, 181, 253], glowKey: 'violet', glowIdx: GLOW_INDEX.violet },
      { rgb: [188, 208, 255], glowKey: 'ice', glowIdx: GLOW_INDEX.ice },
    ],
    smoke: 'violet',
    glowKey: 'violet',
    strobeSet: 2,
  },
};

export const ARCHETYPE_LIST = new Array(Object.keys(ARCHETYPES).length);
export const ARCHETYPE_COUNT = ARCHETYPE_LIST.length;
export const STROKE_COLORS = new Array(ARCHETYPE_COUNT * 3);

for (const spec of Object.values(ARCHETYPES)) {
  spec.headCss = rgbCss(spec.head);
  spec.midCss = rgbCss(spec.mid);
  spec.tailCss = rgbCss(spec.tail);
  spec.headNorm = normRgb(spec.head);
  spec.midNorm = normRgb(spec.mid);
  spec.tailNorm = normRgb(spec.tail);
  spec.glowIdx = GLOW_INDEX[spec.glowKey];
  spec.flashIdx = FLASH_INDEX[spec.glowKey] ?? FLASH_INDEX.gold;
  spec.smokeIdx = SMOKE_INDEX[spec.smoke];
  ARCHETYPE_LIST[spec.idx] = spec;
  STROKE_COLORS[spec.idx * 3] = spec.tailCss;
  STROKE_COLORS[spec.idx * 3 + 1] = spec.midCss;
  STROKE_COLORS[spec.idx * 3 + 2] = spec.headCss;
}


export const STROBE_GLOW_SETS = [
  null,
  [GLOW_INDEX.ice, GLOW_INDEX.violet, GLOW_INDEX.white],
  [GLOW_INDEX.violet, GLOW_INDEX.ice],
];


export const FADE_POW_135 = new Float32Array(256);
export const FADE_POW_125 = new Float32Array(256);
export const FADE_POW_140 = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const inv = 1 - i / 255;
  FADE_POW_135[i] = Math.pow(inv, 1.35);
  FADE_POW_125[i] = Math.pow(inv, 1.25);
  FADE_POW_140[i] = Math.pow(inv, 1.4);
}


export const cornerColors = {};
export const cornerGlowRgb = {};
export const cornerMixRgb = {};
export const cornerGlowCss = {};
export const cornerMixCss = {};

export const CORNER_COLORS_BY_IDX = new Array(GLOW_KEYS.length);
export const CORNER_GLOW_NORM_BY_IDX = new Array(GLOW_KEYS.length);
export const CORNER_MIX_NORM_BY_IDX = new Array(GLOW_KEYS.length);
export const CORNER_GLOW_CSS_BY_IDX = new Array(GLOW_KEYS.length);
export const CORNER_MIX_CSS_BY_IDX = new Array(GLOW_KEYS.length);

for (let i = 0; i < GLOW_KEYS.length; i++) {
  const key = GLOW_KEYS[i];
  const rgb = GLOW_PALETTE[key];
  const mix = [
    Math.round((rgb[0] + 255) / 2),
    Math.round((rgb[1] + 240) / 2),
    Math.round((rgb[2] + 190) / 2),
  ];
  const colors = {
    fin: rgbaCss(rgb, 0.88),
    band: rgbaCss(rgb, 0.9),
    nose: rgbaCss(rgb, 0.96),
    rgbNorm: normRgb(rgb),
  };
  cornerColors[key] = colors;
  cornerGlowRgb[key] = rgb;
  cornerMixRgb[key] = mix;
  cornerGlowCss[key] = rgbCss(rgb);
  cornerMixCss[key] = rgbCss(mix);

  CORNER_COLORS_BY_IDX[i] = colors;
  CORNER_GLOW_NORM_BY_IDX[i] = normRgb(rgb);
  CORNER_MIX_NORM_BY_IDX[i] = normRgb(mix);
  CORNER_GLOW_CSS_BY_IDX[i] = cornerGlowCss[key];
  CORNER_MIX_CSS_BY_IDX[i] = cornerMixCss[key];
}

function makeUV(x, y, w, h) {
  return {
    x,
    y,
    w,
    h,
    u0: x / ATLAS_SIZE,
    v0: y / ATLAS_SIZE,
    u1: (x + w) / ATLAS_SIZE,
    v1: (y + h) / ATLAS_SIZE,
  };
}








const STRIP_A_Y = 0;
const STRIP_B_Y = 128;
const STRIP_C_Y = 896;
const CELL_128 = 128;
const CELL_256 = 256;
const GLOW_TEX = CELL_128 - ATLAS_PAD * 2;   
const LARGE_TEX = CELL_256 - ATLAS_PAD * 2;  

function cell128UV(index) {
  return makeUV(index * CELL_128 + ATLAS_PAD, STRIP_A_Y + ATLAS_PAD, GLOW_TEX, GLOW_TEX);
}

function cellLargeUV(col, row) {
  return makeUV(col * CELL_256 + ATLAS_PAD, STRIP_B_Y + row * CELL_256 + ATLAS_PAD, LARGE_TEX, LARGE_TEX);
}

function cellMicroUV(index) {
  return makeUV(index * CELL_128 + ATLAS_PAD, STRIP_C_Y + ATLAS_PAD, GLOW_TEX, GLOW_TEX);
}

export const GLOW_UVS = {};
export const GLOW_UV_LIST = new Array(GLOW_KEYS.length);
for (let i = 0; i < GLOW_KEYS.length; i++) {
  const key = GLOW_KEYS[i];
  const uv = cell128UV(i);
  GLOW_UVS[key] = uv;
  GLOW_UV_LIST[i] = uv;
}

export const GLINT_UV = cell128UV(GLOW_KEYS.length);

const FLASH_CELLS = [
  { col: 0, row: 0 },
  { col: 1, row: 0 },
  { col: 2, row: 0 },
  { col: 3, row: 0 },
  { col: 0, row: 1 },
  { col: 1, row: 1 },
];

export const FLASH_UVS = {};
export const FLASH_UV_LIST = new Array(FLASH_KEYS.length);
for (let i = 0; i < FLASH_KEYS.length; i++) {
  const key = FLASH_KEYS[i];
  const cell = FLASH_CELLS[i];
  const uv = cellLargeUV(cell.col, cell.row);
  FLASH_UVS[key] = uv;
  FLASH_UV_LIST[i] = uv;
}

const SMOKE_CELLS = [
  { col: 2, row: 1 },
  { col: 3, row: 1 },
  { col: 0, row: 2 },
];

export const SMOKE_UVS = {};
export const SMOKE_UV_LIST = new Array(SMOKE_KEYS.length);
for (let i = 0; i < SMOKE_KEYS.length; i++) {
  const key = SMOKE_KEYS[i];
  const cell = SMOKE_CELLS[i];
  const uv = cellLargeUV(cell.col, cell.row);
  SMOKE_UVS[key] = uv;
  SMOKE_UV_LIST[i] = uv;
}


const MICRO_BURST_SLOTS = [0, 1, 2, 3, 4];

export const MICRO_BURST_UVS = {};
export const MICRO_BURST_UV_LIST = new Array(MICRO_BURST_SLOTS.length);
for (let i = 0; i < MICRO_BURST_SLOTS.length; i++) {
  const uv = cellMicroUV(MICRO_BURST_SLOTS[i]);
  MICRO_BURST_UVS[`micro${i}`] = uv;
  MICRO_BURST_UV_LIST[i] = uv;
}

export const MICRO_BURST_COUNT = MICRO_BURST_UV_LIST.length;

function createGlowSprite(rgb, size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, rgbaCss([255, 255, 255], 0.96));
  grad.addColorStop(0.18, rgbaCss(rgb, 0.78));
  grad.addColorStop(0.46, rgbaCss(rgb, 0.24));
  grad.addColorStop(1, rgbaCss(rgb, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return off;
}

function createFlashSprite(rgb, size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, rgbaCss(rgb, 1));
  grad.addColorStop(0.28, rgbaCss(rgb, 0.42));
  grad.addColorStop(0.65, rgbaCss(rgb, 0.08));
  grad.addColorStop(1, rgbaCss(rgb, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return off;
}

function createGlintSprite(size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const s = size / 64;
  const ctx = off.getContext('2d');

  const halo = ctx.createRadialGradient(c, c, 0, c, c, 15 * s);
  halo.addColorStop(0, 'rgba(255,255,255,0.95)');
  halo.addColorStop(0.35, 'rgba(225,220,255,0.45)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(c, 2 * s);
  ctx.quadraticCurveTo(c + 1.25 * s, c - 1.25 * s, size - 2 * s, c);
  ctx.quadraticCurveTo(c + 1.25 * s, c + 1.25 * s, c, size - 2 * s);
  ctx.quadraticCurveTo(c - 1.25 * s, c + 1.25 * s, 2 * s, c);
  ctx.quadraticCurveTo(c - 1.25 * s, c - 1.25 * s, c, 2 * s);
  ctx.closePath();
  ctx.fill();

  const core = ctx.createRadialGradient(c, c, 0, c, c, 5 * s);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.5, 'rgba(255,255,255,0.72)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(c, c, 5 * s, 0, Math.PI * 2);
  ctx.fill();

  return off;
}

function createSmokeSprite(rgb, size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const sc = size / 160;
  const ctx = off.getContext('2d');
  
  const puffs = [
    { ox: -10.5, oy: -6.2, rad: 48 },
    { ox: 11.2, oy: -4.8, rad: 44 },
    { ox: -5.4, oy: 9.6, rad: 51 },
    { ox: 8.1, oy: 7.4, rad: 42 },
  ];
  for (let i = 0; i < puffs.length; i++) {
    const ox = puffs[i].ox * sc;
    const oy = puffs[i].oy * sc;
    const rad = puffs[i].rad * sc;
    const grad = ctx.createRadialGradient(c + ox, c + oy, 0, c + ox, c + oy, rad);
    grad.addColorStop(0, rgbaCss(rgb, 0.085));
    grad.addColorStop(0.55, rgbaCss(rgb, 0.032));
    grad.addColorStop(1, rgbaCss(rgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c + ox, c + oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return off;
}



function createMicroBurstSprite(rgb, size, variant) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');

  
  const variants = [
    
    [{ x: -0.28, y: -0.28 }, { x: 0.28, y: -0.28 }, { x: -0.28, y: 0.28 }, { x: 0.28, y: 0.28 }],
    
    [{ x: -0.35, y: -0.35 }, { x: 0, y: 0 }, { x: 0.35, y: 0.35 }],
    
    [{ x: 0, y: -0.32 }, { x: -0.28, y: 0.22 }, { x: 0.28, y: 0.22 }],
    
    [{ x: 0, y: -0.3 }, { x: 0.3, y: 0 }, { x: 0, y: 0.3 }, { x: -0.3, y: 0 }],
    
    [{ x: 0, y: -0.28 }, { x: 0.26, y: -0.09 }, { x: 0.16, y: 0.24 }, { x: -0.16, y: 0.24 }, { x: -0.26, y: -0.09 }],
  ];

  const sparks = variants[variant % variants.length];
  const sparkSize = size * 0.085; 
  const streakLen = size * 0.16;
  const streakW = Math.max(1, size * 0.012);

  for (const s of sparks) {
    const sx = c + s.x * c * 0.7;
    const sy = c + s.y * c * 0.7;

    
    ctx.strokeStyle = rgbaCss(rgb, 0.55);
    ctx.lineWidth = streakW;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + s.x * streakLen * 2, sy + s.y * streakLen * 2);
    ctx.stroke();

    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sparkSize);
    grad.addColorStop(0, rgbaCss([255, 255, 255], 1.0));
    grad.addColorStop(0.18, rgbaCss([255, 255, 255], 0.92));
    grad.addColorStop(0.42, rgbaCss(rgb, 0.62));
    grad.addColorStop(1, rgbaCss(rgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, sparkSize, 0, Math.PI * 2);
    ctx.fill();
  }

  return off;
}


export function createSpriteAtlas() {
  const atlas = document.createElement('canvas');
  atlas.width = ATLAS_SIZE;
  atlas.height = ATLAS_SIZE;
  const ctx = atlas.getContext('2d');

  for (let i = 0; i < GLOW_KEYS.length; i++) {
    const key = GLOW_KEYS[i];
    const uv = GLOW_UV_LIST[i];
    const sprite = createGlowSprite(GLOW_PALETTE[key], GLOW_TEX);
    ctx.drawImage(sprite, 0, 0, GLOW_TEX, GLOW_TEX, uv.x, uv.y, uv.w, uv.h);
  }

  const glintSprite = createGlintSprite(GLOW_TEX);
  ctx.drawImage(glintSprite, 0, 0, GLOW_TEX, GLOW_TEX, GLINT_UV.x, GLINT_UV.y, GLINT_UV.w, GLINT_UV.h);

  for (let i = 0; i < FLASH_KEYS.length; i++) {
    const key = FLASH_KEYS[i];
    const uv = FLASH_UV_LIST[i];
    const sprite = createFlashSprite(GLOW_PALETTE[key], LARGE_TEX);
    ctx.drawImage(sprite, 0, 0, LARGE_TEX, LARGE_TEX, uv.x, uv.y, uv.w, uv.h);
  }

  for (let i = 0; i < SMOKE_KEYS.length; i++) {
    const key = SMOKE_KEYS[i];
    const uv = SMOKE_UV_LIST[i];
    const sprite = createSmokeSprite(SMOKE_PALETTE[key], LARGE_TEX);
    ctx.drawImage(sprite, 0, 0, LARGE_TEX, LARGE_TEX, uv.x, uv.y, uv.w, uv.h);
  }

  
  const microPalette = ['gold', 'coral', 'violet', 'ice', 'white'];
  for (let i = 0; i < MICRO_BURST_COUNT; i++) {
    const key = microPalette[i % microPalette.length];
    const uv = MICRO_BURST_UV_LIST[i];
    const sprite = createMicroBurstSprite(GLOW_PALETTE[key], GLOW_TEX, i);
    ctx.drawImage(sprite, 0, 0, GLOW_TEX, GLOW_TEX, uv.x, uv.y, uv.w, uv.h);
  }

  return {
    atlas,
    glowUVs: GLOW_UVS,
    flashUVs: FLASH_UVS,
    smokeUVs: SMOKE_UVS,
    microBurstUVs: MICRO_BURST_UVS,
    glintUV: GLINT_UV,
    glowUVList: GLOW_UV_LIST,
    flashUVList: FLASH_UV_LIST,
    smokeUVList: SMOKE_UV_LIST,
    microBurstUVList: MICRO_BURST_UV_LIST,
  };
}
