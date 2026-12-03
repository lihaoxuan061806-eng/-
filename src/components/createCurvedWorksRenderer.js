import {
  BufferAttribute, BufferGeometry, Color, MathUtils, Mesh, PerspectiveCamera,
  Scene, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer,
} from 'three'

const COVER_ASPECT = 760 / 460
const SEGMENTS = 28
const SAGITTA_RATIO = 0.064
const MAX_RENDER_PIXELS = 4_200_000

function createFace(width) {
  const halfWidth = width / 2
  const halfHeight = halfWidth / COVER_ASPECT
  const sagitta = width * SAGITTA_RATIO
  // The chord is the normal card width; its midpoint sits closer to the camera.
  const radius = (halfWidth ** 2 + sagitta ** 2) / (2 * sagitta)
  const halfAngle = Math.asin(halfWidth / radius)
  const positions = []
  const uvs = []
  const indices = []

  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS
    const angle = (2 * u - 1) * halfAngle
    const x = Math.sin(angle) * radius
    const z = (Math.cos(angle) - 1) * radius
    positions.push(x, -halfHeight, z, x, halfHeight, z)
    uvs.push(u, 0, u, 1)
    if (i < SEGMENTS) {
      const start = i * 2
      indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(indices)
  return geometry
}

const vertexShader = `
  varying vec2 vPanelUv;

  void main() {
    vPanelUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = `
  uniform sampler2D coverMap;
  uniform bool hasCover;
  uniform vec2 coverScale;
  uniform vec2 panelSize;
  uniform vec3 baseColor;
  uniform float panelOpacity;
  uniform float shade;
  uniform float previewShade;
  varying vec2 vPanelUv;

  void main() {
    float radius = min(13.0, min(panelSize.x, panelSize.y) * 0.045);
    vec2 local = (vPanelUv - 0.5) * panelSize;
    vec2 rounded = abs(local) - panelSize * 0.5 + radius;
    float edge = length(max(rounded, 0.0)) + min(max(rounded.x, rounded.y), 0.0) - radius;
    float coverage = 1.0 - smoothstep(-0.8, 0.05, edge);
    if (coverage <= 0.0) discard;

    vec3 color = baseColor;
    if (hasCover) {
      vec2 anchor = vec2(0.5, 1.0);
      vec4 sampleColor = texture2D(coverMap, anchor + (vPanelUv - anchor) * coverScale);
      color = mix(color, sampleColor.rgb, sampleColor.a);
    }

    float flank = smoothstep(0.58, 1.0, abs(vPanelUv.x * 2.0 - 1.0));
    float bottom = pow(1.0 - vPanelUv.y, 3.0);
    color *= (1.0 - shade) * (1.0 - flank * 0.24 - bottom * 0.07);
    float border = smoothstep(-1.55, -0.35, edge);
    color = mix(color, vec3(0.49, 0.58, 0.69), border * 0.58);
    // Darken the same curved fragments, including the rim, so the mask shares the cover silhouette.
    float previewVignette = smoothstep(0.14, 0.68, length(vPanelUv - 0.5));
    color *= 1.0 - previewShade * (0.71 + 0.12 * previewVignette + 0.09 * bottom);
    gl_FragColor = vec4(color, coverage * panelOpacity);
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
  const panelSize = new Vector2()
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
        panelSize: { value: panelSize },
        baseColor: { value: new Color(work.bg || '#10131a') },
        panelOpacity: { value: 1 },
        shade: { value: 0 },
        previewShade: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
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
      panel.visible = Boolean(pose?.visible && pose.opacity > 0)
      if (!panel.visible) return
      // CSS places its canvas origin at the center and its positive y points down.
      panel.position.set(pose.x, -pose.y, pose.z)
      panel.rotation.y = MathUtils.degToRad(pose.yaw)
      panel.material.uniforms.panelOpacity.value = pose.opacity
      panel.material.uniforms.shade.value = pose.shade
      panel.material.uniforms.previewShade.value = pose.preview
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
        geometry = createFace(cardWidth)
        panelSize.set(cardWidth, cardWidth / COVER_ASPECT)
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
