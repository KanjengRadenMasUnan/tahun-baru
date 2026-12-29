import { useState, useEffect, useRef, useCallback } from 'react';
import { X } from 'lucide-react';
import './InfoModal.css';

const DEFAULT_WISHES = [
  'Semoga 2027 membawa kebahagiaan yang utuh.',
  'Karya yang berdampak dan langkah yang ringan.',
];

function loadWishes() {
  try {
    const raw = localStorage.getItem('ny2027_wishes');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveWishes(wishes) {
  try {
    localStorage.setItem('ny2027_wishes', JSON.stringify(wishes));
  } catch {
    // Storage unavailable.
  }
}

function InfoModal({ mode, isOpen, onClose, onWishSent, onTestFiveSeconds, onSalvo }) {
  const [wishes, setWishes] = useState(loadWishes);
  const [input, setInput] = useState('');
  const [toast, setToast] = useState(false);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      const text = input.trim();
      if (!text || text.length > 120) return;
      setWishes((prev) => {
        const next = [...prev, text];
        saveWishes(next);
        return next;
      });
      setInput('');
      setToast(true);
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = setTimeout(() => {
        setToast(false);
        toastTimerRef.current = null;
      }, 2000);
      if (onWishSent) onWishSent();
    },
    [input, onWishSent]
  );

  const handleDelete = useCallback((index) => {
    setWishes((prev) => {
      const next = prev.filter((_, i) => i !== index);
      saveWishes(next);
      return next;
    });
  }, []);

  const isEmpty = wishes.length === 0;

  if (!isOpen) return null;

  return (
    <div className="info-modal-overlay" onClick={onClose}>
      <div className="info-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="info-modal-title">
        <button
          type="button"
          className="info-modal-close"
          onClick={onClose}
          aria-label="Tutup"
        >
          <X className="info-modal-close-icon" />
        </button>

        {mode === 'harapan' && (
          <>
            <h2 id="info-modal-title" className="info-modal-title">Harapan 2027</h2>
            <form className="info-modal-form" onSubmit={handleSubmit}>
              <textarea
                className="info-modal-input"
                placeholder="Tulis harapan atau resolusi Anda untuk 2027..."
                maxLength={120}
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <div className="info-modal-counter">{input.length} / 120</div>
              <button type="submit" className="info-modal-submit">
                Kirim
              </button>
            </form>
            {toast && <p className="info-modal-toast">Harapan tersimpan!</p>}
            <h3 className="info-modal-list-title">Harapan tersimpan</h3>
            <ul className="info-modal-list">
              {isEmpty
                ? DEFAULT_WISHES.map((w, i) => (
                  <li key={i} className="info-modal-list-item example">
                    {w}
                  </li>
                ))
                : wishes.map((w, i) => (
                  <li key={i} className="info-modal-list-item">
                    {w}
                    <button
                      type="button"
                      className="info-modal-delete"
                      onClick={() => handleDelete(i)}
                      aria-label="Hapus"
                    >
                      ×
                    </button>
                  </li>
                ))
              }
            </ul>
          </>
        )}

        {mode === 'momen' && (
          <>
            <h2 id="info-modal-title" className="info-modal-title">Momen 2026 &rarr; 2027</h2>
            <p className="info-modal-message">
              Kami menutup 2026 dengan berterima kasih atas setiap momen, dan membuka 2027 dengan
              harapan baru yang cerah. Langit malam siap diwarnai kembali.
            </p>
            <div className="info-modal-actions">
              <button
                type="button"
                className="info-modal-btn info-modal-btn--test"
                onClick={() => {
                  onTestFiveSeconds?.();
                  onClose();
                }}
              >
                Ulangi Simulasi 5 Detik
              </button>
              <button
                type="button"
                className="info-modal-btn info-modal-btn--salvo"
                onClick={() => {
                  onSalvo?.();
                  onClose();
                }}
              >
                Tembakkan Salvo
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default InfoModal;
