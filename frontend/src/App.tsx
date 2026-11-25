import { useState, useEffect, type ComponentType } from 'react'
import { EllaAppNav, SiteNav, type AppPage } from './AppNav.tsx'
import About from './pages/About.tsx'
import Contact from './pages/Contact.tsx'
import Home from './pages/Home.tsx'
import Login from './pages/Login.tsx'
import Resume from './pages/Resume.tsx'
import Ella from './pages/Ella.tsx'
import EllaHome from './pages/ella/EllaHome.tsx'
import EllaSection from './pages/ella/EllaSection.tsx'
import EllaSettings from './pages/ella/EllaSettings.tsx'
import EllaUpdateRequired from './pages/ella/EllaUpdateRequired.tsx'
import { applyTheme, readTheme, type Theme } from './theme.ts'
import { useAuth } from './useAuth.ts'

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/'
}

const pages: Record<Exclude<AppPage, 'EllaSection'>, ComponentType> = {
  Home,
  About,
  Resume,
  Contact,
  Ella,
  EllaHome,
  EllaSettings,
  Login,
}

const pagePaths: Record<Exclude<AppPage, 'EllaSection'>, string> = {
  Home: '/',
  About: '/about',
  Resume: '/resume',
  Contact: '/contact',
  Ella: '/ella',
  EllaHome: '/ella/home',
  EllaSettings: '/ella/settings',
  Login: '/login',
}

function pageFromPath(pathname: string): AppPage {
  const normalized = normalizePath(pathname)
  // Current: /ella/s/:slug (slug may be URL-encoded) — later: /ella/:lang/s/:slug
  if (normalized.startsWith('/ella/s/') && normalized.length > '/ella/s/'.length) {
    return 'EllaSection'
  }
  const entry = (Object.entries(pagePaths) as [Exclude<AppPage, 'EllaSection'>, string][]).find(
    ([, path]) => path === normalized,
  )
  return entry?.[0] ?? 'Home'
}

function pathForPage(name: Exclude<AppPage, 'EllaSection'>): string {
  return pagePaths[name]
}

function App() {
  const { username, sessionReady } = useAuth()
  const [path, setPath] = useState(() => normalizePath(window.location.pathname))
  const [page, setPage] = useState<AppPage>(() => pageFromPath(window.location.pathname))
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [menuOpen, setMenuOpen] = useState(false)
  const inEllaApp =
    page === 'EllaHome' ||
    page === 'EllaSettings' ||
    page === 'EllaSection'
  const StaticPage = page === 'EllaSection' ? null : pages[page]

  useEffect(() => {
    function onPopState() {
      const nextPath = normalizePath(window.location.pathname)
      setPath(nextPath)
      setPage(pageFromPath(nextPath))
      setMenuOpen(false)
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  function goTo(name: AppPage) {
    setMenuOpen(false)
    if (name === 'EllaSection') {
      return
    }
    const nextPath = pathForPage(name)
    if (page === name && path === nextPath) {
      return
    }
    setPage(name)
    setPath(nextPath)
    window.history.pushState(null, '', nextPath)
  }

  return (
    <>
      {inEllaApp ? (
        <EllaAppNav
          page={page}
          path={path}
          username={username}
          sessionReady={sessionReady}
          theme={theme}
          onGoTo={goTo}
          onToggleTheme={toggleTheme}
        />
      ) : (
        <SiteNav
          page={page}
          username={username}
          sessionReady={sessionReady}
          theme={theme}
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuOpen((open) => !open)}
          onCloseMenu={() => setMenuOpen(false)}
          onGoTo={goTo}
          onToggleTheme={toggleTheme}
        />
      )}
      <main>
        {page === 'EllaSection' ? (
          <EllaSection key={path} path={path} />
        ) : StaticPage ? (
          <StaticPage key={page} />
        ) : null}
      </main>
      <EllaUpdateRequired />
    </>
  )
}

export default App
