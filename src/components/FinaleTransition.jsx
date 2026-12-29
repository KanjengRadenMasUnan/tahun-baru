import { useEffect, useRef, useCallback } from 'react';
import './FinaleTransition.css';

function FinaleTransition({ onFinaleEnd, onSkip }) {
  const timersRef = useRef([]);
  const endedRef = useRef(false);

  useEffect(() => {
    timersRef.current = [];
    endedRef.current = false;
    const endTimer = setTimeout(() => {
      if (!endedRef.current) {
        endedRef.current = true;
        onFinaleEnd();
      }
    }, 4600);
    timersRef.current.push(endTimer);

    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
    };
  }, [onFinaleEnd]);

  const handleSkip = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    if (!endedRef.current) {
      endedRef.current = true;
      onSkip();
    }
  }, [onSkip]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSkip]);

  return (
    <section className="finale-transition" aria-label="Transisi finale tahun baru">
      <div className="finale-flash" aria-hidden="true" />

      <div className="finale-text finale-text--countdown" aria-hidden="true">
        00 : 00 : 00
      </div>
      <div className="finale-text finale-text--welcome" aria-hidden="true">
        WELCOME
      </div>

      <div className="finale-shockwave finale-shockwave--1" aria-hidden="true" />
      <div className="finale-shockwave finale-shockwave--2" aria-hidden="true" />

      <div className="finale-glow" aria-hidden="true" />

      <div className="finale-skip">
        <button type="button" className="finale-skip-btn" onClick={handleSkip}>
          Lewati
        </button>
      </div>
    </section>
  );
}

export default FinaleTransition;
