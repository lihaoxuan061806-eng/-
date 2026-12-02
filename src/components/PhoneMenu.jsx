import { useRef, useState } from 'react'

export default function PhoneMenu({ items, activeIndex, onSelect }) {
  const [open, setOpen] = useState(false)
  const toggleRef = useRef()

  const close = () => {
    setOpen(false)
    toggleRef.current.focus()
  }

  return (
    <div className="site-menu" onKeyDown={event => {
      if (event.key === 'Escape' && open) close()
    }}>
      <button ref={toggleRef} type="button" className="site-menu-toggle"
        aria-label={open ? '关闭菜单' : '打开菜单'}
        aria-expanded={open} aria-controls="phone-navigation" onClick={() => setOpen(value => !value)}>
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </button>

      <nav id="phone-navigation" aria-label="主导航" aria-hidden={!open}
        className="site-menu-panel" data-open={open}>
        <div className="site-menu-panel-content">
          <ul>
            {items.map(({ label }, index) => (
              <li key={label}>
                <a href="#" tabIndex={open ? undefined : -1} aria-current={index === activeIndex ? 'page' : undefined}
                  onClick={event => {
                    event.preventDefault()
                    close()
                    onSelect(index)
                  }}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </div>
  )
}
