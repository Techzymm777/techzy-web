import './styles/tokens.css'
import './styles/base.css'
import './styles/motion.css'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { getLang, initI18n, t } from './i18n.js'
import { initRouter } from './router.js'
import { PAGES } from './pages/index.js'
import products from '../content/products.json'
import careers from '../content/careers.json'
import { getProductText } from './pages/card.js'
import { findPosting } from './careers.js'
import { getPostingText } from './pages/careers.js'
import { initShell } from './shell.js'
import { reducedMotion } from './motion/reduced.js'
import { applyReveals } from './motion/reveals.js'
import { transitionTo, runPreloader } from './motion/transitions.js'
import { initCursor } from './motion/cursor.js'
import { initSound } from './motion/sound.js'
import { initMagnetic, releaseMagnetic } from './motion/magnetic.js'
import { applyHead, getMeta } from './seo.js'

if (import.meta.env.PROD) {
  import('./amplitude-init.js')
}

// renderRoute sets the scroll position; the browser's own restoring on
// back/forward would move the old page before its place is remembered.
// Must come before ScrollTrigger registers: it re-applies the value it finds.
window.history.scrollRestoration = 'manual'
gsap.registerPlugin(ScrollTrigger)

const app = document.getElementById('app')
let currentRoute = { name: 'home' }
let pageCtx = null // gsap.context for the current page — revert() is the cleanup contract

// Myanmar tab titles, built from the localized page names. English uses the
// search-optimised titles from src/seo.js (the ones crawlers see).
function localTitle(route) {
  if (route.name === 'home') return 'Techzy'
  if (route.name === 'product') {
    const p = products.find((x) => x.id === route.id)
    return p ? `${getProductText(p).name} | Techzy` : `${t('notFound.title')} | Techzy`
  }
  if (route.name === 'careerDetail') {
    const p = findPosting(careers, route.id)
    return p ? `${getPostingText(p).title} | Techzy` : `${t('notFound.title')} | Techzy`
  }
  if (route.name === 'privacy') return `${PAGES.privacy.title()} | Techzy`
  if (route.name === 'terms') return `${PAGES.terms.title()} | Techzy`
  const key = { about: 'nav.about', products: 'nav.products', contact: 'nav.contact', careers: 'careers.hero.kicker', notFound: 'notFound.title' }[route.name]
  return `${t(key)} | Techzy`
}

let currentPage = null

export function renderRoute(route, initial = false) {
  const from = currentRoute
  currentRoute = route
  currentPage?.unmount?.(route) // page-owned resources: three.js scene, marquee tween
  releaseMagnetic() // the hovered button may be about to disappear
  if (pageCtx) {
    pageCtx.revert() // kill every tween + ScrollTrigger the old page created
    pageCtx = null
  }
  const page = PAGES[route.name] || PAGES.notFound
  currentPage = page
  app.innerHTML = page.render(route)
  page.mount?.(route, from)
  window.scrollTo(0, page.startY?.() ?? 0) // the product list reopens where it was left
  const meta = getMeta(route)
  applyHead(meta, getLang() === 'my' ? localTitle(route) : meta.title)
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const navName = { product: 'products', careerDetail: 'careers' }[route.name] || route.name
    const active = a.dataset.nav === navName
    if (active) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  pageCtx = applyReveals(app, initial)
}

export function getCurrentRoute() {
  return currentRoute
}

// Route changes run through the seal-cut veil; the first render happens
// instantly (the preloader covers it), and reduced motion swaps instantly.
let firstRender = true
let transitioning = false
function onRoute(route) {
  if (firstRender) {
    firstRender = false
    renderRoute(route, true)
    return
  }
  // The old page (with the link that had focus) is replaced wholesale, which
  // would drop keyboard focus back to <body>. Land it on <main> instead so
  // the tab order continues from the top of the new page.
  if (reducedMotion || transitioning) {
    renderRoute(route)
    app.focus({ preventScroll: true })
    return
  }
  transitioning = true
  transitionTo(
    () => {
      renderRoute(route)
      app.focus({ preventScroll: true })
    },
    () => {
      transitioning = false
    },
  )
}

initI18n()
initShell({ onLangChange: () => renderRoute(getCurrentRoute()) })
initSound()
initCursor()
initMagnetic()
initRouter(onRoute)
runPreloader()
