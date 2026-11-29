import { appendInvoice } from '../../ledger/store.js'

export function postInvoice({ id, amount }) {
  return appendInvoice({ ledgerId: `L-${id}`, amount, posted: true })
}