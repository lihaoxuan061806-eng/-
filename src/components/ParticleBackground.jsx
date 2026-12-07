import { useEffect, useRef } from 'react'
import { buildFeaturedShapes } from './heroParticleShapes'
import { buildGlobeRing, drawGlobeRing, nearGlobeRing } from './globeParticleRing'

const R = Math.PI * (1 + Math.sqrt(5))
const GLOBE_RADIUS = 0.32
const TETRA_RADIUS = 0.32
const CUBE_HALF_EDGE = 0.22
const TETRA_VERTICES = [
  [0, -1, -1 / Math.sqrt(2)], [0, 1, -1 / Math.sqrt(2)],
  [-1, 0, 1 / Math.sqrt(2)], [1, 0, 1 / Math.sqrt(2)],
].map(vertex => {
  const scale = TETRA_RADIUS / Math.hypot(...vertex)
  return vertex.map(value => value * scale)
})
const CUBE_EDGES = [-CUBE_HALF_EDGE, CUBE_HALF_EDGE]
const SHAPE_VERTICES = {
  tetra: TETRA_VERTICES,
  cube: CUBE_EDGES.flatMap(x => CUBE_EDGES.flatMap(y => CUBE_EDGES.map(z => [x, y, z]))),
}

function buildGlobe(count, radius) {
  return Array.from({ length: count }, (_, i) => {
    const phi = Math.acos(1 - 2 * (i + 0.5) / count)
    const theta = R * i
    return { x: radius * Math.sin(phi) * Math.cos(theta), y: radius * Math.sin(phi) * Math.sin(theta), z: radius * Math.cos(phi) }
  })
}

function buildTetra(count) {
  // 4 faces of a tetrahedron, distribute points evenly
  const faces = [[0,1,2],[0,1,3],[0,2,3],[1,2,3]]
  return Array.from({ length: count }, (_, i) => {
    const face = faces[i % 4]
    const t = Math.random(), s = Math.random() * (1 - t)
    const u = 1 - t - s
    const [a,b,c] = face
    return {
      x: TETRA_VERTICES[a][0]*t + TETRA_VERTICES[b][0]*s + TETRA_VERTICES[c][0]*u,
      y: TETRA_VERTICES[a][1]*t + TETRA_VERTICES[b][1]*s + TETRA_VERTICES[c][1]*u,
      z: TETRA_VERTICES[a][2]*t + TETRA_VERTICES[b][2]*s + TETRA_VERTICES[c][2]*u,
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

const MODES = ['stars', 'globe', 'tetra', 'cube', 'orbitO', 'mobius', 'galaxy']
const CAMERA_DISTANCE = 600
const TILT_SIN = 0.3894
const TILT_COS = 0.9211
const COLOR_STEPS = 20
const colors = Array.from({ length: COLOR_STEPS + 1 }, (_, i) => 'rgba(232,240,255,' + i / COLOR_STEPS + ')')

function easeInOut(progress) {
  return progress * progress * (3 - 2 * progress)
}

function projectionFor(yaw, roll, scale) {
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  const cosR = Math.cos(roll)
  const sinR = Math.sin(roll)
  return {
    xx: cosY * cosR * scale,
    xy: -cosY * sinR * scale,
    xz: sinY * scale,
    yx: (TILT_COS * sinR + TILT_SIN * sinY * cosR) * scale,
    yy: (TILT_COS * cosR - TILT_SIN * sinY * sinR) * scale,
    yz: -TILT_SIN * cosY * scale,
    zx: (TILT_SIN * sinR - TILT_COS * sinY * cosR) * scale,
    zy: (TILT_SIN * cosR + TILT_COS * sinY * sinR) * scale,
    zz: TILT_COS * cosY * scale,
  }
}

// Frame the projected silhouette using the same camera as the particles.
function projectedBounds(vertices, scale, { xx, xy, xz, yx, yy, yz, zx, zy, zz }) {
  if (!vertices) {
    const radius = GLOBE_RADIUS * scale
    const silhouette = CAMERA_DISTANCE * radius / Math.sqrt(CAMERA_DISTANCE ** 2 - radius ** 2)
    return [-silhouette, -silhouette, silhouette, silhouette]
  }

  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const [x, y, z] of vertices) {
    const perspective = CAMERA_DISTANCE / (CAMERA_DISTANCE + x * zx + y * zy + z * zz)
    const px = (x * xx + y * xy + z * xz) * perspective
    const py = (x * yx + y * yy + z * yz) * perspective
    left = Math.min(left, px)
    top = Math.min(top, py)
    right = Math.max(right, px)
    bottom = Math.max(bottom, py)
  }
  return [left, top, right, bottom]
}

export default function ParticleBackground({ loaded = false, mobile = false }) {
  const canvasRef = useRef(null)
  const cueRef = useRef(null)
  const startIntro = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const cue = cueRef.current
    const cueLabel = cue.firstElementChild
    const hero = canvas.parentElement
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
      globe: { points: buildGlobe(count, GLOBE_RADIUS) },
      tetra: { points: buildTetra(count), bounds: SHAPE_VERTICES.tetra },
      cube: { points: buildCube(count, CUBE_HALF_EDGE), bounds: SHAPE_VERTICES.cube },
      ...buildFeaturedShapes(count),
    }
    const ring = buildGlobeRing(mobile ? 1550 : 3000)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const frame = new Float32Array(count * 4)
    const origin = new Float32Array(frame.length)
    let width = 1
    let height = 1
    let shapeSize = 0
    let shapeCenterY = 0
    let halfShapeWidth = 0
    let halfShapeHeight = 0
    let hoverPadding = 0
    let cueWidth = 0
    let cueVisible = false
    let mouseX = 0
    let mouseY = 0
    let mousePresent = false
    let camX = 0
    let camY = 0
    let angle = 0
    let featuredAngle = 0
    let ringAngle = 0
    let ringOpacity = 0
    let raf = 0
    let lastTime = 0
    let introPending = true
    let mode = 'stars'
    let transition = null

    function queue() {
      if (!raf) raf = requestAnimationFrame(draw)
    }

    function startTransition(next, intro = false) {
      const spiral = next === 'globe' || next === 'galaxy' || mode === 'galaxy'
      mode = next
      featuredAngle = 0
      origin.set(frame)
      transition = motion.matches ? null : {
        start: performance.now(),
        duration: intro ? 1740 : 1050,
        spiral,
      }
      updateCue()
      queue()
    }

    startIntro.current = () => {
      if (!introPending) return
      introPending = false
      startTransition('globe', true)
    }

    function cycle() {
      introPending = false
      startTransition(MODES[(MODES.indexOf(mode) + 1) % MODES.length])
    }

    function pointerPosition(event) {
      const bounds = canvas.getBoundingClientRect()
      return [
        (event.clientX - bounds.left) * width / bounds.width - width / 2,
        (event.clientY - bounds.top) * height / bounds.height - height / 2,
      ]
    }

    function nearShape(x, y) {
      if (transition || !shapes[mode]) return false
      const dy = y + height / 2 - shapeCenterY
      if (mode === 'globe') {
        const radius = shapeSize / 2
        return x * x + dy * dy <= (radius + hoverPadding) ** 2 || nearGlobeRing(x, dy, radius, hoverPadding)
      }
      const outsideX = Math.max(0, Math.abs(x) - halfShapeWidth)
      const outsideY = Math.max(0, Math.abs(dy) - halfShapeHeight)
      return outsideX * outsideX + outsideY * outsideY <= hoverPadding ** 2
    }

    function updateCue(moved = false) {
      const visible = mousePresent && nearShape(mouseX, mouseY)
      if (visible && (moved || !cueVisible)) {
        const x = width / 2 + mouseX
        const y = height / 2 + mouseY
        cue.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
        cue.toggleAttribute('data-left', x + cueWidth + 32 > width)
      }
      if (visible !== cueVisible) {
        cueVisible = visible
        cue.toggleAttribute('data-visible', visible)
      }
    }

    function pointAt(event) {
      const [x, y] = pointerPosition(event)
      mouseX = x
      mouseY = y
      mousePresent = event.pointerType === 'mouse'
      updateCue(true)
    }

    function resetPointer() {
      mouseX = 0
      mouseY = 0
      mousePresent = false
      updateCue()
    }

    function onClick(event) {
      if (event.target === canvas || nearShape(...pointerPosition(event))) cycle()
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

      const shape = shapes[mode]
      const globe = mode === 'globe'
      if (!motion.matches) {
        camX += (mouseX * 0.04 - camX) * 0.05 * delta
        camY += (mouseY * 0.02 - camY) * 0.05 * delta
        if (shape) {
          angle += 0.006 * delta
          featuredAngle += 0.006 * delta
        }
        if (globe || ringOpacity > 0.015) ringAngle += 0.0024 * delta
      }
      const scale = Math.min(width, height, 1000)
      const [yaw, roll] = shape?.pose?.(featuredAngle) ?? [angle, 0]
      const projection = projectionFor(yaw, roll, scale)
      const { xx, xy, xz, yx, yy, yz, zx, zy, zz } = projection
      const cx = width / 2
      const cy = height / 2
      let shapeX = cx, shapeY = shapeCenterY, zoom = 1
      if (shape) {
        const [left, top, right, bottom] = projectedBounds(shape.bounds, scale, projection)
        const projectedWidth = right - left
        const projectedHeight = bottom - top
        zoom = shapeSize / Math.max(projectedWidth, projectedHeight)
        halfShapeWidth = projectedWidth * zoom / 2
        halfShapeHeight = projectedHeight * zoom / 2
        shapeX -= (left + right) * zoom / 2
        shapeY -= (top + bottom) * zoom / 2
      }
      const progress = transition ? Math.min(1, (now - transition.start) / transition.duration) : 1

      for (let i = 0; i < count; i++) {
        const p = particles[i]
        let x, y, radius, alpha
        if (shape) {
          const { x: gx, y: gy, z: gz, size = 1, opacity = 0.9 } = shape.points[i]
          const viewDepth = gx * zx + gy * zy + gz * zz
          const depthScale = CAMERA_DISTANCE / (CAMERA_DISTANCE + viewDepth)
          x = shapeX + (gx * xx + gy * xy + gz * xz) * depthScale * zoom
          y = shapeY + (gx * yx + gy * yy + gz * yz) * depthScale * zoom
          radius = Math.max(0.1, p.radius * depthScale * 0.5 * size)
          if (globe) {
            const edge = Math.min(1, Math.hypot(x - cx, y - shapeCenterY) / (shapeSize / 2))
            const lit = 0.65 - 0.35 * (x - cx + y - shapeCenterY) / shapeSize
            alpha = Math.min(1, 0.42 - viewDepth / scale * 0.73 + edge ** 10 * lit)
          } else alpha = opacity
        } else {
          if (!motion.matches) p.z -= 0.15 * delta
          if (p.z < 18) p.z = 900
          const depthScale = CAMERA_DISTANCE / p.z
          x = cx + (p.x * width - camX * (800 / p.z)) * depthScale
          y = cy + (p.y * height - camY * (800 / p.z)) * depthScale
          radius = Math.max(0.1, p.radius * depthScale)
          alpha = Math.min(1, (900 - p.z) / 400) * 0.9
        }

        const offset = i * 4
        if (transition) {
          const travel = Math.max(0, Math.min(1, (progress - p.delay) / (1 - p.delay)))
          const blend = easeInOut(travel)
          const dx = origin[offset] - x
          const dy = origin[offset + 1] - y
          const swirl = transition.spiral ? travel * (1 - travel) * p.turn * 0.62 : 0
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

      const ringTarget = globe ? easeInOut(Math.max(0, (progress - 0.48) / 0.52)) : 0
      ringOpacity = motion.matches ? ringTarget : ringOpacity + (ringTarget - ringOpacity) * Math.min(1, delta * 0.23)
      drawGlobeRing(ctx, ring, cx, shapeCenterY, shapeSize / 2, ringAngle, ringOpacity)

      if (progress === 1) {
        transition = null
        updateCue()
      }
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
      const compact = mobile ? 0 : Math.max(0, Math.min(1, (900 - height) / 220))
      shapeSize = Math.min(width * (mobile ? 0.52 : 0.54), height * (0.52 - compact * 0.035))
      shapeCenterY = height * (mobile ? 0.39 : 0.435 - compact * 0.031)
      hoverPadding = Math.min(64, shapeSize * 0.14)
      cueWidth = cueLabel.offsetWidth
      resetPointer()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3_200_000 / (width * height)))
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
      queue()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    hero.addEventListener('click', onClick)
    canvas.addEventListener('keydown', onKey)
    hero.addEventListener('pointermove', pointAt)
    hero.addEventListener('pointerleave', resetPointer)
    window.addEventListener('blur', resetPointer)
    motion.addEventListener('change', queue)
    return () => {
      startIntro.current = null
      cancelAnimationFrame(raf)
      observer.disconnect()
      resetPointer()
      hero.removeEventListener('click', onClick)
      canvas.removeEventListener('keydown', onKey)
      hero.removeEventListener('pointermove', pointAt)
      hero.removeEventListener('pointerleave', resetPointer)
      window.removeEventListener('blur', resetPointer)
      motion.removeEventListener('change', queue)
    }
  }, [mobile])

  useEffect(() => {
    if (!loaded) return
    const timer = window.setTimeout(() => startIntro.current?.(), 240)
    return () => window.clearTimeout(timer)
  }, [loaded, mobile])

  return (
    <>
      <canvas ref={canvasRef} role="button" tabIndex={0}
        aria-label="切换粒子形态" style={{ position: 'absolute', inset: 0, zIndex: 0, width: '100%', height: '100%' }} />
      <span ref={cueRef} className="hero-particle-cue" aria-hidden="true">
        <span className="hero-particle-cue-label">点我试试</span>
      </span>
    </>
  )
}
