import { useState, useEffect, useCallback, useRef } from 'react';
import CityVideoBackground from './components/CityVideoBackground.jsx';
import FireworksCanvas from './components/FireworksCanvas.jsx';
import CountdownView from './components/CountdownView.jsx';
import FinaleTransition from './components/FinaleTransition.jsx';
import Navbar from './components/Navbar.jsx';
import CelebrationHero from './components/CelebrationHero.jsx';
import InfoModal from './components/InfoModal.jsx';
import { TARGET_TIMESTAMP, getInitialPhase } from './utils/datePhase.js';
import {
  initAudio,
  resumeAudio,
  playExplosion,
  playFirecrackerRumble,
} from './utils/fireworkAudio.js';

function App() {
  const [phase, setPhase] = useState(getInitialPhase);
  const [targetMs, setTargetMs] = useState(TARGET_TIMESTAMP);
  const [salvoSignal, setSalvoSignal] = useState(0);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const [wishSent, setWishSent] = useState(false);
  const [flashTint, setFlashTint] = useState(null);
  const [finaleBurstStarted, setFinaleBurstStarted] = useState(false);
  const [videoPreload, setVideoPreload] = useState(false);

  const phaseRef = useRef(phase);
  const audioEnabledRef = useRef(audioEnabled);
  const wishToastTimerRef = useRef(null);
  const flashTintTimerRef = useRef(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);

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

  const enterCelebration = useCallback((withRumble = false) => {
    if (phaseRef.current === 'celebration') return;
    setFinaleBurstStarted(false);
    phaseRef.current = 'celebration';
    setPhase('celebration');
    if (withRumble && audioEnabledRef.current) {
      playFirecrackerRumble(3.4, 1.2);
    }
  }, []);

  const goToCountdown = useCallback((nextTargetMs) => {
    phaseRef.current = 'countdown';
    setFinaleBurstStarted(false);
    setVideoPreload(nextTargetMs - Date.now() <= 60_000);
    setInfoModal(null);
    setTargetMs(nextTargetMs);
    setPhase('countdown');
  }, []);

  const handleTestFiveSeconds = useCallback(() => {
    goToCountdown(Date.now() + 5000);
  }, [goToCountdown]);

  const handleReplayCountdown = useCallback(() => {
    goToCountdown(TARGET_TIMESTAMP);
  }, [goToCountdown]);

  const handleNearTarget = useCallback(() => {
    setVideoPreload(true);
  }, []);

  const handleFinaleStart = useCallback(() => {
    if (phaseRef.current !== 'countdown') return;
    setFinaleBurstStarted(false);
    phaseRef.current = 'finale';
    setPhase('finale');
  }, []);

  const handleHeroBurst = useCallback(() => {
    if (phaseRef.current !== 'finale') return;
    setFinaleBurstStarted(true);
    if (audioEnabledRef.current) {
      playFirecrackerRumble(3.2, 1.25);
    }
  }, []);

  const handleFinaleEnd = useCallback(() => {
    enterCelebration(false);
  }, [enterCelebration]);

  const handleSkipFinale = useCallback(() => {
    enterCelebration(false);
  }, [enterCelebration]);

  const handleSkipToCelebration = useCallback(() => {
    enterCelebration(true);
  }, [enterCelebration]);

  const handleHome = useCallback(() => {
    setInfoModal(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleFireworkExplosion = useCallback(({ xRatio, intensity, type, palette }) => {
    if (audioEnabledRef.current) {
      playExplosion(xRatio, intensity, type || palette);
    }
  }, []);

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

  const handleSalvo = useCallback(() => {
    setSalvoSignal((prev) => prev + 1);
    if (audioEnabledRef.current) {
      playFirecrackerRumble(2.4, 1.15);
    }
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
    if (audioEnabledRef.current) {
      playFirecrackerRumble(2.4, 1.15);
    }
    if (wishToastTimerRef.current) {
      clearTimeout(wishToastTimerRef.current);
    }
    wishToastTimerRef.current = setTimeout(() => {
      setWishSent(false);
      wishToastTimerRef.current = null;
    }, 3000);
  }, []);

  const handleFlashTint = useCallback((tint) => {
    if (phaseRef.current !== 'celebration') return;
    setFlashTint(tint);
    if (flashTintTimerRef.current) {
      clearTimeout(flashTintTimerRef.current);
    }
    flashTintTimerRef.current = setTimeout(() => {
      setFlashTint(null);
      flashTintTimerRef.current = null;
    }, 900);
  }, []);

  const visualMode =
    phase === 'celebration' ? 'celebration' : phase === 'finale' ? 'finale' : 'ambient';

  return (
    <>
      <CityVideoBackground
        visible={phase === 'celebration'}
        shouldPreload={phase !== 'countdown' || videoPreload}
      />
      <FireworksCanvas
        mode={visualMode}
        salvoSignal={salvoSignal}
        onExplosion={handleFireworkExplosion}
        onFlashTint={handleFlashTint}
        onHeroBurst={handleHeroBurst}
      />

      {phase === 'countdown' ? (
        <CountdownView
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          targetMs={targetMs}
          onComplete={handleFinaleStart}
          onTestFiveSeconds={handleTestFiveSeconds}
          onNearTarget={handleNearTarget}
          onSkipToCelebration={handleSkipToCelebration}
        />
      ) : phase === 'finale' ? (
        <FinaleTransition
          burstStarted={finaleBurstStarted}
          onFinaleEnd={handleFinaleEnd}
          onSkip={handleSkipFinale}
        />
      ) : (
        <>
          <Navbar
            audioEnabled={audioEnabled}
            onToggleAudio={handleToggleAudio}
            onSalvo={handleSalvo}
            onOpenInfo={handleOpenInfo}
            onHome={handleHome}
          />
          {wishSent && <div className="wish-toast">Harapan diterbangkan ✨</div>}
          <CelebrationHero
            onReplayCountdown={handleReplayCountdown}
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
