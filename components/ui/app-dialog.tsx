'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Eye, MoreHorizontal, X, type LucideIcon } from 'lucide-react'
import { handleError } from '@/lib/error-handler'

/*
 * Shared dialog system. Sizes: sm (confirmations), md (details / forms), lg (wide editors).
 * Every dialog has an icon header, a scrolling body and a pinned footer (.dialog-actions).
 */
export type DetailItem = [label: string, value: React.ReactNode]

export function AdminDialog({ icon: Icon, tone, title, subtitle, onClose, size, children }: { icon: LucideIcon; tone?: 'danger'; title: string; subtitle?: string; onClose: () => void; size?: 'sm' | 'md' | 'lg'; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className={`action-dialog dialog-${size || 'sm'}`} role="dialog" aria-modal="true" aria-label={title}>
        <button className="dialog-close" type="button" aria-label="Close" onClick={onClose}><X size={17} /></button>
        <div className={`dialog-icon ${tone === 'danger' ? 'danger' : ''}`}><Icon size={20} /></div>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
        {children}
      </section>
    </div>
  )
}

export function DetailsDialog({ title, subtitle, items, onClose, footer }: { title: string; subtitle?: string; items: DetailItem[]; onClose: () => void; footer?: React.ReactNode }) {
  return (
    <AdminDialog icon={Eye} title={title} subtitle={subtitle} onClose={onClose} size="md">
      <dl className="record-detail-list">
        {items.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value === null || value === undefined || value === '' ? '—' : value}</dd></div>
        ))}
      </dl>
      <div className="dialog-actions">
        {footer}
        <button className="primary-button" type="button" onClick={onClose}>Done</button>
      </div>
    </AdminDialog>
  )
}

export type ConfirmSpec = {
  icon: LucideIcon
  tone?: 'danger'
  title: string
  text: string
  confirmLabel: string
  input?: { label: string; placeholder?: string; required?: boolean; initial?: string }
  run: (value: string) => Promise<void> | void
}

export function ConfirmDialog({ spec, onClose }: { spec: ConfirmSpec; onClose: () => void }) {
  const [value, setValue] = useState(spec.input?.initial || '')
  const [busy, setBusy] = useState(false)
  const blocked = Boolean(spec.input?.required && !value.trim())
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (blocked) return
    setBusy(true)
    try {
      await spec.run(value.trim())
      onClose()
    } catch (error) {
      handleError(error, 'Action failed')
    } finally {
      setBusy(false)
    }
  }
  return (
    <AdminDialog icon={spec.icon} tone={spec.tone} title={spec.title} subtitle={spec.text} onClose={onClose}>
      <form className="dialog-form" onSubmit={submit}>
        {spec.input && (
          <label className="admin-dialog-field">
            <span>{spec.input.label}{spec.input.required ? ' *' : ''}</span>
            <input autoFocus value={value} placeholder={spec.input.placeholder} onChange={(event) => setValue(event.target.value)} />
          </label>
        )}
        <div className="dialog-actions">
          <button className="outline-button" type="button" onClick={onClose}>Cancel</button>
          <button className={spec.tone === 'danger' ? 'primary-button destructive-button' : 'primary-button'} type="submit" disabled={busy || blocked}>
            {busy ? 'Working…' : spec.confirmLabel}
          </button>
        </div>
      </form>
    </AdminDialog>
  )
}

export function IconAction({ icon: Icon, label, tone, disabled, onClick }: { icon: LucideIcon; label: string; tone?: 'danger'; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`row-action ${tone === 'danger' ? 'danger' : ''}`} title={label} aria-label={label} disabled={disabled} onClick={onClick}>
      <Icon size={16} />
    </button>
  )
}

/**
 * Promise-based replacement for window.confirm:
 *   const [confirm, confirmDialog] = useConfirm()
 *   if (!(await confirm({ title, text, confirmLabel, tone: 'danger' }))) return
 *   ...render {confirmDialog}
 */
export function useConfirm() {
  const [spec, setSpec] = useState<(Omit<ConfirmSpec, 'run' | 'icon'> & { icon?: LucideIcon }) | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)
  const confirm = useCallback((next: Omit<ConfirmSpec, 'run' | 'icon'> & { icon?: LucideIcon }) => new Promise<boolean>((resolve) => {
    resolver.current?.(false)
    resolver.current = resolve
    setSpec(next)
  }), [])
  const close = useCallback(() => { resolver.current?.(false); resolver.current = null; setSpec(null) }, [])
  const element = spec ? (
    <ConfirmDialog
      spec={{ ...spec, icon: spec.icon || AlertTriangle, run: () => { const r = resolver.current; resolver.current = null; r?.(true) } }}
      onClose={close}
    />
  ) : null
  return [confirm, element] as const
}

export type SheetAction = {
  label: string
  description?: string
  icon?: LucideIcon
  tone?: 'danger'
  disabled?: boolean
  onSelect: () => void
}

/**
 * Row actions dialog: opened from a table row's ⋯ button. A centred dialog on
 * desktop, a bottom sheet on phones. Destructive actions are always listed last.
 */
export function ActionSheet({ title, subtitle, actions, onClose }: { title: string; subtitle?: string; actions: SheetAction[]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const ordered = [...actions.filter((a) => a.tone !== 'danger'), ...actions.filter((a) => a.tone === 'danger')]
  return (
    <div className="modal-backdrop sheet-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="action-sheet" role="dialog" aria-modal="true" aria-label={`Actions for ${title}`}>
        <span className="sheet-grabber" aria-hidden />
        <header className="action-sheet-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button className="dialog-close" type="button" aria-label="Close" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="action-sheet-list" role="menu">
          {ordered.map((action, index) => {
            const Icon = action.icon
            const firstDanger = action.tone === 'danger' && ordered[index - 1]?.tone !== 'danger' && index > 0
            return (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                autoFocus={index === 0}
                disabled={action.disabled}
                className={`action-sheet-item ${action.tone === 'danger' ? 'danger' : ''} ${firstDanger ? 'separated' : ''}`}
                onClick={() => { onClose(); action.onSelect() }}
              >
                <span className="action-sheet-icon">{Icon ? <Icon size={18} /> : null}</span>
                <span className="action-sheet-text">
                  <strong>{action.label}</strong>
                  {action.description ? <small>{action.description}</small> : null}
                </span>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

/** The ⋯ trigger used in every table's actions column. */
export function RowActionsButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="row-more-button" aria-haspopup="dialog" aria-label={`Actions for ${label}`} title="Actions" onClick={onClick}>
      <MoreHorizontal size={18} />
    </button>
  )
}
