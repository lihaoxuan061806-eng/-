const TURN = Math.PI * 2
const TILT = -0.43
const COS_TILT = Math.cos(TILT)
const SIN_TILT = Math.sin(TILT)
const RING_DEPTH = 0.26
const RING_PERSPECTIVE = 0.13
const RING_RADIUS = 1.74
const LIGHT_LEVELS = 24
const silver = Array.from({ length: LIGHT_LEVELS + 1 }, (_, level) =>
  'rgba(235,243,255,' + level / LIGHT_LEVELS + ')')

export function buildGlobeRing(count) {
  return Array.from({ length: count }, (_, index) => {
    const angle = index * TURN / count + (Math.random() - 0.5) * 0.025
    const dust = Math.random()
    const core = dust >= 0.27 && dust < 0.68
    const spread = Math.random() + Math.random() - 1
    return {
      angle,
      orbit: RING_RADIUS + spread * (core ? 0.037 : dust < 0.27 ? 0.30 : 0.14),
      lift: (Math.random() - 0.5) * (core ? 0.021 : 0.092),
      opacity: core ? 0.68 + dust * 0.36 : 0.13 + dust * 0.49,
      size: core ? 0.46 + dust * 0.45 : 0.25 + dust ** 3 * 0.67,
      sparkle: index % 31 === 0,
    }
  })
}

export function drawGlobeRing(ctx, points, centerX, centerY, radius, angle, opacity) {
  if (opacity < 0.015) return
  ctx.globalCompositeOperation = 'lighter'
  let previousLevel = -1
  for (const point of points) {
    const orbit = point.angle + angle
    const depth = Math.sin(orbit)
    const perspective = 1 / (1 - depth * RING_PERSPECTIVE)
    const x = Math.cos(orbit) * point.orbit * perspective
    const y = (depth * point.orbit * RING_DEPTH + point.lift) * perspective
    const distanceSquared = x * x + y * y
    // The far arc continues behind the opaque body of the globe.
    if (depth < 0 && distanceSquared < 1) continue

    const px = centerX + (x * COS_TILT - y * SIN_TILT) * radius
    const py = centerY + (x * SIN_TILT + y * COS_TILT) * radius
    const twinkle = 0.85 + 0.15 * Math.cos(point.angle * 13 + angle * 16)
    const lighting = depth < 0 ? 0.24 + (1 + depth) * 0.28 : 0.71 + depth * 0.29
    const level = Math.min(LIGHT_LEVELS, Math.round(opacity * point.opacity * twinkle * lighting * LIGHT_LEVELS))
    if (!level) continue

    const size = point.size * perspective * Math.min(1.3, 0.58 + radius / 420)
    if (point.sparkle && depth > 0 && level > 7) {
      ctx.fillStyle = silver[Math.round(level * 0.18)]
      ctx.fillRect(px - 2 * size, py - 2 * size, 4 * size, 4 * size)
      previousLevel = -1
    }
    if (level !== previousLevel) {
      ctx.fillStyle = silver[level]
      previousLevel = level
    }
    ctx.fillRect(px - size, py - size, size * 2, size * 2)
  }
  ctx.globalCompositeOperation = 'source-over'
}

export function nearGlobeRing(x, y, radius, padding) {
  if (x * x + y * y > (radius * 2.1 + padding) ** 2) return false
  const reach = Math.max(14, padding * 0.58)
  for (let index = 0; index < 64; index++) {
    const angle = index * TURN / 64
    const depth = Math.sin(angle)
    const orbit = RING_RADIUS * radius / (1 - depth * RING_PERSPECTIVE)
    const horizontal = Math.cos(angle) * orbit
    const vertical = depth * orbit * RING_DEPTH
    const dx = x - (horizontal * COS_TILT - vertical * SIN_TILT)
    const dy = y - (horizontal * SIN_TILT + vertical * COS_TILT)
    if (dx * dx + dy * dy <= reach * reach) return true
  }
  return false
}
