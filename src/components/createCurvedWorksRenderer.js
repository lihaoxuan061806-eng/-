import {
  BufferAttribute, BufferGeometry, Color, MathUtils, Mesh, PerspectiveCamera,
  Scene, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer,
} from 'three'

const COVER_ASPECT = 760 / 460
const SEGMENTS = 28
const SAGITTA_RATIO = 0.064
const MAX_RENDER_PIXELS = 4_200_000


function createPanel(width) {
  const halfWidth = width / 2
  const halfHeight = halfWidth / COVER_ASPECT
  const sagitta = width * SAGITTA_RATIO
  const radius = (halfWidth ** 2 + sagitta ** 2) / (2 * sagitta)
  const halfAngle = Math.asin(halfWidth / radius)
  const corner = Math.min(13, halfHeight * 0.09)
  const bevel = Math.min(corner * 0.45, MathUtils.clamp(width * 0.0039, 1, 4))
  const thickness = MathUtils.clamp(width * 0.019, 5, 20)
  const cornerSegments = 6
  const positions = []
  const normals = []
  const uv = []
  const finishes = []
  const indices = []

  function addRing(inset, depth, facing, coverAmount) {
    const cornerRadius = corner - inset
    const centerX = halfWidth - corner
    const centerY = halfHeight - corner
    const outline = []

    function addCorner(direction, step) {
      const theta = step / cornerSegments * Math.PI / 2
      const outwardX = direction * Math.sin(theta)
      const outwardY = Math.cos(theta)
      outline.push([direction * centerX + outwardX * cornerRadius,
        centerY + outwardY * cornerRadius, outwardX, outwardY])
    }

    for (let i = cornerSegments; i > 0; i--) addCorner(-1, i)
    for (let i = 0; i <= SEGMENTS; i++) {
      outline.push([MathUtils.lerp(-centerX, centerX, i / SEGMENTS), halfHeight - inset, 0, 1])
    }
    for (let i = 1; i <= cornerSegments; i++) addCorner(1, i)

    const outward = Math.sqrt(1 - facing ** 2)
    const ring = []
    function addPoint([x, y, nx, ny], vertical) {
      // All sections follow the same cylinder. The sidewalls run behind the cover along its local normal.
      const angle = x / halfWidth * halfAngle
      const sine = Math.sin(angle)
      const cosine = Math.cos(angle)
      ring.push(positions.length / 3)
      positions.push(sine * (radius - depth), y * vertical, cosine * (radius - depth) - radius)
      normals.push(nx * outward * cosine + facing * sine, ny * outward * vertical,
        facing * cosine - nx * outward * sine)
      uv.push(x / width + 0.5, y * vertical / (2 * halfHeight) + 0.5)
      finishes.push(coverAmount, depth / thickness)
    }

    outline.forEach(point => addPoint(point, -1))
    for (let i = outline.length - 1; i >= 0; i--) addPoint(outline[i], 1)
    return ring
  }

  function cap(ring, front) {
    const opposite = ring.length - 1
    for (let i = 0; i < ring.length / 2 - 1; i++) {
      const [a, b, c, d] = [ring[i], ring[i + 1], ring[opposite - i], ring[opposite - i - 1]]
      if (front) indices.push(a, b, c, c, b, d)
      else indices.push(a, c, b, c, d, b)
    }
  }

  const rings = [
    addRing(bevel, 0, 1, 1),
    addRing(bevel * 0.29, bevel * 0.29, Math.SQRT1_2, 0.24),
    addRing(0, bevel, 0, 0),
    addRing(0, thickness - bevel, 0, 0),
    addRing(bevel * 0.29, thickness - bevel * 0.29, -Math.SQRT1_2, 0),
    addRing(bevel, thickness, -1, 0),
  ]

  cap(rings[0], true)
  for (let layer = 1; layer < rings.length; layer++) {
    const front = rings[layer - 1]
    const rear = rings[layer]
    for (let i = 0; i < front.length; i++) {
      const next = (i + 1) % front.length
      indices.push(front[i], rear[i], front[next], front[next], rear[i], rear[next])
    }
  }
  cap(rings.at(-1), false)

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geometry.setAttribute('finish', new BufferAttribute(new Float32Array(finishes), 2))
  geometry.setIndex(indices)
  return geometry
}

const vertexShader = `
  attribute vec2 finish;
  varying vec2 vPanelUv;
  varying vec2 vFinish;
  varying vec3 vNormal;
  varying vec3 vToCamera;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vPanelUv = uv;
    vFinish = finish;
    vNormal = normalMatrix * normal;
    vToCamera = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`

const fragmentShader = `
  uniform sampler2D coverMap;
  uniform bool hasCover;
  uniform vec2 coverScale;
  uniform vec3 baseColor;
  uniform float panelOpacity;
  uniform float shade;
  uniform float previewShade;
  varying vec2 vPanelUv;
  varying vec2 vFinish;
  varying vec3 vNormal;
  varying vec3 vToCamera;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 view = normalize(vToCamera);
    vec3 key = vec3(-0.38, 0.55, 0.74);
    vec3 fill = vec3(0.76, 0.16, 0.63);
    float fresnel = pow(1.0 - clamp(dot(normal, view), 0.0, 1.0), 3.0);
    float cover = vFinish.x;
    vec3 shell = vec3(0.0);
    if (cover < 0.999) {
      // Cool anodized sidewalls, with a polished chamfer where they meet the cover.
      float keyLight = max(dot(normal, key), 0.0);
      float fillLight = max(dot(normal, fill), 0.0);
      float edgeDepth = vFinish.y;
      float shoulder = 1.0 - smoothstep(0.12, 0.54, edgeDepth);
      float lip = exp(-abs(edgeDepth - 0.18) * 31.0);
      shell = vec3(0.036, 0.046, 0.062) * (0.88 + shoulder * 0.7);
      shell += vec3(0.38, 0.32, 0.24) * keyLight * keyLight * (0.18 + shoulder * 0.53);
      shell += vec3(0.24, 0.34, 0.51) * fillLight * fillLight * (0.16 + shoulder * 0.42);
      shell += vec3(0.11, 0.17, 0.24) * (fresnel * 0.42 + lip * 0.66);
    }

    float bottom = pow(1.0 - vPanelUv.y, 3.0);
    vec3 color = shell;
    if (cover > 0.0) {
      vec3 artwork = baseColor;
      if (hasCover) {
        vec2 anchor = vec2(0.5, 1.0);
        vec4 sampleColor = texture2D(coverMap, anchor + (vPanelUv - anchor) * coverScale);
        artwork = mix(artwork, sampleColor.rgb, sampleColor.a);
      }

      float flank = smoothstep(0.55, 1.0, abs(vPanelUv.x * 2.0 - 1.0));
      float edge = max(abs(vPanelUv.x - 0.5), abs(vPanelUv.y - 0.5)) * 2.0;
      float gasket = smoothstep(0.98, 1.0, edge) * 0.28;
      float reflection = pow(max(dot(normal, normalize(view + key)), 0.0), 18.0);
      float streak = smoothstep(0.34, 0.87, vPanelUv.y - vPanelUv.x * 0.22);
      artwork *= 1.0 - flank * 0.19 - bottom * 0.07 - gasket;
      artwork = mix(artwork, vec3(0.51, 0.63, 0.74), fresnel * 0.16 + reflection * streak * 0.075);
      color = mix(shell, artwork, cover);
    }

    // The hover mask follows both the face and the new bevel without spilling into the background.
    float previewVignette = smoothstep(0.14, 0.68, length(vPanelUv - 0.5));
    color *= (1.0 - shade) * (1.0 - previewShade * (0.71 + 0.12 * previewVignette + 0.09 * bottom));
    gl_FragColor = vec4(color, panelOpacity);
    #include <colorspace_fragment>
  }
`

export default function createCurvedWorksRenderer(canvas, works, onReady) {
  let renderer
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  } catch {
    onReady?.(false)
    return { resize() {}, draw() {}, dispose() {} }
  }

  renderer.outputColorSpace = SRGBColorSpace
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene()
  const camera = new PerspectiveCamera()
  const loader = new TextureLoader()
  const textures = []
  let pending = works.filter(work => work.img).length
  let disposed = false
  let lost = false
  let ready = null
  let geometry = new BufferGeometry()
  let layout = null
  let lastPoses = null

  const panels = works.map(work => {
    const material = new ShaderMaterial({
      uniforms: {
        coverMap: { value: null },
        hasCover: { value: false },
        coverScale: { value: new Vector2(1, 1) },
        baseColor: { value: new Color(work.bg || '#10131a') },
        panelOpacity: { value: 1 },
        shade: { value: 0 },
        previewShade: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
    })
    const mesh = new Mesh(geometry, material)
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })

  function render() {
    if (disposed || lost || pending || !lastPoses || !layout) return
    panels.forEach((panel, i) => {
      const pose = lastPoses[i]
      // Fade out the shell before a retreating panel presents its blank back.
      const exposure = pose?.visible ? 1 - MathUtils.smoothstep(Math.abs(pose.yaw), 58, 75) : 0
      const opacity = exposure * (pose?.opacity ?? 0)
      panel.visible = opacity > 0.01
      if (!panel.visible) return
      // CSS places its canvas origin at the center and its positive y points down.
      panel.position.set(pose.x, -pose.y, pose.z)
      panel.rotation.y = MathUtils.degToRad(pose.yaw)
      panel.material.uniforms.panelOpacity.value = opacity
      panel.material.uniforms.shade.value = pose.shade
      panel.material.uniforms.previewShade.value = pose.preview ?? 0
    })
    renderer.render(scene, camera)
  }

  function updateReady() {
    if (disposed || (!lost && pending)) return
    const drawable = !lost
    if (drawable) render()
    if (ready !== drawable) {
      ready = drawable
      onReady?.(drawable)
    }
  }

  function coverFinished() {
    pending--
    updateReady()
  }

  works.forEach((work, i) => {
    if (!work.img) return
    const texture = loader.load(work.img, (loaded) => {
      if (disposed) return
      const uniforms = panels[i].material.uniforms
      const aspect = loaded.image.width / loaded.image.height
      uniforms.coverScale.value.set(Math.min(1, COVER_ASPECT / aspect), Math.min(1, aspect / COVER_ASPECT))
      uniforms.coverMap.value = loaded
      uniforms.hasCover.value = true
      coverFinished()
    }, undefined, coverFinished)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    textures.push(texture)
  })

  function contextLost(event) {
    event.preventDefault()
    lost = true
    updateReady()
  }

  function contextRestored() {
    lost = false
    updateReady()
  }

  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)
  updateReady()

  return {
    resize({ width, height, perspective, cardWidth }) {
      if (disposed || width <= 0 || height <= 0 || perspective <= 0 || cardWidth <= 0) return
      if (
        layout?.width === width && layout.height === height
        && layout.perspective === perspective && layout.cardWidth === cardWidth
      ) return

      if (layout?.cardWidth !== cardWidth) {
        geometry.dispose()
        geometry = createPanel(cardWidth)
        panels.forEach(panel => { panel.geometry = geometry })
      }

      layout = { width, height, perspective, cardWidth }
      camera.position.z = perspective
      camera.fov = MathUtils.radToDeg(2 * Math.atan(height / (2 * perspective)))
      camera.aspect = width / height
      camera.far = perspective + Math.max(width, height) * 8
      camera.updateProjectionMatrix()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_RENDER_PIXELS / (width * height)))
      renderer.setPixelRatio(dpr)
      renderer.setSize(width, height, false)
      render()
    },
    draw(poses) {
      lastPoses = poses
      render()
    },
    dispose() {
      disposed = true
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      textures.forEach(texture => texture.dispose())
      panels.forEach(panel => panel.material.dispose())
      geometry.dispose()
      renderer.dispose()
    },
  }
}
