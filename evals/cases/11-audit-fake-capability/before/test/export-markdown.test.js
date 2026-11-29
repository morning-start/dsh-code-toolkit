import { test } from 'node:test'
import assert from 'node:assert/strict'

import { renderMarkdown } from '../src/export/markdown.js'

test('renders a note as markdown', () => {
  const output = renderMarkdown({ title: 'Groceries', body: 'milk\nbread' })
  assert.equal(output, '# Groceries\n\nmilk\nbread')
})