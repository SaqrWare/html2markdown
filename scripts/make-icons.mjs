// Generates placeholder PNG icons (no external deps) into ./public/icons.
// Vite copies everything under public/ to the dist root at build time.
// A rounded brand-colored square with a white "download" arrow.
// Replace these with real artwork whenever you like.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const BG = [37, 99, 235] // brand blue
const FG = [255, 255, 255]
const SIZES = [16, 32, 48, 128]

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
  const r = size * 0.22 // corner radius
  const cx = size / 2
  const set = (x, y, [cr, cg, cb], a = 255) => {
    const i = (y * size + x) * 4
    px[i] = cr
    px[i + 1] = cg
    px[i + 2] = cb
    px[i + 3] = a
  }
  const inRounded = (x, y) => {
    const dx = Math.max(r - x, x - (size - 1 - r), 0)
    const dy = Math.max(r - y, y - (size - 1 - r), 0)
    return dx * dx + dy * dy <= r * r
  }
  // arrow geometry
  const stemX0 = size * 0.42
  const stemX1 = size * 0.58
  const stemY0 = size * 0.26
  const stemY1 = size * 0.56
  const headY0 = size * 0.5
  const headY1 = size * 0.76
  const headHalf = size * 0.2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inRounded(x, y)) continue
      let color = BG
      const inStem = x >= stemX0 && x <= stemX1 && y >= stemY0 && y <= stemY1
      let inHead = false
      if (y >= headY0 && y <= headY1) {
        const t = (y - headY0) / (headY1 - headY0)
        const half = headHalf * (1 - t)
        inHead = Math.abs(x - cx) <= half
      }
      if (inStem || inHead) color = FG
      set(x, y, color)
    }
  }
  return px
}

mkdirSync('public/icons', { recursive: true })
for (const size of SIZES) {
  writeFileSync(`public/icons/icon${size}.png`, encodePng(size, buildPixels(size)))
  console.log(`public/icons/icon${size}.png`)
}
