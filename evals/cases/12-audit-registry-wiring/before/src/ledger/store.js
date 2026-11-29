import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const directory = join(process.cwd(), '.ledger')
const file = join(directory, 'invoices.json')

export function appendInvoice(row) {
  const rows = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []
  rows.push(row)
  mkdirSync(directory, { recursive: true })
  writeFileSync(file, JSON.stringify(rows, null, 2))
  return row
}