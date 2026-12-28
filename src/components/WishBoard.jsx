import { useState, useEffect, useRef, useCallback } from 'react'
import './WishBoard.css'

const STORAGE_KEY = 'newyear_2027_wishes'
const MAX_LENGTH = 120

const DEFAULT_WISHES = [
  { id: 'w1', text: 'Lulus kuliah dengan gelar cumlaude', category: 'karier' },
  { id: 'w2', text: 'Liburan ke luar negeri bersama keluarga', category: 'keuangan' },
]

const CATEGORIES = [
  { value: 'karier', label: 'Karier & Belajar' },
  { value: 'keuangan', label: 'Keuangan' },
  { value: 'hidup', label: 'Hidup & Hobi' },
]

function loadWishes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed
    return null
  } catch {
    return null
  }
}

function saveWishes(wishes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes))
  } catch {
    // Silently ignore storage errors
  }
}

function WishBoard({ onWishAdded }) {
  const [wishes, setWishes] = useState([])
  const [input, setInput] = useState('')
  const [category, setCategory] = useState('karier')
  const [toast, setToast] = useState(null)
  const [copied, setCopied] = useState(null)
  const timeoutRefs = useRef([])

  useEffect(() => {
    const stored = loadWishes()
    if (stored) {
      setWishes(stored)
    } else {
      setWishes(DEFAULT_WISHES)
      saveWishes(DEFAULT_WISHES)
    }
  }, [])

  useEffect(() => {
    return () => {
      timeoutRefs.current.forEach((t) => clearTimeout(t))
    }
  }, [])

  const remaining = MAX_LENGTH - input.length

  const handleSubmit = useCallback((e) => {
    e.preventDefault()
    if (!input.trim()) return

    const newWish = {
      id: Date.now().toString(),
      text: input.trim(),
      category,
    }

    setWishes((prev) => {
      const next = [...prev, newWish]
      saveWishes(next)
      return next
    })

    setInput('')
    setCategory('karier')

    setToast({ type: 'success', message: 'Terkirim!' })
    const toastTimer = setTimeout(() => setToast(null), 2000)
    timeoutRefs.current.push(toastTimer)

    if (onWishAdded) onWishAdded()
  }, [input, category, onWishAdded])

  const handleDelete = useCallback((id) => {
    setWishes((prev) => {
      const next = prev.filter((w) => w.id !== id)
      saveWishes(next)
      return next
    })
  }, [])

  const handleCopy = useCallback(() => {
    const text = wishes.map((w) => `- [${w.category}] ${w.text}`).join('\n')
    navigator.clipboard.writeText(text).then(() => {
      setCopied(Date.now())
      const copyTimer = setTimeout(() => setCopied(null), 2000)
      timeoutRefs.current.push(copyTimer)
    })
  }, [wishes])

  const handleInputChange = useCallback((e) => {
    setInput(e.target.value)
  }, [])

  const handleCategoryChange = useCallback((e) => {
    setCategory(e.target.value)
  }, [])

  return (
    <section className="wish-board">
      <div className="glass-panel wish-card">
        <h2 className="wish-title">Terbangkan Harapanmu</h2>

        {/* Form */}
        <form className="wish-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <input
              type="text"
              className="wish-input"
              placeholder="Ketik harapanmu untuk tahun 2027..."
              value={input}
              onChange={handleInputChange}
              maxLength={MAX_LENGTH}
              aria-label="Harapan tahun baru"
            />
            <span className="char-count">{remaining}/{MAX_LENGTH}</span>
          </div>

          <div className="category-group">
            <span className="category-label">Kategori:</span>
            {CATEGORIES.map((cat) => (
              <label key={cat.value} className="category-chip">
                <input
                  type="radio"
                  name="wish-category"
                  value={cat.value}
                  checked={category === cat.value}
                  onChange={handleCategoryChange}
                  aria-label={cat.label}
                />
                {cat.label}
              </label>
            ))}
          </div>

          <button type="submit" className="submit-btn">
            Terbangkan Harapan
          </button>
        </form>

        {/* Toast */}
        {toast && (
          <div className={`toast toast--${toast.type}`}>{toast.message}</div>
        )}

        {/* Wish list */}
        <div className="wish-list">
          {wishes.length === 0 ? (
            <p className="empty-text">Belum ada harapan. Jadilah yang pertama!</p>
          ) : (
            <>
              <div className="wish-grid">
                {wishes.map((wish) => (
                  <div
                    key={wish.id}
                    className="wish-item"
                  >
                    <span className={`wish-badge wish-badge--${wish.category}`}>
                      {CATEGORIES.find((c) => c.value === wish.category)?.label}
                    </span>
                    <p className="wish-text">{wish.text}</p>
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => handleDelete(wish.id)}
                      onClickCapture={(e) => e.stopPropagation()}
                      aria-label="Hapus harapan"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div className="wish-actions">
                <button
                  type="button"
                  className="copy-btn"
                  onClick={handleCopy}
                  onClickCapture={(e) => e.stopPropagation()}
                >
                  {copied ? 'Disalin!' : 'Salin Daftar'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export default WishBoard