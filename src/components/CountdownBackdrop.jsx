import { memo, useEffect, useState } from 'react';
import './CountdownBackdrop.css';

const LED_COLORS = ['#a78bfa', '#e83ed6', '#b6d0ff'];

const RINGS = [
  { d: 2, step: 3, offset: 0, rCore: 1.15, rHalo: 3.6 },
  { d: 4, step: 4, offset: 1, rCore: 1.3, rHalo: 4.3 },
  { d: 6, step: 3, offset: 2, rCore: 1.4, rHalo: 4.9 },
  { d: 8, step: 4, offset: 0, rCore: 1.25, rHalo: 4.2 },
  { d: 10, step: 5, offset: 2, rCore: 1.15, rHalo: 3.8 },
];

function generateNodes(config) {
  const { VIEW_W, VIEW_H, CX, CY, SCALE_Y, RX, RY, ELLIPSE_COUNT, edgePadLeft, edgePadRight, edgePadTop, edgePadBottom, footerExcludeX1, footerExcludeX2, footerExcludeY, dotScale } = config;
  const nodes = [];

  for (const ring of RINGS) {
    const delta = (ring.d * Math.PI) / (2 * ELLIPSE_COUNT);
    const sinD = Math.sin(delta);
    const cosD = Math.cos(delta);
    const r = 1 / Math.sqrt((sinD * sinD) / (RX * RX) + (cosD * cosD) / (RY * RY));

    for (let i = ring.offset; i < ELLIPSE_COUNT; i += ring.step) {
      const alpha = (i * Math.PI) / ELLIPSE_COUNT + delta;
      for (let side = 0; side < 2; side++) {
        const phi = alpha + Math.PI * 0.5 + side * Math.PI;
        const x = CX + Math.cos(phi) * r;
        const y = CY + Math.sin(phi) * r * SCALE_Y;

        if (x < edgePadLeft || x > VIEW_W - edgePadRight || y < edgePadTop || y > VIEW_H - edgePadBottom) continue;
        if (x > footerExcludeX1 && x < footerExcludeX2 && y > footerExcludeY) continue;

        const idx = nodes.length;
        nodes.push({
          cx: Math.round(x * 10) / 10,
          cy: Math.round(y * 10) / 10,
          rCore: ring.rCore * dotScale,
          rHalo: ring.rHalo * dotScale,
          color: LED_COLORS[idx % LED_COLORS.length],
          twinkle: idx % 4 === 0,
          delay: `${((idx * 0.53) % 3.2).toFixed(2)}s`,
        });
      }
    }
  }
  return nodes;
}

const LANDSCAPE_CONFIG = {
  VIEW_W: 1440,
  VIEW_H: 900,
  CX: 720,
  CY: 320,
  SCALE_Y: 0.91,
  RX: 920,
  RY: 495,
  ELLIPSE_COUNT: 20,
  gradId: 'helix-ring-grad-d',
  gradRadius: 880,
  edgePadLeft: 28,
  edgePadRight: 28,
  edgePadTop: 68,
  edgePadBottom: 65,
  footerExcludeX1: 500,
  footerExcludeX2: 940,
  footerExcludeY: 725,
  dotScale: 1,
};

const PORTRAIT_CONFIG = {
  VIEW_W: 720,
  VIEW_H: 1280,
  CX: 360,
  CY: 615,
  SCALE_Y: 1.18,
  RX: 560,
  RY: 270,
  ELLIPSE_COUNT: 20,
  gradId: 'helix-ring-grad-p',
  gradRadius: 540,
  edgePadLeft: 24,
  edgePadRight: 24,
  edgePadTop: 76,
  edgePadBottom: 80,
  footerExcludeX1: 90,
  footerExcludeX2: 630,
  footerExcludeY: 1020,
  dotScale: 0.85,
};

const LANDSCAPE_NODES = generateNodes(LANDSCAPE_CONFIG);
const PORTRAIT_NODES = generateNodes(PORTRAIT_CONFIG);

const GRADIENT_STOPS = [
  { offset: '0%', stopColor: '#a78bfa', stopOpacity: 0.5 },
  { offset: '56%', stopColor: '#a78bfa', stopOpacity: 0.5 },
  { offset: '68%', stopColor: '#8b5cf6', stopOpacity: 0.38 },
  { offset: '84%', stopColor: '#6d48c7', stopOpacity: 0.2 },
  { offset: '100%', stopColor: '#4c2e91', stopOpacity: 0.06 },
];

function HelixSvg({ config, nodes, className }) {
  const { VIEW_W, VIEW_H, CX, CY, SCALE_Y, RX, RY, ELLIPSE_COUNT, gradId, gradRadius } = config;
  const ELLIPSE_ANGLES = Array.from({ length: ELLIPSE_COUNT }, (_, i) => (i * 180) / ELLIPSE_COUNT);

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={gradId} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={gradRadius}>
          {GRADIENT_STOPS.map((stop, idx) => (
            <stop key={idx} offset={stop.offset} stopColor={stop.stopColor} stopOpacity={stop.stopOpacity} />
          ))}
        </radialGradient>
      </defs>

      <g transform={`translate(${CX} ${CY}) scale(1 ${SCALE_Y})`}>
        {ELLIPSE_ANGLES.map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="0"
            rx={RX}
            ry={RY}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="0.95"
            vectorEffect="non-scaling-stroke"
            transform={`rotate(${deg})`}
          />
        ))}
      </g>

      <g>
        {nodes.map((n, idx) => (
          <g
            key={idx}
            className={n.twinkle ? 'helix-led--twinkle' : undefined}
            style={n.twinkle ? { animationDelay: n.delay } : undefined}
          >
            <circle cx={n.cx} cy={n.cy} r={n.rHalo} fill={n.color} opacity="0.2" />
            <circle cx={n.cx} cy={n.cy} r={n.rCore} fill={n.color} opacity="0.92" />
          </g>
        ))}
      </g>
    </svg>
  );
}



function usePortraitOrientation() {
  const [portrait, setPortrait] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(orientation: portrait)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(orientation: portrait)');
    setPortrait(mq.matches);
    const onChange = (event) => setPortrait(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return portrait;
}

function CountdownBackdrop({ stage = 'normal' }) {
  const portrait = usePortraitOrientation();
  return (
    <div className={`countdown-backdrop countdown-backdrop--${stage}`} aria-hidden="true">
      {portrait ? (
        <HelixSvg config={PORTRAIT_CONFIG} nodes={PORTRAIT_NODES} className="backdrop-svg backdrop-svg--portrait" />
      ) : (
        <HelixSvg config={LANDSCAPE_CONFIG} nodes={LANDSCAPE_NODES} className="backdrop-svg backdrop-svg--landscape" />
      )}
    </div>
  );
}

export default memo(CountdownBackdrop);