import { useState, useEffect, useCallback } from 'react';
import { Volume2, VolumeX, Menu, X, Maximize2, Minimize2 } from 'lucide-react';
import './Navbar.css';

function Navbar({
  audioEnabled,
  onToggleAudio,
  onSalvo,
  onOpenInfo,
  onHome,
  fullscreenSupported = false,
  isFullscreen = false,
  onToggleFullscreen,
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleToggleMenu = useCallback(() => setIsMenuOpen((prev) => !prev), []);
  const handleCloseMenu = useCallback(() => setIsMenuOpen(false), []);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleCloseMenu();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen, handleCloseMenu]);

  const handleHome = useCallback(() => {
    handleCloseMenu();
    onHome?.();
  }, [handleCloseMenu, onHome]);

  const handleInfo = useCallback(
    (infoMode) => {
      handleCloseMenu();
      onOpenInfo?.(infoMode);
    },
    [handleCloseMenu, onOpenInfo]
  );

  const handleToggleFullscreen = useCallback(
    (e) => {
      e.stopPropagation();
      onToggleFullscreen?.();
    },
    [onToggleFullscreen]
  );

  const fullscreenButton = fullscreenSupported ? (
    <button
      type="button"
      className="nav-btn nav-btn--audio"
      data-fullscreen-toggle="true"
      onClick={handleToggleFullscreen}
      aria-label={isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
    >
      {isFullscreen ? <Minimize2 className="nav-icon" /> : <Maximize2 className="nav-icon" />}
    </button>
  ) : null;

  const audioButton = (
    <button
      type="button"
      className="nav-btn nav-btn--audio"
      onClick={onToggleAudio}
      aria-label={audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
    >
      {audioEnabled ? <Volume2 className="nav-icon" /> : <VolumeX className="nav-icon" />}
    </button>
  );

  return (
    <nav className="navbar" aria-label="Navigasi utama">
      <div className="navbar-brand">NYE 2027</div>

      <div className="navbar-desktop">
        <button type="button" className="nav-link" onClick={handleHome}>
          HOME
        </button>
        <button type="button" className="nav-link" onClick={() => handleInfo('harapan')}>
          HARAPAN
        </button>
        <button type="button" className="nav-link" onClick={() => handleInfo('momen')}>
          MOMEN
        </button>
        <button type="button" className="nav-btn nav-btn--rayakan" onClick={onSalvo}>
          RAYAKAN
        </button>
        {fullscreenButton}
        {audioButton}
      </div>

      <div className="navbar-mobile">
        <button
          type="button"
          className="nav-btn nav-btn--menu"
          onClick={handleToggleMenu}
          aria-label={isMenuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={isMenuOpen}
        >
          {isMenuOpen ? <X className="nav-icon" /> : <Menu className="nav-icon" />}
        </button>
        {fullscreenButton}
        {audioButton}
      </div>

      {isMenuOpen && (
        <div className="navbar-drawer" onClick={handleCloseMenu}>
          <div className="navbar-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="nav-link nav-link--drawer" onClick={handleHome}>
              HOME
            </button>
            <button
              type="button"
              className="nav-link nav-link--drawer"
              onClick={() => handleInfo('harapan')}
            >
              HARAPAN
            </button>
            <button
              type="button"
              className="nav-link nav-link--drawer"
              onClick={() => handleInfo('momen')}
            >
              MOMEN
            </button>
            <button
              type="button"
              className="nav-btn nav-btn--rayakan nav-btn--rayakan--drawer"
              onClick={() => {
                onSalvo();
                handleCloseMenu();
              }}
            >
              RAYAKAN
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}

export default Navbar;
