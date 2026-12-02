import { useState } from 'react'
import WorkDetail from './WorkDetail'
import { works } from './workData'

const workFilters = [
  { label: 'ALL', value: 'ALL' },
  { label: 'APP DESIGN', value: 'APP DESIGN' },
  { label: 'BRAND DESIGN', value: 'BRAND DESIGN' },
  { label: 'PUBLICITY DESIGN', value: 'PUBLICITY DESIGN' },
  { label: 'IP DESIGN', value: 'IP DESIGN' },
  { label: 'HMI DESIGN', value: 'HMI DESIGN' },
  { label: 'B-END DESIGN', value: 'B-END DESIGN' },
]

function WorkIndex({ onOpen }) {
  const [filter, setFilter] = useState('ALL')
  const visibleWorks = filter === 'ALL' ? works : works.filter(w => w.cat === filter)

  return (
    <div className="work-index">
      <div className="work-index-grid" />
      <div className="work-index-glow" />
      <div className="work-index-inner">
        <header className="work-index-header">
          <div>
            <p className="work-index-kicker">Selected projects / 2025—2026</p>
            <h1>Projects</h1>
          </div>
          <p className="work-index-intro">Digital experiences, interfaces<br />and visual systems by LHX.</p>
        </header>

        <label className="work-index-filter-select">
          作品筛选
          <select value={filter} onChange={event => setFilter(event.target.value)}>
            {workFilters.map(({ label, value }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>

        <div className="work-index-filters" role="group" aria-label="作品筛选">
          {workFilters.map(item => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label} <sup>[{item.value === 'ALL' ? works.length : works.filter(w => w.cat === item.value).length}]</sup>
            </button>
          ))}
        </div>

        <div className="work-index-list">
          {visibleWorks.map((work, index) => (
            <article key={work.id} className="work-index-item">
              <div className="work-index-meta">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <span>{work.year}</span>
                <span>{work.cat}</span>
              </div>
              <div className="work-index-media">
                {work.img
                  ? <img src={work.img} alt={work.title} loading={index > 1 ? 'lazy' : 'eager'} />
                  : <div className="work-index-placeholder" style={{ background: work.bg }}>{String(work.id).padStart(2, '0')}</div>}
                <div className="work-index-shade" />
              </div>
              <div className="work-index-title-row">
                <h2>
                  <button className="work-index-open" type="button" onClick={() => onOpen(work)}>
                    {work.title}<span aria-hidden="true">↗</span>
                  </button>
                </h2>
                <span>{work.tags.join(' · ')}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Projects() {
  const [selected, setSelected] = useState(null)

  return (
    <>
      <WorkIndex onOpen={setSelected} />
      {selected && <WorkDetail work={selected} mobile onClose={() => setSelected(null)} />}
    </>
  )
}
