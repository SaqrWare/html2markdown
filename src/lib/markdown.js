import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'

let service

function getService() {
  if (service) return service
  service = new TurndownService({
    headingStyle: 'atx',
    hr: '---',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    strongDelimiter: '**',
    linkStyle: 'inlined',
  })
  // GitHub-flavored Markdown: tables, strikethrough, task lists.
  service.use(gfm)
  return service
}

function removeComments(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT)
  const comments = []
  while (walker.nextNode()) comments.push(walker.currentNode)
  comments.forEach((c) => c.remove())
}

// Rewrite relative href/src to absolute so links and images still resolve
// once the Markdown lives outside the originating page.
function absolutize(root, selector, attr, baseUrl) {
  root.querySelectorAll(selector).forEach((el) => {
    const value = el.getAttribute(attr)
    if (!value) return
    if (/^(#|javascript:|data:|mailto:|tel:)/i.test(value)) return
    try {
      el.setAttribute(attr, new URL(value, baseUrl).href)
    } catch {
      /* leave malformed URLs untouched */
    }
  })
}

/**
 * Convert a DOM element to a Markdown string.
 * @param {Element} element  the element whose content should be converted
 * @param {string} baseUrl   page URL used to absolutize relative links
 * @returns {string}
 */
export function htmlToMarkdown(element, baseUrl) {
  const clone = element.cloneNode(true)
  clone.querySelectorAll('script, style, noscript, template, svg').forEach((n) => n.remove())
  removeComments(clone)
  if (baseUrl) {
    absolutize(clone, 'a[href]', 'href', baseUrl)
    absolutize(clone, 'img[src]', 'src', baseUrl)
  }
  const markdown = getService().turndown(clone.outerHTML)
  return markdown.trim() + '\n'
}
