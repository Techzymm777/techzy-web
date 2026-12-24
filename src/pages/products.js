import products from '../../content/products.json'
import { t } from '../i18n.js'
import { esc } from '../escape.js'
import { cardHTML } from './card.js'
import { filterProducts, sortProducts } from '../catalog.js'

// Cards rendered up front, and added each time the end of the grid scrolls near.
export const BATCH = 16

const TABS = [
  ['all', 'products.filters.all'],
  ['laptop', 'products.filters.laptops'],
  ['desktop', 'products.filters.desktops'],
  ['chair', 'products.filters.chairs'],
  ['accessory', 'products.filters.accessories'],
]

const cardsHTML = (list, from) => list.slice(from, from + BATCH).map((p, i) => cardHTML(p, from + i, 'h2')).join('')

let observer = null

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
    <div id="gridEnd" aria-hidden="true"></div>
    <div class="empty" id="emptyState" hidden>
      <h2 class="title">${t('products.empty.title')}</h2>
      <p class="muted">${t('products.empty.body')}</p>
      <button class="btn" type="button" id="resetFilters" style="margin-top:var(--s3)"><span>${t('products.empty.reset')}</span></button>
    </div>
  </section>`
}

export function mount() {
  const grid = document.getElementById('productGrid')
  const empty = document.getElementById('emptyState')
  const q = document.getElementById('q')
  const sortSel = document.getElementById('sortSel')
  const tabs = [...document.querySelectorAll('.tab')]
  const end = document.getElementById('gridEnd')
  let category = 'all'
  let list = sortProducts(products, 'featured')

  // Cards added after the entry reveals already ran are shown immediately
  // instead of being left in the hidden pre-reveal state.
  const append = () => {
    const from = grid.children.length
    grid.insertAdjacentHTML('beforeend', cardsHTML(list, from))
    ;[...grid.children].slice(from).forEach((card) => {
      const frame = card.querySelector('[data-clip]')
      frame.removeAttribute('data-clip')
      frame.style.clipPath = 'none'
    })
  }
  // Re-observing makes the observer report again when the end of the grid is
  // still in view after a batch (tall screens, short result lists).
  const watch = () => {
    observer?.unobserve(end)
    if (grid.children.length < list.length) observer?.observe(end)
  }

  const apply = () => {
    list = sortProducts(filterProducts(products, { category, term: q.value }), sortSel.value)
    grid.innerHTML = ''
    append()
    const none = list.length === 0
    grid.hidden = none
    empty.hidden = !none
    watch()
  }

  observer?.disconnect()
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      append()
      watch()
    },
    { rootMargin: '800px 0px' }, // start before the visitor reaches the end
  )
  watch()

  tabs.forEach((tab) =>
    tab.addEventListener('click', () => {
      tabs.forEach((x) => x.setAttribute('aria-pressed', 'false'))
      tab.setAttribute('aria-pressed', 'true')
      category = tab.dataset.cat
      apply()
    }),
  )
  q.addEventListener('input', apply)
  sortSel.addEventListener('change', apply)
  document.getElementById('resetFilters').addEventListener('click', () => {
    q.value = ''
    sortSel.value = 'featured'
    category = 'all'
    tabs.forEach((x, i) => x.setAttribute('aria-pressed', String(i === 0)))
    apply()
  })
}

export function unmount() {
  observer?.disconnect()
  observer = null
}
