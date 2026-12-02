import { useState, useRef, useEffect, useLayoutEffect, useCallback, lazy, Suspense } from 'react'
import { gsap } from 'gsap'
import Lenis from 'lenis'
import Hero from './components/Hero'
import MobileWorks from './components/MobileWorks'
import About from './components/About'
import Contact from './components/Contact'
import Loader from './components/Loader'
import GooeyNav from './components/GooeyNav'

const Works = lazy(() => import('./components/Works.jsx'))
const mobileLayout = window.matchMedia('(max-width: 820px), (hover: none) and (pointer: coarse)')
const navItems = [
  { label: 'Home' },
  { label: 'Works' },
  { label: 'About' },
  { label: 'Contact' },
]

export default function App() {
  const [loaded, setLoaded] = useState(false)
  const [current, setCurrent] = useState(0)
  const [mobile, setMobile] = useState(mobileLayout.matches)
  const finishLoading = useCallback(() => setLoaded(true), [])
  const cursorRef = useRef()
  const followerRef = useRef()
  const pageRef = useRef()

  const lenisRef = useRef()

  useEffect(() => {
    const updateLayout = () => setMobile(mobileLayout.matches)
    mobileLayout.addEventListener('change', updateLayout)
    return () => mobileLayout.removeEventListener('change', updateLayout)
  }, [])

  useLayoutEffect(() => {
    if (mobile) {
      gsap.killTweensOf(pageRef.current)
      gsap.set(pageRef.current, { clearProps: 'opacity,transform,filter' })
      finishLoading()
    }
  }, [mobile, finishLoading])

  useLayoutEffect(() => {
    pageRef.current.scrollTo({ top: 0, behavior: 'instant' })
  }, [current, mobile])

  useEffect(() => {
    if (mobile) return
    const onMove = (e) => {
      gsap.to(cursorRef.current, { x: e.clientX, y: e.clientY, duration: 0.1 })
      gsap.to(followerRef.current, { x: e.clientX, y: e.clientY, duration: 0.25 })
      const el = e.target.closest('a, button, [data-hover]')
      if (el) {
        gsap.to(cursorRef.current, { scale: 3, mixBlendMode: 'difference', duration: 0.3 })
        gsap.to(followerRef.current, { scale: 1.8, opacity: 0.6, duration: 0.3 })
      } else {
        gsap.to(cursorRef.current, { scale: 1, duration: 0.3 })
        gsap.to(followerRef.current, { scale: 1, opacity: 1, duration: 0.3 })
      }
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [mobile])

  useEffect(() => {
    if (mobile) return
    const lenis = new Lenis({ wrapper: pageRef.current, lerp: 0.08, smoothWheel: true })
    lenisRef.current = lenis
    let frame = requestAnimationFrame(function update(time) {
      lenis.raf(time)
      frame = requestAnimationFrame(update)
    })

    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [current, mobile])

  const navigate = (idx) => {
    if (idx === current) return
    if (mobile) {
      setCurrent(idx)
      return
    }
    gsap.to(pageRef.current, {
      opacity: 0, scale: 0.82, z: -300, rotationX: 4, filter: 'blur(12px)',
      duration: 0.55, ease: 'power3.in',
      onComplete: () => {
        setCurrent(idx)
        lenisRef.current?.scrollTo(0, { immediate: true })
        gsap.fromTo(pageRef.current,
          { opacity: 0, scale: 1.18, z: 200, rotationX: -4, filter: 'blur(12px)' },
          { opacity: 1, scale: 1, z: 0, rotationX: 0, filter: 'blur(0px)', duration: 0.75, ease: 'power3.out' }
        )
      }
    })
  }

  const renderPage = () => {
    switch (current) {
      case 0: return <Hero loaded={mobile || loaded} mobile={mobile} />
      case 1: return mobile ? <MobileWorks /> : <Suspense><Works /></Suspense>
      case 2: return <About />
      case 3: return <Contact mobile={mobile} />
      default: return <Hero />
    }
  }

  return (
    <>
      {!mobile && !loaded && <Loader onDone={finishLoading} />}
      {!mobile && <>
        <div className="cursor" ref={cursorRef} />
        <div className="cursor-follower" ref={followerRef} />
      </>}

      {mobile ? (
        <nav className="mobile-nav" aria-label="主导航">
          <span className="mobile-nav-logo">李皓轩 / LHX</span>
          <div className="mobile-nav-links">
            {navItems.map(({ label }, index) => (
              <button key={label} type="button" aria-current={current === index ? 'page' : undefined} onClick={() => navigate(index)}>
                {label}
              </button>
            ))}
          </div>
        </nav>
      ) : (
        <nav>
          <span className="logo">李皓轩 / LHX</span>
          <GooeyNav items={navItems} activeIndex={current} onSelect={navigate} />
        </nav>
      )}

      <main ref={pageRef} className={mobile ? 'page-container page-container--mobile' : 'page-container'}>
        {renderPage()}
      </main>
    </>
  )
}
