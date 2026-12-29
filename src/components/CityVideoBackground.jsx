import { useState, useEffect, useRef } from 'react';
import './CityVideoBackground.css';

function CityVideoBackground({ visible = false }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const videoRef = useRef(null);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    const video = videoRef.current;
    if (video && video.readyState >= 2) {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (failed || !video) {
      wasVisibleRef.current = visible;
      return;
    }

    if (visible) {
      if (!wasVisibleRef.current) {
        try {
          video.currentTime = 0;
        } catch {
          // Ignore seek errors before media is seekable
        }
      }
      video.play().catch(() => {});
    } else {
      video.pause();
    }

    wasVisibleRef.current = visible;
  }, [visible, failed]);

  const isVisible = visible && ready && !failed;

  return (
    <div
      className={`city-video-bg${isVisible ? ' city-video-bg--visible' : ''}`}
      aria-hidden="true"
    >
      {!failed && (
        <video
          ref={videoRef}
          className="city-video-el"
          src="/city-drone.mp4"
          loop
          muted
          playsInline
          preload="auto"
          onLoadedData={() => setReady(true)}
          onCanPlay={() => setReady(true)}
          onError={() => setFailed(true)}
        />
      )}
      <div className="city-video-overlay" />
    </div>
  );
}

export default CityVideoBackground;
