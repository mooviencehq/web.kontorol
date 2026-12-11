'use client'

import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export default function PwaRegistration() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [updateRegistration, setUpdateRegistration] = useState<ServiceWorkerRegistration | null>(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return

    // A worker installed from a production build keeps controlling the origin on
    // localhost and can serve cached chunks to a different `next dev` build.
    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((item) => item.unregister())))
        .then(() => (typeof caches === 'undefined' ? undefined : caches.keys()))
        .then((keys) => Promise.all((keys ?? []).filter((key) => key.startsWith('kontorol-')).map((key) => caches.delete(key))))
        .catch(() => undefined)
      return
    }

    let active = true
    let registration: ServiceWorkerRegistration | undefined
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const handleInstalled = () => {
      setInstallPrompt(null)
    }
    const checkForWaitingWorker = () => {
      if (registration?.waiting && navigator.serviceWorker.controller) {
        setUpdateRegistration(registration)
      }
    }

    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)
    navigator.serviceWorker.register('/sw.js')
      .then((result) => {
        if (!active) return
        registration = result
        checkForWaitingWorker()
        result.addEventListener('updatefound', () => {
          const worker = result.installing
          worker?.addEventListener('statechange', checkForWaitingWorker)
        })
      })
      .catch(() => undefined)

    return () => {
      active = false
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  async function installApp() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  function applyUpdate() {
    const waiting = updateRegistration?.waiting
    if (!waiting) return
    const reloadOnControllerChange = () => window.location.reload()
    navigator.serviceWorker.addEventListener('controllerchange', reloadOnControllerChange, { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
    setUpdateRegistration(null)
  }

  if (!installPrompt && !updateRegistration) return null

  return (
    <aside
      aria-live="polite"
      style={{
        position: 'fixed',
        zIndex: 10000,
        bottom: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        maxWidth: 'calc(100vw - 32px)',
        padding: '12px 16px',
        borderRadius: 12,
        background: '#231b31',
        color: '#fff',
        boxShadow: '0 8px 30px rgba(0,0,0,.24)',
        fontSize: 13,
      }}
    >
      <span>{updateRegistration ? 'A Kontorol update is ready.' : 'Install Kontorol for quick access and offline POS.'}</span>
      {updateRegistration ? (
        <button type="button" onClick={applyUpdate} style={buttonStyle}>Update</button>
      ) : (
        <button type="button" onClick={installApp} style={buttonStyle}>Install</button>
      )}
      <button
        type="button"
        aria-label="Dismiss PWA prompt"
        onClick={() => { setInstallPrompt(null); setUpdateRegistration(null) }}
        style={{ ...buttonStyle, background: 'transparent', padding: 2 }}
      >
        Not now
      </button>
    </aside>
  )
}

const buttonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: 8,
  padding: '7px 10px',
  background: '#9167e9',
  color: '#fff',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}
