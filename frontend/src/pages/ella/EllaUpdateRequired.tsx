import { useEffect, useId, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import EllaBrand from '../../EllaBrand.tsx'
import { checkForPwaUpdate, setPwaRegistration } from './pwaUpdate.ts'

const UPDATE_CHECK_MS = 10 * 60 * 1000

function readLocalForceUpdateGate(): boolean {
  const host = window.location.hostname
  if (host !== 'localhost' && host !== '127.0.0.1') return false
  return new URLSearchParams(window.location.search).get('forceUpdateGate') === '1'
}

function clearForceUpdateGateParam() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('forceUpdateGate')) return
  url.searchParams.delete('forceUpdateGate')
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
}

function EllaUpdateRequired() {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const [updating, setUpdating] = useState(false)
  const [forcePreview, setForcePreview] = useState(readLocalForceUpdateGate)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      setPwaRegistration(registration)
      void registration?.update()
    },
  })
  const showGate = needRefresh || forcePreview

  useEffect(() => {
    const id = window.setInterval(() => {
      checkForPwaUpdate()
    }, UPDATE_CHECK_MS)

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        checkForPwaUpdate()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  useEffect(() => {
    if (!showGate) return
    panelRef.current?.focus()
  }, [showGate])

  if (!showGate) return null

  return (
    <div
      className="ella-update-gate"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-desc`}
    >
      <div ref={panelRef} className="ella-update-gate-panel" tabIndex={-1}>
        <EllaBrand heading="div" size="card" showTagline />
        <h2 id={titleId} className="ella-update-gate-title">
          Update required
        </h2>
        <p id={`${titleId}-desc`} className="ella-update-gate-copy">
          A newer version of Ella is ready. Update to keep studying.
        </p>
        <button
          type="button"
          className="ella-cta"
          disabled={updating}
          onClick={() => {
            if (forcePreview && !needRefresh) {
              setForcePreview(false)
              clearForceUpdateGateParam()
              return
            }
            setUpdating(true)
            void updateServiceWorker(true)
          }}
        >
          {updating ? 'Updating…' : 'Update Ella'}
        </button>
      </div>
    </div>
  )
}

export default EllaUpdateRequired
