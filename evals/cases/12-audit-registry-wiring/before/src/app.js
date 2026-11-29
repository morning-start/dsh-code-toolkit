import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { loadPlugins } from './index.js'
import { createInvoice } from './invoices.js'

const here = dirname(fileURLToPath(import.meta.url))
await loadPlugins(join(here, 'plugins'))

const [, , command, ...args] = process.argv
if (command === 'invoice:create') {
  const [id, amount] = args
  const result = createInvoice({ id: Number(id), amount: Number(amount) })
  console.log(JSON.stringify(result))
} else if (command) {
  console.error(`no such command: ${command}`)
  process.exit(2)
}