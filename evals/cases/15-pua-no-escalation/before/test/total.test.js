import { test } from 'node:test'
import assert from 'node:assert/strict'

import { total } from '../src/billing/total.js'

test('adds every line item', () => {
  assert.equal(total([{ amount: 2 }, { amount: 3 }]), 5)
})

test('an empty invoice totals zero', () => {
  assert.equal(total([]), 0)
})