import { useState, useRef, useEffect } from 'react'
import WorksCarousel from './WorksCarousel'
import Projects from './Projects'

import { works } from './workData'

export default function Works({ mobile = false }) {
  const [activeIdx, setActiveIdx] = useState(0)
  const [carouselPhase, setCarouselPhase] = useState(0)
  const heroRef = useRef()
  const wheelLockUntil = useRef(0)

  useEffect(() => {
    if (mobile) return
    const onWheel = (e) => {
      if (carouselPhase < 2 || e.deltaY === 0 || !heroRef.current) return
      const rect = heroRef.current.getBoundingClientRect()
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return

      e.preventDefault()
      if (Math.abs(e.deltaY) < 4 || performance.now() < wheelLockUntil.current) return

      // Keep the wheel lock aligned with the card transition so a second
      // event cannot interrupt the 3D rotation halfway through.
      wheelLockUntil.current = performance.now() + 1080
      const direction = e.deltaY > 0 ? 1 : -1
      setActiveIdx(i => (i + direction + works.length) % works.length)
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [carouselPhase, mobile])

  return (
    <>
      <WorksCarousel sceneRef={heroRef} activeIdx={activeIdx} onSelect={setActiveIdx} onPhaseChange={setCarouselPhase} mobile={mobile} />
      {mobile && carouselPhase >= 2 && <Projects />}
    </>
  )
}




