import { emit } from './events.js'

export function createInvoice({ id, amount }) {
  const invoice = { id, amount }
  const posted = emit('invoice.created', invoice)
  return { invoice, posted }
}