import { useEffect, useLayoutEffect, useRef } from 'react'
import createCurvedWorksRenderer from './createCurvedWorksRenderer'

const INTRO_MS = 820
const INTRO_POSITION = -0.84
const WHEEL_IDLE_MS = 145
const PREVIEW_FADE_MS = 285

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function wrap(value, size) {
  return ((value % size) + size) % size
}

function easeOut(progress) {
  return 1 - (1 - progress) ** 3
}

export default function useWorksOrbit({
  works, mobile, enabled, warmUp, deckRef, canvasRef,
  onIndexChange, onMotionChange, onIntroEnd, onRendererReady,
}) {
  const count = works.length
  const cardRefs = useRef([])
  const renderer = useRef(null)
  const callbacks = useRef({ onIndexChange, onMotionChange, onIntroEnd })
  const model = useRef({
    position: 0, width: 0, height: 0, active: 0, frame: 0,
    perspective: 0, cardWidth: 0, mobile,
    moving: false, entered: false, reduced: false,
    tween: null, drag: null, wheel: null,
    previewIndex: null, previewFade: null,
    previewLevels: new Float32Array(count),
    poses: works.map(() => ({})),
  })

  useLayoutEffect(() => {
    callbacks.current = { onIndexChange, onMotionChange, onIntroEnd }
  }, [onIndexChange, onMotionChange, onIntroEnd])

  const state = model.current

  function measure() {
    const deck = deckRef.current
    const first = cardRefs.current[0]
    if (!deck || !first) return
    const width = deck.clientWidth
    const height = deck.clientHeight
    const perspective = parseFloat(getComputedStyle(deck).perspective)
    const cardWidth = first.offsetWidth
    if (!width || !height || !perspective || !cardWidth) return
    Object.assign(state, { width, height, perspective, cardWidth })
    renderer.current?.resize({ width, height, perspective, cardWidth })
  }

  function setMoving(moving) {
    if (state.moving === moving) return
    state.moving = moving
    callbacks.current.onMotionChange?.(moving)
  }

  function paint(now = performance.now()) {
    const { position, width, height, tween, poses, mobile, previewFade, previewIndex, previewLevels } = state
    const fade = previewFade && (state.reduced ? 1 : clamp((now - previewFade.start) / PREVIEW_FADE_MS, 0, 1))
    const previewProgress = previewFade ? easeOut(fade) : 1
    const angleStep = 2 * Math.PI / count
    const active = tween?.intro ? 0 : wrap(Math.round(position), count)
    if (active !== state.active) {
      state.active = active
      callbacks.current.onIndexChange?.(active)
    }

    cardRefs.current.forEach((card, index) => {
      if (!card) return
      const offset = wrap(index - position + count / 2, count) - count / 2
      const distance = Math.abs(offset)
      const angle = offset * angleStep
      // Blend the higher left and slightly lower right poses through the center.
      const side = clamp((offset + 1) / 2, 0, 1)
      const right = side * side * (3 - 2 * side)
      const lateralRadius = width * (mobile ? 0.79 : 0.995 + right * 0.04)
      const depthRadius = width * (mobile ? 1.09 : 1.63 - right * 0.14)
      const elevation = height * (mobile ? 0.105 : 0.19 + right * 0.03)
      const x = Math.sin(angle) * lateralRadius
      const y = Math.sin(angle) * elevation
      const z = (Math.cos(angle) - 1) * depthRadius
      const yaw = angle * 180 / Math.PI * (mobile ? 1 : 1 - right * (7 / 45))
      const introOpacity = tween?.intro
        ? index === 0 ? 0.6 + tween.progress * 0.4 : clamp((tween.progress - 0.42) / 0.46, 0, 1)
        : 1
      const edgeOpacity = 1 - clamp((distance - 1.25) / 0.88, 0, 1)
      const opacity = introOpacity * edgeOpacity * (1 - Math.min(distance, 1) * 0.09)
      const visible = opacity > 0.01
      const shade = Math.min(distance * 0.11, 0.21)
      const targetPreview = previewIndex === index ? 1 : 0
      const preview = previewFade ? previewFade.from[index] + (targetPreview - previewFade.from[index]) * previewProgress : targetPreview
      previewLevels[index] = preview
      Object.assign(poses[index], { x, y, z, yaw, opacity, shade, preview, visible })
      card.style.visibility = visible ? 'visible' : 'hidden'
      if (!visible) return
      card.style.transform = 'translate3d(calc(-50% + ' + x.toFixed(2) + 'px), calc(-50% + ' + y.toFixed(2) + 'px), ' + z.toFixed(2) + 'px) rotateY(' + yaw.toFixed(2) + 'deg)'
      card.style.opacity = opacity.toFixed(3)
      card.style.zIndex = String(100 - Math.round(distance * 20))
      card.style.setProperty('--work-shade', shade.toFixed(3))
    })
    renderer.current?.draw(poses)
    if (previewFade) {
      if (fade < 1) schedule()
      else state.previewFade = null
    }
  }

  function previewPanel(index) {
    if (state.previewIndex === index) return
    state.previewIndex = index
    state.previewFade = { from: state.previewLevels.slice(), start: performance.now() }
    if (state.entered) schedule()
  }

  function schedule() {
    if (!state.frame) state.frame = requestAnimationFrame(tick)
  }

  function complete(tween) {
    state.position = tween.target
    state.tween = null
    paint()
    setMoving(false)
    if (tween.intro) callbacks.current.onIntroEnd?.()
  }

  function settle(target, intro = false) {
    state.wheel = null
    const distance = Math.abs(target - state.position)
    const duration = intro ? INTRO_MS : clamp(345 + distance * 270, 360, 770)
    const tween = { from: state.position, target, start: performance.now(), duration, intro, progress: 0 }
    if (state.reduced || distance < 0.001) {
      complete(tween)
      return
    }
    state.tween = tween
    setMoving(true)
    schedule()
  }

  function tick(now) {
    state.frame = 0
    const wheel = state.wheel
    if (wheel) {
      const dt = clamp(now - wheel.frameTime, 0, 48)
      if (!state.reduced) state.position += (wheel.target - state.position) * (1 - Math.exp(-dt / 83))
      wheel.frameTime = now
      if (now - wheel.eventTime >= WHEEL_IDLE_MS) settle(Math.round(wheel.target))
    }

    const tween = state.tween
    if (tween) {
      const progress = clamp((now - tween.start) / tween.duration, 0, 1)
      if (progress >= 1) {
        complete(tween)
        return
      }
      tween.progress = progress
      state.position = tween.from + (tween.target - tween.from) * easeOut(progress)
    }

    paint(now)
    if (state.wheel || state.tween) schedule()
  }

  useEffect(() => {
    const deck = deckRef.current
    if (!deck) return
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncPreference = () => { state.reduced = motionPreference.matches }
    const observer = new ResizeObserver(() => {
      measure()
      if (state.entered) schedule()
    })
    measure()
    syncPreference()
    observer.observe(deck)
    motionPreference.addEventListener('change', syncPreference)
    return () => {
      observer.disconnect()
      motionPreference.removeEventListener('change', syncPreference)
      cancelAnimationFrame(state.frame)
      state.frame = 0
    }
  }, [deckRef])

  useLayoutEffect(() => {
    state.mobile = mobile
    measure()
    if (state.entered) schedule()
  }, [mobile])

  useEffect(() => {
    if (!warmUp || !canvasRef.current) return
    let instance
    try {
      instance = createCurvedWorksRenderer(canvasRef.current, works, onRendererReady)
      renderer.current = instance
      measure()
      if (state.entered) schedule()
    } catch {
      renderer.current = null
      onRendererReady(false)
    }
    return () => {
      instance?.dispose()
      renderer.current = null
    }
  }, [canvasRef, onRendererReady, warmUp, works])

  function enter() {
    if (state.entered) return
    state.entered = true
    measure()
    state.position = INTRO_POSITION
    settle(0, true)
    paint()
  }

  function step(direction) {
    if (!enabled || !direction || state.tween?.intro) return
    const base = state.tween?.target ?? state.wheel?.target ?? state.position
    const nearest = Math.round(state.position)
    const target = clamp(Math.round(base) + Math.sign(direction), nearest - 2, nearest + 2)
    state.drag = null
    settle(target)
  }

  function beginDrag(clientX) {
    if (!enabled || state.tween?.intro) return
    state.drag = { startX: clientX, lastX: clientX, lastTime: performance.now(), velocity: 0, started: false }
  }

  function drag(clientX) {
    const gesture = state.drag
    if (!enabled || !gesture) return false
    if (!gesture.started) {
      gesture.started = true
      gesture.origin = state.position
      state.tween = null
      state.wheel = null
      setMoving(true)
    }
    const now = performance.now()
    const pixelsPerCard = clamp(state.width * 0.47, 150, 540)
    const elapsed = Math.max(8, now - gesture.lastTime)
    if (gesture.lastX !== clientX) {
      gesture.velocity = (gesture.lastX - clientX) / pixelsPerCard / elapsed
      gesture.lastX = clientX
      gesture.lastTime = now
    }
    state.position = gesture.origin + (gesture.startX - clientX) / pixelsPerCard
    schedule()
    return true
  }

  function endDrag() {
    const gesture = state.drag
    state.drag = null
    if (!gesture?.started) return false
    const recent = performance.now() - gesture.lastTime < 100
    const momentum = recent ? clamp(gesture.velocity * 145, -0.44, 0.44) : 0
    settle(Math.round(state.position + momentum))
    return true
  }

  function cancelDrag() {
    const started = state.drag?.started
    state.drag = null
    if (started) settle(Math.round(state.position))
  }

  function wheel(event) {
    if (!enabled || event.ctrlKey || state.drag?.started) return false
    const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    const pixelDelta = raw * (event.deltaMode === 1 ? 48 : event.deltaMode === 2 ? state.width : 1)
    if (!pixelDelta) return false
    event.preventDefault()
    if (state.tween?.intro) return true

    const now = performance.now()
    const delta = clamp(pixelDelta / 152, -1.15, 1.15)
    const queued = state.wheel?.target ?? state.tween?.target ?? state.position
    const base = Math.sign(queued - state.position) === -Math.sign(delta) ? state.position : queued
    state.tween = null
    state.wheel = {
      target: clamp(base + delta, state.position - 1.5, state.position + 1.5),
      eventTime: now,
      frameTime: state.wheel?.frameTime ?? now,
    }
    setMoving(true)
    schedule()
    return true
  }

  return { cardRefs, enter, step, beginDrag, drag, endDrag, cancelDrag, wheel, previewPanel }
}
