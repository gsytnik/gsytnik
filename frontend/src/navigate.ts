/** Soft-navigate so React stays mounted (no full reload / no remount of AuthProvider). */
export function goToPath(path: string) {
  if (window.location.pathname === path) {
    return
  }
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Minimal click shape so SPA helpers stay free of a React import. */
export type SpaLinkClickEvent = {
  defaultPrevented: boolean
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  preventDefault(): void
}

/**
 * Primary-button soft navigation. Leaves modifier / middle-clicks alone
 * so the browser can open a new tab or copy the URL.
 */
export function onSpaLinkClick(event: SpaLinkClickEvent, path: string) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }
  event.preventDefault()
  goToPath(path)
}
