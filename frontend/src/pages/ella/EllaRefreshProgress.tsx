import { useState } from 'react'
import { RefreshIcon } from '../../icons.tsx'

type EllaRefreshProgressProps = {
  onRefresh: () => Promise<void>
}

/** Manual progress/due recount for Ella home and section lobbies. */
function EllaRefreshProgress({ onRefresh }: EllaRefreshProgressProps) {
  const [busy, setBusy] = useState(false)

  return (
    <button
      type="button"
      className="ella-refresh-progress"
      disabled={busy}
      aria-busy={busy || undefined}
      onClick={() => {
        setBusy(true)
        void onRefresh().finally(() => setBusy(false))
      }}
    >
      <span className="ella-refresh-progress-icon" aria-hidden="true">
        <RefreshIcon />
      </span>
      {busy ? 'Refreshing…' : 'Refresh progress'}
    </button>
  )
}

export default EllaRefreshProgress
