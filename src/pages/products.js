import products from '../../content/products.json'
import { t } from '../i18n.js'
import { esc } from '../escape.js'
import { cardHTML } from './card.js'
import { filterProducts, sortProducts } from '../catalog.js'

// Cards rendered up front, and added by each press of "See more".
export const BATCH = 12

const TABS = [
  ['all', 'products.filters.all'],
  ['laptop', 'products.filters.laptops'],
  ['desktop', 'products.filters.desktops'],
  ['chair', 'products.filters.chairs'],
  ['accessory', 'products.filters.accessories'],
]

const cardsHTML = (list, from) => list.slice(from, from + BATCH).map((p, i) => cardHTML(p, from + i, 'h2')).join('')

// Where the visitor was in the list when they opened a product, so coming
// back keeps their filters, loaded cards and scroll position.
let place = null
let snapshot = null
let y = 0
export const startY = () => y
export function forgetPlace() {
  place = null
}

export function render() {
  const list = sortProducts(products, 'featured')
  return `
  <section class="page-head">
    <div class="wrap">
      <span class="label" data-reveal>${t('products.hero.kicker')}</span>
      <h1 class="display split">${t('products.hero.title')}</h1>
      <p class="lede muted" data-reveal>${t('products.hero.lede')}</p>
    </div>
  </section>
  <section class="wrap" style="padding-bottom:var(--s16)">
    <div class="toolbar" data-reveal>
      <div class="tabs" role="group" aria-label="${TABS.map(([, label]) => t(label)).join(' / ')}">
        ${TABS.map(([key, label], i) => `<button class="tab" type="button" data-cat="${key}" aria-pressed="${i === 0}">${t(label)}</button>`).join('')}
      </div>
      <div class="toolbar-controls">
        <label class="search">
          <span class="label">${t('products.filters.searchLabel')}</span>
          <input id="q" type="search" aria-label="${esc(t('products.filters.searchLabel'))}" placeholder="${esc(t('products.filters.searchPlaceholder'))}">
        </label>
        <label class="sort">
          <span class="label">${t('products.filters.sortLabel')}</span>
          <select id="sortSel" aria-label="${esc(t('products.filters.sortLabel'))}">
            <option value="featured">${t('products.sort.featured')}</option>
            <option value="nameAsc">${t('products.sort.nameAsc')}</option>
          </select>
        </label>
      </div>
    </div>
    <div class="grid-products" id="productGrid">${cardsHTML(list, 0)}</div>
    <div class="grid-more" id="gridMore"${list.length > BATCH ? '' : ' hidden'}><button class="btn" type="button" id="seeMore"><span>${t('products.list.more')}</span></button></div>
    <div class="empty" id="emptyState" hidden>
      <h2 class="title">${t('products.empty.title')}</h2>
      <p class="muted">${t('products.empty.body')}</p>
      <button class="btn" type="button" id="resetFilters" style="margin-top:var(--s3)"><span>${t('products.empty.reset')}</span></button>
    </div>
  </section>`
}

export function mount(_route, from) {
  const grid = document.getElementById('productGrid')
  const empty = document.getElementById('emptyState')
  const q = document.getElementById('q')
  const sortSel = document.getElementById('sortSel')
  const tabs = [...document.querySelectorAll('.tab')]
  const more = document.getElementById('gridMore')
  let category = 'all'
  let list = sortProducts(products, 'featured')

  // Cards added after the entry reveals already ran are shown immediately
  // instead of being left in the hidden pre-reveal state.
  const append = (animate = false) => {
    const from = grid.children.length
    grid.insertAdjacentHTML('beforeend', cardsHTML(list, from))
    ;[...grid.children].slice(from).forEach((card) => {
      if (animate) card.classList.add('card-in')
      const frame = card.querySelector('[data-clip]')
      frame.removeAttribute('data-clip')
      frame.style.clipPath = 'none'
    })
  }
  const updateMore = () => {
    more.hidden = grid.children.length >= list.length
  }

  const apply = () => {
    list = sortProducts(filterProducts(products, { category, term: q.value }), sortSel.value)
    grid.innerHTML = ''
    append()
    const none = list.length === 0
    grid.hidden = none
    empty.hidden = !none
    updateMore()
  }

  document.getElementById('seeMore').addEventListener('click', () => {
    const from = grid.children.length
    append(true)
    updateMore()
    // The button moves down or disappears: carry keyboard focus to the first new card.
    grid.children[from]?.querySelector('a').focus({ preventScroll: true })
  })

  const pick = (key) => {
    category = key
    tabs.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.cat === key)))
  }
  tabs.forEach((tab) =>
    tab.addEventListener('click', () => {
      pick(tab.dataset.cat)
      apply()
    }),
  )
  q.addEventListener('input', apply)
  sortSel.addEventListener('change', apply)
  document.getElementById('resetFilters').addEventListener('click', () => {
    q.value = ''
    sortSel.value = 'featured'
    pick('all')
    apply()
  })

  snapshot = () => ({ category, term: q.value, sort: sortSel.value, count: grid.children.length, y: window.scrollY })
  y = 0
  if (place && from?.name === 'product') {
    pick(place.category)
    q.value = place.term
    sortSel.value = place.sort
    apply()
    while (grid.children.length < Math.min(place.count, list.length)) append()
    updateMore()
    y = place.y
  }
  place = null
}

export function unmount(next) {
  place = next?.name === 'product' ? snapshot?.() : null
  snapshot = null
}
