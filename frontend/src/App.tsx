import { useState } from 'react'
import About from './pages/About.tsx'
import Contact from './pages/Contact.tsx'
import Home from './pages/Home.tsx'
import Login from './pages/Login.tsx'
import Resume from './pages/Resume.tsx'
import RuLearn from './pages/RuLearn.tsx'

const pages = {
  Home,
  About,
  Resume,
  Contact,
  RuLearn,
  Login,
}

const sitePages = ['Home', 'About', 'Resume', 'Contact', 'RuLearn'] as const

type Page = keyof typeof pages

function App() {
  const [page, setPage] = useState<Page>('Home')
  const PageView = pages[page]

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
        <button
          type="button"
          aria-current={page === 'Login' ? 'page' : undefined}
          onClick={() => setPage('Login')}
        >
          Login
        </button>
      </nav>
      <main>
        <PageView />
      </main>
    </>
  )
}

export default App
