// Opens the About / welcome page after a fresh install or an update.
// Works as a Chrome MV3 service worker and a Firefox background script.
const api = globalThis.browser ?? globalThis.chrome

api.runtime.onInstalled.addListener(({ reason }) => {
  if (reason !== 'install' && reason !== 'update') return
  api.tabs.create({
    url: api.runtime.getURL(`src/about/about.html?reason=${reason}`),
  })
})
