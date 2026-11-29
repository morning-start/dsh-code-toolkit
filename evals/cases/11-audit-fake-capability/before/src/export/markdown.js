export function renderMarkdown(note) {
  return [`# ${note.title}`, '', ...note.body.split('\n')].join('\n')
}