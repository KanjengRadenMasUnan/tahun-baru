import { useEffect, useRef, useCallback } from 'react';

const CONFETTI_COLORS = ['#f59e0b', '#ea580c', '#fbbf24', '#ec4899'];
const AMBIENT_COUNT = 14;
const CELEBRATION_COUNT = 22;
const FINALE_BURST_COUNT = 75;
const DT_CLAMP = 0.05;
const DPR_MAX = 2;

const CENTER_SAFE_X_MIN = 0.32;
const CENTER_SAFE_X_MAX = 0.68;
const CENTER_SAFE_Y_MIN = 0.28;
const CENTER_SAFE_Y_MAX = 0.72;

function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}

function pickColor() {
  return CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
}

function ConfettiCanvas({ mode = 'ambient', burstKey = 0 }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const piecesRef = useRef([]);
  const modeRef = useRef(mode);
  const burstKeyRef = useRef(burstKey);
  const lastBurstKeyRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const hiddenRef = useRef(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    burstKeyRef.current = burstKey;
  }, [burstKey]);

  const toggleMediaQuery = useCallback((e) => {
    reducedMotionRef.current = e.matches;
  }, []);

  const toggleVisibility = () => {
    hiddenRef.current = document.hidden;
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mediaQuery.matches;
    mediaQuery.addEventListener('change', toggleMediaQuery);
    return () => mediaQuery.removeEventListener('change', toggleMediaQuery);
  }, [toggleMediaQuery]);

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

    function createPiece(x, y, isBurst) {
      const color = pickColor();

      if (isBurst) {
        const sizeW = randomRange(6, 12);
        const sizeH = randomRange(3, 5);
        const life = randomRange(2.8, 4.8);

        return {
          x, y,
          vx: randomRange(-260, 260),
          vy: randomRange(-220, 120),
          color,
          sizeW, sizeH,
          alpha: 1,
          life,
          age: 0,
          gravity: 320,
          isBurst: true,
        };
      }

      const sizeW = randomRange(6, 12);
      const sizeH = randomRange(3, 5);
      const swayFreq = randomRange(1.0, 3.0);
      const swayAmp = randomRange(10, 40);
      const swayOffset = randomRange(0, Math.PI * 2);
      const flipSpeed = randomRange(1.5, 4.0);
      const flipOffset = randomRange(0, Math.PI * 2);

      return {
        x, y,
        vx: randomRange(-14, 14),
        vy: randomRange(26, 60),
        color,
        sizeW, sizeH,
        alpha: 1,
        life: randomRange(5, 10),
        age: 0,
        gravity: 0,
        isBurst: false,
        swayFreq, swayAmp, swayOffset,
        flipSpeed, flipOffset,
      };
    }

    function spawnAmbientOrCelebration() {
      if (width <= 0 || height <= 0) return;

      const baseCount = modeRef.current === 'celebration' ? CELEBRATION_COUNT : AMBIENT_COUNT;
      const count = reducedMotionRef.current ? Math.ceil(baseCount / 2) : baseCount;

      for (let i = 0; i < count; i++) {
        let x, y;
        let placed = false;
        for (let attempt = 0; attempt < 10; attempt++) {
          x = randomRange(0, width);
          y = randomRange(0, height);
          if (!isInCenterSafeZone(x, y)) {
            placed = true;
            break;
          }
        }
        if (!placed) {
          x = Math.random() < 0.5 ? randomRange(0, width * 0.15) : randomRange(width * 0.85, width);
          y = randomRange(0, height);
        }

        piecesRef.current.push(createPiece(x, y, false));
      }
    }

    function spawnBurst() {
      if (width <= 0 || height <= 0) return;

      const count = reducedMotionRef.current ? Math.ceil(FINALE_BURST_COUNT / 2) : FINALE_BURST_COUNT;
      const startX = randomRange(width * 0.30, width * 0.70);
      const startY = height * 0.10;

      for (let i = 0; i < count; i++) {
        piecesRef.current.push(createPiece(startX, startY, true));
      }
    }

    let lastTime = performance.now();

    function update(now) {
      const dt = Math.min((now - lastTime) / 1000, DT_CLAMP);
      lastTime = now;

      if (burstKeyRef.current !== lastBurstKeyRef.current) {
        lastBurstKeyRef.current = burstKeyRef.current;
        if (burstKeyRef.current !== 0) {
          spawnBurst();
        }
      }

      if (hiddenRef.current) return;

      for (let i = piecesRef.current.length - 1; i >= 0; i--) {
        const p = piecesRef.current[i];

        if (p.isBurst) {
          const drag = Math.pow(0.96, dt * 60);
          p.vx *= drag;
          p.vy *= drag;
          p.vy += p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.age += dt;
          p.alpha = Math.max(0, 1 - p.age / p.life);

          if (p.age >= p.life || p.y > height + 40) {
            piecesRef.current.splice(i, 1);
          }
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.age += dt;

          p.x += Math.sin(p.age * p.swayFreq + p.swayOffset) * p.swayAmp * dt * 0.5;

          p.flipPhase = (p.flipPhase || 0) + p.flipSpeed * dt;

          if (p.y > height + p.sizeH) {
            p.y = -p.sizeH;
            p.x = randomRange(0, width);
            p.age = 0;
            p.alpha = 1;
          }

          if (p.age < 0.5) {
            p.alpha = p.age / 0.5;
          } else if (p.age > p.life - 1.0) {
            p.alpha = Math.max(0, (p.life - p.age) / 1.0);
          } else {
            p.alpha = 1;
          }
        }
      }

      if (modeRef.current === 'ambient' || modeRef.current === 'celebration') {
        const baseCount = modeRef.current === 'celebration' ? CELEBRATION_COUNT : AMBIENT_COUNT;
        const targetCount = reducedMotionRef.current ? Math.ceil(baseCount / 2) : baseCount;
        const currentAmbient = piecesRef.current.filter((p) => !p.isBurst).length;

        if (currentAmbient < targetCount) {
          const need = targetCount - currentAmbient;
          for (let i = 0; i < need; i++) {
            let x, y;
            let placed = false;
            for (let attempt = 0; attempt < 10; attempt++) {
              x = randomRange(0, width);
              y = randomRange(0, height);
              if (!isInCenterSafeZone(x, y)) {
                placed = true;
                break;
              }
            }
            if (!placed) {
              x = Math.random() < 0.5 ? randomRange(0, width * 0.15) : randomRange(width * 0.85, width);
              y = randomRange(0, height);
            }
            piecesRef.current.push(createPiece(x, y, false));
          }
        }
      }
    }

    function draw(now) {
      update(now);

      ctx.clearRect(0, 0, width, height);

      for (const p of piecesRef.current) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;

        if (p.isBurst) {
          ctx.fillRect(p.x - p.sizeW / 2, p.y - p.sizeH / 2, p.sizeW, p.sizeH);
        } else {
          const flip = Math.cos(p.flipPhase || 0);
          ctx.translate(p.x, p.y);
          ctx.scale(flip, 1);
          ctx.fillRect(-p.sizeW / 2, -p.sizeH / 2, p.sizeW, p.sizeH);
        }

        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(draw);
    }

    resize();
    spawnAmbientOrCelebration();
    rafRef.current = requestAnimationFrame(draw);

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', toggleVisibility);

    return () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', toggleVisibility);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      piecesRef.current = [];
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3,
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    />
  );
}

export default ConfettiCanvas;