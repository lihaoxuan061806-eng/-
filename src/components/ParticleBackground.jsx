import { useEffect, useRef } from 'react'
import loadHeroPortrait, { PORTRAIT_FOCAL_LENGTH } from './loadHeroPortrait'

const R = Math.PI * (1 + Math.sqrt(5))

function buildGlobe(count, radius) {
  return Array.from({ length: count }, (_, i) => {
    const phi = Math.acos(1 - 2 * (i + 0.5) / count)
    const theta = R * i
    return { x: radius * Math.sin(phi) * Math.cos(theta), y: radius * Math.sin(phi) * Math.sin(theta), z: radius * Math.cos(phi) }
  })
}

function buildTetra(count, radius) {
  // 4 faces of a tetrahedron, distribute points evenly
  const verts = [
    [0, -1, -1/Math.sqrt(2)], [0, 1, -1/Math.sqrt(2)],
    [-1, 0, 1/Math.sqrt(2)], [1, 0, 1/Math.sqrt(2)],
  ].map(([x,y,z]) => { const l = Math.sqrt(x*x+y*y+z*z); return [x/l*radius, y/l*radius, z/l*radius] })
  const faces = [[0,1,2],[0,1,3],[0,2,3],[1,2,3]]
  return Array.from({ length: count }, (_, i) => {
    const face = faces[i % 4]
    const t = Math.random(), s = Math.random() * (1 - t)
    const u = 1 - t - s
    const [a,b,c] = face
    return {
      x: verts[a][0]*t + verts[b][0]*s + verts[c][0]*u,
      y: verts[a][1]*t + verts[b][1]*s + verts[c][1]*u,
      z: verts[a][2]*t + verts[b][2]*s + verts[c][2]*u,
    }
  })
}

function buildCube(count, radius) {
  const faces = [
    [1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]
  ]
  return Array.from({ length: count }, (_, i) => {
    const [nx,ny,nz] = faces[i % 6]
    const u = (Math.random()-0.5)*2*radius
    const v = (Math.random()-0.5)*2*radius
    // tangent vectors
    const tx = ny !== 0 || nz !== 0 ? 1 : 0
    const ty = nx !== 0 ? 1 : 0
    const tz = 0
    const bx = ny*tz - nz*ty, by = nz*tx - nx*tz, bz = nx*ty - ny*tx
    return {
      x: nx*radius + tx*u + bx*v,
      y: ny*radius + ty*u + by*v,
      z: nz*radius + tz*u + bz*v,
    }
  })
}

const CAMERA_DISTANCE = 600
const COLOR_STEPS = 20
const colors = Array.from({ length: COLOR_STEPS + 1 }, (_, i) => 'rgba(232,240,255,' + i / COLOR_STEPS + ')')

function easeInOut(progress) {
  return progress * progress * (3 - 2 * progress)
}

export default function ParticleBackground({ loaded = false, mobile = false }) {
  const canvasRef = useRef(null)
  const startIntro = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const count = mobile ? 3200 : 8000
    const particles = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 1.5,
      y: (Math.random() - 0.5) * 1.5,
      z: Math.random() * 800 + 100,
      radius: Math.random() * 0.8 + 0.3,
      delay: Math.random() * 0.29,
      turn: Math.random() * 1.3 - 0.25,
    }))
    const shapes = {
      globe: buildGlobe(count, 0.32),
      tetra: buildTetra(count, 0.32),
      cube: buildCube(count, 0.22),
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const frame = new Float32Array(count * 4)
    const origin = new Float32Array(frame.length)
    let width = 1
    let height = 1
    let mouseX = 0
    let mouseY = 0
    let camX = 0
    let camY = 0
    let angle = 0
    let raf = 0
    let lastTime = 0
    let disposed = false
    let started = false
    let introPending = false
    let mode = 'stars'
    let portrait = []
    let portraitStarted = 0
    let transition = null

    function queue() {
      if (!raf) raf = requestAnimationFrame(draw)
    }

    function startTransition(next, intro = false) {
      mode = next
      if (next === 'portrait') portraitStarted = performance.now()
      origin.set(frame)
      transition = motion.matches ? null : {
        start: performance.now(),
        duration: intro ? 1740 : 1050,
      }
      queue()
    }

    function gather() {
      if (!introPending || !portrait.length || started) return
      started = true
      startTransition('portrait', true)
    }

    startIntro.current = () => {
      introPending = true
      gather()
    }

    loadHeroPortrait(Math.floor(count * 0.86)).then(points => {
      if (disposed) return
      portrait = points
      gather()
    }).catch(() => {
      // The starfield and the geometric shapes remain available if the portrait cannot load.
    })

    function cycle() {
      started = true
      const modes = portrait.length ? ['stars', 'portrait', 'globe', 'tetra', 'cube'] : ['stars', 'globe', 'tetra', 'cube']
      startTransition(modes[(modes.indexOf(mode) + 1) % modes.length])
    }

    function pointAt(event) {
      const bounds = canvas.getBoundingClientRect()
      mouseX = event.clientX - bounds.left - width / 2
      mouseY = event.clientY - bounds.top - height / 2
    }

    function resetPointer() {
      mouseX = 0
      mouseY = 0
    }

    function onKey(event) {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      cycle()
    }

    function draw(now) {
      raf = 0
      const delta = lastTime ? Math.min(now - lastTime, 50) / (1000 / 60) : 1
      lastTime = now
      ctx.clearRect(0, 0, width, height)
      let usedColor = -1

      const rotate = shapes[mode]
      if (!motion.matches) {
        camX += (mouseX * 0.04 - camX) * 0.05 * delta
        camY += (mouseY * 0.02 - camY) * 0.05 * delta
        if (rotate) angle += 0.006 * delta
      }
      const cosY = Math.cos(angle)
      const sinY = Math.sin(angle)
      const scale = Math.min(width, height)
      const cx = width / 2
      const cy = height / 2
      const portraitSize = mobile ? Math.min(width * 0.84, height * 0.54) : Math.min(width * 0.55, height * 0.53, 540)
      const portraitY = height * (mobile ? 0.41 : 0.387)
      const progress = transition ? Math.min(1, (now - transition.start) / transition.duration) : 1

      const portraitTime = motion.matches ? 0 : Math.max(0, now - portraitStarted)
      const reveal = motion.matches ? 1 : easeInOut(Math.min(1, Math.max(0, (portraitTime - 1380) / 1800)))
      const idleYaw = Math.sin(Math.max(0, portraitTime - 2330) * 0.00072) * 0.38
      const pointerYaw = mobile || motion.matches ? 0 : camX / width * 18
      const yaw = Math.max(-0.76, Math.min(0.76, -0.70 * (1 - reveal) + (idleYaw + pointerYaw) * reveal))
      const pitch = motion.matches ? 0 : 0.07 * (1 - reveal) - camY / height * 9 * reveal
      const yawCos = Math.cos(yaw), yawSin = Math.sin(yaw)
      const pitchCos = Math.cos(pitch), pitchSin = Math.sin(pitch)

      for (let i = 0; i < count; i++) {
        const p = particles[i]
        const point = mode === 'portrait' ? portrait[i] : null
        let x, y, radius, alpha
        if (point) {
          const horizontal = point.x * yawCos + point.z * yawSin
          const depth = point.z * yawCos - point.x * yawSin
          const vertical = point.y * pitchCos - depth * pitchSin
          const viewDepth = depth * pitchCos + point.y * pitchSin
          const zoom = PORTRAIT_FOCAL_LENGTH / (PORTRAIT_FOCAL_LENGTH - viewDepth)
          x = cx + horizontal * portraitSize * zoom
          y = portraitY + vertical * portraitSize * zoom

          const normalX = point.nx * yawCos + point.nz * yawSin
          const normalDepth = point.nz * yawCos - point.nx * yawSin
          const normalY = point.ny * pitchCos - normalDepth * pitchSin
          const normalZ = normalDepth * pitchCos + point.ny * pitchSin
          const facing = normalZ * (PORTRAIT_FOCAL_LENGTH - viewDepth) - normalX * horizontal - normalY * vertical
          const visible = easeInOut(Math.max(0, Math.min(1, (facing + 0.02) / 0.29)))
          const lit = Math.max(0, -normalX * 0.44 - normalY * 0.33 + normalZ * 0.77)
          const rim = 1 - Math.max(0, Math.min(1, facing / 1.5))
          radius = (0.32 + p.radius * 0.46 + point.tone * 0.42) * (mobile ? 0.87 : 1) * zoom
          alpha = Math.min(1, ((0.10 + point.tone * 0.85) * (0.78 + lit * 0.30) + rim * rim * 0.21) * visible)
        } else if (rotate) {
          const { x: gx, y: gy, z: gz } = rotate[i]
          const depth = (-gx * sinY + gz * cosY) * scale
          const depthScale = CAMERA_DISTANCE / Math.max(150, CAMERA_DISTANCE + gy * scale * 0.3894 + depth * 0.9211)
          x = cx + (gx * cosY + gz * sinY) * scale * depthScale
          y = cy + (gy * scale * 0.9211 - depth * 0.3894) * depthScale
          radius = Math.max(0.1, p.radius * depthScale * 0.5)
          alpha = 0.9
        } else {
          if (!motion.matches) p.z -= 0.15 * delta
          if (p.z < 18) p.z = 900
          const depthScale = CAMERA_DISTANCE / p.z
          x = cx + (p.x * width - camX * (800 / p.z)) * depthScale
          y = cy + (p.y * height - camY * (800 / p.z)) * depthScale
          radius = Math.max(0.1, p.radius * depthScale)
          alpha = Math.min(1, (900 - p.z) / 400) * (mode === 'portrait' ? 0.57 : 0.9)
        }

        const offset = i * 4
        if (transition) {
          const travel = Math.max(0, Math.min(1, (progress - p.delay) / (1 - p.delay)))
          const blend = easeInOut(travel)
          const dx = origin[offset] - x
          const dy = origin[offset + 1] - y
          const swirl = point ? travel * (1 - travel) * p.turn * 0.62 : 0
          x += dx * (1 - blend) - dy * swirl
          y += dy * (1 - blend) + dx * swirl
          radius += (origin[offset + 2] - radius) * (1 - blend)
          alpha += (origin[offset + 3] - alpha) * (1 - blend)
        }
        frame[offset] = x
        frame[offset + 1] = y
        frame[offset + 2] = radius
        frame[offset + 3] = alpha

        const color = Math.round(alpha * COLOR_STEPS)
        if (!color || x + radius < 0 || y + radius < 0 || x - radius > width || y - radius > height) continue
        if (color !== usedColor) {
          ctx.fillStyle = colors[color]
          usedColor = color
        }
        if (radius < 0.55) ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
        else {
          ctx.beginPath()
          ctx.arc(x, y, radius, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      if (progress === 1) transition = null
      if (!motion.matches || transition) queue()
    }

    function resize() {
      const nextWidth = canvas.clientWidth
      const nextHeight = canvas.clientHeight
      if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height)) return
      for (const points of [origin, frame]) {
        for (let i = 0; i < points.length; i += 4) {
          points[i] *= nextWidth / width
          points[i + 1] *= nextHeight / height
        }
      }
      width = nextWidth
      height = nextHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3_200_000 / (width * height)))
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
      queue()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    canvas.addEventListener('click', cycle)
    canvas.addEventListener('keydown', onKey)
    canvas.addEventListener('pointermove', pointAt)
    canvas.addEventListener('pointerleave', resetPointer)
    motion.addEventListener('change', queue)
    return () => {
      disposed = true
      startIntro.current = null
      cancelAnimationFrame(raf)
      observer.disconnect()
      canvas.removeEventListener('click', cycle)
      canvas.removeEventListener('keydown', onKey)
      canvas.removeEventListener('pointermove', pointAt)
      canvas.removeEventListener('pointerleave', resetPointer)
      motion.removeEventListener('change', queue)
    }
  }, [mobile])

  useEffect(() => {
    if (!loaded) return
    const timer = window.setTimeout(() => startIntro.current?.(), 240)
    return () => window.clearTimeout(timer)
  }, [loaded, mobile])

  return <canvas ref={canvasRef} role="button" tabIndex={0}
    aria-label="切换粒子形态" style={{ position: 'absolute', inset: 0, zIndex: 0, width: '100%', height: '100%' }} />
}
