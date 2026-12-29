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

  const phaseRef = useRef(phase);
  const audioEnabledRef = useRef(audioEnabled);
  const wishToastTimerRef = useRef(null);
  const flashTintTimerRef = useRef(null);
  const finaleRumbleTimerRef = useRef(null);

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
      if (finaleRumbleTimerRef.current) {
        clearTimeout(finaleRumbleTimerRef.current);
        finaleRumbleTimerRef.current = null;
      }
    };
  }, []);

  const clearFinaleRumbleTimer = useCallback(() => {
    if (finaleRumbleTimerRef.current) {
      clearTimeout(finaleRumbleTimerRef.current);
      finaleRumbleTimerRef.current = null;
    }
  }, []);

  const enterCelebration = useCallback(() => {
    if (phaseRef.current === 'celebration') return;
    clearFinaleRumbleTimer();
    phaseRef.current = 'celebration';
    setPhase('celebration');
    if (audioEnabledRef.current) {
      playFirecrackerRumble(3.4, 1.2);
    }
  }, [clearFinaleRumbleTimer]);

  const goToCountdown = useCallback(
    (nextTargetMs) => {
      clearFinaleRumbleTimer();
      phaseRef.current = 'countdown';
      setInfoModal(null);
      setTargetMs(nextTargetMs);
      setPhase('countdown');
    },
    [clearFinaleRumbleTimer]
  );

  const handleTestFiveSeconds = useCallback(() => {
    goToCountdown(Date.now() + 5000);
  }, [goToCountdown]);

  const handleReplayCountdown = useCallback(() => {
    goToCountdown(TARGET_TIMESTAMP);
  }, [goToCountdown]);

  const handleFinaleStart = useCallback(() => {
    if (phaseRef.current !== 'countdown') return;
    phaseRef.current = 'finale';
    setPhase('finale');
    clearFinaleRumbleTimer();
    finaleRumbleTimerRef.current = setTimeout(() => {
      finaleRumbleTimerRef.current = null;
      if (audioEnabledRef.current) {
        playFirecrackerRumble(3.2, 1.25);
      }
    }, 550);
  }, [clearFinaleRumbleTimer]);

  const handleFinaleEnd = useCallback(() => {
    enterCelebration();
  }, [enterCelebration]);

  const handleSkipFinale = useCallback(() => {
    enterCelebration();
  }, [enterCelebration]);

  const handleSkipToCelebration = useCallback(() => {
    enterCelebration();
  }, [enterCelebration]);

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
      <CityVideoBackground visible={phase === 'celebration'} />
      <FireworksCanvas
        mode={visualMode}
        salvoSignal={salvoSignal}
        onExplosion={handleFireworkExplosion}
        onFlashTint={handleFlashTint}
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
        <FinaleTransition onFinaleEnd={handleFinaleEnd} onSkip={handleSkipFinale} />
      ) : (
        <>
          <Navbar
            audioEnabled={audioEnabled}
            onToggleAudio={handleToggleAudio}
            onSalvo={handleSalvo}
            onOpenInfo={handleOpenInfo}
          />
          {wishSent && <div className="wish-toast">Harapan diterbangkan ✨</div>}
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
