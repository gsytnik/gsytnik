import { useEffect, useState } from 'react'
import { AccountIcon, CloseIcon, MenuIcon, MoonIcon, SettingsIcon, SunIcon } from './icons.tsx'
import EllaBrand from './EllaBrand.tsx'
import { goToPath } from './navigate.ts'
import {
  findParentSection,
  getCachedSections,
  getSections,
  sectionPath,
  sectionSlugFromPath,
  type EllaSection,
} from './pages/ella/ellaApi.ts'
import type { Theme } from './theme.ts'

export type AppPage =
  | 'Home'
  | 'About'
  | 'Resume'
  | 'Contact'
  | 'Ella'
  | 'EllaHome'
  | 'EllaSection'
  | 'EllaSettings'
  | 'Login'

const sitePages = ['Home', 'Resume', 'Contact', 'Ella'] as const

function ThemeSwitch({
  theme,
  onToggle,
}: {
  theme: Theme
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      className="theme-switch"
      role="switch"
      aria-checked={theme === 'dark'}
      aria-label={theme === 'dark' ? 'Dark theme on' : 'Light theme on'}
      onClick={onToggle}
    >
      <span className="theme-switch-thumb" />
      <span className="theme-switch-sun">
        <SunIcon />
      </span>
      <span className="theme-switch-moon">
        <MoonIcon />
      </span>
    </button>
  )
}

function EllaBackLink({
  page,
  path,
  username,
  onGoHome,
}: {
  page: AppPage
  path: string
  username: string | null
  onGoHome: () => void
}) {
  const [sections, setSections] = useState<EllaSection[] | null>(() => getCachedSections())

  useEffect(() => {
    if (page !== 'EllaSection') {
      return
    }
    const cached = getCachedSections()
    if (cached) {
      setSections(cached)
      return
    }
    let cancelled = false
    void getSections()
      .then((tree) => {
        if (!cancelled) {
          setSections(tree)
        }
      })
      .catch(() => {
        /* keep prior / null — back falls through to Home */
      })
    return () => {
      cancelled = true
    }
  }, [page, path])

  if (!username) {
    return null
  }
  if (page === 'EllaSection') {
    const slug = sectionSlugFromPath(path)
    const parent = slug ? findParentSection(sections ?? [], slug) : null
    if (parent) {
      return (
        <button
          type="button"
          className="nav-ella-back"
          onClick={() => goToPath(sectionPath(parent.slug))}
        >
          ← {parent.name}
        </button>
      )
    }
  }
  if (page === 'EllaSettings' || page === 'EllaSection') {
    return (
      <button type="button" className="nav-ella-back" onClick={onGoHome}>
        ← Home
      </button>
    )
  }
  return (
    <a href="/" className="nav-ella-back">
      ← gsytnik.com
    </a>
  )
}

export function EllaAppNav({
  page,
  path,
  username,
  sessionReady,
  theme,
  onGoTo,
  onToggleTheme,
}: {
  page: AppPage
  path: string
  username: string | null
  sessionReady: boolean
  theme: Theme
  onGoTo: (name: AppPage) => void
  onToggleTheme: () => void
}) {
  const showTagline = page === 'EllaHome'
  const back = (
    <EllaBackLink
      page={page}
      path={path}
      username={username}
      onGoHome={() => onGoTo('EllaHome')}
    />
  )
  const brand = (
    <button
      type="button"
      className="nav-ella-brand"
      aria-label="Ella home"
      onClick={() => onGoTo('EllaHome')}
    >
      <EllaBrand heading="div" size="card" showTagline={showTagline} />
    </button>
  )
  const end = (
    <div className="nav-end">
      {sessionReady && username ? (
        <button
          type="button"
          className="nav-ella-settings"
          aria-current={page === 'EllaSettings' ? 'page' : undefined}
          aria-label="Settings"
          onClick={() => onGoTo('EllaSettings')}
        >
          <SettingsIcon />
        </button>
      ) : null}
      <ThemeSwitch theme={theme} onToggle={onToggleTheme} />
    </div>
  )

  return (
    <div className="nav-shell">
      <nav
        className="ella-app-nav"
        data-layout={showTagline ? 'home' : 'compact'}
      >
        {showTagline ? (
          <>
            <div className="nav-ella-top">
              <div className="nav-ella-start">{back}</div>
              {end}
            </div>
            {brand}
          </>
        ) : (
          <>
            <div className="nav-ella-start">{back}</div>
            {brand}
            {end}
          </>
        )}
      </nav>
    </div>
  )
}

export function SiteNav({
  page,
  username,
  sessionReady,
  theme,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onGoTo,
  onToggleTheme,
}: {
  page: AppPage
  username: string | null
  sessionReady: boolean
  theme: Theme
  menuOpen: boolean
  onToggleMenu: () => void
  onCloseMenu: () => void
  onGoTo: (name: AppPage) => void
  onToggleTheme: () => void
}) {
  const authLabel = username ? 'Account' : 'Login'
  const mobileTitle = page === 'Login' ? authLabel : page

  return (
    <>
      {menuOpen ? (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={onCloseMenu}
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
            onClick={onToggleMenu}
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
                onClick={() => onGoTo(name)}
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
                onClick={() => onGoTo('Login')}
              >
                <span className="nav-auth-label">{authLabel}</span>
                <span className="nav-auth-icon">
                  <AccountIcon />
                </span>
              </button>
            ) : null}
            <ThemeSwitch theme={theme} onToggle={onToggleTheme} />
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
              onClick={() => onGoTo(name)}
            >
              {name}
            </button>
          ))}
          {sessionReady ? (
            <button
              type="button"
              aria-current={page === 'Login' ? 'page' : undefined}
              onClick={() => onGoTo('Login')}
            >
              {authLabel}
            </button>
          ) : null}
        </div>
      </div>
    </>
  )
}
