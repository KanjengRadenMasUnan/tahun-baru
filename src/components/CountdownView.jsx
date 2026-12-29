import { useState, useEffect, useRef, useCallback } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { getTimeLeft } from '../utils/datePhase.js';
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
  onSkipToCelebration,
}) {
  const [time, setTime] = useState(() => getTimeLeft(targetMs));
  const intervalRef = useRef(null);
  const completeCalledRef = useRef(false);
  const targetMsRef = useRef(targetMs);

  // Reset guard saat target berubah (misal tombol Uji 5 Detik)
  useEffect(() => {
    completeCalledRef.current = false;
    targetMsRef.current = targetMs;
  }, [targetMs]);

  const startTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setTime(getTimeLeft(targetMsRef.current));
    intervalRef.current = setInterval(() => {
      const t = getTimeLeft(targetMsRef.current);
      setTime(t);
      if (t.total <= 0) {
        clearInterval(intervalRef.current);
        if (!completeCalledRef.current) {
          completeCalledRef.current = true;
          if (onComplete) onComplete();
        }
      }
    }, 1000);
  }, [onComplete]);

  useEffect(() => {
    startTimer();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [startTimer, targetMs]);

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

  const handleSkipToCelebration = useCallback(
    (e) => {
      e.stopPropagation();
      onSkipToCelebration();
    },
    [onSkipToCelebration]
  );

  const isCritical = time.total > 0 && time.total <= 10 * 1000;

  return (
    <section className="countdown-view" aria-label="Hitung mundur tahun baru">
      {/* Header atas minimalis */}
      <header className="countdown-header">
        <div className="logo">NYE 2027</div>
        <button
          type="button"
          className={`audio-btn ${audioEnabled ? 'audio-on' : 'audio-off'}`}
          onClick={handleToggleAudio}
          aria-label={audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
        >
          {audioEnabled ? <Volume2 className="icon" /> : <VolumeX className="icon" />}
        </button>
      </header>

      {/* Konten tengah */}
      <div className="countdown-content">
        <div className="eyebrow">MENUJU TAHUN BARU</div>
        <h1 className="year-title" aria-label="Tahun 2027">
          2027
        </h1>

        <div className="countdown-grid">
          <div className="countdown-col">
            <div className="digit" key={time.days}>
              {pad2(time.days)}
            </div>
            <div className="label">HARI</div>
          </div>
          <div className="sep">:</div>
          <div className="countdown-col">
            <div className="digit" key={time.hours}>
              {pad2(time.hours)}
            </div>
            <div className="label">JAM</div>
          </div>
          <div className="sep">:</div>
          <div className="countdown-col">
            <div className="digit" key={time.minutes}>
              {pad2(time.minutes)}
            </div>
            <div className="label">MENIT</div>
          </div>
          <div className="sep">:</div>
          <div className="countdown-col">
            <div className={`digit ${isCritical ? 'critical' : ''}`} key={time.seconds}>
              {pad2(time.seconds)}
            </div>
            <div className="label">DETIK</div>
          </div>
        </div>
      </div>

      {/* Bar kontrol uji di bawah */}
      <footer className="countdown-footer">
        <button type="button" className="ghost-btn" onClick={handleTestFiveSeconds}>
          Uji 5 Detik
        </button>
        <button type="button" className="ghost-btn" onClick={handleSkipToCelebration}>
          Preview 2027
        </button>
        <div className="date-note">1 Januari 2027 · Waktu Lokal</div>
      </footer>
    </section>
  );
}

export default CountdownView;
