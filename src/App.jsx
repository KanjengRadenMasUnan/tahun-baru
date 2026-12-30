import { useState, useEffect, useCallback, useRef } from 'react';
import CityVideoBackground from './components/CityVideoBackground.jsx';
import FireworksCanvas from './components/FireworksCanvas.jsx';
import CountdownView from './components/CountdownView.jsx';
import FinaleTransition from './components/FinaleTransition.jsx';
import Navbar from './components/Navbar.jsx';
import CelebrationHero from './components/CelebrationHero.jsx';
import InfoModal from './components/InfoModal.jsx';
import { TARGET_TIMESTAMP, getInitialPhase, getCountdownStage } from './utils/datePhase.js';
import {
  initAudio,
  resumeAudio,
  playExplosion,
  playFirecrackerRumble,
  startFuseSizzle,
  stopFuseSizzle,
} from './utils/fireworkAudio.js';

function App() {
  const [phase, setPhase] = useState(getInitialPhase);
  const [targetMs, setTargetMs] = useState(TARGET_TIMESTAMP);
  const [salvoSignal, setSalvoSignal] = useState(0);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const [wishSent, setWishSent] = useState(false);
  const [finaleBurstStarted, setFinaleBurstStarted] = useState(false);
  const [videoPreload, setVideoPreload] = useState(false);
  const [countdownStage, setCountdownStage] = useState(() =>
    getInitialPhase() === 'countdown' ? getCountdownStage(TARGET_TIMESTAMP - Date.now()) : 'normal'
  );

  // Performance tier detection (mirrors FireworksCanvas logic)
  const [perfTier, setPerfTier] = useState(() => {
    if (typeof navigator === 'undefined') return 'high';
    const isNarrow = window.innerWidth < 540;
    const isShort = window.innerHeight < 520;
    const isCoarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const isMobilePerf = isNarrow || isShort || isCoarse;
    const mem = navigator.deviceMemory || 8;
    const cores = navigator.hardwareConcurrency || 4;
    let tier = 'high';
    if (isMobilePerf && mem <= 4) tier = 'potato';
    else if (isMobilePerf || mem <= 3 || cores <= 2) tier = 'balanced';
    return tier;
  });

  const handleTierChange = useCallback((tier) => setPerfTier(tier), []);

  const phaseRef = useRef(phase);
  const audioEnabledRef = useRef(audioEnabled);
  const wishToastTimerRef = useRef(null);
  const haloRef = useRef(null);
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

  useEffect(() => {
    if (phase === 'countdown' && audioEnabled && countdownStage !== 'normal') {
      startFuseSizzle(countdownStage === 'critical' ? 1 : 0.45);
    } else {
      stopFuseSizzle();
    }
  }, [phase, audioEnabled, countdownStage]);

  useEffect(() => () => stopFuseSizzle(), []);

  const enterCelebration = useCallback((withRumble = false, keepFinaleFx = false) => {
    if (phaseRef.current === 'celebration') return;
    if (!keepFinaleFx) setFinaleBurstStarted(false);
    setCountdownStage('normal');
    phaseRef.current = 'celebration';
    setPhase('celebration');
    if (withRumble && audioEnabledRef.current) {
      playFirecrackerRumble(3.4, 1.2);
    }
  }, []);

  const goToCountdown = useCallback((nextTargetMs) => {
    phaseRef.current = 'countdown';
    const halo = haloRef.current;
    if (halo) {
      for (let i = 0; i < halo.children.length; i++) halo.children[i].style.opacity = '0';
    }
    if (flashTintTimerRef.current) {
      clearTimeout(flashTintTimerRef.current);
      flashTintTimerRef.current = null;
    }
    setFinaleBurstStarted(false);
    setVideoPreload(nextTargetMs - Date.now() <= 60_000);
    setInfoModal(null);
    setTargetMs(nextTargetMs);
    setCountdownStage(getCountdownStage(nextTargetMs - Date.now()));
    setPhase('countdown');
  }, []);

  const handleTestFiveSeconds = useCallback(() => {
    goToCountdown(Date.now() + 5000);
  }, [goToCountdown]);

  const handleTestThirtyFiveSeconds = useCallback(() => {
    goToCountdown(Date.now() + 35_000);
  }, [goToCountdown]);

  const handleStageChange = useCallback((stage) => {
    if (phaseRef.current === 'countdown') setCountdownStage(stage);
  }, []);

  const handleReplayCountdown = useCallback(() => {
    goToCountdown(TARGET_TIMESTAMP);
  }, [goToCountdown]);

  const handleNearTarget = useCallback(() => {
    setVideoPreload(true);
  }, []);

  const handleFinaleStart = useCallback(() => {
    if (phaseRef.current !== 'countdown') return;
    setFinaleBurstStarted(false);
    setCountdownStage('normal');
    phaseRef.current = 'finale';
    setPhase('finale');
  }, []);

  const handleHeroBurst = useCallback(() => {
    if (phaseRef.current !== 'finale') return;
    setFinaleBurstStarted(true);
    enterCelebration(true, true);
  }, [enterCelebration]);

  const handleFinaleEnd = useCallback(() => {
    setFinaleBurstStarted(false);
  }, []);

  const handleSkipFinale = useCallback(() => {
    enterCelebration(true, false);
  }, [enterCelebration]);

  const handleSkipToCelebration = useCallback(() => {
    enterCelebration(true, false);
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
    const root = haloRef.current;
    if (root) {
      const layers = root.children;
      for (let i = 0; i < layers.length; i++) {
        layers[i].style.opacity = layers[i].dataset.tint === tint ? '0.16' : '0';
      }
    }
    if (flashTintTimerRef.current) clearTimeout(flashTintTimerRef.current);
    flashTintTimerRef.current = setTimeout(() => {
      const current = haloRef.current;
      if (current) {
        const layers = current.children;
        for (let i = 0; i < layers.length; i++) layers[i].style.opacity = '0';
      }
      flashTintTimerRef.current = null;
    }, 900);
  }, []);

  const visualMode =
    phase === 'celebration'
      ? 'celebration'
      : phase === 'finale'
        ? 'finale'
        : countdownStage === 'critical'
          ? 'fuse-critical'
          : countdownStage === 'focus'
            ? 'fuse'
            : 'ambient';

  return (
    <>
      <CityVideoBackground
        visible={phase === 'celebration'}
        shouldPreload={phase !== 'countdown' || videoPreload}
        allowVideo={perfTier !== 'potato'}
      />
      <FireworksCanvas
        mode={visualMode}
        salvoSignal={salvoSignal}
        targetMs={targetMs}
        onExplosion={handleFireworkExplosion}
        onFlashTint={handleFlashTint}
        onHeroBurst={handleHeroBurst}
        onTierChange={handleTierChange}
      />

      {phase === 'countdown' ? (
        <CountdownView
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          targetMs={targetMs}
          onComplete={handleFinaleStart}
          onTestFiveSeconds={handleTestFiveSeconds}
          onTestThirtyFiveSeconds={handleTestThirtyFiveSeconds}
          onNearTarget={handleNearTarget}
          onSkipToCelebration={handleSkipToCelebration}
          onStageChange={handleStageChange}
        />
      ) : phase === 'finale' ? (
        <FinaleTransition
          burstStarted={false}
          onSkip={handleSkipFinale}
          showSkip
        />
      ) : (
        <>
          {finaleBurstStarted && (
            <FinaleTransition
              burstStarted
              onFinaleEnd={handleFinaleEnd}
              showSkip={false}
            />
          )}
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
            haloRef={haloRef}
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
