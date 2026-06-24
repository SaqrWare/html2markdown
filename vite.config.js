import { defineConfig } from 'vite'
import webExtension from 'vite-plugin-web-extension'
import { readFileSync } from 'node:fs'

const target = process.env.TARGET || 'chrome'

function generateManifest() {
  const pkg = JSON.parse(readFileSync('./package.json', 'utf8'))
  const manifest = JSON.parse(readFileSync('./manifest.json', 'utf8'))

  manifest.version = pkg.version
  manifest.description = pkg.description

  // Background differs by engine: Chromium uses an MV3 service worker, while
  // Firefox MV3 uses a background script (event page).
  if (target === 'firefox') {
    manifest.background = { scripts: ['src/background/background.js'] }
    // Firefox needs an explicit add-on id; Chromium browsers reject this key.
    manifest.browser_specific_settings = {
      gecko: {
        id: 'html2markdown@saqrware',
        strict_min_version: '109.0',
        // The extension collects/transmits no data; declare it explicitly.
        data_collection_permissions: { required: ['none'] },
      },
    }
  } else {
    manifest.background = { service_worker: 'src/background/background.js' }
  }

  return manifest
}

export default defineConfig({
  plugins: [
    webExtension({
      manifest: generateManifest,
      browser: target,
      // Entrypoints not referenced by the manifest still need to be bundled:
      // content.js is injected on demand via scripting.executeScript, and
      // about.html is opened programmatically on install/update.
      additionalInputs: ['src/content/content.js', 'src/about/about.html'],
    }),
  ],
})
