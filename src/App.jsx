import { useState, useRef, useEffect, useLayoutEffect, useCallback, lazy, Suspense } from 'react'
import { gsap } from 'gsap'
import Lenis from 'lenis'
import Hero from './components/Hero'
import About from './components/About'
import Contact from './components/Contact'
import Loader from './components/Loader'
import GooeyNav from './components/GooeyNav'
import PhoneMenu from './components/PhoneMenu'
import Projects from './components/Projects'

const Works = lazy(() => import('./components/Works.jsx'))
const phoneLayout = window.matchMedia('(width < 768px)')
const compactLayout = window.matchMedia('(width <= 1024px)')
const touchInput = window.matchMedia('(hover: none) and (pointer: coarse)')
const navItems = [
  { label: 'Home' },
  { label: 'Works' },
  { label: 'Projects' },
  { label: 'About' },
  { label: 'Contact' },
]

function useMediaQuery(query) {
  const [matches, setMatches] = useState(query.matches)
  useEffect(() => {
    const update = () => setMatches(query.matches)
    query.addEventListener('change', update)
    update()
    return () => query.removeEventListener('change', update)
  }, [query])
  return matches
}

export default function App() {
  const [loaded, setLoaded] = useState(false)
  const [current, setCurrent] = useState(0)
  const phone = useMediaQuery(phoneLayout)
  const compact = useMediaQuery(compactLayout)
  const touch = useMediaQuery(touchInput)
  const mobile = compact || touch
  const finishLoading = useCallback(() => setLoaded(true), [])
  const cursorRef = useRef()
  const followerRef = useRef()
  const pageRef = useRef()

  const lenisRef = useRef()

  useLayoutEffect(() => {
    pageRef.current.scrollTo({ top: 0, behavior: 'instant' })
  }, [current])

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
      case 2: return <Projects />
      case 3: return <About />
      case 4: return <Contact mobile={mobile} />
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

      <header className="site-header">
        <div className="site-header-inner">
          <span className="site-brand">李皓轩 / LHX</span>
          {phone ? (
            <PhoneMenu items={navItems} activeIndex={current} onSelect={navigate} />
          ) : (
            <GooeyNav items={navItems} activeIndex={current} onSelect={navigate} label="主导航" />
          )}
        </div>
      </header>

      <main ref={pageRef} className={mobile ? 'page-container page-container--touch' : 'page-container'}>
        {renderPage()}
      </main>
    </>
  )
}
