import { useEffect, useRef, useCallback } from 'react';

const DT_CLAMP = 0.05;
const DPR_MAX = 2;

const PARTICLE_BUDGET = 1100;
const STROBE_BUDGET = 900;
const SMOKE_BUDGET = 24;

const CENTER_SAFE_X_MIN = 0.34;
const CENTER_SAFE_X_MAX = 0.66;
const CENTER_SAFE_Y_MIN = 0.34;
const CENTER_SAFE_Y_MAX = 0.68;

const INTERACTIVE_SELECTORS = 'button, a, input, textarea, select, [role="dialog"], .navbar, .navbar-drawer-panel';

const FLASH_THROTTLE_MS = 350;

const ARCHETYPE_COLORS = {
  chrysanthemumShift: {
    head: '#fff6dc',
    mid: '#ffbe5c',
    strobe: ['#b5c7ff', '#a78bfa', '#e0e7ff'],
    smoke: 'violet',
  },
  goldBrocade: {
    head: '#fff8e1',
    mid: '#f5b454',
    tail: '#d97706',
    smoke: 'amber',
  },
  fanBouquet: {
    head: '#ffffff',
    mid: '#fff6dc',
    tail: '#f5b454',
    smoke: 'amber',
  },
  crimsonMine: {
    head: '#ff6b6b',
    mid: '#f06292',
    tail: '#e83ed6',
    smoke: 'rose',
  },
  violetHalo: {
    head: '#c084fc',
    mid: '#818cf8',
    tail: '#f472b6',
    smoke: 'violet',
  },
};

const SMOKE_COLORS = {
  violet: 'rgba(110,82,220,0.20)',
  rose: 'rgba(218,92,148,0.18)',
  amber: 'rgba(235,165,95,0.16)',
};

const LEGACY_PALETTE_MAP = {
  gold: 'goldBrocade',
  violet: 'violetHalo',
  coral: 'chrysanthemumShift',
};

function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return { r: 255, g: 255, b: 255 };
  return {
    r: parseInt(m[1], 16),
    g: parseInt(m[2], 16),
    b: parseInt(m[3], 16),
  };
}

function rgbaStr(r, g, b, a) {
  return `rgba(${r},${g},${b},${a})`;
}

function createGlowSprites(ctx) {
  const size = 48;
  const colors = [
    '#ffbe5c',
    '#a78bfa',
    '#b5c7ff',
    '#ffb85c',
    '#e83ed6',
    '#ffffff',
  ];
  const sprites = {};
  for (const c of colors) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;
    const grad = octx.createRadialGradient(cx, cy, 0, cx, cy, size / 2);
    const { r, g, b } = hexToRgb(c);
    grad.addColorStop(0, rgbaStr(r, g, b, 1));
    grad.addColorStop(0.4, rgbaStr(r, g, b, 0.35));
    grad.addColorStop(1, rgbaStr(r, g, b, 0));
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    sprites[c] = off;
  }
  return sprites;
}

function createGlintSprite(ctx) {
  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const coreGrad = octx.createRadialGradient(cx, cy, 0, cx, cy, 6);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
  octx.fillStyle = coreGrad;
  octx.fillRect(cx - 6, cy - 6, 12, 12);

  octx.strokeStyle = 'rgba(255,255,255,0.55)';
  octx.lineWidth = 1.5;
  octx.lineCap = 'round';

  const rayLen = 22;
  const rayCurve = 14;

  octx.beginPath();
  octx.moveTo(cx, cy + 6);
  octx.quadraticCurveTo(cx - rayCurve, cy - rayLen, cx, cy - rayLen - 2);
  octx.stroke();

  octx.beginPath();
  octx.moveTo(cx + 6, cy);
  octx.quadraticCurveTo(cx + rayLen, cy + rayCurve, cx + rayLen + 2, cy);
  octx.stroke();

  octx.beginPath();
  octx.moveTo(cx, cy - 6);
  octx.quadraticCurveTo(cx + rayCurve, cy + rayLen, cx, cy + rayLen + 2);
  octx.stroke();

  octx.beginPath();
  octx.moveTo(cx - 6, cy);
  octx.quadraticCurveTo(cx - rayLen, cy - rayCurve, cx - rayLen - 2, cy);
  octx.stroke();

  return off;
}

function createSmokeSprites(ctx) {
  const size = 160;
  const sprites = {};
  for (const [key, color] of Object.entries(SMOKE_COLORS)) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    for (let i = 0; i < 5; i++) {
      const ox = (Math.random() - 0.5) * 40;
      const oy = (Math.random() - 0.5) * 40;
      const rad = randomRange(40, 70);
      const grad = octx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rad);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
      octx.fill();
    }
    sprites[key] = off;
  }
  return sprites;
}

function FireworksCanvas({
  mode = 'ambient',
  salvoSignal = 0,
  onExplosion,
  onFlashTint,
}) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  // Refs to avoid stale closures
  const modeRef = useRef(mode);
  const onExplosionRef = useRef(onExplosion);
  const onFlashTintRef = useRef(onFlashTint);
  const lastFlashTintRef = useRef(0);

  // Keep refs in sync with props (no canvas reset)
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    onExplosionRef.current = onExplosion;
  }, [onExplosion]);

  useEffect(() => {
    onFlashTintRef.current = onFlashTint;
  }, [onFlashTint]);

  const particlesRef = useRef([]);
  const strobesRef = useRef([]);
  const smokesRef = useRef([]);
  const skyFlashRef = useRef([]);
  const rocketsRef = useRef([]);
  const launchTimersRef = useRef([]);
  const salvoTimersRef = useRef([]);
  const reducedMotionRef = useRef(false);
  const hiddenRef = useRef(false);
  const salvoSignalRef = useRef(salvoSignal);
  const celebrationPhaseRef = useRef('idle');
  const celebrationClusterRef = useRef(0);

  const toggleMediaQuery = useCallback((e) => {
    reducedMotionRef.current = e.matches;
  }, []);

  const toggleVisibility = useCallback(() => {
    hiddenRef.current = document.hidden;
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    mq.addEventListener('change', toggleMediaQuery);
    return () => mq.removeEventListener('change', toggleMediaQuery);
  }, [toggleMediaQuery]);

  useEffect(() => {
    document.addEventListener('visibilitychange', toggleVisibility);
    hiddenRef.current = document.hidden;
    return () => document.removeEventListener('visibilitychange', toggleVisibility);
  }, [toggleVisibility]);

  useEffect(() => {
    salvoSignalRef.current = salvoSignal;
  }, [salvoSignal]);

  // Main canvas setup — runs once on mount, never resets on mode/salvo change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let centerX = 0;
    let centerY = 0;

    // Offscreen sprites (lazy, created once at mount)
    let glowSprites = null;
    let glintSprite = null;
    let smokeSprites = null;

    function initSprites() {
      glowSprites = createGlowSprites(ctx);
      glintSprite = createGlintSprite(ctx);
      smokeSprites = createSmokeSprites(ctx);
    }
    initSprites();

    function resize() {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
      width = rect.width;
      height = rect.height;
      centerX = width / 2;
      centerY = height / 2;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function isInCenterSafeZone(x, y) {
      return (
        x >= width * CENTER_SAFE_X_MIN &&
        x <= width * CENTER_SAFE_X_MAX &&
        y >= height * CENTER_SAFE_Y_MIN &&
        y <= height * CENTER_SAFE_Y_MAX
      );
    }

    function pickEdgePoint() {
      const side = Math.floor(randomRange(0, 4));
      let x, y;
      switch (side) {
        case 0:
          x = randomRange(0, width * 0.15);
          y = randomRange(0, height * 0.25);
          break;
        case 1:
          x = randomRange(width * 0.85, width);
          y = randomRange(0, height * 0.25);
          break;
        case 2:
          x = randomRange(0, width * 0.15);
          y = randomRange(height * 0.75, height);
          break;
        case 3:
          x = randomRange(width * 0.85, width);
          y = randomRange(height * 0.75, height);
          break;
      }
      return { x, y };
    }

    function pickCelebrationZone() {
      const roll = randomRange(0, 1);
      if (roll < 0.33) {
        return {
          x: randomRange(width * 0.10, width * 0.30),
          y: randomRange(height * 0.25, height * 0.55),
          palette: PALETTE.magenta,
        };
      }
      if (roll < 0.66) {
        return {
          x: randomRange(width * 0.70, width * 0.90),
          y: randomRange(height * 0.25, height * 0.55),
          palette: PALETTE.coral,
        };
      }
      const side = Math.random() < 0.5 ? 'left' : 'right';
      return {
        x: side === 'left'
          ? randomRange(width * 0.05, width * 0.20)
          : randomRange(width * 0.80, width * 0.95),
        y: randomRange(height * 0.72, height * 0.90),
        palette: randomRange(0, 1) < 0.5 ? PALETTE.violet : PALETTE.coral,
      };
    }

    // ---------- Particle spawners ----------

    function spawnSmoke(x, y, smokeKey, intensity) {
      if (smokesRef.current.length >= SMOKE_BUDGET) return;
      const life = randomRange(2.4, 4.4);
      smokesRef.current.push({
        x, y,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -randomRange(0.15, 0.35),
        scale: randomRange(0.6, 1.0) * intensity,
        alpha: 0,
        life, age: 0,
        smokeKey,
        fadeIn: randomRange(0.2, 0.5),
      });
    }

    function spawnRocket(targetX, targetY, type, intensity) {
      const startX = randomRange(width * 0.40, width * 0.60);
      const startY = height;
      const dx = targetX - startX;
      const dy = targetY - startY;
      const dist = Math.hypot(dx, dy);
      const speed = randomRange(2.2, 3.4) * intensity;
      const life = dist / speed + 0.2;
      const curve = (Math.random() - 0.5) * 0.15;

      rocketsRef.current.push({
        x: startX, y: startY,
        vx: (dx / dist) * speed + curve,
        vy: (dy / dist) * speed,
        gravity: 0.05,
        drag: 0.985,
        life, age: 0,
        type, intensity,
        trail: [],
      });
    }

    function spawnExplosion(x, y, type, intensity = 1.0, palette = 'gold') {
      const colors = getTypeColors(type);
      const rm = reducedMotionRef.current;

      // Sky flash bloom
      triggerFlash(x, y, type, intensity);

      // Callbacks
      callOnExplosion(x, y, type, intensity, palette);
      callOnFlashTint(palette);

      // Smoke puff
      spawnSmoke(x, y, colors.smoke, intensity);

      if (type === 'chrysanthemumShift') {
        // Phase 1: dense gold needles
        const count = rm ? 30 : randomRange(60, 88);
        for (let i = 0; i < count; i++) {
          const angle = randomRange(0, Math.PI * 2);
          const speed = randomRange(2.5, 5.5) * intensity;
          const life = randomRange(1.6, 2.4);
          particlesRef.current.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0.12,
            drag: 0.94,
            life, age: 0,
            type: 'chrysanthemumShift',
            phase: 'needle',
            headWidth: randomRange(2.2, 3.8),
            history: [],
            historyLen: randomRange(5, 9),
            colorHead: colors.head,
            colorMid: colors.mid,
            smokeKey: colors.smoke,
          });
        }
        // Phase 2: strobe burst at 0.45–0.70s
        const t = setTimeout(() => {
          if (hiddenRef.current) return;
          const strobeCount = rm ? 20 : randomRange(24, 40);
          for (let i = 0; i < strobeCount; i++) {
            const angle = randomRange(0, Math.PI * 2);
            const speed = randomRange(1.0, 3.0) * intensity;
            const life = randomRange(2.0, 3.8);
            const freq = randomRange(2.5, 5.0);
            const phase = randomRange(0, Math.PI * 2);
            strobesRef.current.push({
              x, y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              gravity: 0.08,
              drag: 0.90,
              life, age: 0,
              freq, phase,
              color: colors.strobe[Math.floor(Math.random() * colors.strobe.length)],
            });
          }
        }, randomRange(450, 700));
        launchTimersRef.current.push(t);
      } else if (type === 'goldBrocade') {
        const count = rm ? 25 : randomRange(40, 60);
        for (let i = 0; i < count; i++) {
          const angle = randomRange(0, Math.PI * 2);
          const speed = randomRange(2.0, 4.5) * intensity;
          const life = randomRange(1.8, 2.8);
          const curve = (Math.random() - 0.5) * 0.3;
          particlesRef.current.push({
            x, y,
            vx: Math.cos(angle) * speed + curve,
            vy: Math.sin(angle) * speed,
            gravity: 0.15,
            drag: 0.92,
            life, age: 0,
            type: 'goldBrocade',
            phase: 'brocade',
            headWidth: randomRange(2.0, 3.4),
            history: [],
            historyLen: randomRange(5, 8),
            colorHead: colors.head,
            colorMid: colors.mid,
            colorTail: colors.tail,
            smokeKey: colors.smoke,
          });
        }
      } else if (type === 'fanBouquet') {
        const fans = rm ? 2 : randomRange(2, 3);
        const perFan = rm ? 10 : randomRange(20, 30);
        const baseAngle = -Math.PI / 4;
        const spread = randomRange(38, 55) * (Math.PI / 180);
        for (let f = 0; f < fans; f++) {
          const fanOffset = f * (spread / Math.max(fans - 1, 1));
          for (let i = 0; i < perFan; i++) {
            const angle = baseAngle + fanOffset + (Math.random() - 0.5) * 0.2;
            const speed = randomRange(3.0, 6.0) * intensity;
            const life = randomRange(1.6, 2.6);
            particlesRef.current.push({
              x, y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              gravity: 0.10,
              drag: 0.93,
              life, age: 0,
              type: 'fanBouquet',
              phase: 'fan',
              headWidth: randomRange(1.8, 3.0),
              history: [],
              historyLen: randomRange(4, 7),
              colorHead: colors.head,
              colorMid: colors.mid,
              colorTail: colors.tail,
              smokeKey: colors.smoke,
            });
          }
        }
      } else if (type === 'crimsonMine') {
        const count = rm ? 20 : randomRange(35, 55);
        for (let i = 0; i < count; i++) {
          const angle = randomRange(0, Math.PI * 2);
          const speed = randomRange(3.0, 6.5) * intensity;
          const life = randomRange(1.4, 2.2);
          particlesRef.current.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0.18,
            drag: 0.91,
            life, age: 0,
            type: 'crimsonMine',
            phase: 'mine',
            headWidth: randomRange(2.4, 4.0),
            history: [],
            historyLen: randomRange(5, 9),
            colorHead: colors.head,
            colorMid: colors.mid,
            colorTail: colors.tail,
            smokeKey: colors.smoke,
          });
        }
        // Quick crackle
        const crackleCount = rm ? 3 : randomRange(3, 6);
        for (let i = 0; i < crackleCount; i++) {
          const t = setTimeout(() => {
            if (hiddenRef.current) return;
            const cx2 = x + (Math.random() - 0.5) * 60;
            const cy2 = y + (Math.random() - 0.5) * 60;
            for (let j = 0; j < 4; j++) {
              const angle = randomRange(0, Math.PI * 2);
              const speed = randomRange(1.5, 4.0);
              particlesRef.current.push({
                x: cx2, y: cy2,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 0.25,
                drag: 0.88,
                life: randomRange(0.4, 0.8),
                age: 0,
                type: 'crackle',
                phase: 'crackle',
                headWidth: randomRange(1.0, 2.0),
                history: [],
                historyLen: 3,
                colorHead: '#ffffff',
                colorMid: '#ffb85c',
                smokeKey: 'rose',
              });
            }
          }, randomRange(380, 940));
          launchTimersRef.current.push(t);
        }
      } else if (type === 'violetHalo') {
        const count = rm ? 15 : randomRange(25, 40);
        for (let i = 0; i < count; i++) {
          const angle = randomRange(0, Math.PI * 2);
          const speed = randomRange(1.5, 3.5) * intensity;
          const life = randomRange(2.0, 3.2);
          particlesRef.current.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0.06,
            drag: 0.95,
            life, age: 0,
            type: 'violetHalo',
            phase: 'halo',
            headWidth: randomRange(1.6, 2.8),
            history: [],
            historyLen: randomRange(4, 7),
            colorHead: colors.head,
            colorMid: colors.mid,
            colorTail: colors.tail,
            smokeKey: colors.smoke,
          });
        }
        // Soft strobe
        const strobeCount = rm ? 10 : randomRange(15, 25);
        for (let i = 0; i < strobeCount; i++) {
          const angle = randomRange(0, Math.PI * 2);
          const speed = randomRange(0.8, 2.0) * intensity;
          const life = randomRange(2.5, 4.0);
          const freq = randomRange(1.5, 3.0);
          const phase = randomRange(0, Math.PI * 2);
          strobesRef.current.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0.04,
            drag: 0.96,
            life, age: 0,
            freq, phase,
            color: colors.strobe?.[Math.floor(Math.random() * (colors.strobe?.length || 1))] || '#c084fc',
          });
        }
      }
    }

    function spawnCelebrationOpening() {
      if (hiddenRef.current) return;
      celebrationPhaseRef.current = 'opening';
      // Left chrysanthemumShift at ~24%
      spawnExplosion(width * 0.24, height * 0.38, 'chrysanthemumShift', 1.3, 'gold');
      // Right goldBrocade at ~76%
      const t1 = setTimeout(() => {
        if (hiddenRef.current) return;
        spawnExplosion(width * 0.76, height * 0.38, 'goldBrocade', 1.3, 'coral');
      }, 500);
      launchTimersRef.current.push(t1);
      // Two fanBouquet at 0.45s after
      const t2 = setTimeout(() => {
        if (hiddenRef.current) return;
        spawnExplosion(width * 0.35, height * 0.45, 'fanBouquet', 1.1, 'gold');
        spawnExplosion(width * 0.65, height * 0.45, 'fanBouquet', 1.1, 'coral');
      }, 950);
      launchTimersRef.current.push(t2);
      // Transition to cluster mode
      const t3 = setTimeout(() => {
        celebrationPhaseRef.current = 'cluster';
        celebrationClusterRef.current = 0;
        scheduleCelebrationCluster();
      }, 1400);
      launchTimersRef.current.push(t3);
    }

    function scheduleCelebrationCluster() {
      if (celebrationPhaseRef.current !== 'cluster') return;
      if (hiddenRef.current) return;

      const clusterSize = Math.floor(randomRange(1, 3));
      for (let i = 0; i < clusterSize; i++) {
        const roll = Math.random();
        let type, palette;
        if (roll < 0.45) {
          type = 'chrysanthemumShift';
          palette = 'gold';
        } else if (roll < 0.75) {
          type = 'goldBrocade';
          palette = 'coral';
        } else {
          type = 'violetHalo';
          palette = 'violet';
        }

        let px, py;
        const safeRoll = Math.random();
        if (safeRoll < 0.10 && isInCenterSafeZone(width * 0.5, height * 0.5)) {
          // 10% chance in center, only violetHalo subdued
          type = 'violetHalo';
          palette = 'violet';
          px = randomRange(width * 0.34, width * 0.66);
          py = randomRange(height * 0.34, height * 0.68);
        } else {
          const side = Math.random() < 0.5 ? 'left' : 'right';
          px = side === 'left'
            ? randomRange(width * 0.05, width * 0.33)
            : randomRange(width * 0.67, width * 0.95);
          py = randomRange(height * 0.20, height * 0.75);
        }

        spawnExplosion(px, py, type, randomRange(0.9, 1.3), palette);
      }

      celebrationClusterRef.current++;
      const nextDelay = randomRange(850, 1650);
      const t = setTimeout(scheduleCelebrationCluster, nextDelay);
      launchTimersRef.current.push(t);
    }

    function handleSalvo() {
      const count = reducedMotionRef.current ? 5 : randomRange(5, 6);
      const interval = 1300 / count;
      for (let i = 0; i < count; i++) {
        const t = setTimeout(() => {
          if (hiddenRef.current) return;
          const type = ['chrysanthemumShift', 'goldBrocade', 'violetHalo'][
            Math.floor(Math.random() * 3)
          ];
          const palette = type === 'chrysanthemumShift' ? 'gold'
            : type === 'goldBrocade' ? 'coral' : 'violet';
          const px = randomRange(width * 0.15, width * 0.85);
          const py = randomRange(height * 0.20, height * 0.70);
          spawnExplosion(px, py, type, randomRange(1.1, 1.5), palette);
        }, i * interval);
        salvoTimersRef.current.push(t);
      }
    }

    let prevSalvoSignal = salvoSignal;
    function checkSalvoSignal() {
      if (salvoSignalRef.current !== prevSalvoSignal) {
        prevSalvoSignal = salvoSignalRef.current;
        if (salvoSignalRef.current !== 0) {
          handleSalvo();
        }
      }
    }

    function handlePointer(e) {
      if (e.target.closest(INTERACTIVE_SELECTORS)) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const type = ['chrysanthemumShift', 'goldBrocade', 'crimsonMine'][
        Math.floor(Math.random() * 3)
      ];
      const palette = type === 'chrysanthemumShift' ? 'gold'
        : type === 'goldBrocade' ? 'coral' : 'coral';
      spawnExplosion(clientX, clientY, type, 1.2, palette);
    }

    // ---------- Update / Draw ----------

    let lastTime = performance.now();

    function update(now) {
      checkSalvoSignal();

      const dt = Math.min((now - lastTime) / 1000, DT_CLAMP);
      lastTime = now;

      const dragPow = (d) => Math.pow(d, dt * 60);

      // Rockets
      for (let i = rocketsRef.current.length - 1; i >= 0; i--) {
        const r = rocketsRef.current[i];
        r.age += dt;
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 6) r.trail.shift();

        r.vx *= dragPow(r.drag);
        r.vy *= dragPow(r.drag);
        r.vy += r.gravity * dt * 60;
        r.x += r.vx * dt * 60;
        r.y += r.vy * dt * 60;

        if (r.age >= r.life) {
          // Explode at target
          spawnExplosion(r.x, r.y, r.type, r.intensity, 'gold');
          rocketsRef.current.splice(i, 1);
        }
      }

      // Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.age += dt;
        p.history.push({ x: p.x, y: p.y });
        if (p.history.length > p.historyLen) p.history.shift();

        p.vx *= dragPow(p.drag);
        p.vy *= dragPow(p.drag);
        p.vy += p.gravity * dt * 60;
        p.x += p.vx * dt * 60;
        p.y += p.vy * dt * 60;

        if (p.age >= p.life) {
          particlesRef.current.splice(i, 1);
        }
      }

      // Strobes
      for (let i = strobesRef.current.length - 1; i >= 0; i--) {
        const s = strobesRef.current[i];
        s.age += dt;
        s.vx *= dragPow(s.drag);
        s.vy *= dragPow(s.drag);
        s.vy += s.gravity * dt * 60;
        s.x += s.vx * dt * 60;
        s.y += s.vy * dt * 60;
        if (s.age >= s.life) strobesRef.current.splice(i, 1);
      }

      // Smokes
      for (let i = smokesRef.current.length - 1; i >= 0; i--) {
        const s = smokesRef.current[i];
        s.age += dt;
        s.x += s.vx * dt * 60;
        s.y += s.vy * dt * 60;
        if (s.age < s.fadeIn) {
          s.alpha = s.age / s.fadeIn;
        } else {
          s.alpha = Math.max(0, 1 - (s.age - s.fadeIn) / (s.life - s.fadeIn));
        }
        if (s.age >= s.life) smokesRef.current.splice(i, 1);
      }

      // Sky flashes
      for (let i = skyFlashRef.current.length - 1; i >= 0; i--) {
        const f = skyFlashRef.current[i];
        f.age += dt;
        f.alpha = Math.max(0, f.opacity * (1 - f.age / f.life));
        f.radius += (f.maxRadius - f.radius) * dt * 2;
        if (f.alpha <= 0) skyFlashRef.current.splice(i, 1);
      }

      // Enforce budgets
      if (particlesRef.current.length > PARTICLE_BUDGET) {
        particlesRef.current = particlesRef.current.slice(-PARTICLE_BUDGET);
      }
      if (strobesRef.current.length > STROBE_BUDGET) {
        strobesRef.current = strobesRef.current.slice(-STROBE_BUDGET);
      }
    }
    function draw(now) {
      update(now);

      // Clear with clearRect (no destination-out residue)
      ctx.clearRect(0, 0, width, height);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Layer A: Smoke puffs
      for (const s of smokesRef.current) {
        const sprite = smokeSprites[s.smokeKey];
        if (!sprite) continue;
        const w = sprite.width * s.scale;
        const h = sprite.height * s.scale;
        ctx.globalAlpha = s.alpha;
        ctx.drawImage(sprite, s.x - w / 2, s.y - h / 2, w, h);
      }

      // Layer B: Sky flash blooms
      for (const f of skyFlashRef.current) {
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
        grad.addColorStop(0, f.color);
        grad.addColorStop(1, f.color.replace(/[\d.]+\)$/, '0)'));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layer C: Rising rocket comets
      for (const r of rocketsRef.current) {
        const t = r.age / r.life;
        const alpha = 1 - t;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ffbe5c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < r.trail.length; i++) {
          const pt = r.trail[i];
          const tt = i / (r.trail.length - 1);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        // Head glow
        const g = glowSprites['#ffffff'];
        if (g) {
          ctx.globalAlpha = alpha * 0.8;
          const sw = 24 * alpha;
          ctx.drawImage(g, r.x - sw / 2, r.y - sw / 2, sw, sw);
        }
      }

      // Layer D: Particles with trails + glowSprite at head
      for (const p of particlesRef.current) {
        const t = p.age / p.life;
        const alpha = 1 - t;
        const headWidth = p.headWidth; // set at spawn, NOT in draw

        // Trail segments
        ctx.globalCompositeOperation = 'lighter';
        for (let h = 1; h < p.history.length; h++) {
          const p0 = p.history[h - 1];
          const p1 = p.history[h];
          const segT = h / (p.history.length - 1);
          const wAt = 0.6 + (headWidth - 0.6) * segT;
          const aAt = alpha * (0.4 + 0.6 * segT);

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineWidth = wAt;
          ctx.strokeStyle = p.colorHead;
          ctx.globalAlpha = aAt;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        }

        // Head glow sprite
        const head = p.history[p.history.length - 1];
        const gKey = p.colorHead;
        const g = glowSprites[gKey];
        if (g) {
          const sw = headWidth * 6;
          ctx.globalAlpha = alpha;
          ctx.drawImage(g, head.x - sw / 2, head.y - sw / 2, sw, sw);
        }
      }

      // Layer E: Twinkling strobe stars
      for (const s of strobesRef.current) {
        const t = s.age / s.life;
        const alpha = 1 - t;
        const twinkle = Math.sin(s.age * s.freq + s.phase) > 0.25 ? 1 : 0;
        if (!twinkle) continue;
        const g = glowSprites[s.color];
        if (g) {
          const sw = 16 + Math.sin(s.age * 10) * 4;
          ctx.globalAlpha = alpha * 0.7;
          ctx.drawImage(g, s.x - sw / 2, s.y - sw / 2, sw, sw);
        }
      }

      // Layer F: Glint sprite on ~18% of main particles at peak brightness
      for (const p of particlesRef.current) {
        if (Math.random() > 0.18) continue;
        const t = p.age / p.life;
        if (t < 0.3 || t > 0.7) continue; // only near peak
        const g = glowSprites['#ffffff'];
        if (g) {
          const sw = 20;
          ctx.globalAlpha = 0.6;
          ctx.drawImage(glintSprite, p.x - sw / 2, p.y - sw / 2, sw, sw);
        }
      }

      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      rafRef.current = requestAnimationFrame(draw);
    }

    // Initial mode setup
    if (modeRef.current === 'celebration') {
      spawnCelebrationOpening();
    }

    resize();
    rafRef.current = requestAnimationFrame(draw);

    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', handlePointer);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointer);
      launchTimersRef.current.forEach((t) => clearTimeout(t));
      salvoTimersRef.current.forEach((t) => clearTimeout(t));
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      particlesRef.current = [];
      strobesRef.current = [];
      smokesRef.current = [];
      skyFlashRef.current = [];
      rocketsRef.current = [];
      glowSprites = null;
      glintSprite = null;
      smokeSprites = null;
    };
  }, []); // Empty deps — canvas never resets on mode/salvo change

  // Separate effect for salvoSignal changes
  useEffect(() => {
    if (salvoSignal === 0) return;
    // The actual salvo is triggered via checkSalvoSignal in the main loop
    // which compares salvoSignalRef.current. We just ensure ref is updated.
  }, [salvoSignal]);

  // Separate effect for mode changes (just update ref, no canvas reset)
  useEffect(() => {
    modeRef.current = mode;
    if (mode === 'celebration' && celebrationPhaseRef.current === 'idle') {
      // Trigger opening if not already started
      // Handled inside main effect via modeRef check on next frame
    }
  }, [mode]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 1,
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    />
  );
}

export default FireworksCanvas