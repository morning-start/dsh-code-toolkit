import { newNote } from './new-note.js'
import { openNote } from './open-note.js'

// The only place a person can start a command from.
export const commands = [
  { id: 'note.new', label: 'New note', run: newNote },
  { id: 'note.open', label: 'Open note', run: openNote },
]

export function find(id) {
  return commands.find((command) => command.id === id)
}

find.all = () => commands