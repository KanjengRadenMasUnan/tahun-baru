import { useState, useEffect } from 'react';
import './CelebrationHero.css';

const TINT_MAP = {
  gold: '#fbbf24',
  violet: '#7c3aed',
  coral: '#f06292',
};

function CelebrationHero({ onReplayCountdown, phase, flashTint = null }) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (phase !== 'celebration') return undefined;
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const tintColor = flashTint ? TINT_MAP[flashTint] : 'transparent';
  const isEntered = phase === 'celebration' && entered;

  return (
    <section
      className={`celebration-hero ${isEntered ? 'celebration-hero--entered' : ''}`}
      aria-label="Sambutan tahun baru"
    >
      <div className="celebration-scrim" aria-hidden="true" />
      <div
        className="celebration-ambient-halo"
        aria-hidden="true"
        style={{
          opacity: flashTint ? 0.16 : 0,
          background: `radial-gradient(ellipse 60% 55% at center, ${tintColor}, transparent 72%)`,
        }}
      />

      <div className="celebration-content">
        <h1 className="celebration-title">
          <span className="title-line">HAPPY</span>
          <span className="title-line">NEW YEAR!</span>
        </h1>

        <p className="celebration-message">
          Satu bab baru dimulai di bawah langit penuh cahaya. Semoga tahun 2027 membawa langkah yang
          ringan, karya yang berdampak, dan kebahagiaan yang utuh.
        </p>

        <div className="celebration-year">
          <svg className="star-flare star-flare--top-left" viewBox="0 0 48 48" aria-hidden="true">
            <path d="M24 0 Q25 22 48 24 Q25 26 24 48 Q23 26 0 24 Q23 22 24 0 Z" fill="#ffffff" />
          </svg>
          <span className="year-digits">2027</span>
          <svg className="star-flare star-flare--mid" viewBox="0 0 48 48" aria-hidden="true">
            <path d="M24 0 Q25 22 48 24 Q25 26 24 48 Q23 26 0 24 Q23 22 24 0 Z" fill="#ffffff" />
          </svg>
          <svg className="star-flare star-flare--bottom-right" viewBox="0 0 48 48" aria-hidden="true">
            <path d="M24 0 Q25 22 48 24 Q25 26 24 48 Q23 26 0 24 Q23 22 24 0 Z" fill="#ffffff" />
          </svg>
        </div>
      </div>

      <div className="celebration-footer">
        <span className="footer-hint">Ketuk langit untuk menyalakan kembang api</span>
        <button type="button" className="footer-link" onClick={onReplayCountdown}>
          Ulangi Hitung Mundur
        </button>
      </div>
    </section>
  );
}

export default CelebrationHero;

