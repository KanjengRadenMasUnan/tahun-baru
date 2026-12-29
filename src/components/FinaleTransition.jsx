import { useEffect, useRef } from 'react';
import './FinaleTransition.css';

function FinaleTransition({ onFinaleEnd, onSkip }) {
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

  useEffect(() => {
    endedRef.current = false;
    endTimerRef.current = setTimeout(() => {
      if (!endedRef.current) {
        endedRef.current = true;
        onFinaleEndRef.current?.();
      }
    }, 1900);

    return () => {
      if (endTimerRef.current) {
        clearTimeout(endTimerRef.current);
        endTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape' || endedRef.current) return;
      endedRef.current = true;
      if (endTimerRef.current) {
        clearTimeout(endTimerRef.current);
        endTimerRef.current = null;
      }
      onSkipRef.current?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSkip = () => {
    if (endedRef.current) return;
    endedRef.current = true;
    if (endTimerRef.current) {
      clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
    onSkipRef.current?.();
  };

  return (
    <section className="finale-transition" aria-label="Transisi finale tahun baru">
      <div className="finale-flash" aria-hidden="true" />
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
