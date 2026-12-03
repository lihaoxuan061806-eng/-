import { useEffect, useRef } from 'react'

const COLOR_STEPS = 24
const colors = Array.from({ length: COLOR_STEPS + 1 }, (_, level) =>
  'rgba(197,209,239,' + (level / COLOR_STEPS) + ')')
const clampUnit = value => Math.max(0, Math.min(1, value))

export default function LoadingVoxelField({ mobile }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const overlay = canvas.parentElement
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const startedAt = performance.now()
    const rowCount = mobile ? 62 : 78
    let width = 0
    let height = 0
    let rows = []
    let frame = 0
    let lastDraw = -Infinity
    let ripple = null

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    function draw(now) {
      frame = 0
      if (!width || !height) return
      if (!motion.matches && now - lastDraw < 30) {
        schedule()
        return
      }
      lastDraw = now

      const elapsed = motion.matches ? 0.65 : (now - startedAt) / 1000
      const phase = elapsed * 0.72
      const intro = 0.4 + 0.6 * clampUnit(elapsed * 2)
      const rippleAge = ripple ? (now - ripple.time) / 1000 : Infinity
      if (rippleAge >= 1.4) ripple = null
      const rippleRadius = rippleAge * 0.57
      let lastColor = -1
      ctx.clearRect(0, 0, width, height)

      for (const row of rows) {
        const crestPhase = row.depth * 1.25 - phase
        const crossPhase = row.depth * 0.83 + phase * 0.62
        for (const point of row.points) {
          const crest = Math.sin(crestPhase + Math.sin(point.crestBend + crossPhase) * 1.08)
          const cross = Math.sin(point.crossBend - row.depth * 0.46 + phase * 0.8)
          const surface = crest * 0.7 + cross * 0.3
          const y = row.y + point.curvature - surface * row.amplitude
          let rippleLift = 0
          if (ripple) {
            const distance = Math.hypot((point.x - ripple.x) / width, (y - ripple.y) / height)
            const front = (distance - rippleRadius) * 17
            rippleLift = Math.exp(-front * front) * (1 - rippleAge / 1.4)
          }

          const light = clampUnit((surface + 0.24) / 1.24)
          const bottomFade = 0.12 + 0.88 * clampUnit((height - y) / (height * 0.19))
          const alpha = (0.023 + light * light * 0.73 + rippleLift * 0.28)
            * row.visibility * point.visibility * bottomFade * intro
          const level = Math.round(clampUnit(alpha) * COLOR_STEPS)
          if (!level) continue
          if (level !== lastColor) {
            ctx.fillStyle = colors[level]
            lastColor = level
          }
          ctx.fillRect(point.x - row.halfWidth, y - row.halfHeight - rippleLift * row.amplitude * 0.55,
            row.halfWidth * 2, row.halfHeight * 2)
        }
      }

      if (!motion.matches) schedule()
    }

    function resize() {
      const nextWidth = canvas.clientWidth
      const nextHeight = canvas.clientHeight
      if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height)) return
      width = nextWidth
      height = nextHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(2_400_000 / (width * height)))
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
      ripple = null

      const spacing = Math.min(width, height) * (mobile ? 0.022 : 0.012)
      rows = Array.from({ length: rowCount }, (_, index) => {
        const perspective = 0.12 + 0.86 * index / (rowCount - 1)
        const depth = (1 / perspective - 1) / 0.46
        const step = Math.max(mobile ? 2.15 : 4, spacing * perspective)
        const columns = Math.ceil(width / (2 * step))
        const halfWidth = step * 0.55 / 2
        return {
          depth,
          y: height * (0.56 + perspective * 0.52),
          amplitude: height * (0.013 + perspective * 0.045),
          visibility: clampUnit((perspective - 0.08) * 4.8),
          halfWidth,
          halfHeight: halfWidth * (0.52 + perspective * 0.42),
          points: Array.from({ length: columns * 2 + 1 }, (_, column) => {
            const x = width / 2 + (column - columns) * step
            const across = (x - width / 2) / (width / 2)
            const worldX = across * (1.7 + depth * 0.3)
            return {
              x,
              crestBend: worldX * 1.25,
              crossBend: worldX * 2.4,
              curvature: across * across * height * 0.065 * (1 - perspective * 0.45),
              visibility: 1 - clampUnit((Math.abs(across) - 0.60) * 2.1),
            }
          }),
        }
      })
      schedule()
    }

    function onPointerDown(event) {
      if (motion.matches || event.button !== 0) return
      const bounds = canvas.getBoundingClientRect()
      const x = event.clientX - bounds.left
      const y = event.clientY - bounds.top
      if (y >= height * 0.54) ripple = { x, y, time: performance.now() }
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    overlay.addEventListener('pointerdown', onPointerDown)
    motion.addEventListener('change', schedule)
    resize()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      overlay.removeEventListener('pointerdown', onPointerDown)
      motion.removeEventListener('change', schedule)
    }
  }, [mobile])

  return <canvas ref={canvasRef} className="loading-voxel-field" aria-hidden="true" />
}
