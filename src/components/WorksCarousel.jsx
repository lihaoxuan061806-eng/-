import { Component, useRef, useState, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Text3D, Center } from '@react-three/drei'
import { gsap } from 'gsap'
import WorkDetail from './WorkDetail'
import Beams from './Beams'
import LocalChromeMaterial from './LocalChromeMaterial'

import { works } from './workData'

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

function getCardStyle(i, activeIdx) {
  const diff = ((i - activeIdx + N) % N)
  const d = diff > N / 2 ? diff - N : diff
  const configs = {
    '-2': { x: -1050, z: -360, ry: 62,  rx: 3,  scale: 0.45, opacity: 0.1, shade: 0.5 },
    '-1': { x: -690,  z: -220, ry: 48,  rx: 2,  scale: 0.59, opacity: 0.68, shade: 0.26 },
    '0':  { x: 0,     z: 0,    ry: 0,   rx: 0,  scale: 1,    opacity: 1,    shade: 0 },
    '1':  { x: 690,   z: -220, ry: -48, rx: 2,  scale: 0.59, opacity: 0.68, shade: 0.26 },
    '2':  { x: 1050,  z: -360, ry: -62, rx: 3,  scale: 0.45, opacity: 0.1, shade: 0.5 },
  }
  return { ...configs[Math.max(-2, Math.min(2, d)).toString()] || configs['-2'], distance: d }
}

function WorkPanel({ w, i, activeIdx, onOpen, mobile, preview, onPreview, ready }) {
  const mockupRef = useRef()
  const panelRef = useRef()
  const isActive = i === activeIdx
  const showPreview = mobile && isActive && preview
  const { x, z, ry, rx, scale, opacity, shade, distance } = getCardStyle(i, activeIdx)
  const mockupWidth = w.id === 3 ? '88%' : [5, 6].includes(w.id) ? '38%' : '55%'
  const activePanelShadow = '0 34px 130px rgba(0,0,0,0.88), 0 0 130px rgba(255,255,255,0.18), 0 0 48px rgba(255,255,255,0.16), inset 0 1.5px 0 rgba(255,255,255,0.62), inset 0 -1px 0 rgba(255,255,255,0.16)'
  const hoverPanelShadow = '0 44px 190px rgba(0,0,0,0.96), 0 24px 100px rgba(0,0,0,0.88), 0 0 150px rgba(255,255,255,0.26), 0 0 0 1px rgba(255,255,255,0.26), inset 0 2px 0 rgba(255,255,255,0.74), inset 0 -18px 50px rgba(0,0,0,0.72)'
  const inactivePanelShadow = '0 18px 54px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.34)'
  const scaledX = x * Math.min(1, Math.max(0.58, (typeof window === 'undefined' ? 1280 : window.innerWidth) / 1280))
  const xTransform = mobile ? `${-50 + x / 690 * 74}%`
    : scaledX < 0 ? `calc(-50% - ${Math.abs(scaledX)}px)` : `calc(-50% + ${scaledX}px)`
  const edgeLight = distance < 0 ? 'linear-gradient(104deg, rgba(255,255,255,0.58), transparent 22%, transparent 72%, rgba(50,140,255,0.16))' : distance > 0 ? 'linear-gradient(256deg, rgba(255,255,255,0.58), transparent 22%, transparent 72%, rgba(255,70,180,0.12))' : 'linear-gradient(100deg, rgba(255,255,255,0.64), transparent 27%, transparent 70%, rgba(255,255,255,0.22))'

  useEffect(() => {
    if (!mobile && mockupRef.current) gsap.set(mockupRef.current, { opacity: 0, scale: 0.6, xPercent: -50, yPercent: -50 })
  }, [mobile])

  const handleEnter = () => {
    if (!isActive) return
    gsap.to(panelRef.current, { scale: 1.04, boxShadow: hoverPanelShadow, duration: 0.45, ease: 'power2.out' })
    panelRef.current.querySelector('.panel-overlay').style.opacity = '1'
    if (mockupRef.current) gsap.to(mockupRef.current, { opacity: 1, scale: 1, xPercent: -50, yPercent: -50, duration: 1.2, delay: 0.3, ease: 'back.out(1.2)' })
  }
  const handleLeave = () => {
    gsap.to(panelRef.current, { scale: 1, boxShadow: showPreview ? hoverPanelShadow : isActive ? activePanelShadow : inactivePanelShadow,
          transform: showPreview ? 'scale(1.04)' : undefined, duration: 0.45, ease: 'power2.out' })
    panelRef.current.querySelector('.panel-overlay').style.opacity = '0'
    if (mockupRef.current) {
      gsap.killTweensOf(mockupRef.current)
      gsap.to(mockupRef.current, { opacity: 0, scale: 0.6, xPercent: -50, yPercent: -50, duration: 0.4, ease: 'power2.in' })
    }
  }

  return (
    <div style={{
      position: 'absolute', left: '50%', top: '50%', width: mobile ? 'var(--work-card-width)' : 'min(760px, 76vw)', aspectRatio: '760 / 460',
      transform: `translate3d(${xTransform}, -50%, ${mobile ? z * 0.27 : z}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${scale})`,
      opacity, zIndex: isActive ? 12 : 8 - Math.abs(distance),
      transition: 'transform 1.04s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 0.9s ease',
      transformStyle: 'preserve-3d', backfaceVisibility: 'hidden', willChange: 'transform, opacity',
    }}>
      <div ref={panelRef} className="work-card-face" onClick={mobile ? undefined : () => isActive && onOpen(w)}
        onMouseEnter={mobile ? undefined : handleEnter} onMouseLeave={mobile ? undefined : handleLeave}
        style={{
          width: '100%', height: '100%', position: 'relative',
          cursor: isActive && !mobile ? 'none' : 'default',
          borderRadius: '14px', overflow: 'hidden',
          background: w.img ? '#080a0d' : w.bg,
          border: isActive ? '1px solid rgba(255,255,255,0.64)' : '1px solid rgba(255,255,255,0.24)',
          boxShadow: isActive ? activePanelShadow : inactivePanelShadow,
          isolation: 'isolate', transformStyle: 'preserve-3d', backfaceVisibility: 'hidden',
          transition: 'border-color 0.28s ease, transform 0.45s cubic-bezier(0.16,1,0.3,1)',
        }}>
        {w.img
          ? <img src={w.img} alt={w.title} className="work-card-image" style={{ filter: isActive ? 'saturate(0.98) contrast(1.03)' : 'none', transform: `scale(${isActive ? 1.025 : 1.045})`, transition: 'transform 1.04s cubic-bezier(0.22,0.61,0.36,1)' }} />
          : <div style={{ width: '100%', height: '100%', background: w.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-serif)', fontSize: '5rem', fontWeight: 900, color: 'rgba(255,255,255,0.05)' }}>
              {String(w.id).padStart(2, '0')}
            </div>
        }
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'screen', opacity: isActive ? 0.82 : 0.42, background: edgeLight, transition: 'opacity 0.7s ease, background 0.7s ease' }} />
        <div style={{ position: 'absolute', inset: '-30% -15%', pointerEvents: 'none', opacity: isActive ? 0.62 : 0.2, transform: `translateX(${distance * 9}%) rotate(-12deg)`, background: 'linear-gradient(105deg, transparent 34%, rgba(255,255,255,0.26) 48%, rgba(170,220,255,0.06) 53%, transparent 66%)', mixBlendMode: 'screen', transition: 'transform 1.04s cubic-bezier(0.22,0.61,0.36,1), opacity 0.7s ease' }} />
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'rgba(0,0,0,1)', opacity: shade, transition: 'opacity 0.72s ease' }} />
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: '14px', boxShadow: 'inset 0 0 38px 7px rgba(0,0,0,0.82), inset 0 -62px 82px rgba(0,0,0,0.46), inset 0 1px 0 rgba(255,255,255,0.38)' }} />
        <div className="panel-overlay" style={{ position: 'absolute', inset: 0, opacity: showPreview ? 1 : 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0.36) 52%, rgba(0,0,0,0.76) 100%), radial-gradient(ellipse at center, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.48) 72%, rgba(0,0,0,0.72) 100%)', transition: 'opacity 0.5s ease', pointerEvents: 'none' }} />
        {mobile && isActive && ready && w.mockup && (
          <button className="work-card-preview" type="button" onClick={onPreview}
            aria-pressed={showPreview} aria-label={w.title + ' · 效果图预览'}>
            <span aria-hidden="true">{showPreview ? '收起预览' : '点按预览'}</span>
          </button>
        )}
      </div>
      {w.mockup && (
        <img ref={mockupRef} src={w.mockup} alt="" aria-hidden="true" style={{
          position: 'absolute', left: '50%', top: '50%',
          transform: mobile ? `translate(-50%, -50%) scale(${showPreview ? 1 : 0.6})` : 'scale(0.6)',
          width: mockupWidth, height: 'auto', pointerEvents: 'none', opacity: showPreview ? 1 : 0,
          transition: mobile ? 'transform .75s cubic-bezier(.2,1.25,.4,1), opacity .4s ease' : undefined,
          filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.7))',
        }} />
      )}
    </div>
  )
}

export default function WorksCarousel({ sceneRef, activeIdx, onSelect, onPhaseChange, mobile }) {
  const work = works[activeIdx]
  const [selected, setSelected] = useState(null)
  const [phase, setPhase] = useState(0)
  const [preview, setPreview] = useState(false)
  const lhxCanvasRef = useRef()
  const touchStart = useRef(null)
  const ignoreClickUntil = useRef(0)

  const advancePhase = (p) => {
    setPhase(p)
    onPhaseChange?.(p)
  }

  const move = (direction) => {
    setPreview(false)
    onSelect(index => (index + direction + N) % N)
  }

  const startGesture = (event) => {
    if (!event.isPrimary || event.pointerType === 'mouse') return
    if (event.target.closest('button') && !event.target.closest('.work-card-preview')) return
    touchStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  const endGesture = (event) => {
    const start = touchStart.current
    if (start?.id !== event.pointerId) return
    touchStart.current = null
    const x = event.clientX - start.x
    const y = event.clientY - start.y
    if (phase === 1 && (y < -36 || Math.abs(x) > 44)) {
      advancePhase(2)
    } else if (phase === 2 && Math.abs(x) > 34 && Math.abs(x) > 1.15 * Math.abs(y)) {
      ignoreClickUntil.current = performance.now() + 350
      move(x < 0 ? 1 : -1)
    }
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
    if (phase !== 1) return
    const onWheel = (e) => {
      if (e.deltaY > 0) advancePhase(2)
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => window.removeEventListener('wheel', onWheel)
  }, [phase])

  return (
    <>
      <div ref={sceneRef} className="works-scene works-viewport" data-phase={phase}
        onPointerDown={mobile ? startGesture : undefined}
        onPointerUp={mobile ? endGesture : undefined}
        onPointerCancel={() => { touchStart.current = null }}
        onClickCapture={event => {
          if (event.target.closest('.work-card-preview') && event.detail > 0 && performance.now() < ignoreClickUntil.current) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}>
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
        {phase < 2 && (
          <div className="works-beams-backdrop">
            <WebGLScene>
              <Beams
              beamWidth={1.85}
              beamHeight={18}
              beamNumber={mobile ? 7 : 10}
              lightColor="#f2f2f2"
              speed={1.2}
              noiseIntensity={1.1}
              scale={0.18}
              rotation={-22}
              />
            </WebGLScene>
          </div>
        )}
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

        {phase === 1 && (
          <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1,
            opacity: 1, transition: 'opacity 1s ease',
          }}>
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

        {phase >= 2 && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div style={{
              width: 800, height: 500,
              background: 'radial-gradient(ellipse 60% 55% at 50% 50%, rgba(255,255,255,0.07) 0%, transparent 70%)',
              filter: 'blur(40px)',
            }} />
          </div>
        )}

        <div className="works-deck" style={{
          position: 'absolute', zIndex: 2,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          perspective: '1400px', perspectiveOrigin: '50% 55%',
          opacity: phase >= 2 ? 1 : 0,
          transition: 'opacity 1s ease',
          pointerEvents: phase >= 2 ? 'auto' : 'none',
        }}>
          <div style={{ width: 0, height: 0, transformStyle: 'preserve-3d' }}>
            {works.map((w, i) => (
              <WorkPanel key={w.id} w={w} i={i} activeIdx={activeIdx} onOpen={setSelected}
                mobile={mobile} preview={preview} ready={phase >= 2} onPreview={() => setPreview(value => !value)} />
            ))}
          </div>
        </div>

        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '35%', background: 'linear-gradient(to top, rgba(255,255,255,0.03) 0%, transparent 100%)', pointerEvents: 'none', zIndex: 2 }} />
        <div style={{
          position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none',
          background: 'radial-gradient(ellipse 74% 78% at 50% 45%, transparent 42%, rgba(0,0,0,0.34) 78%, rgba(0,0,0,0.78) 100%)',
        }} />

        {phase >= 2 && (
          <div className="works-caption" aria-live={mobile ? 'polite' : undefined} style={{ position: 'absolute', bottom: '3rem', left: '8vw', pointerEvents: 'none', zIndex: 3 }}>
            <p className="meta" style={{ marginBottom: '0.5rem' }}>{work.cat} {work.year}{mobile && ` / ${activeIdx + 1} / ${N}`}</p>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(1.5rem,3vw,3rem)', fontWeight: 900 }}>{work.title}</h2>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.8rem', flexWrap: 'wrap' }}>
              {work.tags.map(t => (
                <span key={t} style={{ fontSize: '0.55rem', letterSpacing: '0.12em', textTransform: 'uppercase', padding: '0.25rem 0.6rem', border: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.5)' }}>{t}</span>
              ))}
            </div>
          </div>
        )}

        {!mobile && phase >= 2 && (
          <div style={{ position: 'absolute', bottom: '3.2rem', right: '8vw', display: 'flex', gap: '0.5rem', alignItems: 'center', zIndex: 3 }}>
            {works.map((_, i) => (
              <div key={i} style={{ width: i === activeIdx ? 20 : 6, height: 6, borderRadius: 3, background: i === activeIdx ? '#fff' : 'rgba(255,255,255,0.3)', transition: 'all 0.3s' }} />
            ))}
          </div>
        )}

      </div>

      {mobile && phase >= 2 && (
        <div className="works-touch-controls">
          <button type="button" className="works-open-detail" onClick={() => setSelected(work)}>查看详情 ↗</button>
          <button type="button" onClick={() => move(-1)}>← 上一件作品</button>
          <button type="button" onClick={() => move(1)}>下一件作品 →</button>
        </div>
      )}

      {selected && <WorkDetail work={selected} mobile={mobile} onClose={() => setSelected(null)} />}
    </>
  )
}










