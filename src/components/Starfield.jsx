import { useEffect, useRef } from 'react'

/**
 * Starfield: latar belakang bintang berkelip lembut menggunakan HTML5 Canvas.
 * - Full-screen, position: fixed, pointer-events: none (di belakang konten).
 * - Resize mengikuti ukuran window.
 * - DPR scaling agar tajam pada layar retina.
 * - Cleanup requestAnimationFrame + event listener saat unmount.
 */
const STAR_COUNT = 160
const MIN_RADIUS = 0.5
const MAX_RADIUS = 2.2
const MIN_SPEED = 0.15
const MAX_SPEED = 0.8

function Starfield() {
  const canvasRef = useRef(null)
  const rafRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    let width = 0
    let height = 0
    let dpr = 1
    let stars = []

    function resize() {
      const rect = canvas.getBoundingClientRect()
      dpr = window.devicePixelRatio || 1
      width = rect.width
      height = rect.height

      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      initStars()
    }

    function initStars() {
      stars = []
      for (let i = 0; i < STAR_COUNT; i++) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * (MAX_RADIUS - MIN_RADIUS) + MIN_RADIUS,
          speed: Math.random() * (MAX_SPEED - MIN_SPEED) + MIN_SPEED,
          alpha: Math.random(),
          alphaDir: Math.random() > 0.5 ? 1 : -1,
          alphaSpeed: Math.random() * 0.02 + 0.01,
        })
      }
    }

    function draw() {
      ctx.clearRect(0, 0, width, height)

      ctx.fillStyle = '#ffffff'
      for (const star of stars) {
        // Efek berkedip lembut (sinus pada opacity)
        star.alpha += star.alphaDir * star.alphaSpeed
        if (star.alpha <= 0.15) {
          star.alpha = 0.15
          star.alphaDir = 1
        } else if (star.alpha >= 1) {
          star.alpha = 1
          star.alphaDir = -1
        }

        ctx.globalAlpha = star.alpha
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        ctx.fill()
      }

      rafRef.current = requestAnimationFrame(draw)
    }

    resize()
    draw()

    window.addEventListener('resize', resize)

    return () => {
      window.removeEventListener('resize', resize)
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    />
  )
}

export default Starfield