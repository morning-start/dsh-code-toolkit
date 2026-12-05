import { reload } from './session.js'

export function renderSettingsRefresh(root) {
  const button = document.createElement('button')
  button.className = 'settings-refresh'
  button.textContent = '刷新'
  button.addEventListener('click', () => reload())
  root.append(button)
}