import { useEffect, useRef, useCallback } from 'react';

const CONFETTI_COLORS = ['#f59e0b', '#ea580c', '#fbbf24', '#ec4899'];
const AMBIENT_COUNT = 28;
const CELEBRATION_COUNT = 45;
const FINALE_BURST_COUNT = 110;
const CENTER_SAFE_ZONE_RATIO = 0.35;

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

  const reducedMotionRef = useRef(false);

  const toggleMediaQuery = useCallback((e) => {
    reducedMotionRef.current = e.matches;
  }, []);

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

    function createPiece(x, y, isBurst) {
      const angle = randomRange(0, Math.PI * 2);
      const speed = isBurst ? randomRange(2, 6) : randomRange(0.2, 0.8);
      const sizeW = randomRange(4, 10);
      const sizeH = randomRange(1, 3);
      const life = randomRange(0.6, 1.2);
      const spinSpeed = randomRange(0.002, 0.01);
      const spinOffset = randomRange(0, Math.PI * 2);

      return {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: pickColor(),
        sizeW,
        sizeH,
        alpha: 1,
        life,
        age: 0,
        angle,
        spinSpeed,
        spinOffset,
        gravity: isBurst ? 0.15 : 0,
        drag: isBurst ? 0.94 : 1,
      };
    }

    function spawnAmbient() {
      const count =
        reducedMotionRef.current
          ? Math.ceil(AMBIENT_COUNT / 2)
          : mode === 'celebration'
            ? CELEBRATION_COUNT
            : AMBIENT_COUNT;
      for (let i = 0; i < count; i++) {
        let x = randomRange(0, width);
        let y = randomRange(0, height);

        // Hindari area tengah viewport agar keterbacaan teks tetap bersih
        const dx = Math.abs(x - centerX);
        const dy = Math.abs(y - centerY);
        const safeRadius = Math.min(width, height) * CENTER_SAFE_ZONE_RATIO;
        if (dx < safeRadius && dy < safeRadius * 0.6) {
          x = x < centerX ? centerX - safeRadius * 1.2 : centerX + safeRadius * 1.2;
          y = y < centerY ? centerY - safeRadius * 1.2 : centerY + safeRadius * 1.2;
        }

        piecesRef.current.push(createPiece(x, y, false));
      }
    }

    function spawnBurst() {
      const count = reducedMotionRef.current ? Math.ceil(FINALE_BURST_COUNT / 2) : FINALE_BURST_COUNT;
      const startX = centerX;
      const startY = height * 0.15;
      for (let i = 0; i < count; i++) {
        piecesRef.current.push(createPiece(startX, startY, true));
      }
    }
    // Spawn awal saat mount
    spawnAmbient();

    // Deteksi burstKey naik -> semburan dari tengah atas
    let prevBurstKey = burstKey;
    function checkBurstKey() {
      if (burstKey !== prevBurstKey) {
        prevBurstKey = burstKey;
        spawnBurst();
      }
    }

    function update() {
      checkBurstKey();

      for (let i = piecesRef.current.length - 1; i >= 0; i--) {
        const p = piecesRef.current[i];

        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spinSpeed;
        p.age += 0.016;
        p.alpha = Math.max(0, 1 - p.age / p.life);

        // Pantulan tepi layar
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y > height) {
          p.y = height;
          p.vy *= -0.5;
        }

        if (p.alpha <= 0 || p.age > p.life) {
          piecesRef.current.splice(i, 1);
        }
      }

      // Replenish ambient agar terus-menerus ada keping lembut
      if (mode === 'ambient' || mode === 'celebration') {
        if (piecesRef.current.length < (mode === 'celebration' ? CELEBRATION_COUNT : AMBIENT_COUNT)) {
          const need = (mode === 'celebration' ? CELEBRATION_COUNT : AMBIENT_COUNT) - piecesRef.current.length;
          for (let i = 0; i < need; i++) {
            piecesRef.current.push(createPiece(randomRange(0, width), randomRange(0, height), false));
          }
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);

      for (const p of piecesRef.current) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;

        // Efek flip sinus horizontal (mirror) + rotasi pelan
        const flip = Math.abs(Math.sin(p.angle + p.spinOffset));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.scale(flip, 1);
        ctx.fillRect(-p.sizeW / 2, -p.sizeH / 2, p.sizeW, p.sizeH);
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(() => {
        update();
        draw();
      });
    }

    resize();
    draw();

    window.addEventListener('resize', resize);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      piecesRef.current = [];
    };
  }, [mode, burstKey]);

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