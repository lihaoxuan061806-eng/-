import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { gsap } from 'gsap'
import { works } from './workData'

function ProjectCard({ work, className, label, onClick, buttonRef, ...buttonProps }) {
  return (
    <button type="button" ref={buttonRef} className={`work-detail-navigation-card ${className}`}
      aria-label={label} onClick={onClick} {...buttonProps}>
      <span className="work-detail-navigation-thumb" style={{ background: work.bg }}>
        {work.img && <img src={work.img} alt="" decoding="async" />}
      </span>
      <span className="work-detail-navigation-copy">
        <span>{work.title}</span>
        <small>{work.cat}{work.year ? ` · ${work.year}` : ''}</small>
      </span>
      <span className="work-detail-navigation-view" aria-hidden="true">查看</span>
    </button>
  )
}

export default function WorkDetail({ work, onClose, onSelect, mobile = false }) {
  const overlayRef = useRef()
  const headerRef = useRef()
  const imgRef = useRef()
  const tagsRef = useRef()
  const closeRef = useRef()
  const navigationToggleRef = useRef()
  const navigationListId = useId()
  const [navigationPinned, setNavigationPinned] = useState(false)
  const [navigationHovered, setNavigationHovered] = useState(false)
  const navigationOpen = navigationPinned || navigationHovered
  const otherWorks = works.filter(item => item.id !== work.id)

  const closeNavigation = () => {
    setNavigationPinned(false)
    setNavigationHovered(false)
  }
  const detailImage = work.detailImg || work.img
  const images = work.detailImages ?? (detailImage ? [{ src: detailImage }] : [])

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const previousFocus = document.activeElement
    const root = document.getElementById('root')
    root.inert = true
    closeRef.current.focus({ preventScroll: true })

    gsap.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' })
    gsap.fromTo(headerRef.current,
      { y: mobile ? -12 : -40, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, delay: mobile ? 0.05 : 0.2, ease: 'power3.out' }
    )
    gsap.fromTo(imgRef.current, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, delay: 0.35, ease: 'power3.out' })
    if (tagsRef.current) {
      gsap.fromTo(Array.from(tagsRef.current.children), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, delay: 0.6, stagger: 0.07, ease: 'power2.out' })
    }
    return () => {
      document.body.style.overflow = ''
      root.inert = false
      previousFocus?.focus({ preventScroll: true })
    }
  }, [])

  const handleClose = () => {
    gsap.to(overlayRef.current, { opacity: 0, duration: 0.3, ease: 'power2.in', overwrite: true, onComplete: onClose })
  }

  return createPortal(
    <div ref={overlayRef} role="dialog" aria-modal="true" aria-label={work.title}
      className={mobile ? 'work-detail--mobile' : undefined}
      onWheel={e => e.stopPropagation()}
      onClick={event => {
        if (navigationOpen && !event.target.closest('.work-detail-navigation')) closeNavigation()
      }}
      onKeyDown={event => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        if (!navigationOpen) {
          handleClose()
          return
        }
        closeNavigation()
        navigationToggleRef.current.focus({ preventScroll: true })
      }} style={{
      position: 'fixed', inset: 0, zIndex: 1000, background: '#000', overflowY: 'auto',
    }}>
      <div ref={headerRef} className="work-detail-header" style={{
        position: 'sticky', top: 0, zIndex: 10,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '1.8rem 8vw', borderBottom: '1px solid rgba(255,255,255,0.07)',
        background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)'
      }}>
        <div>
          <p className="meta" style={{ marginBottom: '0.3rem' }}>{work.cat}{work.year && (' — ' + work.year)}</p>
          <h2 className="display" style={{ fontSize: 'clamp(1.2rem, 2.5vw, 2.2rem)' }}>{work.title}</h2>
        </div>
        <button ref={closeRef} className="work-detail-back" type="button" onClick={handleClose} style={{
          background: 'none', border: '1px solid rgba(255,255,255,0.2)',
          color: 'white', cursor: 'none', padding: '0.5rem 1.2rem',
          fontFamily: 'var(--font-sans)', fontSize: '0.6rem',
          letterSpacing: '0.18em', textTransform: 'uppercase', transition: 'border-color 0.3s',
        }}
          onMouseEnter={e => e.currentTarget.style.borderColor = 'white'}
          onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'}
        >← Back</button>
      </div>

      <div className="work-detail-content" style={{ padding: '3vh 4vw 10vh', maxWidth: '1600px', margin: '0 auto' }}>
        <div ref={imgRef} style={{ overflow: 'hidden', borderRadius: '8px' }}>
          {images.length
            ? images.map(({ src, width, height }, index) => (
                <img key={src} src={src} width={width} height={height}
                  alt={images.length === 1 ? work.title : work.title + ' · ' + (index + 1) + ' / ' + images.length}
                  loading={index === 0 ? 'eager' : 'lazy'} decoding="async"
                  style={{ width: '100%', height: 'auto', display: 'block' }} />
              ))
            : <div style={{
                width: '100%', aspectRatio: '16/9', background: work.bg,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--font-serif)', fontSize: '8rem',
                color: 'rgba(255,255,255,0.04)', fontWeight: 900
              }}>{String(work.id).padStart(2, '0')}</div>
          }
        </div>

        <div ref={tagsRef} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '2rem' }}>
          {work.tags.map(t => (
            <span key={t} style={{
              fontSize: '0.55rem', letterSpacing: '0.12em', textTransform: 'uppercase',
              padding: '0.3rem 0.7rem', border: '1px solid rgba(255,255,255,0.15)',
              color: 'rgba(255,255,255,0.5)'
            }}>{t}</span>
          ))}
        </div>

      </div>
      <div role="navigation" aria-label="作品目录"
        className={`work-detail-navigation${navigationOpen ? ' is-open' : ''}`}
        onPointerEnter={event => {
          if (event.pointerType === 'mouse') setNavigationHovered(true)
        }}
        onPointerLeave={() => setNavigationHovered(false)}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setNavigationPinned(false)
        }}>
        <ProjectCard work={work} className="work-detail-navigation-toggle"
          buttonRef={navigationToggleRef}
          label={`切换作品，当前作品 ${work.title}`}
          aria-expanded={navigationOpen}
          aria-controls={navigationListId}
          onClick={() => {
            if (navigationPinned) closeNavigation()
            else setNavigationPinned(true)
          }} />
        <div id={navigationListId} className="work-detail-navigation-list"
          aria-hidden={!navigationOpen}>
          {otherWorks.map((item, index) => (
            <ProjectCard key={item.id} work={item} className="work-detail-navigation-item"
              style={{ '--card-depth': otherWorks.length - index, '--card-index': index }}
              tabIndex={navigationOpen ? 0 : -1}
              label={`查看${item.title}`}
              onClick={() => {
                closeNavigation()
                onSelect?.(item)
              }} />
          ))}
        </div>
      </div>
    </div>
  , document.body)
}

