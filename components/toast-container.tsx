'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from 'lucide-react'
import { useToastStore, type ToastType } from '@/store/toast.store'

const META: Record<ToastType, { icon: React.ReactNode; accent: string; bg: string; border: string }> = {
  success: { icon: <CheckCircle2 size={16} />, accent: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  error: { icon: <CircleAlert size={16} />, accent: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  info: { icon: <Info size={16} />, accent: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  warning: { icon: <TriangleAlert size={16} />, accent: '#d97706', bg: '#fffbeb', border: '#fde68a' },
}

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)

  return (
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        maxWidth: 380,
        width: '100%',
        pointerEvents: 'none',
      }}
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const meta = META[toast.type]
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              style={{
                pointerEvents: 'auto',
                background: meta.bg,
                border: `1px solid ${meta.border}`,
                borderRadius: 12,
                boxShadow: '0 10px 30px rgba(0,0,0,0.08)',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                color: '#1f2937',
                fontSize: 13,
                lineHeight: 1.4,
              }}
            >
              <span style={{ color: meta.accent, flexShrink: 0, marginTop: 1 }}>{meta.icon}</span>
              <span style={{ flex: 1 }}>{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(toast.id)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#9ca3af',
                  cursor: 'pointer',
                  padding: 0,
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <X size={14} />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}