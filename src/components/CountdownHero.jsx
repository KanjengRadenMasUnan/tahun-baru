import { useState, useEffect, useRef, useCallback } from 'react'
import './CountdownHero.css'

const TARGET_DATE = new Date('2027-01-01T00:00:00')

function pad2(n) {
  return String(Math.max(0, n)).padStart(2, '0')
}

function timeLeft() {
  const now = Date.now()
  const diff = TARGET_DATE.getTime() - now
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true }

  const seconds = Math.floor((diff / 1000) % 60)
  const minutes = Math.floor((diff / 1000 / 60) % 60)
  const hours = Math.floor((diff / 1000 / 60 / 60) % 24)
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  return { days, hours, minutes, seconds, expired: false }
}

function CountdownHero({ onCelebrate }) {
  const [celebrating, setCelebrating] = useState(false)
  const [time, setTime] = useState(timeLeft())
  const intervalRef = useRef(null)
  const celebrateCalledRef = useRef(false)

  const startTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = setInterval(() => {
      const t = timeLeft()
      setTime(t)
      if (t.expired && !celebrateCalledRef.current) {
        celebrateCalledRef.current = true
        setCelebrating(true)
        if (onCelebrate) onCelebrate()
      }
    }, 1000)
  }, [onCelebrate])

  useEffect(() => {
    startTimer()
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [startTimer])

  const toggleCelebration = useCallback(() => {
    setCelebrating((prev) => {
      if (!prev && !celebrateCalledRef.current) {
        celebrateCalledRef.current = true
        if (onCelebrate) onCelebrate()
      }
      return !prev
    })
  }, [onCelebrate])

  return (
    <section className={`hero ${celebrating ? 'celebrating' : ''}`}>
      <div className="glass-panel hero-card">
        {!celebrating ? (
          <>
            <div className="countdown-badge">2026 &rarr; 2027</div>
            <p className="hero-subtitle">Sambut momen spesial dengan kami</p>
            <div className="countdown-boxes">
              <div className="countdown-box">
                <div className="countdown-value">{pad2(time.days)}</div>
                <div className="countdown-label">Hari</div>
              </div>
              <div className="countdown-box">
                <div className="countdown-value">{pad2(time.hours)}</div>
                <div className="countdown-label">Jam</div>
              </div>
              <div className="countdown-box">
                <div className="countdown-value">{pad2(time.minutes)}</div>
                <div className="countdown-label">Menit</div>
              </div>
              <div className="countdown-box">
                <div className="countdown-value">{pad2(time.seconds)}</div>
                <div className="countdown-label">Detik</div>
              </div>
            </div>
            <button
              type="button"
              className="toggle-btn"
              onClick={toggleCelebration}
              onClickCapture={(e) => e.stopPropagation()}
            >
              Coba Mode 2027
            </button>
          </>
        ) : (
          <>
            <h1 className="hero-title celebration-title">
              Selamat Tahun Baru 2027!
            </h1>
            <p className="hero-subtitle celebration-subtitle">
              Tahun baru yang penuh berkah dan kebahagiaan
            </p>
            <button
              type="button"
              className="toggle-btn toggle-btn--back"
              onClick={toggleCelebration}
              onClickCapture={(e) => e.stopPropagation()}
            >
              Kembali ke Countdown
            </button>
          </>
        )}
      </div>
    </section>
  )
}

export default CountdownHero