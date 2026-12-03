const SAMPLE_WIDTH = 304
const SAMPLE_HEIGHT = 425
export const PORTRAIT_FOCAL_LENGTH = 2.15
const CROP = { left: 57, top: 26, width: 196, height: 246 }

// Head and neck outline in the About portrait, in the coordinate space above.
const HEAD = 'M 61 107 C 64 65 94 32 128 30 C 137 28 144 30 153 31 C 187 21 231 45 245 79 C 253 92 251 115 245 134 C 244 151 236 169 228 181 C 225 203 213 222 199 235 L 190 264 C 173 271 156 261 140 250 L 106 227 L 101 200 C 92 195 81 191 77 178 C 73 171 71 160 72 151 C 64 141 59 124 61 107 Z'


// Landmark offsets in the same coordinate space as the cropped photograph.
// Weight controls how far the surface rises toward the viewer.
const FEATURES = [
  { x: 151, y: 120, width: 32, height: 29, weight: 0.035 }, // forehead
  { x: 119, y: 153, width: 16, height: 9, weight: -0.044 }, // eye sockets
  { x: 184, y: 152, width: 16, height: 9, weight: -0.044 },
  { x: 100, y: 181, width: 20, height: 19, weight: 0.034 }, // cheekbones
  { x: 205, y: 178, width: 18, height: 20, weight: 0.034 },
  { x: 154, y: 169, width: 9, height: 24, weight: 0.072 }, // nose bridge
  { x: 157, y: 188, width: 12, height: 9, weight: 0.088 }, // nose tip
  { x: 156, y: 215, width: 21, height: 8, weight: 0.033 }, // lips
  { x: 160, y: 236, width: 24, height: 11, weight: 0.039 }, // chin
]

function smoothstep(start, end, input) {
  const t = Math.min(1, Math.max(0, (input - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function createHeadSurface(data) {
  const rows = Array.from({ length: CROP.height }, (_, row) => {
    const y = CROP.top + row
    const start = y * SAMPLE_WIDTH * 4
    let left = CROP.left
    let right = CROP.left + CROP.width - 1
    while (left <= right && data[start + left * 4 + 3] < 128) left++
    while (right >= left && data[start + right * 4 + 3] < 128) right--
    return left < right ? { left, right } : null
  })

  // Averaging nearby scan lines smooths gradients at the outline without changing the photo mask.
  const sections = rows.map((section, row) => {
    if (!section) return null
    const neighbors = rows.slice(Math.max(0, row - 3), row + 4).filter(Boolean)
    const left = neighbors.reduce((sum, s) => sum + s.left, 0) / neighbors.length
    const right = neighbors.reduce((sum, s) => sum + s.right, 0) / neighbors.length
    const y = CROP.top + row
    const neck = smoothstep(226, 254, y)
    const width = (right - left) / 2
    const taper = Math.min(1, width / 72)
    return {
      y,
      center: (left + right) / 2,
      width,
      seam: -0.081 - neck * 0.11,
      frontDepth: (0.34 - neck * 0.13) * taper,
      backDepth: (0.43 - neck * 0.19) * taper,
    }
  })

  function sectionAt(y) {
    const row = Math.max(0, Math.min(sections.length - 1, y - CROP.top))
    return sections[row] ?? null
  }

  function elevation(x, y, section) {
    const across = Math.min(1, Math.abs((x - section.center) / section.width))
    let depth = section.seam + section.frontDepth * Math.sqrt(1 - across ** 2)
    // Fade the facial landmarks into the shell where its two halves meet.
    const facialArea = 1 - smoothstep(0.72, 1, across)
    for (const feature of FEATURES) {
      const dx = (x - feature.x) / feature.width
      const dy = (y - feature.y) / feature.height
      depth += Math.exp(-(dx * dx + dy * dy)) * feature.weight * facialArea
    }
    return depth
  }

  function position(x, y, z) {
    // The photograph is a perspective projection. Undo it so the straight-on view retains its proportions.
    const inversePerspective = 1 - z / PORTRAIT_FOCAL_LENGTH
    return {
      x: (x - CROP.left - CROP.width / 2) / CROP.height * inversePerspective,
      y: (y - CROP.top - CROP.height / 2) / CROP.height * inversePerspective,
      z,
    }
  }

  function frontPoint(x, y) {
    const section = sectionAt(y)
    if (!section) return null
    const z = elevation(x, y, section)
    const dx = (elevation(x - 2, y, section) - elevation(x + 2, y, section)) * CROP.height / 4
    const dy = (elevation(x, y - 2, sectionAt(y - 2) ?? section)
      - elevation(x, y + 2, sectionAt(y + 2) ?? section)) * CROP.height / 4
    const magnitude = Math.hypot(dx, dy, 1)
    return { ...position(x, y, z), nx: dx / magnitude, ny: dy / magnitude, nz: 1 / magnitude }
  }

  function shellPoints(count) {
    const used = sections.filter(Boolean)
    return Array.from({ length: count }, (_, index) => {
      const row = Math.floor((index + 0.5) / count * used.length)
      const section = used[row]
      const azimuth = Math.PI * ((index * 0.61803398875) % 1)
      const across = Math.cos(azimuth)
      const aroundBack = Math.sin(azimuth)
      const z = section.seam - aroundBack * section.backDepth
      const previous = used[Math.max(row - 2, 0)]
      const next = used[Math.min(row + 2, used.length - 1)]
      const sideSlope = (previous.width - next.width) * 0.21
      const dx = across * 1.35
      const magnitude = Math.hypot(dx, sideSlope, aroundBack)
      const tone = 0.18 + 0.24 * (1 - aroundBack) + Math.random() * 0.08
      return {
        ...position(section.center + section.width * across, section.y + Math.random() - 0.5, z),
        nx: dx / magnitude, ny: sideSlope / magnitude, nz: -aroundBack / magnitude, tone,
      }
    })
  }

  return { frontPoint, shellPoints }
}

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
  const surface = createHeadSurface(data)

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
        x,
        y,
        tone,
        rank: Math.random() / (0.38 + tone * 0.62 + (contour ? 0.28 : 0)),
      })
    }
  }

  const front = candidates.sort((a, b) => a.rank - b.rank)
    .slice(0, Math.floor(count * 0.79))
    .flatMap(({ x, y, tone }) => {
      const point = surface.frontPoint(x, y)
      return point ? [{ ...point, tone }] : []
    })
  const points = front.concat(surface.shellPoints(count - front.length))
  // Mix contour and tonal samples before pairing them with the incoming stars.
  for (let i = points.length - 1; i > 0; i--) {
    const next = Math.floor(Math.random() * (i + 1))
    const point = points[i]
    points[i] = points[next]
    points[next] = point
  }
  return points
}
