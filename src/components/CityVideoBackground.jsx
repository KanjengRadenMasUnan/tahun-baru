import { useState, useEffect, useRef } from 'react';
import './CityVideoBackground.css';

const FADE_OUT_MS = 550;
const FADE_IN_MS = 1100;
const MOBILE_VIDEO_QUERY = '(max-width: 767px), (pointer: coarse)';
const DESKTOP_VIDEO_SRC = '/city-drone.mp4';
const MOBILE_VIDEO_SRC = '/city-drone-mobile.mp4';

function isMobileVideoViewport() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia(MOBILE_VIDEO_QUERY).matches;
}


function isSlowConnection() {
  if (typeof navigator === 'undefined' || !navigator) return false;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  const type = conn.effectiveType;
  return type === 'slow-2g' || type === '2g' || type === '3g';
}

function CityVideoBackground({
  visible = false,
  shouldPreload = false,
  allowVideo = true,
  warmUp = false,
  onFailed = undefined,
}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [slowConnection] = useState(isSlowConnection);
  const [isMobileVideo, setIsMobileVideo] = useState(isMobileVideoViewport);
  const videoSrc = isMobileVideo ? MOBILE_VIDEO_SRC : DESKTOP_VIDEO_SRC;
  const [perfDebug] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('perfDebug') === '1';
  });
  const videoRef = useRef(null);
  const wasActiveRef = useRef(false);
  const wasVisibleRef = useRef(false);
  const preloadedRef = useRef(false);
  const pauseTimerRef = useRef(null);
  const gestureRetryRef = useRef(false);
  const debugOverlayRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video && video.readyState >= 2) {
      setReady(true);
    }
    return () => {
      if (pauseTimerRef.current) {
        clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia(MOBILE_VIDEO_QUERY);
    const handleChange = (e) => setIsMobileVideo(e.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!allowVideo || !shouldPreload || slowConnection || preloadedRef.current || failed || visible || !video) return;
    preloadedRef.current = true;
    if (video.readyState < 2) video.load();
  }, [allowVideo, shouldPreload, slowConnection, failed, visible]);

  useEffect(() => {
    const video = videoRef.current;
    if (!allowVideo) {
      if (pauseTimerRef.current) {
        clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
      if (video) video.pause();
      wasActiveRef.current = false;
      wasVisibleRef.current = false;
      return;
    }
    if (failed || !video) {
      wasActiveRef.current = visible || warmUp;
      wasVisibleRef.current = visible;
      return;
    }

    const shouldPlay = visible || warmUp;
    const wasActive = wasActiveRef.current;
    const fadingOut = pauseTimerRef.current !== null;

    if (shouldPlay) {
      if (fadingOut) {
        clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
      
      video.defaultMuted = true;
      video.muted = true;
      if (video.readyState >= 2) setReady(true);
      
      if (!wasActive && !fadingOut) {
        try {
          video.currentTime = 0;
        } catch {
          
        }
      }
      video.play().catch((err) => {
        if (err.name === 'NotAllowedError' || err.name === 'AbortError') {
          setBlocked(true);
          setReady(false);
        }
      });
    } else if (wasActive) {
      
      const delay = wasVisibleRef.current ? FADE_OUT_MS : 0;
      pauseTimerRef.current = setTimeout(() => {
        pauseTimerRef.current = null;
        video.pause();
      }, delay);
    }

    wasActiveRef.current = shouldPlay;
    wasVisibleRef.current = visible;
  }, [visible, warmUp, failed, allowVideo, videoSrc]);

  const videoReady = visible && ready && !failed && allowVideo && !blocked;
  const showPoster = visible && (!allowVideo || failed || !ready || blocked);
  const isVisible = videoReady || showPoster;

  useEffect(() => {
    if (!isVisible) {
      document.body.classList.remove('city-video-active');
      return;
    }
    const timer = setTimeout(() => {
      document.body.classList.add('city-video-active');
    }, FADE_IN_MS);
    return () => {
      clearTimeout(timer);
      document.body.classList.remove('city-video-active');
    };
  }, [isVisible]);

  
  useEffect(() => {
    if (!blocked || !allowVideo || !visible || gestureRetryRef.current) return;
    const video = videoRef.current;
    if (!video) return;

    const retry = () => {
      if (gestureRetryRef.current) return;
      gestureRetryRef.current = true;
      video.play().catch(() => {
        gestureRetryRef.current = false;
      });
    };

    window.addEventListener('pointerdown', retry, { once: true, passive: true });
    window.addEventListener('touchstart', retry, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('touchstart', retry);
    };
  }, [blocked, allowVideo, visible]);

  
  useEffect(() => {
    if (!allowVideo) {
      setBlocked(false);
      setReady(false);
      gestureRetryRef.current = false;
    }
  }, [allowVideo]);

  
  useEffect(() => {
    if (!perfDebug || !debugOverlayRef.current) return;
    const video = videoRef.current;
    const readyState = video ? video.readyState : -1;
    const paused = video ? video.paused : true;
    const reason = !allowVideo ? 'allowVideo=false'
      : failed ? 'failed'
      : blocked ? 'autoplay-blocked'
      : !ready ? 'loading'
      : 'playing';
    debugOverlayRef.current.textContent =
      `VIDEO: readyState=${readyState} paused=${paused} allow=${allowVideo} reason=${reason}\n` +
      `deviceMemory=${navigator.deviceMemory ?? '?'} saveData=${navigator.connection?.saveData ?? false}`;
  }, [perfDebug, ready, failed, blocked, allowVideo, visible]);

  return (
    <div
      className={`city-video-bg${isVisible ? ' city-video-bg--visible' : ''}`}
      aria-hidden="true"
      data-allow-video={allowVideo}
    >
      {allowVideo && !failed && (
        <video
          key={allowVideo ? videoSrc : 'video-off'}
          ref={videoRef}
          className="city-video-el"
          src={videoSrc}
          poster="/city-poster.jpg"
          autoPlay
          loop
          muted
          playsInline
          preload={
            slowConnection
              ? (visible || warmUp ? 'auto' : 'none')
              : (shouldPreload ? 'auto' : 'metadata')
          }
          onLoadedData={() => setReady(true)}
          onCanPlay={() => setReady(true)}
          onPlaying={() => setReady(true)}
          onError={() => {
            setFailed(true);
            onFailed?.();
          }}
        />
      )}
      {showPoster && <div className="city-video-poster" aria-hidden="true" />}
      <div className="city-video-overlay" />
      {perfDebug && (
        <div
          ref={debugOverlayRef}
          style={{
            position: 'fixed',
            bottom: 10,
            left: 10,
            zIndex: 9999,
            pointerEvents: 'none',
            padding: '5px 8px',
            borderRadius: 6,
            background: 'rgba(8, 6, 20, 0.78)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            color: '#f8fafc',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '11px',
            lineHeight: 1.35,
            maxWidth: 'calc(100vw - 20px)',
            whiteSpace: 'pre-wrap',
          }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export default CityVideoBackground;
