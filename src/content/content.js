import { htmlToMarkdown } from '../lib/markdown.js'

// Re-injection: if the controller already exists, just restart selection.
if (window.__html2md__) {
  window.__html2md__.start()
} else {
  init()
}

function init() {
  const Z = '2147483647'
  let selectionHost = null
  let overlayEl = null
  let modalHost = null
  let hovered = null
  let selecting = false

  // ---- selection mode -----------------------------------------------------

  function onMouseMove(e) {
    const el = e.target
    if (!el || el === overlayEl) return
    hovered = el
    const r = el.getBoundingClientRect()
    overlayEl.style.transform = `translate(${r.left}px, ${r.top}px)`
    overlayEl.style.width = `${Math.max(r.width, 0)}px`
    overlayEl.style.height = `${Math.max(r.height, 0)}px`
    overlayEl.style.opacity = r.width && r.height ? '1' : '0'
  }

  function onClick(e) {
    if (modalHost) return
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()
    const target = hovered || e.target
    cancelSelection()
    let markdown
    try {
      markdown = htmlToMarkdown(target, location.href)
    } catch (err) {
      markdown = `> Conversion failed: ${err?.message || err}\n`
    }
    showResult(markdown)
  }

  function onKeyDown(e) {
    if (e.key !== 'Escape') return
    if (modalHost) {
      e.preventDefault()
      removeModal()
    } else if (selecting) {
      e.preventDefault()
      cancelSelection()
    }
  }

  function buildSelectionUI() {
    selectionHost = document.createElement('div')
    selectionHost.style.cssText = `all: initial; position: fixed; inset: 0; z-index: ${Z}; pointer-events: none;`
    const shadow = selectionHost.attachShadow({ mode: 'open' })
    shadow.innerHTML = `
      <style>
        .overlay {
          position: absolute; top: 0; left: 0;
          border: 2px solid #2563eb;
          background: rgba(37, 99, 235, 0.12);
          border-radius: 3px; opacity: 0;
          pointer-events: none;
          transition: transform 0.04s linear, width 0.04s linear, height 0.04s linear;
        }
        .hint {
          position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%);
          background: #111827; color: #fff;
          font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          padding: 8px 14px; border-radius: 999px;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3); white-space: nowrap;
        }
        .hint b { color: #93c5fd; }
      </style>
      <div class="overlay"></div>
      <div class="hint">Click an element to convert &middot; <b>Esc</b> to cancel</div>`
    document.documentElement.appendChild(selectionHost)
    overlayEl = shadow.querySelector('.overlay')
  }

  function start() {
    removeModal()
    if (!selectionHost) buildSelectionUI()
    selecting = true
    hovered = null
    document.addEventListener('mousemove', onMouseMove, true)
    document.addEventListener('click', onClick, true)
  }

  function cancelSelection() {
    selecting = false
    document.removeEventListener('mousemove', onMouseMove, true)
    document.removeEventListener('click', onClick, true)
    if (selectionHost) {
      selectionHost.remove()
      selectionHost = null
      overlayEl = null
    }
    hovered = null
  }

  // ---- result modal -------------------------------------------------------

  function slugify(text) {
    const base = (text || 'page')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
    return (base || 'page') + '.md'
  }

  function saveMarkdown(markdown, name) {
    const filename = name.trim().endsWith('.md') ? name.trim() : `${name.trim() || 'page'}.md`
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function copyMarkdown(markdown, textarea) {
    try {
      await navigator.clipboard.writeText(markdown)
    } catch {
      textarea.focus()
      textarea.select()
      document.execCommand('copy')
    }
  }

  function flash(button, label) {
    const original = button.textContent
    button.textContent = label
    button.disabled = true
    setTimeout(() => {
      button.textContent = original
      button.disabled = false
    }, 1200)
  }

  function showResult(markdown) {
    modalHost = document.createElement('div')
    modalHost.style.cssText = `all: initial; position: fixed; inset: 0; z-index: ${Z};`
    const shadow = modalHost.attachShadow({ mode: 'open' })
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .backdrop {
          position: fixed; inset: 0; display: flex;
          align-items: center; justify-content: center;
          background: rgba(15, 23, 42, 0.55); padding: 24px;
          font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .modal {
          width: min(720px, 100%); max-height: min(80vh, 640px);
          display: flex; flex-direction: column;
          background: #fff; color: #1f2937;
          border-radius: 12px; overflow: hidden;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
        }
        header {
          display: flex; align-items: center; justify-content: space-between;
          padding: 12px 16px; border-bottom: 1px solid #e5e7eb;
        }
        header h2 { margin: 0; font-size: 15px; font-weight: 700; }
        .close {
          border: none; background: transparent; cursor: pointer;
          font-size: 20px; line-height: 1; color: #6b7280; padding: 4px 6px; border-radius: 6px;
        }
        .close:hover { background: #f3f4f6; color: #111827; }
        .filename-row { padding: 12px 16px 0; }
        .filename-row label { display: block; font-size: 12px; color: #6b7280; margin-bottom: 4px; }
        .filename {
          width: 100%; padding: 8px 10px; font-size: 13px;
          border: 1px solid #d1d5db; border-radius: 8px; box-sizing: border-box;
        }
        .output {
          margin: 12px 16px; flex: 1; min-height: 200px; resize: vertical;
          padding: 12px; border: 1px solid #e5e7eb; border-radius: 8px;
          font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          color: #111827; background: #f9fafb; box-sizing: border-box; white-space: pre;
        }
        footer {
          display: flex; gap: 8px; justify-content: flex-end;
          padding: 12px 16px; border-top: 1px solid #e5e7eb;
        }
        button.action {
          padding: 9px 16px; font-size: 13px; font-weight: 600;
          border-radius: 8px; cursor: pointer; border: 1px solid #d1d5db; background: #fff; color: #1f2937;
        }
        button.action:hover { background: #f3f4f6; }
        button.action.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
        button.action.primary:hover { background: #1d4ed8; }
        button.action:disabled { opacity: 0.7; cursor: default; }
      </style>
      <div class="backdrop">
        <div class="modal" role="dialog" aria-label="Markdown output">
          <header>
            <h2>Markdown</h2>
            <button class="close" title="Close" aria-label="Close">&times;</button>
          </header>
          <div class="filename-row">
            <label for="fn">File name</label>
            <input id="fn" class="filename" type="text" />
          </div>
          <textarea class="output" spellcheck="false" readonly></textarea>
          <footer>
            <button class="action copy" type="button">Copy</button>
            <button class="action save primary" type="button">Save</button>
          </footer>
        </div>
      </div>`
    document.documentElement.appendChild(modalHost)

    const filenameInput = shadow.querySelector('.filename')
    const textarea = shadow.querySelector('.output')
    const backdrop = shadow.querySelector('.backdrop')
    filenameInput.value = slugify(document.title)
    textarea.value = markdown

    shadow.querySelector('.close').addEventListener('click', removeModal)
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) removeModal()
    })
    shadow.querySelector('.save').addEventListener('click', () => {
      saveMarkdown(textarea.value, filenameInput.value)
    })
    shadow.querySelector('.copy').addEventListener('click', (e) => {
      copyMarkdown(textarea.value, textarea)
      flash(e.currentTarget, 'Copied!')
    })
  }

  function removeModal() {
    if (modalHost) {
      modalHost.remove()
      modalHost = null
    }
  }

  // ---- bootstrap ----------------------------------------------------------

  document.addEventListener('keydown', onKeyDown, true)
  window.__html2md__ = { start }
  start()
}
