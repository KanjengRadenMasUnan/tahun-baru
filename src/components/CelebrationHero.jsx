import { useEffect, useState } from 'react';
import './CelebrationHero.css';

const TINT_MAP = {
  gold: '#fbbf24',
  violet: '#7c3aed',
  coral: '#f06292',
};

function CelebrationHero({ onReplayCountdown, phase, flashTint = null }) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (phase !== 'celebration') {
      setEntered(false);
      return;
    }
    const raf = requestAnimationFrame(() => {
      setEntered(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const tintColor = flashTint ? TINT_MAP[flashTint] : 'transparent';

  return (
    <section
      className={`celebration-hero ${entered ? 'celebration-hero--entered' : ''}`}
      aria-label="Sambutan tahun baru"
      style={{ '--ambient-tint': tintColor }}
    >
      <div className="celebration-scrim" aria-hidden="true" />
      <div className="celebration-ambient-halo" aria-hidden="true" />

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
          <svg
            className="star-flare star-flare--top-left"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              d="M12 0 L14.1 9.9 L24 12 L14.1 14.1 L12 24 L9.9 14.1 L0 12 L9.9 9.9 Z"
              fill="#ffffff"
            />
          </svg>
          <span className="year-digits">2027</span>
          <svg
            className="star-flare star-flare--mid"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <path
              d="M10 0 L11.75 8.25 L20 10 L11.75 11.75 L10 20 L8.25 11.75 L0 10 L8.25 8.25 Z"
              fill="#ffffff"
            />
          </svg>
          <svg
            className="star-flare star-flare--bottom-right"
            viewBox="0 0 28 28"
            aria-hidden="true"
          >
            <path
              d="M14 0 L16.45 11.55 L28 14 L16.45 16.45 L14 28 L11.55 16.45 L0 14 L11.55 11.55 Z"
              fill="#ffffff"
            />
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
