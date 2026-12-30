import { useEffect, useRef, useCallback } from 'react';
import './FinaleTransition.css';

function FinaleTransition({ burstStarted = false, onFinaleEnd, onSkip, showSkip = true }) {
  const endTimerRef = useRef(null);
  const endedRef = useRef(false);
  const onFinaleEndRef = useRef(onFinaleEnd);
  const onSkipRef = useRef(onSkip);

  useEffect(() => {
    onFinaleEndRef.current = onFinaleEnd;
  }, [onFinaleEnd]);

  useEffect(() => {
    onSkipRef.current = onSkip;
  }, [onSkip]);

  const clearEndTimer = useCallback(() => {
    if (endTimerRef.current) {
      clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!burstStarted) return undefined;
    endTimerRef.current = setTimeout(() => {
      endTimerRef.current = null;
      if (endedRef.current) return;
      endedRef.current = true;
      onFinaleEndRef.current?.();
    }, 2100);
    return clearEndTimer;
  }, [burstStarted, clearEndTimer]);

  const handleSkip = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    clearEndTimer();
    onSkipRef.current?.();
  }, [clearEndTimer]);

  useEffect(() => {
    if (!showSkip) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSkip, showSkip]);

  return (
    <section
      className={`finale-transition${burstStarted ? ' finale-transition--burst' : ''}`}
      aria-label="Transisi finale tahun baru"
    >
      <div className="finale-flash" aria-hidden="true" />
      <div className="finale-shockwave finale-shockwave--1" aria-hidden="true" />
      <div className="finale-shockwave finale-shockwave--2" aria-hidden="true" />
      <div className="finale-glow" aria-hidden="true" />
      {showSkip && (
        <div className="finale-skip">
          <button type="button" className="finale-skip-btn" onClick={handleSkip}>
            Lewati
          </button>
        </div>
      )}
    </section>
  );
}

export default FinaleTransition;
