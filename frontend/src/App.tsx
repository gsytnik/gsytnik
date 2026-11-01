import { useState } from 'react'
import { AccountIcon, CloseIcon, MenuIcon, MoonIcon, SunIcon } from './icons.tsx'
import About from './pages/About.tsx'
import Contact from './pages/Contact.tsx'
import Home from './pages/Home.tsx'
import Login from './pages/Login.tsx'
import Resume from './pages/Resume.tsx'
import RuLearn from './pages/RuLearn.tsx'
import { applyTheme, readTheme, type Theme } from './theme.ts'
import { useAuth } from './auth.tsx'

const pages = {
  Home,
  About,
  Resume,
  Contact,
  RuLearn,
  Login,
}

const sitePages = ['Home', 'Resume', 'Contact', 'RuLearn'] as const

type Page = keyof typeof pages

function App() {
  const { username, sessionReady } = useAuth()
  const [page, setPage] = useState<Page>('Home')
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [menuOpen, setMenuOpen] = useState(false)
  const PageView = pages[page]
  const authLabel = username ? 'Account' : 'Login'
  const mobileTitle = page === 'Login' ? authLabel : page

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  function goTo(name: Page) {
    setPage(name)
    setMenuOpen(false)
  }

  return (
    <>
      {menuOpen ? (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}
      <div className="nav-shell">
        <nav>
          <button
            type="button"
            className="nav-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="nav-drawer"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
          <p className="nav-mobile-title">{mobileTitle}</p>
          <div className="nav-links nav-links-desktop">
            {sitePages.map((name) => (
              <button
                key={name}
                type="button"
                aria-current={page === name ? 'page' : undefined}
                onClick={() => goTo(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="nav-end">
            {sessionReady ? (
              <button
                type="button"
                className={username ? 'nav-auth nav-account' : 'nav-auth'}
                aria-current={page === 'Login' ? 'page' : undefined}
                aria-label={authLabel}
                onClick={() => goTo('Login')}
              >
                <span className="nav-auth-label">{authLabel}</span>
                <span className="nav-auth-icon">
                  <AccountIcon />
                </span>
              </button>
            ) : null}
            <button
              type="button"
              className="theme-switch"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Dark theme on' : 'Light theme on'}
              onClick={toggleTheme}
            >
              <span className="theme-switch-thumb" />
              <span className="theme-switch-sun">
                <SunIcon />
              </span>
              <span className="theme-switch-moon">
                <MoonIcon />
              </span>
            </button>
          </div>
        </nav>
        <div
          id="nav-drawer"
          className={menuOpen ? 'nav-drawer is-open' : 'nav-drawer'}
          hidden={!menuOpen}
        >
          {sitePages.map((name) => (
            <button
              key={name}
              type="button"
              aria-current={page === name ? 'page' : undefined}
              onClick={() => goTo(name)}
            >
              {name}
            </button>
          ))}
          {sessionReady ? (
            <button
              type="button"
              aria-current={page === 'Login' ? 'page' : undefined}
              onClick={() => goTo('Login')}
            >
              {authLabel}
            </button>
          ) : null}
        </div>
      </div>
      <main>
        <PageView />
      </main>
    </>
  )
}

export default App
