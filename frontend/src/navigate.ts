/** Soft-navigate so React stays mounted (no full reload / no remount of AuthProvider). */
export function goToPath(path: string) {
  if (window.location.pathname === path) {
    return
  }
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
