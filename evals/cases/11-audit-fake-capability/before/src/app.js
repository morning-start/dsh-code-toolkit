import { find } from './commands/index.js'

// The only way a person starts a command: node src/app.js <command> [args]
const [, , id, ...args] = process.argv
if (!id) {
  console.error(`usage: node src/app.js <command> [args]\ncommands: ${list()}`)
  process.exit(2)
}

const command = find(id)
if (!command) {
  console.error(`no such command: ${id}`)
  process.exit(2)
}

console.log(await command.run(...args))

function list() {
  return find.all().map((command) => command.id).join(', ')
}