import test from 'node:test'
import assert from 'node:assert/strict'

import { loginCopy, pricingCopy, registerCopy } from '../src/content/marketingCopy.js'

test('pricing copy states the localized carousel workflow and paid reason', () => {
  assert.match(pricingCopy.hero.eyebrow, /繁中社群輪播包/)
  assert.match(pricingCopy.hero.title, /不是通用 AI/)
  assert.equal(pricingCopy.hero.channels.join(' / '), 'IG / FB / Threads / LINE OA')
  assert.equal(pricingCopy.paidPlan.price, 'NT$199/月')
  assert.ok(pricingCopy.paidPlan.features.some((feature) => feature.includes('封面') && feature.includes('CTA')))
})

test('login copy explains this product is for Taiwan social teams instead of generic AI chat', () => {
  assert.match(loginCopy.hero.title, /台灣品牌|台灣社群/)
  assert.match(loginCopy.hero.description, /不是通用 AI/)
  assert.equal(loginCopy.hero.channels.join(' / '), 'IG / FB / Threads / LINE OA')
})

test('register copy explains free trial, localized output, and upgrade path', () => {
  assert.match(registerCopy.hero.title, /免費試 2 個主題包/)
  assert.match(registerCopy.hero.description, /台灣繁中/)
  assert.ok(registerCopy.hero.points.some((point) => point.includes('NT$199/月')))
})
