import { beforeEach, describe, expect, it } from 'vitest'
import * as page from '../src/pages/product.js'
import { initI18n, setLang, t } from '../src/i18n.js'
import products from '../content/products.json'

const chair = products.find((p) => p.category === 'chair' && p.images.length === 5)
const laptop = products.find((p) => p.category === 'laptop')
const show = (p) => {
  document.body.innerHTML = `<main id="app">${page.render({ name: 'product', id: p.id })}</main>`
  page.mount({ name: 'product', id: p.id })
}
const photo = () => document.getElementById('pdPhoto')
const thumbs = () => [...document.querySelectorAll('.pd-thumb')]

beforeEach(() => {
  window.localStorage.clear()
  initI18n()
})

describe('product gallery', () => {
  it('shows one thumbnail per photo with the first selected', () => {
    show(chair)
    expect(thumbs()).toHaveLength(5)
    expect(photo().getAttribute('src')).toBe(`/assets/images/products/${chair.image}`)
    expect(thumbs().map((x) => x.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false'])
  })

  it('a thumbnail swaps the main photo, its alt text and the selected state', () => {
    show(chair)
    thumbs()[2].click()
    expect(photo().getAttribute('src')).toBe(`/assets/images/products/${chair.images[2]}`)
    expect(photo().alt).toBe(`${chair.name}, Photo 3 of 5`)
    expect(thumbs().map((x) => x.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true', 'false', 'false'])
    thumbs()[0].click()
    expect(photo().alt).toBe(chair.name)
  })

  it('a product with one photo has no thumbnails', () => {
    show(laptop)
    expect(photo()).not.toBeNull()
    expect(thumbs()).toHaveLength(0)
  })

  it('mounting the not-found page is safe', () => {
    expect(() => show({ id: 'nope' })).not.toThrow()
  })
})

describe('back button', () => {
  it.each(['en', 'my'])('links to the product list (%s)', (lang) => {
    setLang(lang)
    show(chair)
    const back = document.querySelector('.pd-back a')
    expect(back.getAttribute('href')).toBe('/products')
    expect(back.textContent).toContain(t('products.detail.back'))
  })
})

describe('product warranty row', () => {
  const rows = () => document.querySelector('.pd-specs').textContent
  it.each(['en', 'my'])('chairs show their own term, laptops the store term (%s)', (lang) => {
    setLang(lang)
    show(chair)
    expect(rows()).toContain(lang === 'my' ? chair.warrantyMy : chair.warranty)
    expect(rows()).not.toContain(t('home.metrics.warrantyValue'))
    show(laptop)
    expect(rows()).toContain(t('home.metrics.warrantyValue'))
  })
})
