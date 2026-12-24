import products from '../../content/products.json'
import { t } from '../i18n.js'
import { esc } from '../escape.js'
import { getProductText } from './card.js'
import { forgetPlace } from './products.js'
import * as notFound from './not-found.js'

const src = (file) => `/assets/images/products/${esc(file)}`

// Main photo plus thumbnails. A product with one photo gets no thumbnails.
function galleryHTML(p, name) {
  const photos = p.images || [p.image]
  const many = photos.length > 1
  const label = (i) => esc(t('products.gallery.photo', { n: i + 1, total: photos.length }))
  return `
    <div class="pd-gallery">
      <div class="frame ${many ? 'frame-fit ' : ''}pd-photo" data-clip><img id="pdPhoto" src="${src(photos[0])}" alt="${esc(name)}"></div>
      ${many ? `<div class="pd-thumbs" role="group" aria-label="${esc(t('products.gallery.aria', { name }))}">
        ${photos.map((f, i) => `<button class="pd-thumb" type="button" data-photo="${src(f)}" aria-label="${label(i)}" aria-pressed="${i === 0}"><img src="${src(f)}" alt="" width="600" height="600"></button>`).join('')}
      </div>` : ''}
    </div>`
}

// One template serves the whole catalog, driven by product data.
export function render(route) {
  const p = products.find((x) => x.id === route.id)
  if (!p) return notFound.render()
  const pt = getProductText(p)
  return `
  <section class="page-head">
    <div class="wrap">
      <div class="pd-back" data-reveal><a class="btn" href="/products"><span><i aria-hidden="true">←</i> ${t('products.detail.back')}</span></a></div>
      <span class="label" data-reveal>${esc(pt.badge)}</span>
      <h1 class="display split">${esc(pt.name)}</h1>
    </div>
  </section>
  <section class="wrap section pd-grid" style="padding-top:0">
    ${galleryHTML(p, pt.name)}
    <div>
      <p class="lede" data-reveal>${esc(pt.desc)}</p>
      <table class="pd-specs" data-reveal>
        <tbody>
          ${pt.specs.map((s, i) => `<tr><td>${String(i + 1).padStart(2, '0')}</td><td>${esc(s)}</td></tr>`).join('')}
          <tr><td>${t('home.metrics.warrantyLabel')}</td><td>${pt.warranty ? esc(pt.warranty) : t('home.metrics.warrantyValue')}</td></tr>
          <tr><td>${t('home.metrics.shippingLabel')}</td><td>${t('home.metrics.shippingValue')}</td></tr>
          <tr><td>${t('home.metrics.supportLabel')}</td><td>${t('home.metrics.supportValue')}</td></tr>
        </tbody>
      </table>
      <div class="pd-actions" data-reveal>
        <a class="btn solid" href="/contact" aria-label="${esc(t('products.card.askAria', { name: pt.name }))}"><span>${t('products.card.ask')}</span></a>
      </div>
    </div>
  </section>`
}

export function mount() {
  const photo = document.getElementById('pdPhoto')
  const thumbs = [...document.querySelectorAll('.pd-thumb')]
  if (!photo) return
  const name = photo.alt
  thumbs.forEach((thumb, i) =>
    thumb.addEventListener('click', () => {
      photo.src = thumb.dataset.photo
      photo.alt = i === 0 ? name : `${name}, ${thumb.getAttribute('aria-label')}`
      thumbs.forEach((x) => x.setAttribute('aria-pressed', String(x === thumb)))
    }),
  )
}

// Leaving for anywhere but the list means the visitor is done with it.
export function unmount(next) {
  if (!['products', 'product'].includes(next?.name)) forgetPlace()
}
