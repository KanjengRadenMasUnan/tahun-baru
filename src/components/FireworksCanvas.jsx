import { useEffect, useRef, useCallback } from 'react';

const PALETTE = {
  magenta: { head: '#e83ed6', tail: '#6d28d9' },
  coral: { head: '#ffb85c', mid: '#f06292', tail: '#7c2d6e' },
  violet: { head: '#a78bfa', tail: '#4c1d95' },
};

const PALETTE_KEYS = ['magenta', 'coral', 'violet'];

const RIBBON_COUNT_MIN = 18;
const RIBBON_COUNT_MAX = 26;
const RIBBON_HISTORY_MIN = 8;
const RIBBON_HISTORY_MAX = 14;
const TAIL_WIDTH = 0.5;
const HEAD_WIDTH_MIN = 3.5;
const HEAD_WIDTH_MAX = 5.5;
const SPRITE_SIZE = 64;
const SKYGLOW_OPACITY_MIN = 0.10;
const SKYGLOW_OPACITY_MAX = 0.18;
const DT_CLAMP = 0.05;

const MODE_INTERVAL = {
  ambient: { min: 2400, max: 3800 },
  celebration: { min: 900, max: 1700 },
};

const CENTER_SAFE_X_MIN = 0.38;
const CENTER_SAFE_X_MAX = 0.62;
const CENTER_SAFE_Y_MIN = 0.38;
const CENTER_SAFE_Y_MAX = 0.70;

const INTERACTIVE_TAGS = new Set(['BUTTON', 'A', 'INPUT', 'TEXTAREA']);

function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}

function pickPalette() {
  const key = PALETTE_KEYS[Math.floor(Math.random() * PALETTE_KEYS.length)];
  return { key, ...PALETTE[key] };
}

function createStarFlareSprite() {
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const octx = off.getContext('2d');
  const cx = SPRITE_SIZE / 2;
  const cy = SPRITE_SIZE / 2;
  const core = 6;
  const rayLen = 26;
  const rayW = 3;

  octx.fillStyle = '#ffffff';
  octx.beginPath();
  octx.arc(cx, cy, core, 0, Math.PI * 2);
  octx.fill();

  octx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  octx.beginPath();
  octx.moveTo(cx - rayLen, cy - rayW / 2);
  octx.lineTo(cx - core, cy - rayW / 2);
  octx.lineTo(cx - core, cy + rayW / 2);
  octx.lineTo(cx - rayLen, cy + rayW / 2);
  octx.closePath();
  octx.fill();

  octx.beginPath();
  octx.moveTo(cx + core, cy - rayW / 2);
  octx.lineTo(cx + rayLen, cy - rayW / 2);
  octx.lineTo(cx + rayLen, cy + rayW / 2);
  octx.lineTo(cx + core, cy + rayW / 2);
  octx.closePath();
  octx.fill();

  octx.beginPath();
  octx.moveTo(cx - rayW / 2, cy - rayLen);
  octx.lineTo(cx + rayW / 2, cy - rayLen);
  octx.lineTo(cx + rayW / 2, cy - core);
  octx.lineTo(cx - rayW / 2, cy - core);
  octx.closePath();
  octx.fill();

  octx.beginPath();
  octx.moveTo(cx - rayW / 2, cy + core);
  octx.lineTo(cx + rayW / 2, cy + core);
  octx.lineTo(cx + rayW / 2, cy + rayLen);
  octx.lineTo(cx - rayW / 2, cy + rayLen);
  octx.closePath();
  octx.fill();

  return off;
}

const STAR_FLARE_SPRITE = createStarFlareSprite();

function FireworksCanvas({ mode = 'ambient', salvoSignal = 0, onExplosion }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const ribbonsRef = useRef([]);
  const skyGlowsRef = useRef([]);
  const launchTimersRef = useRef([]);
  const salvoTimersRef = useRef([]);
  const reducedMotionRef = useRef(false);
  const hiddenRef = useRef(false);
  const salvoSignalRef = useRef(salvoSignal);

  const toggleMediaQuery = useCallback((e) => {
    reducedMotionRef.current = e.matches;
  }, []);

  const toggleVisibility = useCallback(() => {
    hiddenRef.current = document.hidden;
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mediaQuery.matches;
    mediaQuery.addEventListener('change', toggleMediaQuery);
    return () => mediaQuery.removeEventListener('change', toggleMediaQuery);
  }, [toggleMediaQuery]);

  useEffect(() => {
    document.addEventListener('visibilitychange', toggleVisibility);
    hiddenRef.current = document.hidden;
    return () => document.removeEventListener('visibilitychange', toggleVisibility);
  }, [toggleVisibility]);

  useEffect(() => {
    salvoSignalRef.current = salvoSignal;
  }, [salvoSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let centerX = 0;
    let centerY = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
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

    function createRibbon(x, y, palette, intensity) {
      const count = reducedMotionRef.current
        ? Math.ceil(randomRange(RIBBON_COUNT_MIN, RIBBON_COUNT_MAX) * 0.5)
        : Math.floor(randomRange(RIBBON_COUNT_MIN, RIBBON_COUNT_MAX));
      const ribbons = [];
      for (let i = 0; i < count; i++) {
        const angle = randomRange(0, Math.PI * 2);
        const speed = randomRange(1.5, 4.0) * intensity;
        const life = randomRange(1.4, 2.2);
        const historyLen = Math.floor(randomRange(RIBBON_HISTORY_MIN, RIBBON_HISTORY_MAX));
        const history = [];
        for (let h = 0; h < historyLen; h++) {
          history.push({ x, y });
        }
        ribbons.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 0.18,
          drag: 0.96,
          life, age: 0,
          history, historyLen,
          palette,
          alpha: 1,
        });
      }
      return ribbons;
    }

    function createSkyGlow(x, y, palette, intensity) {
      const glowRadius = randomRange(width * 0.15, width * 0.35) * intensity;
      const opacity = randomRange(SKYGLOW_OPACITY_MIN, SKYGLOW_OPACITY_MAX);
      const color =
        palette.key === 'magenta'
          ? 'rgba(232, 62, 214,'
          : palette.key === 'coral'
            ? 'rgba(255, 184, 92,'
            : 'rgba(167, 139, 250,';
      skyGlowsRef.current.push({
        x, y,
        radius: glowRadius,
        maxRadius: glowRadius * 1.8,
        opacity, alpha: opacity,
        life: randomRange(1.6, 2.6),
        age: 0,
        color,
      });
    }

    function spawnRibbonExplosion(x, y, palette, intensity = 1.0) {
      const newRibbons = createRibbon(x, y, palette, intensity);
      ribbonsRef.current.push(...newRibbons);
      createSkyGlow(x, y, palette, intensity);

      if (onExplosion) {
        onExplosion({
          xRatio: x / width,
          intensity,
          palette: palette.key,
        });
      }
    }

    function scheduleNextLaunch() {
      if (hiddenRef.current) {
        launchTimersRef.current.push(
          setTimeout(scheduleNextLaunch, 1000)
        );
        return;
      }

      let delay;
      if (mode === 'ambient') {
        delay = randomRange(MODE_INTERVAL.ambient.min, MODE_INTERVAL.ambient.max);
      } else if (mode === 'celebration') {
        delay = randomRange(MODE_INTERVAL.celebration.min, MODE_INTERVAL.celebration.max);
      } else if (mode === 'finale') {
        delay = randomRange(180, 320);
      }

      const t = setTimeout(() => {
        if (hiddenRef.current) {
          scheduleNextLaunch();
          return;
        }

        let px, py, ppalette, pintensity = 1.0;

        if (mode === 'ambient') {
          const edge = pickEdgePoint();
          px = edge.x;
          py = edge.y;
          ppalette = pickPalette();
          pintensity = randomRange(0.6, 0.9);
        } else if (mode === 'celebration') {
          const zone = pickCelebrationZone();
          px = zone.x;
          py = zone.y;
          ppalette = zone.palette;
          pintensity = randomRange(0.8, 1.1);
          if (isInCenterSafeZone(px, py)) {
            px = px < centerX ? width * 0.15 : width * 0.85;
            py = py < centerY ? height * 0.20 : height * 0.80;
          }
        } else if (mode === 'finale') {
          const zone = Math.floor(randomRange(0, 4));
          if (zone === 0) {
            px = randomRange(width * 0.10, width * 0.30);
            py = randomRange(height * 0.20, height * 0.50);
          } else if (zone === 1) {
            px = randomRange(width * 0.70, width * 0.90);
            py = randomRange(height * 0.20, height * 0.50);
          } else if (zone === 2) {
            px = randomRange(width * 0.35, width * 0.65);
            py = randomRange(height * 0.60, height * 0.85);
          } else {
            px = randomRange(width * 0.05, width * 0.95);
            py = randomRange(height * 0.75, height * 0.95);
          }
          ppalette = pickPalette();
          pintensity = randomRange(1.1, 1.5);
        }

        spawnRibbonExplosion(px, py, ppalette, pintensity);
        scheduleNextLaunch();
      }, delay);

      launchTimersRef.current.push(t);
    }

    function handlePointer(e) {
      if (INTERACTIVE_TAGS.has(e.target.tagName)) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const palette = randomRange(0, 1) < 0.5 ? PALETTE.magenta : PALETTE.coral;
      spawnRibbonExplosion(clientX, clientY, palette, 1.2);
    }

    function handleSalvo() {
      const count = reducedMotionRef.current ? 6 : Math.floor(randomRange(12, 16));
      const interval = 3200 / count;
      for (let i = 0; i < count; i++) {
        const t = setTimeout(() => {
          if (hiddenRef.current) return;
          const zone = Math.floor(randomRange(0, 4));
          let px, py;
          if (zone === 0) {
            px = randomRange(width * 0.10, width * 0.30);
            py = randomRange(height * 0.20, height * 0.50);
          } else if (zone === 1) {
            px = randomRange(width * 0.70, width * 0.90);
            py = randomRange(height * 0.20, height * 0.50);
          } else if (zone === 2) {
            px = randomRange(width * 0.35, width * 0.65);
            py = randomRange(height * 0.60, height * 0.85);
          } else {
            px = randomRange(width * 0.05, width * 0.95);
            py = randomRange(height * 0.75, height * 0.95);
          }
          const palette = pickPalette();
          spawnRibbonExplosion(px, py, palette, randomRange(1.1, 1.5));
        }, i * interval);
        salvoTimersRef.current.push(t);
      }
    }

    let prevSalvoSignal = salvoSignal;
    function checkSalvoSignal() {
      if (salvoSignalRef.current !== prevSalvoSignal) {
        prevSalvoSignal = salvoSignalRef.current;
        handleSalvo();
      }
    }

    if (mode === 'celebration') {
      const openingTimeouts = [];
      const t1 = setTimeout(() => {
        if (hiddenRef.current) return;
        spawnRibbonExplosion(width * 0.24, height * 0.38, PALETTE.magenta, 1.3);
      }, 400);
      const t2 = setTimeout(() => {
        if (hiddenRef.current) return;
        spawnRibbonExplosion(width * 0.76, height * 0.38, PALETTE.coral, 1.3);
      }, 900);
      openingTimeouts.push(t1, t2);
      launchTimersRef.current.push(...openingTimeouts);
    }

    scheduleNextLaunch();

    let lastTime = performance.now();

    function update(now) {
      checkSalvoSignal();

      const dt = Math.min((now - lastTime) / 1000, DT_CLAMP);
      lastTime = now;

      for (let i = ribbonsRef.current.length - 1; i >= 0; i--) {
        const r = ribbonsRef.current[i];
        r.age += dt;
        r.alpha = Math.max(0, 1 - r.age / r.life);

        r.history.push({ x: r.x, y: r.y });
        if (r.history.length > r.historyLen) r.history.shift();

        r.vx *= r.drag;
        r.vy *= r.drag;
        r.vy += r.gravity * dt * 60;
        r.x += r.vx * dt * 60;
        r.y += r.vy * dt * 60;

        if (r.alpha <= 0 || r.age > r.life) {
          ribbonsRef.current.splice(i, 1);
        }
      }

      for (let i = skyGlowsRef.current.length - 1; i >= 0; i--) {
        const g = skyGlowsRef.current[i];
        g.age += dt;
        g.alpha = Math.max(0, g.opacity * (1 - g.age / g.life));
        g.radius += (g.maxRadius - g.radius) * dt * 2;
        if (g.alpha <= 0) {
          skyGlowsRef.current.splice(i, 1);
        }
      }
    }

    function draw(now) {
      update(now);

      const fadeAlpha = mode === 'finale' ? 0.11 : 0.16;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha})`;
      ctx.fillRect(0, 0, width, height);

      ctx.globalCompositeOperation = 'lighter';

      for (const g of skyGlowsRef.current) {
        const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.radius);
        grad.addColorStop(0, `${g.color}${Math.round(g.alpha * 255).toString(16).padStart(2, '0')}`);
        grad.addColorStop(1, `${g.color}00`);
        ctx.fillStyle = grad;
        ctx.fillRect(g.x - g.radius, g.y - g.radius, g.radius * 2, g.radius * 2);
      }

      for (const r of ribbonsRef.current) {
        const headWidth = randomRange(HEAD_WIDTH_MIN, HEAD_WIDTH_MAX);
        for (let h = 1; h < r.history.length; h++) {
          const p0 = r.history[h - 1];
          const p1 = r.history[h];
          const t = h / (r.history.length - 1);
          const widthAt = TAIL_WIDTH + (headWidth - TAIL_WIDTH) * t;
          const alphaAt = r.alpha * (0.4 + 0.6 * t);

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineWidth = widthAt;
          ctx.strokeStyle = r.palette.head;
          ctx.globalAlpha = alphaAt;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        }

        const head = r.history[r.history.length - 1];
        const spriteScale = r.alpha;
        const spriteW = SPRITE_SIZE * spriteScale * 0.15;
        const spriteH = SPRITE_SIZE * spriteScale * 0.15;
        ctx.drawImage(
          STAR_FLARE_SPRITE,
          head.x - spriteW / 2,
          head.y - spriteH / 2,
          spriteW,
          spriteH
        );
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      rafRef.current = requestAnimationFrame(draw);
    }

    resize();
    rafRef.current = requestAnimationFrame(draw);

    window.addEventListener('resize', resize);
    canvas.addEventListener('click', handlePointer);
    canvas.addEventListener('touchstart', handlePointer, { passive: false });

    return () => {
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('click', handlePointer);
      canvas.removeEventListener('touchstart', handlePointer);
      launchTimersRef.current.forEach((t) => clearTimeout(t));
      salvoTimersRef.current.forEach((t) => clearTimeout(t));
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ribbonsRef.current = [];
      skyGlowsRef.current = [];
    };
  }, [mode, salvoSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1,
        pointerEvents: 'auto',
      }}
      aria-hidden="true"
    />
  )
}

export default FireworksCanvas