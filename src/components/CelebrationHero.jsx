import { useEffect, useRef } from 'react';
import './CelebrationHero.css';

function CelebrationHero({ onReplayCountdown, phase }) {
  const enteredRef = useRef(false);

  useEffect(() => {
    if (phase !== 'celebration') {
      enteredRef.current = false;
      return;
    }
    if (enteredRef.current) return;
    enteredRef.current = true;
  }, [phase]);

  return (
    <section
      className={`celebration-hero ${enteredRef.current ? 'celebration-hero--entered' : ''}`}
      aria-label="Sambutan tahun baru"
    >
      <div className="celebration-scrim" aria-hidden="true" />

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
              d="M12 2 L13.09 8.16 L19.64 8.74 L15 12.5 L17.64 18.77 L12 15.55 L6.36 18.77 L9 12.5 L4.36 8.74 L10.91 8.16 L12 2 Z"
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
              d="M10 1.67 L10.82 5.63 L14.27 6.04 L11.39 9.21 L13.02 13.17 L10 10.83 L6.98 13.17 L8.61 9.21 L5.73 6.04 L9.18 5.63 L10 1.67 Z"
              fill="#ffffff"
            />
          </svg>
          <svg
            className="star-flare star-flare--bottom-right"
            viewBox="0 0 28 28"
            aria-hidden="true"
          >
            <path
              d="M14 2.33 L15.15 7.88 L20.09 8.46 L15.95 12.89 L18.47 18.44 L14 15.17 L9.53 18.44 L12.05 12.89 L7.91 8.46 L12.85 7.88 L14 2.33 Z"
              fill="#ffffff"
            />
          </svg>
        </div>

        <div className="celebration-footer">
          <span className="footer-hint">Ketuk langit untuk menyalakan kembang api</span>
          <button type="button" className="footer-link" onClick={onReplayCountdown}>
            Ulangi Hitung Mundur
          </button>
        </div>
      </div>
    </section>
  );
}

export default CelebrationHero;
