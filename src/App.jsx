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
  getTimeLeft,
} from './utils/datePhase.js';
import { initAudio, resumeAudio, playExplosion } from './utils/fireworkAudio.js';
import InfoModal from './components/InfoModal.jsx';

function App() {
  const [phase, setPhase] = useState(getInitialPhase());
  const [targetMs, setTargetMs] = useState(TARGET_TIMESTAMP);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [fireworkBurstKey, setFireworkBurstKey] = useState(0);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [finaleBurstKey, setFinaleBurstKey] = useState(0);
  const [salvoSignal, setSalvoSignal] = useState(0);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const celebrationRef = useRef(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    setIsPreviewMode(urlParams.get('preview') === '2027');
  }, []);

  // Saat dibuka pada atau setelah 2027-01-01T00:00:00 (bukan preview),
  // langsung tampilkan celebration dengan ledakan besar sambutan.
  useEffect(() => {
    if (isPreviewMode) return;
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
    setFireworkBurstKey((prev) => prev + 1);
  }, []);

  // Reset guard saat target berubah (misal tombol Uji 5 Detik)
  useEffect(() => {
    celebrationRef.current = false;
  }, [targetMs]);

  // Auto-promosi countdown -> celebration saat waktu habis (bukan preview)
  useEffect(() => {
    if (isPreviewMode || phase !== 'countdown') return;
    const now = Date.now();
    if (now >= targetMs) {
      triggerCelebration();
      return;
    }
    const timer = setTimeout(() => {
      triggerCelebration();
    }, targetMs - now);
    return () => clearTimeout(timer);
  }, [isPreviewMode, phase, targetMs, triggerCelebration]);

  const confettiMode = useCallback(() => {
    if (phase === 'celebration') return 'celebration';
    if (phase === 'finale') return 'finale';
    return 'ambient';
  }, [phase]);

  const fireworksMode = useCallback(() => {
    if (phase === 'celebration') return 'celebration';
    if (phase === 'finale') return 'finale';
    return 'ambient';
  }, [phase]);

  const handleFireworkExplosion = useCallback(
    ({ xRatio, intensity, palette }) => {
      setFireworkBurstKey((prev) => prev + 1);
      setConfettiBurstKey((prev) => prev + 1);
      if (audioEnabled) {
        playExplosion(xRatio, intensity, palette);
      }
    },
    [audioEnabled]
  );

  const handleTestFiveSeconds = useCallback(() => {
    setTargetMs(Date.now() + 5000);
  }, []);

  const handleSkipToCelebration = useCallback(() => {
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
    finaleRef.current = false;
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
    setTimeout(() => setWishSent(false), 3000);
  }, []);

  const finaleRef = useRef(false);

  const handleFinaleStart = useCallback(() => {
    if (finaleRef.current) return;
    finaleRef.current = true;
    setPhase('finale');
    setFinaleBurstKey((prev) => prev + 1);
    setConfettiBurstKey((prev) => prev + 1);
    setFireworkBurstKey((prev) => prev + 1);
  }, []);

  const handleFinaleEnd = useCallback(() => {
    if (finaleRef.current) return;
    finaleRef.current = true;
    setPhase('celebration');
    setConfettiBurstKey((prev) => prev + 1);
    setFireworkBurstKey((prev) => prev + 1);
  }, []);

  const handleSkipFinale = useCallback(() => {
    if (finaleRef.current) return;
    finaleRef.current = true;
    setPhase('celebration');
    setConfettiBurstKey((prev) => prev + 1);
    setFireworkBurstKey((prev) => prev + 1);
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

  return (
    <>
      {/* Slot kosong FireworksCanvas (z-index: 1) */}
      <FireworksCanvas
        mode={fireworksMode()}
        salvoSignal={salvoSignal}
        onExplosion={handleFireworkExplosion}
      />

      {/* Layer confetti lembut (z-index: 3) */}
      <ConfettiCanvas
        mode={confettiMode()}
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
            onWishSent={handleWishSent}
            onTestFiveSeconds={handleTestFiveSeconds}
          />
          <CelebrationHero onReplayCountdown={handleReplayCountdown} phase={phase} />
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
