import { useState, useEffect, useRef, useCallback } from 'react';
import { X } from 'lucide-react';
import './InfoModal.css';

const DEFAULT_WISHES = [
  'Semoga 2027 membawa kebahagiaan yang utuh.',
  'Karya yang berdampak dan langkah yang ringan.',
];

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function loadWishes() {
  try {
    const raw = localStorage.getItem('ny2027_wishes');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => typeof item === 'string');
  } catch {
    return [];
  }
}

function saveWishes(wishes) {
  try {
    localStorage.setItem('ny2027_wishes', JSON.stringify(wishes));
  } catch {
    // Storage tidak tersedia.
  }
}

function InfoModal({ mode, isOpen, onClose, onWishSent, onTestFiveSeconds, onSalvo }) {
  const [wishes, setWishes] = useState(loadWishes);
  const [input, setInput] = useState('');
  const modalRef = useRef(null);
  const previousFocusRef = useRef(null);
  const textareaRef = useRef(null);
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    previousFocusRef.current = document.activeElement;
    return () => {
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev instanceof HTMLElement && document.contains(prev)) {
        prev.focus();
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const target = mode === 'harapan' ? textareaRef.current : closeBtnRef.current;
    target?.focus();
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !modalRef.current) return;
      const focusables = Array.from(modalRef.current.querySelectorAll(FOCUSABLE_SELECTOR));
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const inside = modalRef.current.contains(active);
      if (e.shiftKey) {
        if (!inside || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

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
      onClose?.();
      onWishSent?.();
    },
    [input, onClose, onWishSent]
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
      <div
        ref={modalRef}
        className="info-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-modal-title"
      >
        <button
          ref={closeBtnRef}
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
                ref={textareaRef}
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
            <h3 className="info-modal-list-title">Harapan tersimpan</h3>
            <ul className="info-modal-list">
              {isEmpty
                ? DEFAULT_WISHES.map((w, i) => (
                  <li key={i} className="info-modal-list-item example">
                    <span className="info-modal-list-text">{w}</span>
                  </li>
                ))
                : wishes.map((w, i) => (
                  <li key={i} className="info-modal-list-item">
                    <span className="info-modal-list-text">{w}</span>
                    <button
                      type="button"
                      className="info-modal-delete"
                      onClick={() => handleDelete(i)}
                      aria-label={`Hapus harapan: ${w}`}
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
                className="info-modal-btn"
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
