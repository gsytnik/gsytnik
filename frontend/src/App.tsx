import { useState, useEffect } from 'react'
import { EllaAppNav, SiteNav, type AppPage } from './AppNav.tsx'
import About from './pages/About.tsx'
import Contact from './pages/Contact.tsx'
import Home from './pages/Home.tsx'
import Login from './pages/Login.tsx'
import Resume from './pages/Resume.tsx'
import Ella from './pages/Ella.tsx'
import EllaHome from './pages/ella/EllaHome.tsx'
import EllaSettings from './pages/ella/EllaSettings.tsx'
import { applyTheme, readTheme, type Theme } from './theme.ts'
import { useAuth } from './auth.tsx'

const pages = {
  Home,
  About,
  Resume,
  Contact,
  Ella,
  EllaHome,
  EllaSettings,
  Login,
} satisfies Record<AppPage, React.ComponentType>

const pagePaths: Record<AppPage, string> = {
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
  const normalized = pathname.replace(/\/+$/, '') || '/'
  const entry = (Object.entries(pagePaths) as [AppPage, string][]).find(
    ([, path]) => path === normalized,
  )
  return entry?.[0] ?? 'Home'
}

function pathForPage(name: AppPage): string {
  return pagePaths[name]
}

function App() {
  const { username, sessionReady } = useAuth()
  const [page, setPage] = useState<AppPage>(() => pageFromPath(window.location.pathname))
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [menuOpen, setMenuOpen] = useState(false)
  const PageView = pages[page]
  const inEllaApp = page === 'EllaHome' || page === 'EllaSettings'

  useEffect(() => {
    function onPopState() {
      setPage(pageFromPath(window.location.pathname))
      setMenuOpen(false)
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (inEllaApp) {
      setMenuOpen(false)
    }
  }, [inEllaApp])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  function goTo(name: AppPage) {
    setMenuOpen(false)
    if (page === name) return
    setPage(name)
    window.history.pushState(null, '', pathForPage(name))
  }

  return (
    <>
      {inEllaApp ? (
        <EllaAppNav
          page={page}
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
        <PageView />
      </main>
    </>
  )
}

export default App
