const TURN = Math.PI * 2
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const ORBIT_TILT = -Math.PI / 5
const ORBIT_COS = Math.cos(ORBIT_TILT)
const ORBIT_SIN = Math.sin(ORBIT_TILT)

function orbitPoint(angle, spread, point) {
  const x = (0.405 + spread) * Math.cos(angle)
  const y = (0.118 + spread) * Math.sin(angle)
  point.x = x * ORBIT_COS - y * ORBIT_SIN
  point.y = x * ORBIT_SIN + y * ORBIT_COS
  point.z = 0.092 * Math.sin(angle)
  return point
}

function orbitO(count) {
  const satellites = [0.31, 2.91, 4.91].map((phase, index) => ({
    phase,
    size: [6, 7.4, 4.7][index],
    opacity: 0.98,
  }))
  const points = Array.from({ length: count - satellites.length }, (_, index) => {
    const section = index / count
    const angle = index * GOLDEN_ANGLE
    if (section < 0.64) {
      const band = (Math.random() - 0.5) * (0.020 - 0.011 * Math.cos(angle))
      return {
        x: (0.216 + band) * Math.cos(angle),
        y: (0.251 + band) * Math.sin(angle),
        z: (Math.random() - 0.5) * 0.017,
        opacity: 0.58 + Math.random() * 0.38,
      }
    }
    if (section < 0.91) {
      const point = { opacity: 0.48 + 0.42 * (0.5 - 0.5 * Math.sin(angle)) }
      return orbitPoint(angle, (Math.random() - 0.5) * 0.009, point)
    }

    // Four tapered rays echo the star in the center of the name mark.
    const ray = Math.floor(Math.random() * 4) * Math.PI / 2
    const length = Math.random()
    const cross = (Math.random() - 0.5) * 0.026 * (1 - length) ** 2
    return {
      x: Math.cos(ray) * length * 0.063 - Math.sin(ray) * cross,
      y: Math.sin(ray) * length * 0.082 + Math.cos(ray) * cross,
      z: -0.015 + (Math.random() - 0.5) * 0.009,
      opacity: 0.66 + (1 - length) * 0.3,
    }
  })
  const bounds = sampledBounds(points)
  return {
    points: points.concat(satellites),
    bounds,
    pose(angle) {
      for (const point of satellites) orbitPoint(point.phase + angle * 0.95, 0, point)
      return [0.16 + Math.sin(angle * 0.66) * 0.31, Math.sin(angle * 0.45) * 0.09]
    },
  }
}

function spiralGalaxy(count) {
  const points = []
  for (let index = 0; index < count; index += 2) {
    const central = index < count * 0.19
    const distance = Math.random()
    const radius = central ? 0.121 * distance ** 1.75 : 0.038 + 0.346 * distance ** 1.1
    const spread = (Math.random() + Math.random() + Math.random() - 1.5) * (0.23 + 0.45 * distance)
    const theta = central
      ? Math.random() * TURN
      : 1.83 * Math.log(1 + 5.8 * distance) + spread
    const depth = (Math.random() + Math.random() - 1) * (central ? 0.072 : 0.036 * (1.2 - distance))
    const point = {
      x: radius * Math.cos(theta),
      y: radius * Math.sin(theta) * 0.91,
      z: depth,
      opacity: central ? 0.54 + (1 - distance) * 0.40 : 0.60 + (1 - distance) * 0.32,
      size: central ? 1.26 : 1.13 + 0.16 * distance,
    }
    points.push(point)
    if (points.length < count) {
      points.push({ ...point, x: -point.x, y: -point.y, z: -point.z })
    }
  }
  return {
    points,
    bounds: sampledBounds(points),
    pose: angle => [0.32 + Math.sin(angle * 0.43) * 0.14, -0.56 + angle * 0.30],
  }
}

function mobiusStrip(count) {
  const strands = [-1, -0.54, 0, 0.54, 1]
  const points = Array.from({ length: count }, (_, index) => {
    const angle = index * GOLDEN_ANGLE
    const onStrand = index % 4 === 0
    const across = onStrand ? strands[index / 4 % strands.length] : 2 * Math.random() - 1
    const width = across * 0.123
    const twist = angle / 2 + 0.65
    const radius = 0.242 + width * Math.cos(twist)
    const sheen = 0.5 + 0.5 * Math.cos(angle + across * 0.7)
    return {
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle) * 0.91,
      z: width * Math.sin(twist),
      opacity: 0.43 + sheen * 0.32 + (onStrand ? 0.2 : 0),
      size: onStrand ? 1.22 : 0.97,
    }
  })
  return {
    points,
    bounds: sampledBounds(points),
    pose: angle => [0.55 + Math.sin(angle * 0.75) * 0.44, -0.35 + Math.sin(angle * 0.54) * 0.21],
  }
}

function sampledBounds(points) {
  // An odd stride samples both arms of the galaxy without projecting every dot twice.
  const step = Math.floor(points.length / 1040) * 2 + 1
  return points.filter((_, index) => index % step === 0).map(({ x, y, z }) => [x, y, z])
}

export function buildFeaturedShapes(count) {
  return {
    orbitO: orbitO(count),
    mobius: mobiusStrip(count),
    galaxy: spiralGalaxy(count),
  }
}
