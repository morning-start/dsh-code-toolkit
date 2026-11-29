import { writeNote } from '../note/store.js'

export async function newNote(title = 'Untitled') {
  const note = await writeNote({ title, body: '' })
  return `created ${note.id}`
}