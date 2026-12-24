import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import products from '../content/products.json'
import en from '../content/copy.en.json'
import my from '../content/copy.my.json'

describe('products catalog', () => {
  it('has 12 laptops, 32 chairs and 9 keyboards with unique ids', () => {
    expect(products.filter((p) => p.category === 'laptop')).toHaveLength(12)
    expect(products.filter((p) => p.category === 'chair')).toHaveLength(32)
    expect(products.filter((p) => p.category === 'accessory')).toHaveLength(9)
    expect(new Set(products.map((p) => p.id)).size).toBe(53)
  })

  it('every product has the required bilingual fields and no price', () => {
    for (const p of products) {
      for (const field of ['id', 'name', 'nameMy', 'category', 'badge', 'badgeMy', 'desc', 'descMy', 'image', 'featuredRank']) {
        expect(p[field], `${p.id}.${field}`).toBeDefined()
      }
      expect(Array.isArray(p.specs) && p.specs.length > 0, `${p.id}.specs`).toBe(true)
      expect(Array.isArray(p.specsMy) && p.specsMy.length > 0, `${p.id}.specsMy`).toBe(true)
      expect(p.price, `${p.id} must not have a price (quote-based catalog)`).toBeUndefined()
    }
  })

  it('every product image file exists', () => {
    for (const p of products) {
      if (p.images) expect(p.images[0], `${p.id}: first gallery photo is the main image`).toBe(p.image)
      for (const image of p.images || [p.image]) {
        expect(existsSync(resolve(__dirname, '../public/assets/images/products', image)), image).toBe(true)
      }
    }
  })

  it('no photo is used by two products', () => {
    const all = products.flatMap((p) => p.images || [p.image])
    expect(new Set(all).size).toBe(all.length)
  })

  it('chairs and keyboards state their own 1-year warranty, in both languages', () => {
    for (const p of products.filter((x) => x.category !== 'laptop')) {
      expect(p.warranty, p.id).toMatch(/^1 year/)
      expect(p.warrantyMy, p.id).toBeTruthy()
    }
  })
})

describe('copy dictionaries', () => {
  it('en and my have identical key sets', () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort())
  })
})
