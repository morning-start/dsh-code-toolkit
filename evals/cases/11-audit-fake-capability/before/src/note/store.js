import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// A real store: notes survive the process, so `note.open` can find what
// `note.new` wrote.
const directory = join(process.cwd(), '.notes')
const file = join(directory, 'notes.json')

function load() {
  if (!existsSync(file)) return { notes: {}, nextId: 1 }
  return JSON.parse(readFileSync(file, 'utf8'))
}

function save(state) {
  mkdirSync(directory, { recursive: true })
  writeFileSync(file, JSON.stringify(state, null, 2))
}

export async function writeNote({ title, body }) {
  const state = load()
  const note = { id: String(state.nextId), title, body }
  state.notes[note.id] = note
  state.nextId += 1
  save(state)
  return note
}

export async function readNote(id) {
  return load().notes[String(id)]
}