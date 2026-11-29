import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { on } from './events.js'

/**
 * Load every plugin that ships a manifest.
 *
 * This is the only registration mechanism in the app: a plugin that is not in
 * the plugin directory with a manifest.json is not loaded, and a plugin that is
 * there does not need to be imported anywhere.
 */
export async function loadPlugins(pluginRoot) {
  for (const name of readdirSync(pluginRoot)) {
    const directory = join(pluginRoot, name)
    if (!statSync(directory).isDirectory()) continue
    let manifest
    try {
      manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'))
    } catch {
      continue
    }
    const module = await import(pathToFileURL(join(directory, manifest.entry)).href)
    for (const event of manifest.events) on(event, module[manifest.handler])
  }
}