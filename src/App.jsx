import { useState, useRef, useEffect, useLayoutEffect, useCallback, lazy, Suspense } from 'react'
import { gsap } from 'gsap'
import Lenis from 'lenis'
import Hero from './components/Hero'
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
    pageRef.current.scrollTo({ top: 0, behavior: 'instant' })
  }, [current, mobile])

  useEffect(() => {
    if (mobile) return
    const cursor = cursorRef.current
    const follower = followerRef.current
    const cursorX = gsap.quickTo(cursor, 'x', { duration: 0.1 })
    const cursorY = gsap.quickTo(cursor, 'y', { duration: 0.1 })
    const followerX = gsap.quickTo(follower, 'x', { duration: 0.25 })
    const followerY = gsap.quickTo(follower, 'y', { duration: 0.25 })
    let hovering = false

    const onMove = (event) => {
      cursorX(event.clientX)
      cursorY(event.clientY)
      followerX(event.clientX)
      followerY(event.clientY)
      const overControl = Boolean(event.target.closest('a, button, [data-hover]'))
      if (overControl === hovering) return
      hovering = overControl
      gsap.to(cursor, { scale: hovering ? 3 : 1, duration: 0.3, overwrite: 'auto' })
      gsap.to(follower, { scale: hovering ? 1.8 : 1, opacity: hovering ? 0.6 : 1, duration: 0.3, overwrite: 'auto' })
    }
    window.addEventListener('mousemove', onMove)
    return () => {
      window.removeEventListener('mousemove', onMove)
      gsap.killTweensOf([cursor, follower])
    }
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
    const page = pageRef.current
    const exit = mobile
      ? { opacity: 0, y: -10, scale: 0.98, duration: 0.22 }
      : { opacity: 0, scale: 0.82, z: -300, rotationX: 4, filter: 'blur(12px)', duration: 0.55 }
    const enter = mobile
      ? { opacity: 0, y: 14, scale: 1.02 }
      : { opacity: 0, scale: 1.18, z: 200, rotationX: -4, filter: 'blur(12px)' }
    gsap.to(page, {
      ...exit, ease: 'power3.in', overwrite: true,
      onComplete: () => {
        setCurrent(idx)
        lenisRef.current?.scrollTo(0, { immediate: true })
        gsap.fromTo(page, enter, {
          opacity: 1, scale: 1, y: 0, z: 0, rotationX: 0, filter: 'blur(0px)',
          duration: mobile ? 0.45 : 0.75, ease: 'power3.out', clearProps: 'transform,filter,opacity',
        })
      }
    })
  }

  const renderPage = () => {
    switch (current) {
      case 0: return <Hero loaded={loaded} mobile={mobile} />
      case 1: return <Suspense><Works mobile={mobile} /></Suspense>
      case 2: return <About />
      case 3: return <Contact mobile={mobile} />
      default: return <Hero />
    }
  }

  return (
    <>
      {!loaded && <Loader onDone={finishLoading} mobile={mobile} />}
      {!mobile && <>
        <div className="cursor" ref={cursorRef} />
        <div className="cursor-follower" ref={followerRef} />
      </>}

      {mobile ? (
        <div className="mobile-nav">
          <span className="mobile-nav-logo">李皓轩 / LHX</span>
          <GooeyNav items={navItems} activeIndex={current} onSelect={navigate} label="主导航"
            particleCount={7} particleDistances={[16, 4]} animationTime={330} timeVariance={100} />
        </div>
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
