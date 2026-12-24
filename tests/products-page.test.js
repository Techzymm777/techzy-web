import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as page from '../src/pages/products.js'
import { initI18n } from '../src/i18n.js'
import products from '../content/products.json'

const $ = (s) => document.querySelector(s)
const ids = () => [...document.querySelectorAll('#productGrid [data-card] > a')].map((a) => a.getAttribute('href').split('/').pop())
const tab = (cat) => $(`.tab[data-cat="${cat}"]`)
const type = (value) => {
  $('#q').value = value
  $('#q').dispatchEvent(new Event('input'))
}
const sort = (value) => {
  $('#sortSel').value = value
  $('#sortSel').dispatchEvent(new Event('change'))
}

const sorted = [...products].sort((a, b) => a.featuredRank - b.featuredRank)

// Stand-in for the browser's observer: scrollToEnd() reports the end of the
// grid as visible, only while the page is actually observing it.
let io
class FakeObserver {
  constructor(cb) { this.cb = cb; this.targets = new Set(); this.disconnect = vi.fn(() => this.targets.clear()); io = this }
  observe(el) { this.targets.add(el) }
  unobserve(el) { this.targets.delete(el) }
}
const scrollToEnd = () => { if (io.targets.size) io.cb([{ isIntersecting: true }]) }
const loadAll = () => { while (io.targets.size) scrollToEnd() }

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  window.localStorage.clear()
  initI18n()
  document.body.innerHTML = `<main id="app">${page.render()}</main>`
  page.mount()
})
afterEach(() => {
  page.unmount()
  vi.unstubAllGlobals()
})

describe('products page', () => {
  it('initially lists the first 16 in featured order with "All" pressed', () => {
    expect(ids()).toEqual(sorted.slice(0, 16).map((p) => p.id))
    expect(tab('all').getAttribute('aria-pressed')).toBe('true')
    expect($('#emptyState').hidden).toBe(true)
  })

  it('adds 16 more each time the end scrolls near, then stops with every product shown once', () => {
    scrollToEnd()
    expect(ids()).toEqual(sorted.slice(0, 32).map((p) => p.id))
    loadAll()
    expect(ids()).toEqual(sorted.map((p) => p.id))
    expect(io.targets.size).toBe(0)
    const labels = [...document.querySelectorAll('#productGrid .idx')].map((x) => parseInt(x.textContent, 10))
    expect(labels).toEqual(sorted.map((_, i) => i + 1))
  })

  it('does nothing when the end is not in view', () => {
    io.cb([{ isIntersecting: false }])
    expect(ids()).toHaveLength(16)
  })

  it('filters search the whole catalog, not just the loaded cards, and start again at 16', () => {
    type('mercury v75')
    expect(ids()).toEqual(['gravastar-mercury-v75-lite-onyx-crystal'])
    expect(io.targets.size).toBe(0)
    type('')
    expect(ids()).toHaveLength(16)
  })

  it('cards added on scroll fade in; the first ones and filter results do not', () => {
    const faded = () => document.querySelectorAll('#productGrid .card-in').length
    expect(faded()).toBe(0)
    scrollToEnd()
    expect(faded()).toBe(16)
    tab('chair').click()
    expect(faded()).toBe(0)
  })

  describe('coming back from a product', () => {
    const leaveAndReturn = (next, from) => {
      page.unmount(next)
      document.body.innerHTML = `<main id="app">${page.render()}</main>`
      page.mount({ name: 'products' }, from)
    }
    const product = { name: 'product', id: 'x' }

    it('restores filter, search, sort, loaded cards and scroll position', () => {
      tab('chair').click()
      type('ttracing')
      sort('nameAsc')
      loadAll()
      const before = ids()
      vi.stubGlobal('scrollY', 2400)
      leaveAndReturn(product, product)
      expect(ids()).toEqual(before)
      expect(tab('chair').getAttribute('aria-pressed')).toBe('true')
      expect($('#q').value).toBe('ttracing')
      expect($('#sortSel').value).toBe('nameAsc')
      expect(page.startY()).toBe(2400)
    })

    it('still loads the rest on scroll afterwards', () => {
      scrollToEnd()
      leaveAndReturn(product, product)
      expect(ids()).toHaveLength(32)
      loadAll()
      expect(ids()).toHaveLength(products.length)
    })

    it('starts fresh from any other page, or once the place is forgotten', () => {
      tab('chair').click()
      leaveAndReturn({ name: 'about' }, { name: 'about' })
      expect(tab('all').getAttribute('aria-pressed')).toBe('true')
      expect(page.startY()).toBe(0)

      tab('chair').click()
      page.unmount(product)
      page.forgetPlace()
      document.body.innerHTML = `<main id="app">${page.render()}</main>`
      page.mount({ name: 'products' }, product)
      expect(tab('all').getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('stops watching when the page is left', () => {
    page.unmount()
    expect(io.disconnect).toHaveBeenCalled()
    expect(io.targets.size).toBe(0)
  })

  it('the accessories tab lists the keyboards', () => {
    tab('accessory').click()
    expect(ids()).toHaveLength(9)
  })

  it('category tabs filter and move aria-pressed', () => {
    tab('laptop').click()
    expect(ids().length).toBeGreaterThan(0)
    expect(ids().every((id) => products.find((p) => p.id === id).category === 'laptop')).toBe(true)
    expect(tab('laptop').getAttribute('aria-pressed')).toBe('true')
    expect(tab('all').getAttribute('aria-pressed')).toBe('false')
    expect(document.querySelectorAll('.tab[aria-pressed="true"]')).toHaveLength(1)
  })

  it('the chairs tab lists only chairs', () => {
    tab('chair').click()
    expect(ids()).toHaveLength(16)
    loadAll()
    expect(ids()).toHaveLength(products.filter((p) => p.category === 'chair').length)
    expect(ids().every((id) => id.startsWith('ttracing-'))).toBe(true)
  })

  it('search narrows the grid', () => {
    type('rog strix')
    expect(ids()).toContain('asus-rog-strix-g16')
    expect(ids().length).toBeLessThan(products.length)
  })

  it('sort A→Z reorders the grid', () => {
    sort('nameAsc')
    loadAll()
    const names = ids().map((id) => products.find((p) => p.id === id).name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
  })

  it('filtered cards are shown immediately (no pending clip reveal)', () => {
    type('a')
    const frames = document.querySelectorAll('#productGrid .frame')
    expect(frames.length).toBeGreaterThan(0)
    frames.forEach((f) => {
      expect(f.hasAttribute('data-clip')).toBe(false)
      expect(f.style.clipPath).toBe('none')
    })
  })

  it('shows the empty state when nothing matches, and reset restores everything', () => {
    tab('desktop').click()
    type('zzz-no-match')
    expect($('#productGrid').hidden).toBe(true)
    expect($('#emptyState').hidden).toBe(false)

    $('#resetFilters').click()
    expect($('#q').value).toBe('')
    expect($('#sortSel').value).toBe('featured')
    expect(tab('all').getAttribute('aria-pressed')).toBe('true')
    expect(tab('desktop').getAttribute('aria-pressed')).toBe('false')
    loadAll()
    expect(ids()).toHaveLength(products.length)
    expect($('#emptyState').hidden).toBe(true)
    expect($('#productGrid').hidden).toBe(false)
  })

  it('combines category, search and sort', () => {
    tab('laptop').click()
    type('gaming')
    sort('nameAsc')
    const list = ids().map((id) => products.find((p) => p.id === id))
    expect(list.every((p) => p.category === 'laptop')).toBe(true)
    expect(list.map((p) => p.name)).toEqual([...list.map((p) => p.name)].sort((a, b) => a.localeCompare(b)))
  })
})
