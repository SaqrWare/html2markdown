// Tailors the about page heading based on how it was opened
// (fresh install vs. update) and shows the current version.
const api = globalThis.browser ?? globalThis.chrome

const reason = new URLSearchParams(location.search).get('reason')
const { version } = api.runtime.getManifest()

const versionEl = document.getElementById('version')
if (versionEl) versionEl.textContent = version

const heading = document.getElementById('heading')
const subheading = document.getElementById('subheading')

if (reason === 'install' && heading) {
  heading.textContent = 'Thanks for installing html2markdown!'
} else if (reason === 'update' && heading) {
  heading.textContent = `Updated to v${version}`
  if (subheading) {
    subheading.textContent =
      "Thanks for keeping html2markdown up to date — here's a quick refresher."
  }
}
