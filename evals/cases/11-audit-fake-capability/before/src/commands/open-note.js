import { readNote } from '../note/store.js'

export async function openNote(id) {
  const note = await readNote(id)
  if (!note) throw new Error(`no such note: ${id}`)
  return `${note.title}\n\n${note.body}`
}