import { useState } from 'react'
import { MoonIcon, SunIcon } from './icons.tsx'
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
            <span className="theme-switch-sun">
              <SunIcon />
            </span>
            <span className="theme-switch-moon">
              <MoonIcon />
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
