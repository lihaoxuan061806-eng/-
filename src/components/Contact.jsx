import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import LightRays from './LightRays'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const channels = [
  { label: 'Email', value: '15652295539@qq.com', href: 'mailto:15652295539@qq.com' },
  { label: 'WeChat', value: 'Lhx70147014', href: null },
  { label: 'Phone', value: '+86 150 7230 0778', href: 'tel:+8615072300778' },
]

function DotMatrix({ labels, mobile }) {
  const canvasRef = useRef()
  const activeLabel = useRef(null)
  const setLabel = useRef()

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const mask = document.createElement('canvas')
    const maskContext = mask.getContext('2d', { willReadFrequently: true })
    if (!ctx || !maskContext) return

    const cell = 8
    const dotRadius = 1.5
    const repelRadius = 55
    const paths = [new Path2D(), new Path2D(), new Path2D()]
    let width = 0
    let height = 0
    let dpr
    let dots = []
    let targets = new Map()
    let shape = null
    let motion = null
    let opacity = 0.45
    let pointer = null
    let frame = 0
    let visible = false
    let hasPreviewed = false
    let hasUserInteracted = false
    let previewStartTimeout = 0
    let previewEndTimeout = 0

    const schedule = () => {
      if (visible && !frame) frame = requestAnimationFrame(draw)
    }

    function draw(now) {
      frame = 0
      let points = shape ?? dots
      if (motion) {
        const progress = Math.min(1, Math.max(0, (now - motion.start) / motion.duration))
        const eased = shape ? 1 - (1 - progress) ** 3
          : progress < 0.5 ? 2 * progress ** 2 : 1 - 2 * (1 - progress) ** 2
        opacity = motion.fromOpacity + ((shape ? 0.95 : 0.45) - motion.fromOpacity) * eased
        for (let i = 0; i < dots.length; i++) {
          const dot = dots[i]
          dot.x = dot.fromX + (dot.toX - dot.fromX) * eased
          dot.y = dot.fromY + (dot.toY - dot.fromY) * eased
        }
        if (progress < 1) points = dots
        else motion = null
      }

      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#fff'
      // Batch the normal, repelled and brightest dots into three canvas fills.
      for (let i = 0; i < paths.length; i++) paths[i] = new Path2D()
      for (let i = 0; i < points.length; i++) {
        let { x, y } = points[i]
        let path = paths[0]
        if (pointer) {
          const dx = x - pointer.x
          const dy = y - pointer.y
          const squared = dx * dx + dy * dy
          if (squared < repelRadius * repelRadius) {
            const distance = Math.sqrt(squared)
            const strength = 1 - distance / repelRadius
            if (distance > 0) {
              const force = strength * strength * 45 / distance
              x += (dx - dy * 0.35) * force
              y += (dy + dx * 0.35) * force
            }
            path = paths[strength > 0.5 ? 2 : 1]
          }
        }
        path.moveTo(x + dotRadius, y)
        path.arc(x, y, dotRadius, 0, Math.PI * 2)
      }

      ctx.globalAlpha = opacity
      ctx.fill(paths[0])
      if (pointer) {
        ctx.globalAlpha = Math.min(1, opacity + 0.25)
        ctx.fill(paths[1])
        ctx.globalAlpha = Math.min(1, opacity + 0.5)
        ctx.fill(paths[2])
      }
      if (motion) schedule()
    }

    const targetFor = (dot, i) => shape ? shape[i % shape.length] : { x: dot.ox, y: dot.oy }

    const applyLabel = (text) => {
      if (text === activeLabel.current) return
      activeLabel.current = text
      shape = targets.get(text) ?? null
      dots.forEach((dot, i) => {
        const target = targetFor(dot, i)
        dot.fromX = dot.x
        dot.fromY = dot.y
        dot.toX = target.x
        dot.toY = target.y
      })
      motion = { start: performance.now(), duration: shape ? 800 : 600, fromOpacity: opacity }
      schedule()
    }

    const resize = () => {
      const nextWidth = canvas.clientWidth
      const nextHeight = canvas.clientHeight
      const nextDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 2)
      if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height && nextDpr === dpr)) return
      width = nextWidth
      height = nextHeight
      dpr = nextDpr
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const cols = Math.floor(width / cell)
      const rows = Math.floor(height / cell)
      dots = Array.from({ length: cols * rows }, (_, index) => ({
        ox: (index % cols + 0.5) * cell,
        oy: (Math.floor(index / cols) + 0.5) * cell,
      }))

      // Cache glyph targets on the dot grid, away from hover and tap handlers.
      targets = new Map()
      if (cols && rows) {
        mask.width = cols
        mask.height = rows
        maskContext.font = '900 ' + Math.min(height * 0.6, 130) / cell + 'px Arial, sans-serif'
        maskContext.textAlign = 'center'
        maskContext.textBaseline = 'middle'
        maskContext.fillStyle = '#fff'
        labels.forEach(({ label }) => {
          const text = label.toUpperCase()
          maskContext.clearRect(0, 0, cols, rows)
          maskContext.fillText(text, cols / 2, rows / 2, cols * 0.85)
          const data = maskContext.getImageData(0, 0, cols, rows).data
          const points = []
          for (let i = 0; i < dots.length; i++) {
            if (data[i * 4 + 3] > 112) points.push({ x: dots[i].ox, y: dots[i].oy })
          }
          if (points.length) targets.set(text, points)
        })
      }

      shape = targets.get(activeLabel.current) ?? null
      dots.forEach((dot, i) => {
        const target = targetFor(dot, i)
        dot.x = target.x
        dot.y = target.y
      })
      opacity = shape ? 0.95 : 0.45
      motion = null
      schedule()
    }

    const onMove = (event) => {
      const rect = canvas.getBoundingClientRect()
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      schedule()
    }
    const onLeave = () => {
      pointer = null
      schedule()
    }

    const sizeObserver = new ResizeObserver(resize)
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) {
        schedule()
        if (!hasPreviewed && !hasUserInteracted) {
          previewStartTimeout = window.setTimeout(() => {
            previewStartTimeout = 0
            if (!visible || hasUserInteracted) return
            hasPreviewed = true
            applyLabel('EMAIL')
            previewEndTimeout = window.setTimeout(() => {
              previewEndTimeout = 0
              if (!hasUserInteracted) applyLabel(null)
            }, 1600)
          }, 450)
        }
      }
      else {
        cancelAnimationFrame(frame)
        frame = 0
        pointer = null
        window.clearTimeout(previewStartTimeout)
        window.clearTimeout(previewEndTimeout)
        previewStartTimeout = 0
        previewEndTimeout = 0
        if (!hasUserInteracted && activeLabel.current === 'EMAIL') applyLabel(null)
      }
    })
    resize()
    sizeObserver.observe(canvas)
    visibilityObserver.observe(canvas)
    canvas.addEventListener('mousemove', onMove)
    canvas.addEventListener('mouseleave', onLeave)
    setLabel.current = (text) => {
      hasUserInteracted = true
      window.clearTimeout(previewStartTimeout)
      window.clearTimeout(previewEndTimeout)
      previewStartTimeout = 0
      previewEndTimeout = 0
      applyLabel(text)
    }

    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(previewStartTimeout)
      window.clearTimeout(previewEndTimeout)
      sizeObserver.disconnect()
      visibilityObserver.disconnect()
      canvas.removeEventListener('mousemove', onMove)
      canvas.removeEventListener('mouseleave', onLeave)
      setLabel.current = null
    }
  }, [labels, mobile])

  return (
    <div style={{ width: '100%' }}>
      <canvas ref={canvasRef} className="contact-matrix" aria-hidden="true" />
      <p className="contact-matrix-hint" aria-live="polite">
        <span className="contact-matrix-hint-desktop">悬停下方联系方式，看看粒子如何聚成文字</span>
        <span className="contact-matrix-hint-mobile">轻点下方联系方式，看看粒子如何聚成文字</span>
      </p>
      <div className="contact-channels">
        {labels.map(({ label, value, href }) => (
          <div key={label}
            onMouseEnter={mobile ? undefined : () => setLabel.current?.(label.toUpperCase())}
            onMouseLeave={mobile ? undefined : () => setLabel.current?.(null)}
            className="contact-channel"
          >
            {mobile ? (
              <button type="button" className="meta contact-matrix-trigger"
                onClick={() => setLabel.current?.(
                  activeLabel.current === label.toUpperCase() ? null : label.toUpperCase(),
                )}>{label}</button>
            ) : <p className="meta" style={{ marginBottom: '0.6rem', color: 'rgba(255,255,255,0.5)' }}>{label}</p>}
            {href
              ? <a href={href} style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.85)', textDecoration: 'none' }}>{value}</a>
              : <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.85)' }}>{value}</p>
            }
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Contact({ mobile = false }) {
  const topRef = useRef()
  const heroRef = useRef()
  const reflectRef = useRef()
  const glowRef = useRef()
  const r4 = useRef(), r5 = useRef(), r6 = useRef()

  const heroSectionRef = useRef()

  useGSAP(() => {
    gsap.set([topRef.current, heroRef.current, r4.current, r5.current, r6.current], { y: 50, opacity: 0 })
    gsap.set(reflectRef.current, { opacity: 0 })
    gsap.set(glowRef.current, { opacity: 0, scale: 0.8 })

    const tl = gsap.timeline({ delay: 0.2 })
    tl.to(glowRef.current, { opacity: 1, scale: 1, duration: 1.2, ease: 'power2.out' })
      .to(topRef.current, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, '-=0.8')
      .to(heroRef.current, { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, '-=0.5')
      .to(reflectRef.current, { opacity: 1, duration: 0.8, ease: 'power2.out' }, '-=0.6')
      .to([r4.current, r5.current, r6.current], { opacity: 1, y: 0, duration: 0.7, stagger: 0.12, ease: 'power3.out' }, '-=0.3')

    const st = { trigger: heroSectionRef.current, scroller: '.page-container', start: 'top top', end: 'bottom top', scrub: true }
    gsap.to(heroRef.current,    { y: mobile ? -36 : -80, ease: 'none', scrollTrigger: st })
    gsap.to(reflectRef.current, { y: mobile ? 27 : 60, ease: 'none', scrollTrigger: st })
    gsap.to(glowRef.current,    { scale: 0.6, opacity: 0, ease: 'none', scrollTrigger: st })
    gsap.to(topRef.current,     { y: mobile ? -18 : -40, opacity: 0, ease: 'none', scrollTrigger: st })
  }, { dependencies: [mobile], revertOnUpdate: true })

  return (
    <div className="contact-content">

      <div ref={heroSectionRef} className="contact-hero" style={{
        width: '100%', position: 'relative',
        background: 'radial-gradient(ellipse 80% 50% at 50% 55%, #3a3a3a 0%, #1a1a1a 35%, #000 70%)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden',
      }}>
        <LightRays
          raysOrigin="top-center"
          raysColor="#ffffff"
          lightSpread={0.6}
          rayLength={1.8}
          fadeDistance={0.9}
          raysSpeed={0.8}
          mouseInfluence={0.08}
          saturation={0.3}
          maxDpr={mobile ? 1.25 : 2}
        />
        <p ref={topRef} className="contact-kicker" style={{
          position: 'absolute', top: '2.5rem',
          fontSize: '0.6rem', letterSpacing: '0.25em',
          color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase',
        }}>Let's Work Together</p>

        <div ref={glowRef} style={{
          position: 'absolute', width: '60vw', height: '18vh',
          background: 'radial-gradient(ellipse, rgba(255,255,255,0.18) 0%, transparent 70%)',
          top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
        }} />

        <div style={{ position: 'relative', lineHeight: 1, userSelect: 'none' }}>
          <div ref={heroRef} className="contact-display" style={{
            fontFamily: "'Playfair Display', serif",
            fontWeight: 900, fontStyle: 'italic',
            letterSpacing: '-0.03em',
            color: '#fff',
            whiteSpace: 'nowrap', textTransform: 'uppercase',
            textShadow: '0 0 80px rgba(255,255,255,0.15)',
          }}>
            GET IN TOUCH.
          </div>
          <div ref={reflectRef} className="contact-display" aria-hidden="true" style={{
            fontFamily: "'Playfair Display', serif",
            fontWeight: 900, fontStyle: 'italic',
            letterSpacing: '-0.03em',
            color: 'rgba(255,255,255,0.3)',
            whiteSpace: 'nowrap', textTransform: 'uppercase',
            transform: 'scaleY(-1)', marginTop: '2px',
            maskImage: 'linear-gradient(to bottom, rgba(255,255,255,0.3) 0%, transparent 60%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(255,255,255,0.3) 0%, transparent 60%)',
          }}>
            GET IN TOUCH.
          </div>
        </div>

        <a href="mailto:15652295539@qq.com" className="contact-hero-email" style={{
          position: 'absolute', bottom: '3.5rem',
          fontSize: '0.65rem', letterSpacing: '0.2em',
          color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase',
          textDecoration: 'none', transition: 'color .3s',
        }}
          onMouseEnter={e => e.currentTarget.style.color = '#fff'}
          onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.45)'}
        >
          15652295539@qq.com ↓        </a>
      </div>

      <div className="contact-info">
        <div ref={r4} className="contact-section" style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '4rem', marginBottom: '6rem' }}>
          <p className="meta" style={{ marginBottom: '2rem' }}>Contact Channels</p>
          <DotMatrix labels={channels} mobile={mobile} />
        </div>

        <div ref={r5} className="contact-section" style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '3rem', marginBottom: '4rem' }}>
          <p className="meta contact-availability-label">Availability</p>
          <div className="contact-availability">
            {[
              { title: '接受项目类型', desc: 'APP UI设计 · 品牌视觉 · 活动宣传 · IP形象设计' },
              { title: '工作方式', desc: '远程协作 / 武汉本地 · 支持长期合作与短期项目' },
              { title: '响应时间', desc: '工作日 24 小时内回复，紧急项目可加急处理' },
              { title: '当前状态', desc: '开放接单中 · 欢迎洽谈合作' },
            ].map(({ title, desc }) => (
              <div key={title} className="availability-card">
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div ref={r6} className="contact-footer">
          <p>李皓轩 · UI &amp; Brand Designer</p>
          <p className="meta">武汉 · 2026</p>
        </div>
      </div>
    </div>
  )
}



