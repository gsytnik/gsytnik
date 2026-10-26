import { useState } from 'react'
import About from './pages/About.tsx'
import Contact from './pages/Contact.tsx'
import Home from './pages/Home.tsx'
import Login from './pages/Login.tsx'
import Resume from './pages/Resume.tsx'
import RuLearn from './pages/RuLearn.tsx'
import { applyTheme, readTheme, type Theme } from './theme.ts'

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
  const [page, setPage] = useState<Page>('Home')
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const PageView = pages[page]

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  return (
    <>
      <nav>
        <div className="nav-links">
          {sitePages.map((name) => (
            <button
              key={name}
              type="button"
              aria-current={page === name ? 'page' : undefined}
              onClick={() => setPage(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="nav-end">
          <button
            type="button"
            aria-current={page === 'Login' ? 'page' : undefined}
            onClick={() => setPage('Login')}
          >
            Login
          </button>
          <button
            type="button"
            className="theme-switch"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Dark theme on' : 'Light theme on'}
            onClick={toggleTheme}
          >
            <span className="theme-switch-thumb" />
            <span className="theme-switch-sun" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2.5v2.5M12 19v2.5M4.4 4.4l1.8 1.8M17.8 17.8l1.8 1.8M2.5 12H5M19 12h2.5M4.4 19.6l1.8-1.8M17.8 6.2l1.8-1.8" />
              </svg>
            </span>
            <span className="theme-switch-moon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z" />
              </svg>
            </span>
          </button>
        </div>
      </nav>
      <main>
        <PageView />
      </main>
    </>
  )
}

export default App
