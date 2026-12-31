import { useState, useEffect, useRef } from 'react';
import './CityVideoBackground.css';

const FADE_OUT_MS = 550;
const FADE_IN_MS = 1100;

function CityVideoBackground({
  visible = false,
  shouldPreload = false,
  allowVideo = true,
  warmUp = false,
  onFailed = undefined,
}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const videoRef = useRef(null);
  const wasActiveRef = useRef(false);
  const wasVisibleRef = useRef(false);
  const preloadedRef = useRef(false);
  const pauseTimerRef = useRef(null);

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
    const video = videoRef.current;
    if (!allowVideo || !shouldPreload || preloadedRef.current || failed || visible || !video) return;
    preloadedRef.current = true;
    if (video.readyState < 2) video.load();
  }, [allowVideo, shouldPreload, failed, visible]);

  useEffect(() => {
    const video = videoRef.current;
    if (!allowVideo) {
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
      // Ensure media is muted before play() so mobile autoplay policies allow it
      video.defaultMuted = true;
      video.muted = true;
      if (video.readyState >= 2) setReady(true);
      // Seek to 0 ONLY on cold start (not transitioning from warmUp→visible)
      if (!wasActive && !fadingOut) {
        try {
          video.currentTime = 0;
        } catch {
          // Media belum dapat di-seek.
        }
      }
      video.play().catch(() => {});
    } else if (wasActive) {
      // Pause after fade-out when hiding from visible, or immediately if only warmUp cancelled
      const delay = wasVisibleRef.current ? FADE_OUT_MS : 0;
      pauseTimerRef.current = setTimeout(() => {
        pauseTimerRef.current = null;
        video.pause();
      }, delay);
    }

    wasActiveRef.current = shouldPlay;
    wasVisibleRef.current = visible;
  }, [visible, warmUp, failed, allowVideo]);

  const isVisible = visible && ready && !failed && allowVideo;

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

  return (
    <div
      className={`city-video-bg${isVisible ? ' city-video-bg--visible' : ''}`}
      aria-hidden="true"
      data-allow-video={allowVideo}
    >
      {allowVideo && !failed && (
        <video
          ref={videoRef}
          className="city-video-el"
          src="/city-drone.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload={shouldPreload ? 'auto' : 'metadata'}
          onLoadedData={() => setReady(true)}
          onCanPlay={() => setReady(true)}
          onPlaying={() => setReady(true)}
          onError={() => {
            setFailed(true);
            onFailed?.();
          }}
        />
      )}
      <div className="city-video-overlay" />
    </div>
  );
}

export default CityVideoBackground;
