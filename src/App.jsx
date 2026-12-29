import { useState, useEffect, useCallback, useRef } from 'react';
import FireworksCanvas from './components/FireworksCanvas.jsx';
import ConfettiCanvas from './components/ConfettiCanvas.jsx';
import CountdownView from './components/CountdownView.jsx';
import FinaleTransition from './components/FinaleTransition.jsx';
import Navbar from './components/Navbar.jsx';
import CelebrationHero from './components/CelebrationHero.jsx';
import {
  TARGET_TIMESTAMP,
  getInitialPhase,
} from './utils/datePhase.js';
import { initAudio, resumeAudio, playExplosion } from './utils/fireworkAudio.js';
import InfoModal from './components/InfoModal.jsx';

function App() {
  const [phase, setPhase] = useState(getInitialPhase());
  const [targetMs, setTargetMs] = useState(TARGET_TIMESTAMP);
  const [isPreviewMode] = useState(() =>
    new URLSearchParams(window.location.search).get('preview') === '2027'
  );
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [finaleBurstKey, setFinaleBurstKey] = useState(0);
  const [salvoSignal, setSalvoSignal] = useState(0);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const [wishSent, setWishSent] = useState(false);
  const [flashTint, setFlashTint] = useState(null);
  const celebrationRef = useRef(false);
  const finaleStartedRef = useRef(false);
  const celebrationEnteredRef = useRef(false);
  const wishToastTimerRef = useRef(null);
  const flashTintTimerRef = useRef(null);
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;

  // Bersihkan timer toast wish saat komponen dilepas
  useEffect(() => {
    return () => {
      if (wishToastTimerRef.current) {
        clearTimeout(wishToastTimerRef.current);
        wishToastTimerRef.current = null;
      }
      if (flashTintTimerRef.current) {
        clearTimeout(flashTintTimerRef.current);
        flashTintTimerRef.current = null;
      }
    };
  }, []);

  // Saat dibuka pada atau setelah 2027-01-01T00:00:00 (bukan preview),
  // langsung tampilkan celebration dengan ledakan besar sambutan.
  // phase sudah diinisialisasi via getInitialPhase(), jadi jangan set ulang
  // jika sudah celebration sejak awal (mencegah race ?preview=2027).
  useEffect(() => {
    if (isPreviewMode) return;
    if (phase === 'celebration') return;
    if (Date.now() >= TARGET_TIMESTAMP) {
      setPhase('celebration');
      setSalvoSignal((prev) => prev + 1);
    }
  }, []);

  const triggerCelebration = useCallback(() => {
    if (celebrationRef.current) return;
    celebrationRef.current = true;
    setPhase('celebration');
    setConfettiBurstKey((prev) => prev + 1);
  }, []);

  // Reset guard saat target berubah (misal tombol Uji 5 Detik)
  useEffect(() => {
    celebrationRef.current = false;
  }, [targetMs]);

  const confettiMode =
    phase === 'celebration' ? 'celebration' : phase === 'finale' ? 'finale' : 'ambient';

  const fireworksMode =
    phase === 'celebration' ? 'celebration' : phase === 'finale' ? 'finale' : 'ambient';

  const handleFireworkExplosion = useCallback(
    ({ xRatio, intensity, type, palette }) => {
      if (audioEnabledRef.current) {
        playExplosion(xRatio, intensity, type || palette);
      }
    },
    []
  );

  const handleTestFiveSeconds = useCallback(() => {
    finaleStartedRef.current = false;
    celebrationEnteredRef.current = false;
    setInfoModal(null);
    setTargetMs(Date.now() + 5000);
    setPhase('countdown');
  }, []);

  const handleSkipToCelebration = useCallback(() => {
    finaleStartedRef.current = true;
    celebrationEnteredRef.current = true;
    triggerCelebration();
  }, [triggerCelebration]);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      if (next) {
        initAudio();
        resumeAudio();
      }
      return next;
    });
  }, []);

  const handleReplayCountdown = useCallback(() => {
    celebrationRef.current = false;
    finaleStartedRef.current = false;
    celebrationEnteredRef.current = false;
    setTargetMs(TARGET_TIMESTAMP);
    setPhase('countdown');
  }, []);

  const handleSalvo = useCallback(() => {
    setSalvoSignal((prev) => prev + 1);
    setConfettiBurstKey((prev) => prev + 1);
  }, []);

  const handleOpenInfo = useCallback((mode) => {
    setInfoModal(mode);
  }, []);

  const handleCloseInfo = useCallback(() => {
    setInfoModal(null);
  }, []);

  const handleWishSent = useCallback(() => {
    setWishSent(true);
    setSalvoSignal((prev) => prev + 1);
    if (wishToastTimerRef.current) {
      clearTimeout(wishToastTimerRef.current);
    }
    wishToastTimerRef.current = setTimeout(() => {
      setWishSent(false);
      wishToastTimerRef.current = null;
    }, 3000);
  }, []);

  const handleFinaleStart = useCallback(() => {
    if (finaleStartedRef.current) return;
    finaleStartedRef.current = true;
    celebrationEnteredRef.current = false;
    setPhase('finale');
    setFinaleBurstKey((prev) => prev + 1);
    setConfettiBurstKey((prev) => prev + 1);
  }, []);

  const handleFinaleEnd = useCallback(() => {
    if (!finaleStartedRef.current) return;
    if (celebrationEnteredRef.current) return;
    celebrationEnteredRef.current = true;
    setPhase('celebration');
    setConfettiBurstKey((prev) => prev + 1);
  }, []);

  const handleSkipFinale = useCallback(() => {
    if (!finaleStartedRef.current) return;
    if (celebrationEnteredRef.current) return;
    celebrationEnteredRef.current = true;
    setPhase('celebration');
    setConfettiBurstKey((prev) => prev + 1);
  }, []);

  // Keyboard Escape untuk melompat dari finale
  useEffect(() => {
    if (phase !== 'finale') return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleSkipFinale();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, handleSkipFinale]);

  const handleFlashTint = useCallback((tint) => {
    setFlashTint(tint);
    if (flashTintTimerRef.current) {
      clearTimeout(flashTintTimerRef.current);
    }
    flashTintTimerRef.current = setTimeout(() => {
      setFlashTint(null);
      flashTintTimerRef.current = null;
    }, 900);
  }, []);

  return (
    <>
      {/* Slot kosong FireworksCanvas (z-index: 1) */}
      <FireworksCanvas
        mode={fireworksMode}
        salvoSignal={salvoSignal}
        onExplosion={handleFireworkExplosion}
        onFlashTint={handleFlashTint}
      />

      {/* Layer confetti lembut (z-index: 3) */}
      <ConfettiCanvas
        mode={confettiMode}
        burstKey={phase === 'finale' ? finaleBurstKey : confettiBurstKey}
      />

      {phase === 'countdown' ? (
        <CountdownView
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          targetMs={targetMs}
          onComplete={handleFinaleStart}
          onTestFiveSeconds={handleTestFiveSeconds}
          onSkipToCelebration={handleSkipToCelebration}
        />
      ) : phase === 'finale' ? (
        <>
          <FinaleTransition onFinaleEnd={handleFinaleEnd} onSkip={handleSkipFinale} />
        </>
      ) : (
        <>
          <Navbar
            audioEnabled={audioEnabled}
            onToggleAudio={handleToggleAudio}
            onSalvo={handleSalvo}
            onOpenInfo={handleOpenInfo}
          />
          {wishSent && (
            <div className="wish-toast">Harapan diterbangkan ✨</div>
          )}
          <CelebrationHero
            onReplayCountdown={handleReplayCountdown}
            phase={phase}
            flashTint={flashTint}
          />
          {infoModal && (
            <InfoModal
              mode={infoModal}
              isOpen
              onClose={handleCloseInfo}
              onWishSent={handleWishSent}
              onTestFiveSeconds={handleTestFiveSeconds}
              onSalvo={handleSalvo}
            />
          )}
        </>
      )}
    </>
  );
}

export default App;
