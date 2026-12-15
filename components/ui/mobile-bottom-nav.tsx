'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { LayoutGrid, X, type LucideIcon } from 'lucide-react'

export type MobileNavItem = { label: string; href: string; icon: LucideIcon; active?: boolean; badge?: number }
export type MobileNavGroup = { label: string; items: MobileNavItem[] }

/**
 * Phone navigation: a fixed bottom tab bar with the most-used pages and a
 * "Menu" tab that opens a bottom sheet with every other page. Hidden on
 * tablets and desktops, where the sidebar is used instead.
 */
export function MobileBottomNav({
  primary,
  groups,
  menuHeader,
  menuFooter,
}: {
  primary: MobileNavItem[]
  groups: MobileNavGroup[]
  menuHeader?: ReactNode
  menuFooter?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const primaryHrefs = new Set(primary.map((item) => item.href))
  const rest = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !primaryHrefs.has(item.href)) }))
    .filter((group) => group.items.length)
  const menuActive = rest.some((group) => group.items.some((item) => item.active))

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    document.body.classList.add('sheet-locked')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('sheet-locked')
    }
  }, [open])

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Main">
        {primary.slice(0, 4).map((item) => {
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} className={`mbn-item ${item.active ? 'active' : ''}`} aria-current={item.active ? 'page' : undefined}>
              <span className="mbn-icon"><Icon size={21} />{item.badge ? <i className="mbn-badge">{item.badge > 9 ? '9+' : item.badge}</i> : null}</span>
              <span className="mbn-label">{item.label}</span>
            </Link>
          )
        })}
        <button type="button" className={`mbn-item ${open || menuActive ? 'active' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
          <span className="mbn-icon"><LayoutGrid size={21} /></span>
          <span className="mbn-label">Menu</span>
        </button>
      </nav>

      {open && (
        <div className="modal-backdrop sheet-backdrop mobile-menu-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
          <section className="mobile-menu-sheet" role="dialog" aria-modal="true" aria-label="Menu">
            <span className="sheet-grabber" aria-hidden />
            <header className="mobile-menu-head">
              {menuHeader ?? <h2>Menu</h2>}
              <button type="button" className="dialog-close" aria-label="Close menu" onClick={() => setOpen(false)}><X size={18} /></button>
            </header>
            <div className="mobile-menu-body">
              {rest.map((group) => (
                <div className="mobile-menu-group" key={group.label}>
                  <span className="mobile-menu-group-title">{group.label}</span>
                  <div className="mobile-menu-grid">
                    {group.items.map((item) => {
                      const Icon = item.icon
                      return (
                        <Link key={item.href} href={item.href} className={`mobile-menu-tile ${item.active ? 'active' : ''}`} onClick={() => setOpen(false)}>
                          <span className="mobile-menu-tile-icon"><Icon size={20} /></span>
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              ))}
              {menuFooter ? <div className="mobile-menu-footer" onClick={() => setOpen(false)}>{menuFooter}</div> : null}
            </div>
          </section>
        </div>
      )}
    </>
  )
}
