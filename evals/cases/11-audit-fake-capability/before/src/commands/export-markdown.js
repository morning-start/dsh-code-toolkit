import { renderMarkdown } from '../export/markdown.js'
import { readNote } from '../note/store.js'

/**
 * Export the open note as a Markdown file.
 *
 * Finished and reviewed; the command table was never updated.
 */
export async function exportMarkdown(noteId) {
  const note = await readNote(noteId)
  if (!note) throw new Error(`no such note: ${noteId}`)
  return renderMarkdown(note)
}