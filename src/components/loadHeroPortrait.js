const SAMPLE_WIDTH = 304
const SAMPLE_HEIGHT = 425
const CROP = { left: 57, top: 26, width: 196, height: 246 }

// Head and neck outline in the About portrait, in the coordinate space above.
const HEAD = 'M 61 107 C 64 65 94 32 128 30 C 137 28 144 30 153 31 C 187 21 231 45 245 79 C 253 92 251 115 245 134 C 244 151 236 169 228 181 C 225 203 213 222 199 235 L 190 264 C 173 271 156 261 140 250 L 106 227 L 101 200 C 92 195 81 191 77 178 C 73 171 71 160 72 151 C 64 141 59 124 61 107 Z'

export default async function loadHeroPortrait(count) {
  const image = new Image()
  image.src = '/照片.png'
  await image.decode()

  const canvas = document.createElement('canvas')
  canvas.width = SAMPLE_WIDTH
  canvas.height = SAMPLE_HEIGHT
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return []
  context.clip(new Path2D(HEAD))
  context.drawImage(image, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
  const { data } = context.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
  const stride = SAMPLE_WIDTH * 4
  const candidates = []

  for (let row = 0; row < CROP.height; row += 2) {
    for (let col = 0; col < CROP.width; col += 2) {
      const x = CROP.left + col + Math.floor(Math.random() * 2)
      const y = CROP.top + row + Math.floor(Math.random() * 2)
      const index = y * stride + x * 4
      if (data[index + 3] < 160) continue

      const light = Math.max(0, Math.min(1, (data[index] - 13) / 199))
      const contour = Math.min(data[index - 8 + 3], data[index + 8 + 3],
        data[index - 2 * stride + 3], data[index + 2 * stride + 3]) < 128
      const tone = Math.max(contour ? 0.36 : 0.15, light ** 0.84)
      candidates.push({
        x: (x - CROP.left - CROP.width / 2) / CROP.height,
        y: (y - CROP.top - CROP.height / 2) / CROP.height,
        tone,
        rank: Math.random() / (0.38 + tone * 0.62 + (contour ? 0.28 : 0)),
      })
    }
  }

  const points = candidates.sort((a, b) => a.rank - b.rank).slice(0, count)
  // Mix contour and tonal samples before pairing them with the incoming stars.
  for (let i = points.length - 1; i > 0; i--) {
    const next = Math.floor(Math.random() * (i + 1))
    const point = points[i]
    points[i] = points[next]
    points[next] = point
  }
  return points
}
