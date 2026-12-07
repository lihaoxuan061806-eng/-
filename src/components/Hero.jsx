import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import ParticleBackground from './ParticleBackground'
import { motion } from 'motion/react'

gsap.registerPlugin(useGSAP)


export default function Hero({ loaded = false, mobile = false }) {
  const metaRef = useRef()
  const descRef = useRef()

  useGSAP(() => {
    if (!loaded && mobile) return
    gsap.fromTo([metaRef.current, descRef.current],
      { opacity: 0, y: mobile ? 10 : 0 },
      { opacity: 1, y: 0, duration: 0.9, stagger: 0.1, delay: mobile ? 0.25 : 2.2, ease: 'power3.out' }
    )
  }, { dependencies: [mobile, mobile && loaded], revertOnUpdate: true })

  return (
    <section className="panel hero-panel">
      <ParticleBackground loaded={loaded} mobile={mobile} />
      <div className="hero-caption">
        <div className="hero-identity">
          <p className="hero-meta" ref={metaRef} style={{ opacity: 0 }}>
            <strong>UI &amp; Visual Designer</strong>
            <span>Portfolio 2026</span>
          </p>
          {loaded && <motion.img
            src="/li-haoxuan-logo.png"
            alt="LI HAOXUAN"
            initial={{ filter: 'blur(10px)', opacity: 0, y: mobile ? -24 : -50 }}
            animate={{ filter: ['blur(10px)', 'blur(5px)', 'blur(0px)'], opacity: [0, 0.5, 1], y: [mobile ? -24 : -50, 5, 0] }}
            transition={{ duration: 0.8, times: [0, 0.5, 1], delay: 0.12, ease: t => t }}
            className="hero-name-logo"
            style={{
              filter: 'drop-shadow(0 0 18px rgba(255,255,255,0.16))',
            }}
          />}
        </div>
        <div ref={descRef} className="hero-description" style={{ opacity: 0 }}>
          <p className="hero-school">武汉理工大学</p>
          <p className="hero-project-count">原创作品 50+</p>
          <p className="hero-tools">Figma / Ps / Ai / Ae / C4d / AIGC</p>
        </div>
      </div>
    </section>
  )
}


