import { useState, useEffect, useCallback, useRef } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { getTimeLeft, getCountdownStage } from '../utils/datePhase.js';
import './CountdownView.css';

function pad2(n) {
  return String(Math.max(0, n)).padStart(2, '0');
}

function CountdownView({
  audioEnabled,
  onToggleAudio,
  targetMs,
  onComplete,
  onTestFiveSeconds,
  onTestThirtyFiveSeconds,
  onSkipToCelebration,
  onNearTarget,
  onStageChange,
}) {
  const [time, setTime] = useState(() => getTimeLeft(targetMs));
  const nearTargetSentRef = useRef(false);
  const lastStageRef = useRef(null);

  useEffect(() => {
    nearTargetSentRef.current = false;
    lastStageRef.current = null;
  }, [targetMs]);

  useEffect(() => {
    const sync = () => {
      const next = getTimeLeft(targetMs);
      setTime((prev) =>
        prev.days === next.days &&
        prev.hours === next.hours &&
        prev.minutes === next.minutes &&
        prev.seconds === next.seconds &&
        prev.total === next.total
          ? prev
          : next
      );
      const stage = getCountdownStage(next.total);
      if (lastStageRef.current !== stage) {
        lastStageRef.current = stage;
        onStageChange?.(stage);
      }
      if (!nearTargetSentRef.current && next.total > 0 && next.total <= 60 * 1000) {
        nearTargetSentRef.current = true;
        onNearTarget?.();
      }
      return next;
    };

    const initial = sync();
    if (initial.total <= 0) {
      onComplete?.();
      return undefined;
    }

    const interval = setInterval(() => {
      const next = sync();
      if (next.total <= 0) {
        clearInterval(interval);
        onComplete?.();
      }
    }, 250);

    return () => clearInterval(interval);
  }, [targetMs, onComplete, onNearTarget, onStageChange]);

  const handleToggleAudio = useCallback(
    (e) => {
      e.stopPropagation();
      onToggleAudio();
    },
    [onToggleAudio]
  );

  const handleTestFiveSeconds = useCallback(
    (e) => {
      e.stopPropagation();
      onTestFiveSeconds();
    },
    [onTestFiveSeconds]
  );

  const handleTestThirtyFiveSeconds = useCallback(
    (e) => {
      e.stopPropagation();
      onTestThirtyFiveSeconds?.();
    },
    [onTestThirtyFiveSeconds]
  );

  const handleSkipToCelebration = useCallback(
    (e) => {
      e.stopPropagation();
      onSkipToCelebration();
    },
    [onSkipToCelebration]
  );

  const stage = getCountdownStage(time.total);
  const isFocus = stage === 'focus' || stage === 'critical';
  const isCritical = stage === 'critical';

  return (
    <section className={`countdown-view${isFocus ? ' countdown-view--focus' : ''}${isCritical ? ' countdown-view--critical' : ''}`} aria-label="Hitung mundur tahun baru">
      <header className="countdown-header">
        <div className="logo">NYE 2027</div>
        <button
          type="button"
          className="audio-btn"
          onClick={handleToggleAudio}
          aria-label={audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
        >
          {audioEnabled ? <Volume2 className="icon" /> : <VolumeX className="icon" />}
        </button>
      </header>

      <div className="countdown-content">
        <div className="eyebrow">MENUJU TAHUN BARU</div>
        <h1 className="year-title" aria-label="Tahun 2027">
          2027
        </h1>

        <div className="countdown-grid">
          <div className={`countdown-col countdown-col--secondary`} aria-hidden={isFocus}>
            <div className="digit" key={time.days}>
              {pad2(time.days)}
            </div>
            <div className="label">HARI</div>
          </div>
          <div className="sep" aria-hidden="true">:</div>
          <div className={`countdown-col countdown-col--secondary`} aria-hidden={isFocus}>
            <div className="digit" key={time.hours}>
              {pad2(time.hours)}
            </div>
            <div className="label">JAM</div>
          </div>
          <div className="sep" aria-hidden="true">:</div>
          <div className={`countdown-col countdown-col--secondary`} aria-hidden={isFocus}>
            <div className="digit" key={time.minutes}>
              {pad2(time.minutes)}
            </div>
            <div className="label">MENIT</div>
          </div>
          <div className="sep" aria-hidden="true">:</div>
          <div className="countdown-col countdown-col--seconds">
            <div className="seconds-focus-scale">
              <div className={`digit-wrap${isCritical ? ' critical' : ''}`}>
                <div className="digit" key={time.seconds}>
                  {pad2(time.seconds)}
                </div>
              </div>
            </div>
            <div className="label">DETIK</div>
          </div>
        </div>
      </div>

      <footer className="countdown-footer">
        <div className="countdown-actions">
          <button type="button" className="ghost-btn" onClick={handleTestThirtyFiveSeconds}>
            Uji 35 Detik
          </button>
          <button type="button" className="ghost-btn" onClick={handleTestFiveSeconds}>
            Uji 5 Detik
          </button>
          <button type="button" className="ghost-btn" onClick={handleSkipToCelebration}>
            Preview 2027
          </button>
        </div>
        <div className="date-note">1 Januari 2027 · Waktu Lokal</div>
      </footer>
    </section>
  );
}

export default CountdownView;