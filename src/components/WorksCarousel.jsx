import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Text3D, Center } from '@react-three/drei'
import { gsap } from 'gsap'
import WorkDetail from './WorkDetail'
import Beams from './Beams'
import LocalChromeMaterial from './LocalChromeMaterial'

import { works } from './workData'
import useWorksOrbit from './useWorksOrbit'
import './WorksCarousel.css'

const N = works.length

class WebGLScene extends Component {
  state = { unavailable: false }

  static getDerivedStateFromError() { return { unavailable: true } }

  render() { return this.state.unavailable ? this.props.fallback ?? null : this.props.children }
}

function LHXCenter({ mobile }) {
  const width = useThree(state => state.viewport.width)
  const groupRef = useRef()
  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.4
  })
  return (
    <group ref={groupRef} scale={mobile ? Math.min(1, width / 2.4) : 1}>
      <Center>
        <Text3D font="/helvetiker_bold.typeface.json" size={0.82} height={0.22}
          bevelEnabled bevelThickness={0.01} bevelSize={0.008} bevelSegments={3}>
          LHX
          <LocalChromeMaterial />
        </Text3D>
      </Center>
    </group>
  )
}

function WorkPanel({ work, setCard, active, onOpen, mobile, preview, onPreview, ready, nearby, setHovered, setFocused }) {
  const previewWidth = work.mockupWidth ?? (work.id === 3 ? '88%' : [5, 6].includes(work.id) ? '38%' : '55%')
  const showPreview = active && preview
  const openDetails = () => { if (active && ready) onOpen(work) }
  return (
    <div ref={setCard} className={mobile ? 'work-card work-card--mobile' : 'work-card work-card--desktop'}
      data-active={active} data-preview={showPreview}
      style={{ '--work-preview-width': previewWidth, '--work-card-bg': work.bg }}>
      <div className="work-card-aura" aria-hidden="true" />
      <div className="work-card-face"
        onMouseEnter={mobile ? undefined : () => setHovered(work.id)}
        onMouseLeave={mobile ? undefined : () => setHovered(id => id === work.id ? null : id)}
        onFocus={mobile ? undefined : event => {
          if (event.currentTarget.matches(':focus-visible')) setFocused(work.id)
        }}
        onBlur={mobile ? undefined : () => setFocused(id => id === work.id ? null : id)}
        role={!mobile && active ? 'button' : undefined}
        tabIndex={!mobile && active && ready ? 0 : undefined}
        aria-label={!mobile && active ? work.title + ' · 查看详情' : undefined}
        onClick={mobile ? undefined : openDetails}
        onKeyDown={event => {
          if (mobile || !active || !ready || (event.key !== 'Enter' && event.key !== ' ')) return
          event.preventDefault()
          openDetails()
        }}>
        {work.img ? <img src={work.img} alt={work.title} decoding="async" draggable={false} />
          : <div className="work-card-placeholder">{String(work.id).padStart(2, '0')}</div>}
        <div className="work-card-light" aria-hidden="true" />
        <div className="work-card-shade" aria-hidden="true" />
        <div className="work-card-preview-shade" aria-hidden="true" />
        {mobile && active && ready && work.mockup && (
          <button className="work-card-preview" type="button" onClick={onPreview}
            aria-pressed={showPreview} aria-label={work.title + ' · 效果图预览'}>
            <span aria-hidden="true">{showPreview ? '收起预览' : '点按预览'}</span>
          </button>
        )}
      </div>
      {work.mockup && nearby && (
        <img className="work-card-mockup" src={work.mockup} alt="" aria-hidden="true" decoding="async" draggable={false} />
      )}
    </div>
  )
}

export default function WorksCarousel({ onPhaseChange, mobile }) {
  const [activeIdx, setActiveIdx] = useState(0)
  const [selected, setSelected] = useState(null)
  const [phase, setPhase] = useState(0)
  const [preview, setPreview] = useState(false)
  const [hovered, setHovered] = useState(null)
  const [focused, setFocused] = useState(null)
  const [moving, setMoving] = useState(false)
  const [logoRetreat, setLogoRetreat] = useState(false)
  const [curved, setCurved] = useState(false)
  const sceneRef = useRef(null)
  const deckRef = useRef(null)
  const canvasRef = useRef(null)
  const lhxCanvasRef = useRef()
  const pointerStart = useRef(null)
  const ignoreClickUntil = useRef(0)
  const work = works[activeIdx]
  const showPreview = phase === 2 && !moving && !selected && (mobile ? preview : hovered === work.id || focused === work.id)

  const onIndexChange = useCallback(index => {
    setActiveIdx(index)
    setPreview(false)
  }, [])
  const onIntroEnd = useCallback(() => setLogoRetreat(false), [])
  const { cardRefs, enter, step, beginDrag, drag, endDrag, cancelDrag, wheel, previewPanel } = useWorksOrbit({
    works, mobile, enabled: phase >= 2, warmUp: phase >= 1, deckRef, canvasRef,
    onIndexChange, onMotionChange: setMoving, onIntroEnd, onRendererReady: setCurved,
  })

  const advancePhase = useCallback((next) => {
    if (next === 2) setLogoRetreat(true)
    setPhase(next)
    onPhaseChange?.(next)
  }, [onPhaseChange])

  useLayoutEffect(() => {
    if (phase === 2) enter()
  }, [phase, enter])

  useLayoutEffect(() => {
    previewPanel(showPreview ? activeIdx : null)
  }, [activeIdx, previewPanel, showPreview])

  const move = (direction) => {
    if (logoRetreat || selected) return
    setPreview(false)
    step(direction)
  }

  const startGesture = (event) => {
    if (!event.isPrimary || event.button !== 0 || selected || logoRetreat) return
    if (phase !== 2 && !(phase === 1 && mobile)) return
    if (event.target.closest('button, a') && !event.target.closest('.work-card-preview')) return
    pointerStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY, intent: null }
  }

  const moveGesture = (event) => {
    const start = pointerStart.current
    if (phase !== 2 || start?.id !== event.pointerId || start.intent === 'vertical') return
    if (!start.intent) {
      const dx = Math.abs(event.clientX - start.x)
      const dy = Math.abs(event.clientY - start.y)
      if (Math.max(dx, dy) < 8) return
      if (dx <= dy * 1.12) {
        start.intent = 'vertical'
        return
      }
      start.intent = 'drag'
      setPreview(false)
      beginDrag(start.x)
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    drag(event.clientX)
  }

  const endGesture = (event) => {
    const start = pointerStart.current
    if (start?.id !== event.pointerId) return
    pointerStart.current = null
    if (start.intent === 'drag') {
      drag(event.clientX)
      endDrag()
      ignoreClickUntil.current = performance.now() + 350
    } else if (phase === 1 && (event.clientY - start.y < -36 || Math.abs(event.clientX - start.x) > 44)) {
      advancePhase(2)
    }
  }

  const cancelGesture = (event) => {
    if (pointerStart.current?.id !== event.pointerId) return
    if (pointerStart.current.intent === 'drag') cancelDrag()
    pointerStart.current = null
  }
  const rippleRef = useRef()
  const ripple2Ref = useRef()
  const ripple3Ref = useRef()

  useEffect(() => {
    if (phase !== 0) return
    const canvas = lhxCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let raf
    let startTime = 0
    let finished = false

    const resize = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight }
    resize()
    window.addEventListener('resize', resize)

    const drawPathProgress = (points, progress) => {
      if (!points.length || progress <= 0) return
      const closed = [...points, points[0]]
      const segments = []
      let total = 0
      for (let i = 0; i < closed.length - 1; i++) {
        const a = closed[i]
        const b = closed[i + 1]
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        segments.push({ a, b, length })
        total += length
      }
      let remaining = total * Math.min(progress, 1)
      ctx.beginPath()
      ctx.moveTo(closed[0][0], closed[0][1])
      for (const segment of segments) {
        if (remaining <= 0) break
        const drawLength = Math.min(remaining, segment.length)
        const ratio = segment.length === 0 ? 0 : drawLength / segment.length
        ctx.lineTo(
          segment.a[0] + (segment.b[0] - segment.a[0]) * ratio,
          segment.a[1] + (segment.b[1] - segment.a[1]) * ratio,
        )
        remaining -= drawLength
      }
      ctx.stroke()
    }

    const tracePath = (points) => {
      ctx.beginPath()
      points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y))
      ctx.closePath()
    }

    const drawFullPath = (points) => {
      tracePath(points)
      ctx.stroke()
    }

    const fillFullPath = (points) => {
      tracePath(points)
      ctx.fill()
    }

    const draw = (now = 0) => {
      if (!startTime) startTime = now
      const elapsed = (now - startTime) / 1000
      const W = canvas.width
      const H = canvas.height
      const cx = W / 2
      const cy = H / 2
      const drawDuration = mobile ? 2.8 : 4.6
      const progress = Math.min(elapsed / drawDuration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const pulse = Math.sin(elapsed * 2.4) * 0.08
      const scale = Math.min(W / 920, H / 520, 0.92)
      const originX = cx - 292 * scale
      const originY = cy - 90 * scale
      const letterPaths = [
        [[0, 0], [44, 0], [44, 138], [126, 138], [126, 180], [0, 180]],
        [[170, 0], [214, 0], [214, 70], [298, 70], [298, 0], [342, 0], [342, 180], [298, 180], [298, 110], [214, 110], [214, 180], [170, 180]],
        [[388, 0], [438, 0], [486, 70], [534, 0], [584, 0], [516, 90], [584, 180], [534, 180], [486, 110], [438, 180], [388, 180], [456, 90]],
      ]

      ctx.clearRect(0, 0, W, H)
      ctx.save()
      ctx.translate(originX, originY)
      ctx.scale(scale, scale)
      ctx.lineWidth = 3.2
      ctx.lineJoin = 'miter'
      ctx.lineCap = 'square'
      ctx.strokeStyle = `rgba(255,255,255,${0.28 + eased * 0.58 + pulse})`
      ctx.shadowColor = `rgba(255,255,255,${0.12 + eased * 0.18})`
      ctx.shadowBlur = 18
      letterPaths.forEach((points, index) => {
        const localProgress = Math.max(0, Math.min((eased * 1.2) - index * 0.12, 1))
        drawPathProgress(points, localProgress)
      })
      if (progress > 0.82) {
        ctx.globalAlpha = ((progress - 0.82) / 0.18) * 0.16
        letterPaths.forEach(drawFullPath)
      }
      if (progress > 0.94) {
        ctx.globalAlpha = Math.min((progress - 0.94) / 0.06, 1)
        ctx.shadowColor = 'rgba(255,255,255,0.36)'
        ctx.shadowBlur = 24
        const metalFill = ctx.createLinearGradient(originX, originY, originX + 584 * scale, originY + 180 * scale)
        metalFill.addColorStop(0, '#f7f8f8')
        metalFill.addColorStop(0.18, '#8c9196')
        metalFill.addColorStop(0.34, '#f1f3f4')
        metalFill.addColorStop(0.5, '#32363b')
        metalFill.addColorStop(0.68, '#dfe3e6')
        metalFill.addColorStop(0.86, '#777d83')
        metalFill.addColorStop(1, '#f7f8f8')
        ctx.fillStyle = metalFill
        letterPaths.forEach(fillFullPath)
      }
      ctx.restore()

      const guideAlpha = Math.min(eased, 1) * 0.08
      ctx.strokeStyle = `rgba(255,255,255,${guideAlpha})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(cx - 390 * scale, cy)
      ctx.lineTo(cx + 390 * scale, cy)
      ctx.moveTo(cx, cy - 250 * scale)
      ctx.lineTo(cx, cy + 250 * scale)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx, cy, 250 * scale, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * eased)
      ctx.strokeStyle = `rgba(255,255,255,${0.05 + eased * 0.1})`
      ctx.stroke()

      raf = requestAnimationFrame(draw)
      if (!finished && elapsed > (mobile ? 3.55 : 6.1)) {
        finished = true
        cancelAnimationFrame(raf)
        gsap.to(canvas, {
          opacity: 0, duration: 0.8, ease: 'power2.in',
          onStart: () => {
            if (rippleRef.current) {
              gsap.fromTo(rippleRef.current, { scale: 0, opacity: 1 }, { scale: 10, opacity: 0, duration: 2, ease: 'power2.out' })
              gsap.fromTo(ripple2Ref.current, { scale: 0, opacity: 0.7 }, { scale: 8, opacity: 0, duration: 2.4, delay: 0.2, ease: 'power2.out' })
              gsap.fromTo(ripple3Ref.current, { scale: 0, opacity: 0.4 }, { scale: 6, opacity: 0, duration: 2.8, delay: 0.45, ease: 'power2.out' })
            }
          },
          onComplete: () => advancePhase(1)
        })
      }
    }

    draw()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      gsap.killTweensOf(canvas)
    }
  }, [phase, mobile])

  useEffect(() => {
    const scene = sceneRef.current
    if (mobile || !scene || phase === 0) return
    const onWheel = (event) => {
      if (selected || event.ctrlKey) return
      if (phase === 1) {
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
        if (delta > 0) {
          event.preventDefault()
          advancePhase(2)
        }
      } else if (logoRetreat) event.preventDefault()
      else wheel(event)
    }
    scene.addEventListener('wheel', onWheel, { passive: false })
    return () => scene.removeEventListener('wheel', onWheel)
  }, [advancePhase, logoRetreat, mobile, phase, selected, wheel])

  return (
    <div ref={sceneRef} className="works-scene" data-phase={phase} data-moving={moving}
      onPointerDown={startGesture}
      onPointerMove={moveGesture}
      onPointerUp={endGesture}
      onPointerCancel={cancelGesture}
      onLostPointerCapture={cancelGesture}
      onClickCapture={event => {
        if (event.target.closest('.work-card') && event.detail > 0 && performance.now() < ignoreClickUntil.current) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div style={{
        position: 'absolute', inset: '-12%', zIndex: 1, pointerEvents: 'none', opacity: 0.5,
        transform: 'perspective(900px) rotateX(4deg) scale(1.06)',
        backgroundImage: 'linear-gradient(rgba(120,150,170,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(120,150,170,0.15) 1px, transparent 1px), linear-gradient(rgba(120,150,170,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(120,150,170,0.05) 1px, transparent 1px)',
        backgroundSize: '88px 88px, 88px 88px, 22px 22px, 22px 22px',
        maskImage: 'radial-gradient(ellipse 75% 72% at 50% 45%, black 18%, transparent 92%)',
      }} />
      <div style={{
        position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none',
        background: 'radial-gradient(ellipse 44% 58% at 49% 47%, rgba(255,255,255,0.11), transparent 70%), radial-gradient(ellipse 32% 54% at 15% 48%, rgba(10,90,124,0.16), transparent 76%), radial-gradient(ellipse 34% 52% at 86% 48%, rgba(94,20,104,0.16), transparent 76%), linear-gradient(180deg, rgba(0,0,0,0.02), rgba(0,0,0,0.82) 100%)',
      }} />
      <div className="works-beams-backdrop" data-mode={phase >= 2 ? 'carousel' : 'intro'} aria-hidden="true">
        <WebGLScene fallback={<div className="works-beams-fallback" />}>
          <Beams
            beamWidth={1.85}
            beamHeight={18}
            beamNumber={mobile ? 7 : 10}
            lightColor="#f2f2f2"
            speed={1.2}
            noiseIntensity={1.1}
            scale={0.18}
            rotation={-22}
            parked={phase >= 2}
          />
        </WebGLScene>
      </div>
      <canvas ref={lhxCanvasRef} style={{
        position: 'absolute', inset: 0, zIndex: 10,
        width: '100%', height: '100%',
        display: phase === 0 ? 'block' : 'none',
        pointerEvents: 'none',
      }} />

      {[rippleRef, ripple2Ref, ripple3Ref].map((ref, i) => (
        <div key={i} ref={ref} style={{
          position: 'absolute', zIndex: 11, pointerEvents: 'none',
          left: '50%', top: '50%',
          width: 120, height: 120,
          marginLeft: -60, marginTop: -60,
          borderRadius: '50%',
          border: `${1.5 - i * 0.4}px solid rgba(255,255,255,${0.6 - i * 0.15})`,
          opacity: 0, transform: 'scale(0)',
        }} />
      ))}

      <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse 85% 85% at 50% 50%, transparent 30%, rgba(0,0,0,0.88) 100%)' }} />

      {(phase === 1 || logoRetreat) && (
        <div className="works-logo-stage" data-retreating={logoRetreat} aria-hidden="true">
          <WebGLScene fallback={<span className="works-logo-fallback">LHX</span>}>
          <Canvas camera={{ position: [0, 0, 5], fov: 45 }} dpr={mobile ? [1, 1.15] : [1, 1.5]}>
            <ambientLight intensity={0.75} />
            <directionalLight position={[0, 3, 6]} intensity={1.6} />
            <directionalLight position={[-4, 2, 4]} intensity={0.8} color="#ffffff" />
            <pointLight position={[0, 1.2, 3.5]} intensity={1.1} distance={8} />
            <LHXCenter mobile={mobile} />
          </Canvas>
          </WebGLScene>
        </div>
      )}

      {!mobile && phase === 1 && (
        <div style={{
          position: 'absolute', bottom: '4rem', left: '50%', transform: 'translateX(-50%)',
          zIndex: 5, pointerEvents: 'none', textAlign: 'center',
          animation: 'fadeUpDown 1.5s ease-in-out infinite',
        }}>
          <p className="meta" style={{ color: 'rgba(255,255,255,0.4)' }}>SCROLL TO EXPLORE</p>
          <div style={{ width: 1, height: 32, background: 'rgba(255,255,255,0.2)', margin: '0.5rem auto 0' }} />
        </div>
      )}

      {mobile && phase < 2 && (
        <div className="works-intro-actions">
          <button type="button" onClick={() => advancePhase(phase + 1)}>
            {phase === 0 ? '跳过片头' : '上滑或点按浏览 →'}
          </button>
        </div>
      )}

      <div ref={deckRef} className="works-deck" data-curved={curved} aria-hidden={phase < 2}>
        <canvas ref={canvasRef} className="works-curve-canvas" aria-hidden="true" />
        <div className="works-orbit-track">
          {works.map((item, index) => (
            <WorkPanel key={item.id} work={item}
              setCard={element => { cardRefs.current[index] = element }}
              active={index === activeIdx} nearby={Math.min(Math.abs(index - activeIdx), N - Math.abs(index - activeIdx)) <= 1}
              onOpen={setSelected} mobile={mobile} preview={showPreview} ready={phase >= 2 && !moving}
              setHovered={setHovered} setFocused={setFocused}
              onPreview={() => setPreview(value => !value)} />
          ))}
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '35%', background: 'linear-gradient(to top, rgba(255,255,255,0.03) 0%, transparent 100%)', pointerEvents: 'none', zIndex: 2 }} />
      <div style={{
        position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none',
        background: 'radial-gradient(ellipse 74% 78% at 50% 45%, transparent 42%, rgba(0,0,0,0.34) 78%, rgba(0,0,0,0.78) 100%)',
      }} />

      {phase >= 2 && (
        <div key={work.id} className="works-caption works-orbit-caption" aria-live={mobile ? 'polite' : undefined} style={{ position: 'absolute', bottom: '3rem', left: '8vw', pointerEvents: 'none', zIndex: 3 }}>
          <p className="meta" style={{ marginBottom: '0.5rem' }}>{work.cat} {work.year}</p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(1.5rem,3vw,3rem)', fontWeight: 900 }}>{work.title}</h2>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.8rem', flexWrap: 'wrap' }}>
            {work.tags.map(t => (
              <span key={t} style={{ fontSize: '0.55rem', letterSpacing: '0.12em', textTransform: 'uppercase', padding: '0.25rem 0.6rem', border: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.5)' }}>{t}</span>
            ))}
          </div>
        </div>
      )}

      {!mobile && phase >= 2 && (
        <div style={{ position: 'absolute', bottom: '3.2rem', right: '8vw', display: 'flex', gap: '0.65rem', alignItems: 'center', zIndex: 3 }}>
          {works.map((_, i) => (
            <div key={i} style={{ width: 6, height: 6, borderRadius: 3, background: '#fff', opacity: i === activeIdx ? 1 : 0.3, transform: i === activeIdx ? 'scaleX(2.5)' : 'scaleX(1)', transition: 'transform .3s, opacity .3s' }} />
          ))}
        </div>
      )}

      {mobile && phase >= 2 && (
        <div className="works-touch-controls">
          <button type="button" onClick={() => move(-1)} aria-label="上一件作品">←</button>
          <button type="button" className="works-open-detail" disabled={moving} onClick={() => setSelected(work)}>查看详情 ↗</button>
          <span aria-label="作品进度">{activeIdx + 1} / {N}</span>
          <button type="button" onClick={() => move(1)} aria-label="下一件作品">→</button>
        </div>
      )}

      {selected && <WorkDetail key={selected.id} work={selected} mobile={mobile} onSelect={setSelected} onClose={() => setSelected(null)} />}
    </div>
  )
}










