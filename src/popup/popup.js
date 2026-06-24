import browser from 'webextension-polyfill'

const CONTENT_SCRIPT = 'src/content/content.js'

const selectBtn = document.getElementById('select')
const errorEl = document.getElementById('error')

function showError(message) {
  errorEl.textContent = message
  errorEl.hidden = false
}

selectBtn.addEventListener('click', async () => {
  errorEl.hidden = true
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) throw new Error('No active tab')

    await browser.scripting.executeScript({
      target: { tabId: tab.id },
      files: [CONTENT_SCRIPT],
    })

    // Close the popup so the user can interact with the page.
    window.close()
  } catch (err) {
    console.error('[html2markdown] injection failed:', err)
    showError("Can't run on this page. Open a normal web page and try again.")
  }
})

document.getElementById('about-link').addEventListener('click', (e) => {
  e.preventDefault()
  browser.tabs.create({ url: browser.runtime.getURL('src/about/about.html') })
  window.close()
})
