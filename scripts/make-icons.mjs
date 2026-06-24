// Generates PNG icons (no external deps) into ./public/icons.
// Vite copies everything under public/ to the dist root at build time.
// A rounded brand-colored square holding a white spiral notepad marked ".md".
// Replace these with real artwork whenever you like.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const BG = [37, 99, 235] // brand blue
const FG = [255, 255, 255] // paper white
const SIZES = [16, 32, 48, 128]

// Minimal 5x7 pixel font, only the glyphs ".md" needs. '1' = ink.
const FONT = {
  '.': { w: 2, rows: ['00', '00', '00', '00', '00', '11', '11'] },
  m: { w: 5, rows: ['00000', '00000', '11111', '10101', '10101', '10101', '10101'] },
  d: { w: 5, rows: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'] },
}

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const body = Buffer.concat([typeBuf, data])
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function encodePng(size, pixels) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  // 10-12 default 0 (compression, filter, interlace)
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0 // filter byte
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride)
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function buildPixels(size) {
  const px = Buffer.alloc(size * size * 4)
  const set = (x, y, [cr, cg, cb], a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    px[i] = cr
    px[i + 1] = cg
    px[i + 2] = cb
    px[i + 3] = a
  }
  const fillRect = (x0, y0, x1, y1, color) => {
    for (let y = Math.round(y0); y <= Math.round(y1); y++)
      for (let x = Math.round(x0); x <= Math.round(x1); x++) set(x, y, color)
  }

  // 1) Rounded brand-blue background square.
  const r = size * 0.22
  const inRounded = (x, y) => {
    const dx = Math.max(r - x, x - (size - 1 - r), 0)
    const dy = Math.max(r - y, y - (size - 1 - r), 0)
    return dx * dx + dy * dy <= r * r
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (inRounded(x, y)) set(x, y, BG)

  // 2) White notepad page (rounded rect) inset on the square.
  const px0 = size * 0.18
  const px1 = size * 0.82
  const py0 = size * 0.26
  const py1 = size * 0.86
  const pr = size * 0.06
  const inPaper = (x, y) => {
    if (x < px0 || x > px1 || y < py0 || y > py1) return false
    const dx = Math.max(px0 + pr - x, x - (px1 - pr), 0)
    const dy = Math.max(py0 + pr - y, y - (py1 - pr), 0)
    return dx * dx + dy * dy <= pr * pr
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (inPaper(x, y)) set(x, y, FG)

  // 3) Spiral binding: blue coils straddling the top edge of the page.
  if (size >= 24) {
    const bars = size >= 96 ? 5 : 4
    const barW = Math.max(1, Math.round(size * 0.03))
    const barH = Math.max(2, Math.round(size * 0.13))
    const startX = px0 + size * 0.08
    const endX = px1 - size * 0.08
    for (let i = 0; i < bars; i++) {
      const cx = startX + ((endX - startX) * i) / (bars - 1)
      fillRect(cx - barW / 2, py0 - barH / 2, cx - barW / 2 + barW - 1, py0 + barH / 2, BG)
    }
  }

  // 4) ".md" in brand blue, centered in the page body (below the coils).
  const pad = size * 0.05
  const ax0 = px0 + pad
  const ax1 = px1 - pad
  const ay0 = py0 + size * 0.13 // clear the binding coils
  const ay1 = py1 - pad
  if (!drawText(set, '.md', ax0, ay0, ax1, ay1)) {
    // Too small for legible text (16px): imply ruled note lines instead.
    const lines = 3
    const lx0 = px0 + size * 0.14
    const lx1 = px1 - size * 0.14
    for (let i = 0; i < lines; i++) {
      const ly = py0 + size * 0.18 + ((py1 - py0) * 0.55 * i) / (lines - 1)
      fillRect(lx0, ly, lx1, ly, BG)
    }
  }
  return px
}

// Stamp `str` in BG ink, scaled to fit and centered in the given box.
// Returns false (drawing nothing) when even 1x scale overflows the box.
function drawText(set, str, x0, y0, x1, y1) {
  const glyphs = [...str].map((c) => FONT[c])
  const spacing = 1
  const unitsW = glyphs.reduce((w, g) => w + g.w, 0) + spacing * (glyphs.length - 1)
  const unitsH = 7
  const scale = Math.floor(Math.min((x1 - x0) / unitsW, (y1 - y0) / unitsH))
  if (scale < 1) return false
  let x = Math.round((x0 + x1) / 2 - (unitsW * scale) / 2)
  const top = Math.round((y0 + y1) / 2 - (unitsH * scale) / 2)
  for (const g of glyphs) {
    for (let row = 0; row < unitsH; row++)
      for (let col = 0; col < g.w; col++)
        if (g.rows[row][col] === '1')
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++)
              set(x + col * scale + dx, top + row * scale + dy, BG)
    x += (g.w + spacing) * scale
  }
  return true
}

mkdirSync('public/icons', { recursive: true })
for (const size of SIZES) {
  writeFileSync(`public/icons/icon${size}.png`, encodePng(size, buildPixels(size)))
  console.log(`public/icons/icon${size}.png`)
}
