import { useState, useCallback } from 'react';
import { Volume2, VolumeX, Menu, X } from 'lucide-react';
import './Navbar.css';

function Navbar({ audioEnabled, onToggleAudio, onSalvo, onOpenInfo }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleToggleMenu = useCallback(() => setIsMenuOpen((prev) => !prev), []);
  const handleCloseMenu = useCallback(() => setIsMenuOpen(false), []);

  return (
    <nav className={`navbar ${isMenuOpen ? 'navbar--menu-open' : ''}`} aria-label="Navigasi utama">
      <div className="navbar-brand">NYE 2027</div>

      <div className="navbar-desktop">
        <a href="#" className="nav-link" onClick={(e) => { e.preventDefault(); handleCloseMenu(); }}>HOME</a>
        <a href="#" className="nav-link" onClick={(e) => { e.preventDefault(); onOpenInfo?.('harapan'); }}>HARAPAN</a>
        <a href="#" className="nav-link" onClick={(e) => { e.preventDefault(); onOpenInfo?.('momen'); }}>MOMEN</a>
        <button type="button" className="nav-btn nav-btn--rayakan" onClick={onSalvo}>
          RAYAKAN
        </button>
        <button
          type="button"
          className={`nav-btn nav-btn--audio ${audioEnabled ? 'nav-btn--audio-on' : ''}`}
          onClick={onToggleAudio}
          aria-label={audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
        >
          {audioEnabled ? <Volume2 className="nav-icon" /> : <VolumeX className="nav-icon" />}
        </button>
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
        <button
          type="button"
          className={`nav-btn nav-btn--audio ${audioEnabled ? 'nav-btn--audio-on' : ''}`}
          onClick={onToggleAudio}
          aria-label={audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
        >
          {audioEnabled ? <Volume2 className="nav-icon" /> : <VolumeX className="nav-icon" />}
        </button>
      </div>

      {isMenuOpen && (
        <div className="navbar-drawer" onClick={handleCloseMenu}>
          <div className="navbar-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <a href="#" className="nav-link nav-link--drawer" onClick={(e) => { e.preventDefault(); handleCloseMenu(); }}>HOME</a>
            <a href="#" className="nav-link nav-link--drawer" onClick={(e) => { e.preventDefault(); handleCloseMenu(); onOpenInfo?.('harapan'); }}>HARAPAN</a>
            <a href="#" className="nav-link nav-link--drawer" onClick={(e) => { e.preventDefault(); handleCloseMenu(); onOpenInfo?.('momen'); }}>MOMEN</a>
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
            <button
              type="button"
              className={`nav-btn nav-btn--audio ${audioEnabled ? 'nav-btn--audio-on' : ''} nav-btn--audio--drawer`}
              onClick={() => {
                onToggleAudio();
                handleCloseMenu();
              }}
              aria-label={audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
            >
              {audioEnabled ? <Volume2 className="nav-icon" /> : <VolumeX className="nav-icon" />}
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}

export default Navbar;
